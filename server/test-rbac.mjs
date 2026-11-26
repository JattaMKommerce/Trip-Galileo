import assert from 'node:assert/strict';
import fs from 'node:fs';

const TEST_DB = `/tmp/tg-crm-rbac-test-${Date.now()}.sqlite`;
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

try {
  // 1. Migration idempotency & reversible rollback
  const migRows = db.prepare('SELECT id FROM schema_migrations').all();
  assert.equal(migRows.length, 1, 'Expected 1 applied migration');
  const rolledBack = rollbackLastMigration(db);
  assert.equal(rolledBack, '001_phase_a_rbac_and_audit');
  runMigrations(db);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM roles').get().c, 3, 'Expected 3 roles after re-migration');

  // 2. Login as Admin, Manager, Agent
  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'admin@tripgalileo.com', password: 'Admin@123' }
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookie;

  const mgrLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'manager@tripgalileo.com', password: 'Manager@123' }
  });
  assert.equal(mgrLogin.status, 200);
  const mgrCookie = mgrLogin.cookie;

  const agentLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'sales@tripgalileo.com', password: 'Sales@123' }
  });
  assert.equal(agentLogin.status, 200);
  const agentCookie = agentLogin.cookie;

  // 3. Record-level scoping on queries
  const adminQueries = await req('/queries', { cookie: adminCookie });
  assert.equal(adminQueries.status, 200);
  assert.equal(adminQueries.data.queries.length, 4, 'Admin sees all 4 seeded queries');

  const agentQueries = await req('/queries', { cookie: agentCookie });
  assert.equal(agentQueries.status, 200);
  assert.equal(agentQueries.data.queries.length, 3, 'Agent sees only their 3 assigned queries');

  const adminOnlyQuery = adminQueries.data.queries.find((q) => q.assigned_to !== agentLogin.data.user.id);
  assert.ok(adminOnlyQuery, 'Expected a query not assigned to agent');

  const agentGetForbidden = await req(`/queries/${adminOnlyQuery.id}`, { cookie: agentCookie });
  assert.equal(agentGetForbidden.status, 403, 'Agent cannot read another user query');

  const agentPatchForbidden = await req(`/queries/${adminOnlyQuery.id}`, {
    method: 'PATCH',
    cookie: agentCookie,
    body: { status: 'Lost' }
  });
  assert.equal(agentPatchForbidden.status, 403, 'Agent cannot edit another user query');

  // 4. Action-level permissions: Agent cannot assign or delete
  const agentOwnQuery = agentQueries.data.queries[0];
  const agentAssignForbidden = await req(`/queries/${agentOwnQuery.id}`, {
    method: 'PATCH',
    cookie: agentCookie,
    body: { assigned_to: adminLogin.data.user.id }
  });
  assert.equal(agentAssignForbidden.status, 403, 'Agent cannot reassign query without queries:assign');

  const agentDeleteForbidden = await req(`/queries/${agentOwnQuery.id}`, {
    method: 'DELETE',
    cookie: agentCookie
  });
  assert.equal(agentDeleteForbidden.status, 403, 'Agent cannot delete query without queries:delete');

  // 5. Dashboard scoping for Agent (ignores user_id=all)
  const agentDash = await req('/dashboard?user_id=all', { cookie: agentCookie });
  assert.equal(agentDash.status, 200);
  assert.equal(agentDash.data.dashboard.totalQueries, 3, 'Agent dashboard is scoped to 3 queries');

  // 6. Module-level permissions: Agent & Manager restrictions
  assert.equal((await req('/admin/users', { cookie: agentCookie })).status, 403, 'Agent blocked from /admin/users');
  assert.equal((await req('/audit-logs', { cookie: agentCookie })).status, 403, 'Agent blocked from /audit-logs');
  assert.equal((await req('/settings', { cookie: agentCookie })).status, 403, 'Agent blocked from /settings');
  assert.equal((await req('/admin/users', { cookie: mgrCookie })).status, 200, 'Manager can view /admin/users');
  assert.equal((await req('/audit-logs', { cookie: mgrCookie })).status, 200, 'Manager can view /audit-logs');
  assert.equal(
    (await req('/settings', { method: 'POST', cookie: mgrCookie, body: { site_name: 'X' } })).status,
    403,
    'Manager cannot edit settings by default'
  );

  // 7. Configurable role permissions + soft delete
  const grantDelete = await req('/roles/agent/permissions', {
    method: 'PATCH',
    cookie: adminCookie,
    body: { permissions: { queries: { delete: true } } }
  });
  assert.equal(grantDelete.status, 200);

  const agentDeleteAllowed = await req(`/queries/${agentOwnQuery.id}`, {
    method: 'DELETE',
    cookie: agentCookie
  });
  assert.equal(agentDeleteAllowed.status, 200, 'Agent can soft-delete own query after permission grant');

  const afterDeleteList = await req('/queries', { cookie: adminCookie });
  assert.equal(afterDeleteList.data.queries.length, 3, 'Soft-deleted query hidden from active list');

  // 8. Audit logs verification
  const auditRes = await req('/audit-logs', { cookie: adminCookie });
  assert.equal(auditRes.status, 200);
  const actions = new Set(auditRes.data.logs.map((l) => l.action));
  assert.ok(actions.has('login'), 'Audit log recorded login');
  assert.ok(actions.has('permission_change'), 'Audit log recorded permission_change');
  assert.ok(actions.has('delete'), 'Audit log recorded delete');

  console.log('ALL RBAC, SCOPING, MIGRATION & AUDIT TESTS PASSED');
} finally {
  server.close();
  db.close();
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
  }
}
