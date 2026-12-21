import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SEED_ALERTS, SEED_FEEDBACK, SEED_HELPLINES } from './seed-data.js';
import { PROVENANCE } from '../src/lib/constants.js';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function initDatabase(dbPath) {
  const resolvedPath = dbPath === ':memory:'
    ? dbPath
    : dbPath
      ? path.resolve(PROJECT_ROOT, dbPath)
      : path.join(PROJECT_ROOT, 'server', 'sachetsetu.db');
  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      scenario TEXT NOT NULL,
      hazard_type TEXT NOT NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL,
      provenance TEXT NOT NULL,
      geo_zone TEXT NOT NULL,
      radius_km REAL NOT NULL DEFAULT 2.0,
      duration TEXT NOT NULL,
      evidence_count INTEGER NOT NULL DEFAULT 1,
      confidence TEXT NOT NULL,
      hold_reason TEXT,
      sources_summary TEXT,
      is_simulated INTEGER NOT NULL DEFAULT 1,
      approver TEXT,
      approved_at TEXT,
      supersedes_id TEXT,
      card_en TEXT NOT NULL,
      card_hi TEXT NOT NULL,
      card_mr TEXT NOT NULL,
      sms_en TEXT NOT NULL,
      sms_hi TEXT NOT NULL,
      sms_mr TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      client_id TEXT UNIQUE,
      alert_id TEXT,
      type TEXT NOT NULL,
      zone TEXT NOT NULL,
      note TEXT,
      provenance TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL,
      synced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sms_gateway_queue (
      id TEXT PRIMARY KEY,
      alert_id TEXT NOT NULL,
      language TEXT NOT NULL,
      recipient_group TEXT NOT NULL,
      payload TEXT NOT NULL,
      char_count INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id TEXT,
      action TEXT NOT NULL,
      approver TEXT NOT NULL,
      evidence_count INTEGER NOT NULL DEFAULT 0,
      geo_zone TEXT,
      severity TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TRIGGER IF NOT EXISTS audit_log_no_update
    BEFORE UPDATE ON audit_log
    BEGIN
      SELECT RAISE(ABORT, 'Audit log is immutable');
    END;

    CREATE TRIGGER IF NOT EXISTS audit_log_no_delete
    BEFORE DELETE ON audit_log
    BEGIN
      SELECT RAISE(ABORT, 'Audit log is immutable');
    END;
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM alerts').get();
  if (countRow.count === 0) {
    seedDatabase(db);
  }

  return db;
}

export function seedDatabase(db) {
  const insertAlert = db.prepare(`
    INSERT INTO alerts (
      id, scenario, hazard_type, title, severity, status, provenance,
      geo_zone, radius_km, duration, evidence_count, confidence, hold_reason,
      sources_summary, is_simulated, approver, approved_at, supersedes_id,
      card_en, card_hi, card_mr, sms_en, sms_hi, sms_mr, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  for (const a of SEED_ALERTS) {
    insertAlert.run(
      a.id, a.scenario, a.hazard_type, a.title, a.severity, a.status, a.provenance,
      a.geo_zone, a.radius_km, a.duration, a.evidence_count, a.confidence, a.hold_reason,
      a.sources_summary, a.is_simulated, a.approver, a.approved_at, a.supersedes_id,
      JSON.stringify(a.card_en), JSON.stringify(a.card_hi), JSON.stringify(a.card_mr),
      a.sms_en, a.sms_hi, a.sms_mr, a.created_at, a.updated_at
    );
  }

  const insertFeedback = db.prepare(`
    INSERT OR IGNORE INTO feedback (
      id, client_id, alert_id, type, zone, note, provenance, status, created_at, synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const f of SEED_FEEDBACK) {
    insertFeedback.run(
      f.id, f.client_id, f.alert_id, f.type, f.zone, f.note, f.provenance, f.status, f.created_at, f.synced_at
    );
  }

  const insertSms = db.prepare(`
    INSERT INTO sms_gateway_queue (
      id, alert_id, language, recipient_group, payload, char_count, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const preSeededAlert = SEED_ALERTS[0];
  insertSms.run(
    `sms-${crypto.randomUUID().slice(0, 8)}`,
    preSeededAlert.id,
    'en',
    preSeededAlert.geo_zone,
    preSeededAlert.sms_en,
    preSeededAlert.sms_en.length,
    'SIMULATED_DELIVERED',
    preSeededAlert.approved_at
  );

  appendAuditLog(db, {
    alertId: preSeededAlert.id,
    action: 'APPROVED_AND_DISPATCHED',
    approver: preSeededAlert.approver,
    evidenceCount: preSeededAlert.evidence_count,
    geoZone: preSeededAlert.geo_zone,
    severity: preSeededAlert.severity,
    details: 'Pre-seeded verified Delhi flash flood advisory for demonstration.',
    createdAt: preSeededAlert.approved_at,
  });

  appendAuditLog(db, {
    alertId: 'del-false-alarm-04',
    action: 'AUTO_HOLD_LOW_CONFIDENCE',
    approver: 'HITL Policy Gate',
    evidenceCount: 1,
    geoZone: 'North-West Delhi — Rohini Sector 7 (1.5 km radius)',
    severity: 'HIGH',
    details: 'Single-source drain sensor spike held pending corroboration.',
    createdAt: '2026-12-21T03:54:00.000Z',
  });
}

export function hydrateAlert(row) {
  if (!row) return null;
  return {
    ...row,
    is_simulated: Boolean(row.is_simulated),
    card_en: typeof row.card_en === 'string' ? JSON.parse(row.card_en) : row.card_en,
    card_hi: typeof row.card_hi === 'string' ? JSON.parse(row.card_hi) : row.card_hi,
    card_mr: typeof row.card_mr === 'string' ? JSON.parse(row.card_mr) : row.card_mr,
  };
}

export function appendAuditLog(
  db,
  { alertId, action, approver, evidenceCount = 0, geoZone = '', severity = '', details = '', createdAt }
) {
  const ts = createdAt || new Date().toISOString();
  db.prepare(`
    INSERT INTO audit_log (
      alert_id, action, approver, evidence_count, geo_zone, severity, details, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(alertId || null, action, approver, Number(evidenceCount) || 0, geoZone, severity, details, ts);
}

export function listHelplines() {
  return SEED_HELPLINES;
}

export function queueSmsMessages(db, alert, recipientGroup) {
  const insert = db.prepare(`
    INSERT INTO sms_gateway_queue (
      id, alert_id, language, recipient_group, payload, char_count, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const ts = new Date().toISOString();
  const entries = [
    ['en', alert.sms_en],
    ['hi', alert.sms_hi],
    ['mr', alert.sms_mr],
  ];
  const created = [];
  for (const [lang, text] of entries) {
    const id = `sms-${crypto.randomUUID().slice(0, 8)}`;
    insert.run(id, alert.id, lang, recipientGroup || alert.geo_zone, text, text.length, 'QUEUED', ts);
    created.push({ id, alert_id: alert.id, language: lang, payload: text, char_count: text.length, status: 'QUEUED', created_at: ts });
  }
  return created;
}

export function buildLoraPacket(alert, lang = 'en') {
  const sms = lang === 'hi' ? alert.sms_hi : lang === 'mr' ? alert.sms_mr : alert.sms_en;
  const compact = JSON.stringify({
    v: 1,
    id: alert.id,
    sev: alert.severity,
    src: alert.provenance === PROVENANCE.HUMAN_VERIFIED ? 'HV' : alert.provenance === PROVENANCE.OFFICIAL_FEED ? 'OF' : 'DR',
    km: alert.radius_km,
    l: lang,
    msg: sms,
  });
  const bytes = Buffer.from(compact, 'utf8');
  return {
    packet_id: `lora-${alert.id}-${lang}`,
    protocol: 'LoRa/BLE Relay Frame (Simulated)',
    frequency_band: 'IN865 (865–867 MHz ISM)',
    byte_length: bytes.length,
    fits_single_frame: bytes.length <= 242,
    max_frame_bytes: 242,
    checksum_crc16: simpleChecksum(compact),
    payload_json: JSON.parse(compact),
    payload_hex: bytes.toString('hex').slice(0, 128) + (bytes.length * 2 > 128 ? '…' : ''),
  };
}

function simpleChecksum(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i);
    for (let j = 0; j < 8; j++) {
      if ((crc & 1) !== 0) crc = (crc >> 1) ^ 0xa001;
      else crc >>= 1;
    }
  }
  return `0x${crc.toString(16).toUpperCase().padStart(4, '0')}`;
}
