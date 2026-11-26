import assert from 'node:assert/strict';
import fs from 'node:fs';

const TEST_DB = `/tmp/tg-crm-phase-a-sec-${Date.now()}.sqlite`;
process.env.CRM_DB_PATH = TEST_DB;
process.env.CRM_NO_LISTEN = '1';
process.env.CRM_LEAD_RATE_MAX = '3';
process.env.CRM_LEAD_RATE_WINDOW_MS = '60000';

const { db } = await import('./db.mjs');
const { createCrmServer } = await import('./crm-server.mjs');
const { getClientIp, logAudit, redactSensitive } = await import('./rbac.mjs');

const server = createCrmServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/api/local-crm`;

async function req(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers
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
  const adminRes = await req('/auth/login', { method: 'POST', body: { email: 'admin@tripgalileo.com', password: 'Admin@123' } });
  const mgrRes = await req('/auth/login', { method: 'POST', body: { email: 'manager@tripgalileo.com', password: 'Manager@123' } });
  const agent1Res = await req('/auth/login', { method: 'POST', body: { email: 'sales@tripgalileo.com', password: 'Sales@123' } });
  const adminCookie = adminRes.cookie;
  const mgrCookie = mgrRes.cookie;
  const agent1Cookie = agent1Res.cookie;

  const a2Create = await req('/admin/users', {
    method: 'POST',
    cookie: adminCookie,
    body: { name: 'Agent Two', email: 'sec-agent2@tripgalileo.com', password: 'Agent2@123', role: 'agent' }
  });
  check(a2Create.status === 201, 'Created Agent Two');
  const agent2Res = await req('/auth/login', { method: 'POST', body: { email: 'sec-agent2@tripgalileo.com', password: 'Agent2@123' } });
  const agent2Id = agent2Res.data.user.id;
  const agent2Cookie = agent2Res.cookie;

  // 1. Reassigned query access: Agent1 creates query, Manager reassigns to Agent2 -> Agent1 loses all access
  const qCreate = await req('/queries', {
    method: 'POST',
    cookie: agent1Cookie,
    body: { customer_name: 'Reassign Target', mobile: '+919876543210', destination: 'Switzerland' }
  });
  check(qCreate.status === 201, 'Agent1 created query');
  const qId = qCreate.data.query.id;
  const qCode = qCreate.data.query.query_code;

  const mgrReassign = await req(`/queries/${qId}`, {
    method: 'PATCH',
    cookie: mgrCookie,
    body: { assigned_to: agent2Id }
  });
  check(mgrReassign.status === 200, 'Manager reassigned query to Agent2');

  const a1ListAfter = await req('/queries', { cookie: agent1Cookie });
  check(!a1ListAfter.data.queries.some((q) => q.id === qId), 'Reassigned query removed from Agent1 GET /queries');
  const a1SearchAfter = await req(`/search?q=${encodeURIComponent(qCode)}`, { cookie: agent1Cookie });
  check(!a1SearchAfter.data.results.some((r) => r.module === 'queries' && r.id === qId), 'Reassigned query removed from Agent1 GET /search');
  check((await req(`/queries/${qId}`, { cookie: agent1Cookie })).status === 403, 'Agent1 GET /queries/:id -> 403 after reassignment');
  check((await req(`/queries/${qId}`, { method: 'PATCH', cookie: agent1Cookie, body: { status: 'Lost' } })).status === 403, 'Agent1 PATCH /queries/:id -> 403 after reassignment');
  check((await req(`/queries/${qId}/notes`, { method: 'POST', cookie: agent1Cookie, body: { description: 'unauthorized' } })).status === 403, 'Agent1 POST /notes -> 403 after reassignment');
  check((await req(`/queries/${qId}`, { method: 'DELETE', cookie: agent1Cookie })).status === 403, 'Agent1 DELETE /queries/:id -> 403 after reassignment');

  // Reassigned activity access
  const actCreate = await req('/activities', {
    method: 'POST',
    cookie: agent1Cookie,
    body: { title: 'Reassignable Activity', activity_type: 'Call' }
  });
  const actId = actCreate.data.activity.id;
  db.prepare('UPDATE activities SET assigned_to = ? WHERE id = ?').run(agent2Id, actId);
  check(!(await req('/activities', { cookie: agent1Cookie })).data.activities.some((a) => a.id === actId), 'Reassigned activity removed from Agent1 GET /activities');
  check((await req(`/activities/${actId}`, { method: 'PATCH', cookie: agent1Cookie, body: { status: 'Completed' } })).status === 403, 'Agent1 PATCH /activities/:id -> 403 after reassignment');
  check((await req(`/activities/${actId}`, { method: 'PATCH', cookie: agent2Cookie, body: { status: 'Completed' } })).status === 200, 'Agent2 can complete reassigned activity');

  // 2. Dashboard data leakage (independent bookings:view and payments:view checks)
  const agentDash1 = await req('/dashboard', { cookie: agent1Cookie });
  check(agentDash1.status === 200, 'Agent can view dashboard');
  check(agentDash1.data.dashboard.collectionReceived === 0, 'Agent without payments:view gets collectionReceived = 0');
  check(agentDash1.data.dashboard.pendingSupplierTotal === 0, 'Agent without payments:view gets pendingSupplierTotal = 0');
  check(agentDash1.data.dashboard.pendingSupplierPayments.length === 0, 'Agent without payments:view gets empty pendingSupplierPayments');
  check(agentDash1.data.dashboard.invoiceStatus.length === 0, 'Agent without payments:view gets empty invoiceStatus');
  check(agentDash1.data.dashboard.confirmedBookings >= 1, 'Agent WITH bookings:view sees bookings KPI');

  // Revoke bookings:view from agent -> bookings data becomes zeroed
  await req('/roles/agent/permissions', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { permissions: { bookings: { view: false } } }
  });
  const agentDash2 = await req('/dashboard', { cookie: agent1Cookie });
  check(agentDash2.data.dashboard.confirmedBookings === 0, 'Agent without bookings:view gets confirmedBookings = 0');
  check(agentDash2.data.dashboard.confirmedValue === 0, 'Agent without bookings:view gets confirmedValue = 0');
  check(agentDash2.data.dashboard.upcomingTours.length === 0, 'Agent without bookings:view gets empty upcomingTours');

  // 3. Public lead endpoint: minimal response, no client overwrite, rate limiting
  const existingClientBefore = db.prepare("SELECT name, email FROM clients WHERE mobile LIKE '%9820112233'").get();
  check(existingClientBefore && existingClientBefore.name === 'Dr. Sameer Kapoor', 'Seeded client exists');

  const lead1 = await req('/leads', {
    method: 'POST',
    body: { name: 'Spoofed Name', mobile: '+919820112233', email: 'spoof@evil.com', destination: 'Dubai' }
  });
  check(lead1.status === 201, 'Public POST /leads #1 succeeds');
  check(
    Object.keys(lead1.data.query).sort().join(',') === 'id,query_code,status',
    'Public POST /leads returns only id, query_code, status'
  );
  const existingClientAfter = db.prepare("SELECT name, email FROM clients WHERE mobile LIKE '%9820112233'").get();
  check(existingClientAfter.name === 'Dr. Sameer Kapoor', 'Public POST /leads did not overwrite existing client name');
  check(existingClientAfter.email === 'sameer.kapoor@example.com', 'Public POST /leads did not overwrite existing client email');

  // Rate limit max = 3
  const lead2 = await req('/leads', { method: 'POST', body: { name: 'Lead 2', mobile: '+919800000002' } });
  const lead3 = await req('/leads', { method: 'POST', body: { name: 'Lead 3', mobile: '+919800000003' } });
  const lead4 = await req('/leads', { method: 'POST', body: { name: 'Lead 4', mobile: '+919800000004' } });
  check(lead2.status === 201 && lead3.status === 201, 'Public leads #2 and #3 within limit succeed');
  check(lead4.status === 429, 'Public lead #4 triggers 429 rate limit');

  // 4. Staff directory (/users)
  const agentUsersList = await req('/users', { cookie: agent1Cookie });
  check(agentUsersList.status === 200 && agentUsersList.data.users.length > 0, 'Agent can fetch /users');
  check(agentUsersList.data.users[0].email === undefined && agentUsersList.data.users[0].role === undefined, 'Agent /users omits email and role');
  const mgrUsersList = await req('/users', { cookie: mgrCookie });
  check(mgrUsersList.data.users[0].email !== undefined && mgrUsersList.data.users[0].role !== undefined, 'Manager /users includes email and role');

  // 5. Audit redaction and proxy IP handling
  const redacted = redactSensitive({ site_name: 'TG', smtp_password: 'p1', api_key: 'k1', nested: { authToken: 't1' } });
  check(redacted.smtp_password === '[REDACTED]' && redacted.api_key === '[REDACTED]' && redacted.nested.authToken === '[REDACTED]', 'redactSensitive masks sensitive keys');

  await req('/settings', {
    method: 'POST',
    cookie: adminCookie,
    body: { site_name: 'TG', smtp_password: 'super-secret-password', whatsapp_api_key: 'tok_12345' }
  });
  const settingsAudit = db.prepare("SELECT after_json FROM audit_logs WHERE module_key = 'settings' ORDER BY id DESC LIMIT 1").get();
  check(!settingsAudit.after_json.includes('super-secret-password') && !settingsAudit.after_json.includes('tok_12345'), 'Audit log redacted sensitive settings values');
  check(settingsAudit.after_json.includes('[REDACTED]'), 'Audit log contains [REDACTED] placeholder');

  const fakeReq = { headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }, socket: { remoteAddress: '127.0.0.1' } };
  delete process.env.CRM_TRUST_PROXY;
  check(getClientIp(fakeReq) === '127.0.0.1', 'X-Forwarded-For ignored when CRM_TRUST_PROXY is not enabled');
  process.env.CRM_TRUST_PROXY = '1';
  check(getClientIp(fakeReq) === '1.2.3.4', 'X-Forwarded-For trusted when CRM_TRUST_PROXY=1');

  // Audit write failure reports to stderr without throwing
  let stderrCalled = false;
  const origErr = console.error;
  console.error = () => { stderrCalled = true; };
  logAudit({ prepare: () => { throw new Error('disk full'); } }, { actor: { id: 1, name: 'A', role: 'admin' }, action: 'update', moduleKey: 'settings', summary: 'x' });
  console.error = origErr;
  check(stderrCalled, 'logAudit logs DB write failure to stderr');

  console.log(`PHASE A SECURITY REGRESSION SUITE PASSED (${passed} assertions)`);
} finally {
  server.close();
  db.close();
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
  }
}
