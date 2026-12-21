import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';
import { enforceSmsLimit, validateSmsPayload, evaluateConfidence } from '../server/hitl.js';

async function startTestServer() {
  const { server, db } = createApp({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, db, baseUrl };
}

describe('SachetSetu / Safe SOS — HITL Gate, SMS Limit & Offline Sync', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await startTestServer();
  });

  afterEach(async () => {
    await new Promise((resolve) => ctx.server.close(resolve));
    ctx.db.close();
  });

  test('Pre-seeds Delhi, North Maharashtra, and False-Alarm Safeguard scenarios', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/alerts`);
    assert.equal(res.status, 200);
    const { alerts } = await res.json();
    const ids = alerts.map((a) => a.id);
    assert.ok(ids.includes('del-flood-01'));
    assert.ok(ids.includes('del-heat-aqi-02'));
    assert.ok(ids.includes('mh-water-03'));
    assert.ok(ids.includes('del-false-alarm-04'));

    const citizenRes = await fetch(`${ctx.baseUrl}/api/alerts?view=citizen`);
    const citizenData = await citizenRes.json();
    // Only approved/correction/all-clear alerts are exposed to citizens
    assert.ok(citizenData.alerts.some((a) => a.id === 'del-flood-01'));
    assert.ok(!citizenData.alerts.some((a) => a.id === 'del-false-alarm-04'));
    assert.ok(!citizenData.alerts.some((a) => a.id === 'mh-water-03'));
  });

  test('Strictly blocks unapproved high-severity direct broadcast attempts', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        severity: 'HIGH',
        geo_zone: 'Central Delhi',
        evidence_count: 3,
        sms_en: 'Test unapproved mass alert',
        approval_confirmed: false,
      }),
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.ok(body.error);

    // Confirm blocked attempt is recorded in immutable audit log
    const auditRes = await fetch(`${ctx.baseUrl}/api/audit`);
    const { audit } = await auditRes.json();
    assert.ok(audit.some((e) => e.action === 'DISPATCH_BLOCKED_HITL'));
  });

  test('Blocks single-source low-confidence hold without override reason', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/alerts/del-false-alarm-04/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approver: 'Duty Officer',
        approval_confirmed: true,
        override_reason: '',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Low-confidence hold/i);
  });

  test('Allows human-approved dispatch on corroborated draft and exposes to Citizen View', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/alerts/mh-water-03/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approver: 'Collectorate Officer — Jalgaon',
        approval_confirmed: true,
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.alert.status, 'APPROVED');
    assert.equal(body.alert.provenance, 'Human Verified');
    assert.equal(body.sms_queued.length, 3);

    const citizenRes = await fetch(`${ctx.baseUrl}/api/alerts?view=citizen`);
    const citizenData = await citizenRes.json();
    assert.ok(citizenData.alerts.some((a) => a.id === 'mh-water-03'));
  });

  test('Strictly enforces <= 160-character SMS payload limit', async () => {
    const tooLong = 'A'.repeat(165);
    assert.equal(validateSmsPayload(tooLong).valid, false);
    assert.ok(enforceSmsLimit(tooLong).length <= 160);
    assert.equal(evaluateConfidence(1).mustHold, true);

    const putRes = await fetch(`${ctx.baseUrl}/api/alerts/del-heat-aqi-02`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sms_en: tooLong }),
    });
    assert.equal(putRes.status, 400);
    const putBody = await putRes.json();
    assert.match(putBody.error, /160/);
  });

  test('Issues linked All Clear broadcast superseding parent alert', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/alerts/del-flood-01/correction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'ALL_CLEAR',
        note: 'Water receded; road reopened.',
        approver: 'Duty Officer — DDMA',
        approval_confirmed: true,
      }),
    });
    assert.equal(res.status, 201);
    const { alert } = await res.json();
    assert.equal(alert.status, 'ALL_CLEAR');
    assert.equal(alert.supersedes_id, 'del-flood-01');
    assert.ok(alert.sms_en.length <= 160);
  });

  test('Offline feedback batch sync persists items and deduplicates retries by client_id', async () => {
    const items = [
      { client_id: 'off-test-1', type: 'Need Tanker', zone: 'Amalner Ward 3', note: 'Tanker delayed' },
      { client_id: 'off-test-2', type: 'Safe', zone: 'ITO Metro Gate 2', note: 'Clear path' },
    ];

    const first = await fetch(`${ctx.baseUrl}/api/feedback/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    assert.equal(first.status, 200);
    const firstBody = await first.json();
    assert.equal(firstBody.synced.length, 2);
    assert.equal(firstBody.synced[0].deduplicated, false);

    // Retry same batch -> must deduplicate cleanly
    const second = await fetch(`${ctx.baseUrl}/api/feedback/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const secondBody = await second.json();
    assert.equal(secondBody.synced[0].deduplicated, true);
    assert.equal(secondBody.synced[1].deduplicated, true);
  });

  test('Immutable audit log rejects UPDATE and DELETE at the SQLite layer', () => {
    assert.throws(() => {
      ctx.db.prepare(`UPDATE audit_log SET action = 'TAMPERED' WHERE id = 1`).run();
    }, /immutable/i);
    assert.throws(() => {
      ctx.db.prepare(`DELETE FROM audit_log WHERE id = 1`).run();
    }, /immutable/i);
  });

  test('Offline Bridge returns SMS queue and compact <=242-byte LoRa packets', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/bridge`);
    assert.equal(res.status, 200);
    const bridge = await res.json();
    assert.ok(Array.isArray(bridge.sms_queue) && bridge.sms_queue.length >= 1);
    assert.ok(Array.isArray(bridge.lora_packets) && bridge.lora_packets.length >= 1);
    for (const pkt of bridge.lora_packets) {
      assert.ok(pkt.byte_length <= 242);
      assert.equal(pkt.fits_single_frame, true);
    }
  });
});
