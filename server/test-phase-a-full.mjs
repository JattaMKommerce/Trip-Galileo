import assert from 'node:assert/strict';
import fs from 'node:fs';

const TEST_DB = `/tmp/tg-crm-phase-a-full-${Date.now()}.sqlite`;
process.env.CRM_DB_PATH = TEST_DB;
process.env.CRM_NO_LISTEN = '1';

const { db } = await import('./db.mjs');
const { createCrmServer } = await import('./crm-server.mjs');
const { runMigrations, rollbackLastMigration } = await import('./migrations.mjs');

const server = createCrmServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/api/local-crm`;

async function req(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  const setCookie = res.headers.get('set-cookie')?.split(';')[0] || '';
  return { status: res.status, data, cookie: setCookie };
}

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, msg);
  passed += 1;
}

try {
  // A. Unauthenticated checks (401)
  check((await req('/queries')).status === 401, 'Unauthenticated GET /queries -> 401');
  check((await req('/admin/users')).status === 401, 'Unauthenticated GET /admin/users -> 401');
  check((await req('/audit-logs')).status === 401, 'Unauthenticated GET /audit-logs -> 401');

  // B. Migration idempotency & rollback
  check(db.prepare('SELECT id FROM schema_migrations').all().length === 1, 'Migration 001 applied');
  check(rollbackLastMigration(db) === '001_phase_a_rbac_and_audit', 'Rollback 001 succeeds');
  runMigrations(db);
  check(db.prepare('SELECT COUNT(*) AS c FROM roles').get().c === 3, 'Re-migration restores 3 roles');

  // C. Login as Admin, Manager, Agent1, and create Agent2
  const adminRes = await req('/auth/login', { method: 'POST', body: { email: 'admin@tripgalileo.com', password: 'Admin@123' } });
  const mgrRes = await req('/auth/login', { method: 'POST', body: { email: 'manager@tripgalileo.com', password: 'Manager@123' } });
  const agent1Res = await req('/auth/login', { method: 'POST', body: { email: 'sales@tripgalileo.com', password: 'Sales@123' } });
  check(adminRes.status === 200 && mgrRes.status === 200 && agent1Res.status === 200, 'All 3 seeded roles login');

  const adminCookie = adminRes.cookie;
  const mgrCookie = mgrRes.cookie;
  const agent1Cookie = agent1Res.cookie;
  const agent1Id = agent1Res.data.user.id;

  const createAgent2 = await req('/admin/users', {
    method: 'POST',
    cookie: adminCookie,
    body: { name: 'Agent Two', email: 'agent2@tripgalileo.com', password: 'Agent2@123', role: 'agent' }
  });
  check(createAgent2.status === 201, 'Admin creates Agent Two');
  const agent2Login = await req('/auth/login', { method: 'POST', body: { email: 'agent2@tripgalileo.com', password: 'Agent2@123' } });
  check(agent2Login.status === 200, 'Agent Two logs in');
  const agent2Cookie = agent2Login.cookie;
  const agent2Id = agent2Login.data.user.id;

  // D. Agent1 vs Agent2 record isolation
  const a1Create = await req('/queries', {
    method: 'POST',
    cookie: agent1Cookie,
    body: { customer_name: 'Rohan Sharma', mobile: '+919811001122', destination: 'Bali', budget: 95000, assigned_to: agent2Id }
  });
  check(a1Create.status === 201, 'Agent1 creates query');
  check(a1Create.data.query.assigned_to === agent1Id, 'Agent1 without assign perm cannot assign new query to Agent2 (forced to self)');
  const a1QueryId = a1Create.data.query.id;

  // Agent2 cannot see or touch Agent1's query
  const a2List = await req('/queries', { cookie: agent2Cookie });
  check(a2List.status === 200 && a2List.data.queries.length === 0, 'Agent2 sees 0 queries (isolated from Agent1 & Admin)');
  check((await req(`/queries/${a1QueryId}`, { cookie: agent2Cookie })).status === 403, 'Agent2 GET /queries/:a1Id -> 403');
  check((await req(`/queries/${a1QueryId}`, { method: 'PATCH', cookie: agent2Cookie, body: { status: 'Lost' } })).status === 403, 'Agent2 PATCH /queries/:a1Id -> 403');
  check((await req(`/queries/${a1QueryId}/notes`, { method: 'POST', cookie: agent2Cookie, body: { description: 'sneaky' } })).status === 403, 'Agent2 POST note on :a1Id -> 403');
  check((await req(`/queries/${a1QueryId}`, { method: 'DELETE', cookie: agent2Cookie })).status === 403, 'Agent2 DELETE /queries/:a1Id -> 403');

  // Agent1 activity isolation
  const a1Act = await req('/activities', { method: 'POST', cookie: agent1Cookie, body: { title: 'Call Rohan', activity_type: 'Call' } });
  check(a1Act.status === 201, 'Agent1 creates activity');
  check((await req('/activities', { cookie: agent2Cookie })).data.activities.length === 0, 'Agent2 sees 0 activities');
  check((await req(`/activities/${a1Act.data.activity.id}`, { method: 'PATCH', cookie: agent2Cookie, body: { status: 'Completed' } })).status === 403, 'Agent2 cannot complete Agent1 activity -> 403');

  // E. Manager access: views all records, can assign, cannot create users or edit settings
  const mgrQueries = await req('/queries', { cookie: mgrCookie });
  check(mgrQueries.status === 200 && mgrQueries.data.queries.length === 5, 'Manager sees all 5 queries');
  check((await req(`/queries/${a1QueryId}`, { cookie: mgrCookie })).status === 200, 'Manager can open Agent1 query');
  const mgrAssign = await req(`/queries/${a1QueryId}`, { method: 'PATCH', cookie: mgrCookie, body: { assigned_to: agent2Id } });
  check(mgrAssign.status === 200 && mgrAssign.data.query.assigned_to === agent2Id, 'Manager reassigns query to Agent2');
  check((await req('/dashboard?user_id=all', { cookie: mgrCookie })).data.dashboard.totalQueries === 5, 'Manager dashboard shows all 5 queries');
  check((await req('/admin/users', { method: 'POST', cookie: mgrCookie, body: { name: 'X', email: 'x@x.com', password: 'Password1', role: 'agent' } })).status === 403, 'Manager blocked from creating users -> 403');
  check((await req('/settings', { method: 'POST', cookie: mgrCookie, body: { site_name: 'Hacked' } })).status === 403, 'Manager blocked from editing settings -> 403');

  // Now Agent2 sees the reassigned query!
  check((await req(`/queries/${a1QueryId}`, { cookie: agent2Cookie })).status === 200, 'Agent2 can now view reassigned query');

  // F. Agent module restrictions
  for (const modPath of ['/companies', '/payments', '/marketing', '/settings', '/admin/users', '/audit-logs']) {
    check((await req(modPath, { cookie: agent1Cookie })).status === 403, `Agent1 blocked from ${modPath} -> 403`);
  }
  check((await req('/dashboard?user_id=all', { cookie: agent1Cookie })).data.dashboard.totalQueries === 3, 'Agent1 dashboard ignores user_id=all');

  // G. Existing CRM features still work (Public lead + Admin modules)
  const pubLead = await req('/leads', { method: 'POST', body: { name: 'Public Visitor', mobile: '+919988776655', destination: 'Maldives', source: 'website' } });
  check(pubLead.status === 201 && pubLead.data.query.query_code.startsWith('TG-'), 'Public POST /leads creates query');

  check((await req('/companies', { method: 'POST', cookie: adminCookie, body: { name: 'Test Corp' } })).status === 201, 'POST /companies works');
  const itRes = await req('/itineraries', { method: 'POST', cookie: adminCookie, body: { title: 'Test Bali', destination: 'Bali', nights: 5, days: 6, price: 45000 } });
  check(itRes.status === 201, 'POST /itineraries works');
  check((await req(`/itineraries/${itRes.data.itinerary.id}`, { method: 'PATCH', cookie: adminCookie, body: { website_show: false } })).status === 200, 'PATCH /itineraries/:id works');
  check((await req('/bookings', { method: 'POST', cookie: adminCookie, body: { client_name: 'Rohan', mobile: '+919811001122', destination: 'Bali', travel_start: '2026-12-20', total_amount: 95000 } })).status === 201, 'POST /bookings works');
  check((await req('/payments', { method: 'POST', cookie: adminCookie, body: { party_type: 'Client', party_name: 'Rohan', amount: 25000, status: 'Paid' } })).status === 201, 'POST /payments works');
  check((await req('/masters', { method: 'POST', cookie: adminCookie, body: { category: 'Hotel', name: 'Test Resort', destination: 'Bali', rate: 8000 } })).status === 201, 'POST /masters works');
  check((await req('/comms', { method: 'POST', cookie: adminCookie, body: { channel: 'whatsapp', recipient: '+919811001122', message: 'Hello' } })).status === 201, 'POST /comms works');
  check((await req('/attendance/toggle', { method: 'POST', cookie: agent1Cookie })).status === 201, 'POST /attendance/toggle works');
  check((await req('/marketing', { method: 'POST', cookie: adminCookie, body: { name: 'Bali Promo', channel: 'Meta Ads', budget: 10000 } })).status === 201, 'POST /marketing works');
  check((await req('/settings', { method: 'POST', cookie: adminCookie, body: { site_name: 'TripGalileo Test' } })).status === 200, 'POST /settings works');

  // H. Soft delete + configurable permission + deactivated user session revocation
  check((await req(`/queries/${a1QueryId}`, { method: 'DELETE', cookie: agent2Cookie })).status === 403, 'Agent2 cannot delete query before grant');
  check((await req('/roles/agent/permissions', { method: 'PATCH', cookie: adminCookie, body: { permissions: { queries: { delete: true } } } })).status === 200, 'Admin grants queries:delete to agent');
  check((await req(`/queries/${a1QueryId}`, { method: 'DELETE', cookie: agent2Cookie })).status === 200, 'Agent2 soft-deletes own query after grant');
  check((await req(`/queries/${a1QueryId}`, { cookie: adminCookie })).status === 404, 'Soft-deleted query returns 404');

  // Deactivate Agent2 -> session immediately invalid
  check((await req(`/admin/users/${agent2Id}`, { method: 'PATCH', cookie: adminCookie, body: { active: false } })).status === 200, 'Admin deactivates Agent2');
  check((await req('/queries', { cookie: agent2Cookie })).status === 401, 'Deactivated Agent2 session is invalidated -> 401');

  // I. Audit logs capture exact actor & action
  const auditRes = await req('/audit-logs', { cookie: adminCookie });
  check(auditRes.status === 200 && auditRes.data.logs.length > 0, 'Audit logs populated');
  const assignLog = auditRes.data.logs.find((l) => l.action === 'assign' && l.record_id === a1QueryId);
  check(assignLog && assignLog.actor_name === 'Team Manager' && assignLog.actor_role === 'manager', 'Audit log captured Manager assign action');
  const delLog = auditRes.data.logs.find((l) => l.action === 'delete' && l.record_id === a1QueryId);
  check(delLog && delLog.actor_name === 'Agent Two' && delLog.actor_role === 'agent', 'Audit log captured Agent Two delete action');

  console.log(`PHASE A FULL TEST SUITE PASSED (${passed} assertions)`);
} finally {
  server.close();
  db.close();
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
  }
}
