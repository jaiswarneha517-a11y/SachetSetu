import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  initDatabase,
  hydrateAlert,
  appendAuditLog,
  listHelplines,
  queueSmsMessages,
  buildLoraPacket,
} from './db.js';
import {
  evaluateConfidence,
  validateSmsPayload,
  validateDispatchGate,
} from './hitl.js';
import { draftAdvisory, buildCorrectionPayload } from './ai-drafter.js';
import { PROVENANCE, FEEDBACK_TYPES } from '../src/lib/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function sendJson(res, statusCode, body) {
  const data = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(data);
}

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  const normalized = reqPath === '/' ? '/index.html' : reqPath.split('?')[0];
  if (normalized.startsWith('/src/lib/')) {
    const libPath = path.join(ROOT_DIR, normalized);
    if (libPath.startsWith(path.join(ROOT_DIR, 'src', 'lib')) && fs.existsSync(libPath)) {
      const ext = path.extname(libPath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(libPath).pipe(res);
      return true;
    }
  }

  const filePath = path.join(PUBLIC_DIR, path.normalize(normalized));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    };
    if (normalized === '/sw.js') {
      headers['Cache-Control'] = 'no-cache';
      headers['Service-Worker-Allowed'] = '/';
    }
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
    return true;
  }

  return false;
}

export function createApp({ dbPath } = {}) {
  const db = initDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;
    const method = req.method || 'GET';

    try {
      // Health endpoint (minimal functional check)
      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, mode: 'local-first' });
      }

      // Helplines
      if (method === 'GET' && pathname === '/api/helplines') {
        return sendJson(res, 200, { helplines: listHelplines() });
      }

      // List alerts (optionally citizen-visible only)
      if (method === 'GET' && pathname === '/api/alerts') {
        const view = urlObj.searchParams.get('view');
        let rows;
        if (view === 'citizen') {
          rows = db
            .prepare(
              `SELECT * FROM alerts
               WHERE status IN ('APPROVED', 'CORRECTION', 'ALL_CLEAR')
               ORDER BY updated_at DESC`
            )
            .all();
        } else {
          rows = db.prepare(`SELECT * FROM alerts ORDER BY updated_at DESC`).all();
        }
        return sendJson(res, 200, { alerts: rows.map(hydrateAlert) });
      }

      // Get single alert
      const singleMatch = pathname.match(/^\/api\/alerts\/([^/]+)$/);
      if (method === 'GET' && singleMatch) {
        const row = db.prepare('SELECT * FROM alerts WHERE id = ?').get(singleMatch[1]);
        if (!row) return sendJson(res, 404, { error: 'Alert not found' });
        return sendJson(res, 200, { alert: hydrateAlert(row) });
      }

      // Draft a new alert using deterministic local AI drafter (or optional env LLM hook)
      if (method === 'POST' && pathname === '/api/alerts/draft') {
        const body = await parseBody(req);
        const title = String(body.title || '').trim();
        const geoZone = String(body.geo_zone || '').trim();
        if (!title || !geoZone) {
          return sendJson(res, 400, { error: 'title and geo_zone are required.' });
        }

        const evidenceCount = Math.max(1, Number(body.evidence_count) || 1);
        const severity = String(body.severity || 'MODERATE').toUpperCase();
        const duration = String(body.duration || 'Next 3 hours').trim();
        const scenario = String(body.scenario || 'Custom Signal').trim();
        const hazardType = String(body.hazard_type || 'General Hazard').trim();
        const sources = String(body.sources_summary || 'Simulated incoming signal').trim();
        const radiusKm = Math.max(0.5, Number(body.radius_km) || 2.0);

        const drafted = await draftAdvisory({
          title,
          scenario,
          hazardType,
          severity,
          zone: geoZone,
          duration,
          evidenceCount,
          sources,
        });

        const id = `sig-${crypto.randomUUID().slice(0, 8)}`;
        const status = drafted.confidenceInfo.mustHold ? 'HELD' : 'DRAFT';
        const now = new Date().toISOString();

        db.prepare(`
          INSERT INTO alerts (
            id, scenario, hazard_type, title, severity, status, provenance,
            geo_zone, radius_km, duration, evidence_count, confidence, hold_reason,
            sources_summary, is_simulated, approver, approved_at, supersedes_id,
            card_en, card_hi, card_mr, sms_en, sms_hi, sms_mr, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, scenario, hazardType, title, severity, status, PROVENANCE.AI_DRAFT,
          geoZone, radiusKm, duration, evidenceCount, drafted.confidenceInfo.confidence, drafted.confidenceInfo.holdReason,
          sources,
          JSON.stringify(drafted.card_en), JSON.stringify(drafted.card_hi), JSON.stringify(drafted.card_mr),
          drafted.sms_en, drafted.sms_hi, drafted.sms_mr, now, now
        );

        appendAuditLog(db, {
          alertId: id,
          action: status === 'HELD' ? 'AUTO_HOLD_LOW_CONFIDENCE' : 'AI_DRAFT_CREATED',
          approver: drafted.draftOrigin === 'llm_hook' ? 'Drafting Hook (Unsent)' : 'Local Drafter (Unsent)',
          evidenceCount,
          geoZone,
          severity,
          details: drafted.confidenceInfo.holdReason || 'Draft queued for human coordinator review.',
        });

        const created = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        return sendJson(res, 201, { alert: created });
      }

      // Update draft fields (edit card / geo-fence / SMS)
      if (method === 'PUT' && singleMatch) {
        const id = singleMatch[1];
        const existing = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        if (!existing) return sendJson(res, 404, { error: 'Alert not found' });

        const body = await parseBody(req);
        const smsEn = body.sms_en !== undefined ? String(body.sms_en).trim() : existing.sms_en;
        const smsHi = body.sms_hi !== undefined ? String(body.sms_hi).trim() : existing.sms_hi;
        const smsMr = body.sms_mr !== undefined ? String(body.sms_mr).trim() : existing.sms_mr;

        for (const [label, sms] of [['EN', smsEn], ['HI', smsHi], ['MR', smsMr]]) {
          const check = validateSmsPayload(sms);
          if (!check.valid) {
            return sendJson(res, 400, { error: `[${label}] ${check.error}` });
          }
        }

        const geoZone = body.geo_zone !== undefined ? String(body.geo_zone).trim() : existing.geo_zone;
        const radiusKm = body.radius_km !== undefined ? Math.max(0.5, Number(body.radius_km) || existing.radius_km) : existing.radius_km;
        const duration = body.duration !== undefined ? String(body.duration).trim() : existing.duration;
        const severity = body.severity !== undefined ? String(body.severity).toUpperCase() : existing.severity;
        const evidenceCount = body.evidence_count !== undefined ? Math.max(1, Number(body.evidence_count) || existing.evidence_count) : existing.evidence_count;
        const cardEn = body.card_en || existing.card_en;
        const cardHi = body.card_hi || existing.card_hi;
        const cardMr = body.card_mr || existing.card_mr;
        const conf = evaluateConfidence(evidenceCount);
        const now = new Date().toISOString();

        db.prepare(`
          UPDATE alerts
          SET geo_zone = ?, radius_km = ?, duration = ?, severity = ?, evidence_count = ?,
              confidence = ?, hold_reason = ?, card_en = ?, card_hi = ?, card_mr = ?,
              sms_en = ?, sms_hi = ?, sms_mr = ?, updated_at = ?
          WHERE id = ?
        `).run(
          geoZone, radiusKm, duration, severity, evidenceCount,
          conf.confidence, conf.holdReason,
          JSON.stringify(cardEn), JSON.stringify(cardHi), JSON.stringify(cardMr),
          smsEn, smsHi, smsMr, now, id
        );

        appendAuditLog(db, {
          alertId: id,
          action: 'DRAFT_EDITED',
          approver: String(body.editor || 'Coordinator').trim(),
          evidenceCount,
          geoZone,
          severity,
          details: `Updated draft fields (radius ${radiusKm} km, evidence ${evidenceCount}).`,
        });

        const updated = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        return sendJson(res, 200, { alert: updated });
      }

      // Direct unapproved broadcast endpoint — ALWAYS enforces HITL gate
      if (method === 'POST' && pathname === '/api/broadcast') {
        const body = await parseBody(req);
        const alertObj = body.alert_id
          ? hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(body.alert_id))
          : {
              id: 'direct-attempt',
              severity: String(body.severity || 'HIGH').toUpperCase(),
              provenance: PROVENANCE.AI_DRAFT,
              evidence_count: Number(body.evidence_count) || 1,
              geo_zone: String(body.geo_zone || 'Unspecified'),
              sms_en: String(body.sms_en || ''),
            };

        const gate = validateDispatchGate({
          alert: alertObj,
          approver: body.approver,
          approvalConfirmed: body.approval_confirmed,
          overrideReason: body.override_reason,
          smsPayload: body.sms_en,
        });

        if (!gate.allowed) {
          appendAuditLog(db, {
            alertId: alertObj.id,
            action: 'DISPATCH_BLOCKED_HITL',
            approver: String(body.approver || 'Unidentified'),
            evidenceCount: alertObj.evidence_count,
            geoZone: alertObj.geo_zone,
            severity: alertObj.severity,
            details: gate.errors.join(' | '),
          });
          return sendJson(res, gate.statusCode, { error: gate.errors[0], errors: gate.errors });
        }

        return sendJson(res, 400, {
          error: 'Use /api/alerts/:id/dispatch on a persisted draft record.',
        });
      }

      // Approve & Dispatch (STRICT HITL gate)
      const dispatchMatch = pathname.match(/^\/api\/alerts\/([^/]+)\/dispatch$/);
      if (method === 'POST' && dispatchMatch) {
        const id = dispatchMatch[1];
        const existing = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        const body = await parseBody(req);

        const gate = validateDispatchGate({
          alert: existing,
          approver: body.approver,
          approvalConfirmed: body.approval_confirmed,
          overrideReason: body.override_reason,
          smsPayload: body.sms_en,
        });

        if (!gate.allowed) {
          if (existing) {
            appendAuditLog(db, {
              alertId: existing.id,
              action: 'DISPATCH_BLOCKED_HITL',
              approver: String(body.approver || 'Unidentified'),
              evidenceCount: existing.evidence_count,
              geoZone: existing.geo_zone,
              severity: existing.severity,
              details: gate.errors.join(' | '),
            });
          }
          return sendJson(res, gate.statusCode, { error: gate.errors[0], errors: gate.errors });
        }

        const now = new Date().toISOString();
        const smsEn = body.sms_en !== undefined ? String(body.sms_en).trim() : existing.sms_en;
        const smsHi = body.sms_hi !== undefined ? String(body.sms_hi).trim() : existing.sms_hi;
        const smsMr = body.sms_mr !== undefined ? String(body.sms_mr).trim() : existing.sms_mr;

        for (const [label, sms] of [['EN', smsEn], ['HI', smsHi], ['MR', smsMr]]) {
          const check = validateSmsPayload(sms);
          if (!check.valid) {
            return sendJson(res, 400, { error: `[${label}] ${check.error}` });
          }
        }

        db.prepare(`
          UPDATE alerts
          SET status = 'APPROVED',
              provenance = ?,
              approver = ?,
              approved_at = ?,
              sms_en = ?, sms_hi = ?, sms_mr = ?,
              updated_at = ?
          WHERE id = ?
        `).run(PROVENANCE.HUMAN_VERIFIED, gate.approver, now, smsEn, smsHi, smsMr, now, id);

        const updated = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        const smsEntries = queueSmsMessages(db, updated, updated.geo_zone);

        appendAuditLog(db, {
          alertId: id,
          action: gate.overrideReason ? 'APPROVED_WITH_OVERRIDE' : 'APPROVED_AND_DISPATCHED',
          approver: gate.approver,
          evidenceCount: updated.evidence_count,
          geoZone: updated.geo_zone,
          severity: updated.severity,
          details: gate.overrideReason
            ? `Manual override reason: ${gate.overrideReason}`
            : `Approved & queued ${smsEntries.length} SMS payloads (EN/HI/MR <=160 chars).`,
        });

        return sendJson(res, 200, { alert: updated, sms_queued: smsEntries });
      }

      // Hold alert
      const holdMatch = pathname.match(/^\/api\/alerts\/([^/]+)\/hold$/);
      if (method === 'POST' && holdMatch) {
        const id = holdMatch[1];
        const existing = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        if (!existing) return sendJson(res, 404, { error: 'Alert not found' });
        const body = await parseBody(req);
        const reason = String(body.reason || 'Placed on manual coordinator hold pending field check.').trim();
        const approver = String(body.approver || 'Coordinator').trim();
        const now = new Date().toISOString();

        db.prepare(`UPDATE alerts SET status = 'HELD', hold_reason = ?, updated_at = ? WHERE id = ?`).run(reason, now, id);

        appendAuditLog(db, {
          alertId: id,
          action: 'HELD_FOR_REVIEW',
          approver,
          evidenceCount: existing.evidence_count,
          geoZone: existing.geo_zone,
          severity: existing.severity,
          details: reason,
        });

        return sendJson(res, 200, { alert: hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id)) });
      }

      // Reject alert
      const rejectMatch = pathname.match(/^\/api\/alerts\/([^/]+)\/reject$/);
      if (method === 'POST' && rejectMatch) {
        const id = rejectMatch[1];
        const existing = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id));
        if (!existing) return sendJson(res, 404, { error: 'Alert not found' });
        const body = await parseBody(req);
        const reason = String(body.reason || 'Rejected as false alarm / insufficient evidence.').trim();
        const approver = String(body.approver || 'Coordinator').trim();
        const now = new Date().toISOString();

        db.prepare(`UPDATE alerts SET status = 'REJECTED', hold_reason = ?, updated_at = ? WHERE id = ?`).run(reason, now, id);

        appendAuditLog(db, {
          alertId: id,
          action: 'REJECTED',
          approver,
          evidenceCount: existing.evidence_count,
          geoZone: existing.geo_zone,
          severity: existing.severity,
          details: reason,
        });

        return sendJson(res, 200, { alert: hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(id)) });
      }

      // Issue Correction / Downgrade / All Clear broadcast
      const correctionMatch = pathname.match(/^\/api\/alerts\/([^/]+)\/correction$/);
      if (method === 'POST' && correctionMatch) {
        const parentId = correctionMatch[1];
        const parent = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(parentId));
        if (!parent) return sendJson(res, 404, { error: 'Parent alert not found' });

        const body = await parseBody(req);
        const approver = String(body.approver || '').trim();
        if (!approver || body.approval_confirmed !== true) {
          return sendJson(res, 400, {
            error: 'Approver identity and explicit approval_confirmed: true are required for correction / all-clear broadcasts.',
          });
        }

        const type = ['ALL_CLEAR', 'DOWNGRADE', 'CORRECTION'].includes(String(body.type).toUpperCase())
          ? String(body.type).toUpperCase()
          : 'ALL_CLEAR';
        const note = String(body.note || '').trim();
        const corr = buildCorrectionPayload(parent, type, note);
        const newId = `${parentId}-${type.toLowerCase()}-${crypto.randomUUID().slice(0, 4)}`;
        const now = new Date().toISOString();

        db.prepare(`
          INSERT INTO alerts (
            id, scenario, hazard_type, title, severity, status, provenance,
            geo_zone, radius_km, duration, evidence_count, confidence, hold_reason,
            sources_summary, is_simulated, approver, approved_at, supersedes_id,
            card_en, card_hi, card_mr, sms_en, sms_hi, sms_mr, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'HIGH', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          newId,
          parent.scenario,
          parent.hazard_type,
          `${corr.mode}: ${parent.title}`,
          corr.severity,
          type === 'ALL_CLEAR' ? 'ALL_CLEAR' : 'CORRECTION',
          PROVENANCE.HUMAN_VERIFIED,
          parent.geo_zone,
          parent.radius_km,
          'Effective immediately',
          parent.evidence_count,
          `Supersedes ${parentId}`,
          parent.is_simulated ? 1 : 0,
          approver,
          now,
          parentId,
          JSON.stringify(corr.card_en),
          JSON.stringify(corr.card_hi),
          JSON.stringify(corr.card_mr),
          corr.sms_en,
          corr.sms_hi,
          corr.sms_mr,
          now,
          now
        );

        const created = hydrateAlert(db.prepare('SELECT * FROM alerts WHERE id = ?').get(newId));
        queueSmsMessages(db, created, created.geo_zone);

        appendAuditLog(db, {
          alertId: newId,
          action: type === 'ALL_CLEAR' ? 'ALL_CLEAR_ISSUED' : type === 'DOWNGRADE' ? 'DOWNGRADE_ISSUED' : 'CORRECTION_ISSUED',
          approver,
          evidenceCount: created.evidence_count,
          geoZone: created.geo_zone,
          severity: created.severity,
          details: `Supersedes ${parentId}. ${note || 'Field status verified.'}`,
        });

        return sendJson(res, 201, { alert: created });
      }

      // Citizen two-way feedback (supports idempotent offline queue sync via client_id)
      if (method === 'GET' && pathname === '/api/feedback') {
        const rows = db.prepare('SELECT * FROM feedback ORDER BY created_at DESC').all();
        return sendJson(res, 200, { feedback: rows });
      }

      if (method === 'POST' && pathname === '/api/feedback') {
        const body = await parseBody(req);
        const type = String(body.type || '').trim();
        if (!FEEDBACK_TYPES.includes(type)) {
          return sendJson(res, 400, { error: `Feedback type must be one of: ${FEEDBACK_TYPES.join(', ')}` });
        }
        const clientId = String(body.client_id || `cli-${crypto.randomUUID()}`).trim();
        const existing = db.prepare('SELECT * FROM feedback WHERE client_id = ?').get(clientId);
        if (existing) {
          return sendJson(res, 200, { feedback: existing, deduplicated: true });
        }

        const id = `fb-${crypto.randomUUID().slice(0, 8)}`;
        const now = new Date().toISOString();
        const zone = String(body.zone || 'Reported from citizen device').trim();
        const note = String(body.note || '').trim();
        const alertId = body.alert_id ? String(body.alert_id) : null;
        const createdAt = body.created_at || now;

        db.prepare(`
          INSERT INTO feedback (
            id, client_id, alert_id, type, zone, note, provenance, status, created_at, synced_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)
        `).run(id, clientId, alertId, type, zone, note, PROVENANCE.COMMUNITY_UNVERIFIED, createdAt, now);

        appendAuditLog(db, {
          alertId,
          action: 'CITIZEN_FEEDBACK_SYNCED',
          approver: 'Citizen Device',
          evidenceCount: 1,
          geoZone: zone,
          severity: 'INFO',
          details: `Ping: ${type}${note ? ` — ${note}` : ''}`,
        });

        const created = db.prepare('SELECT * FROM feedback WHERE id = ?').get(id);
        return sendJson(res, 201, { feedback: created, deduplicated: false });
      }

      // Batch sync endpoint for offline queue
      if (method === 'POST' && pathname === '/api/feedback/sync') {
        const body = await parseBody(req);
        const items = Array.isArray(body.items) ? body.items : [];
        const results = [];
        const now = new Date().toISOString();

        for (const item of items) {
          const type = String(item.type || '').trim();
          if (!FEEDBACK_TYPES.includes(type)) continue;
          const clientId = String(item.client_id || `cli-${crypto.randomUUID()}`).trim();
          const existing = db.prepare('SELECT * FROM feedback WHERE client_id = ?').get(clientId);
          if (existing) {
            results.push({ client_id: clientId, id: existing.id, deduplicated: true });
            continue;
          }
          const id = `fb-${crypto.randomUUID().slice(0, 8)}`;
          const zone = String(item.zone || 'Queued from offline device').trim();
          const note = String(item.note || '').trim();
          const alertId = item.alert_id ? String(item.alert_id) : null;
          const createdAt = item.created_at || now;

          db.prepare(`
            INSERT INTO feedback (
              id, client_id, alert_id, type, zone, note, provenance, status, created_at, synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)
          `).run(id, clientId, alertId, type, zone, note, PROVENANCE.COMMUNITY_UNVERIFIED, createdAt, now);

          results.push({ client_id: clientId, id, deduplicated: false });
        }

        if (results.length > 0) {
          appendAuditLog(db, {
            alertId: null,
            action: 'OFFLINE_QUEUE_SYNC',
            approver: 'Citizen Device',
            evidenceCount: results.length,
            geoZone: 'Multiple / Offline Sync',
            severity: 'INFO',
            details: `Synced ${results.length} queued ping(s).`,
          });
        }

        return sendJson(res, 200, { synced: results });
      }

      // Immutable audit log
      if (method === 'GET' && pathname === '/api/audit') {
        const rows = db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200').all();
        return sendJson(res, 200, { audit: rows });
      }

      // Offline Bridge simulator data
      if (method === 'GET' && pathname === '/api/bridge') {
        const smsQueue = db.prepare('SELECT * FROM sms_gateway_queue ORDER BY created_at DESC LIMIT 50').all();
        const approvedAlerts = db
          .prepare(`SELECT * FROM alerts WHERE status IN ('APPROVED', 'CORRECTION', 'ALL_CLEAR') ORDER BY updated_at DESC LIMIT 10`)
          .all()
          .map(hydrateAlert);
        const loraPackets = approvedAlerts.map((a) => buildLoraPacket(a, 'en'));
        return sendJson(res, 200, {
          sms_queue: smsQueue,
          lora_packets: loraPackets,
          cached_advisory_count: approvedAlerts.length,
        });
      }

      // Static files
      if (serveStatic(pathname, res)) return;

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  });

  return { server, db };
}

// Start server if executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const configuredDbPath = process.env.DB_PATH;
  const dbPath = configuredDbPath && configuredDbPath !== ':memory:'
    ? path.resolve(ROOT_DIR, configuredDbPath)
    : configuredDbPath || path.join(__dirname, 'sachetsetu.db');
  if (process.argv.includes('--reset-db') && fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
  const { server } = createApp({ dbPath });
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  server.listen(port, host, () => {
    console.log(`SachetSetu / Safe SOS running on http://localhost:${port}`);
    console.log(`LAN access (for phone on same Wi-Fi): http://<YOUR-LAN-IP>:${port}`);
  });
}
