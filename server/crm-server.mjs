import http from 'node:http';
import crypto from 'node:crypto';
import { db, hashPassword, verifyPassword, generateQueryCode } from './db.mjs';
import { RBAC_MODULES, RBAC_ACTIONS } from './migrations.mjs';
import {
  getRolePermissionsMap,
  hasPermission,
  canAccessQuery,
  canAccessActivity,
  getClientIp,
  logAudit
} from './rbac.mjs';

const PORT = Number(process.env.CRM_SERVER_PORT || 3001);
const COOKIE_NAME = 'tg_crm_session';
const SESSION_DAYS = 7;

const leadRateBuckets = new Map();

function checkLeadRateLimit(ip) {
  const max = Number(process.env.CRM_LEAD_RATE_MAX || 10);
  const windowMs = Number(process.env.CRM_LEAD_RATE_WINDOW_MS || 3600000);
  if (max <= 0) return true;
  const key = ip || 'unknown';
  const now = Date.now();
  const recent = (leadRateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    leadRateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  leadRateBuckets.set(key, recent);
  return true;
}

const ALLOWED_STATUSES = ['New', 'Contacted', 'Quote Sent', 'Negotiation', 'Confirmed', 'On Hold', 'Lost'];
const ALLOWED_PRIORITIES = ['Hot', 'Warm', 'Cold'];

function json(res, code, data, extraHeaders = {}) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getSessionUser(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return null;
  const user =
    db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role
         FROM crm_sessions s
         JOIN crm_users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > datetime('now') AND u.active = 1`
      )
      .get(token) || null;
  if (!user) return null;
  return { ...user, permissions: getRolePermissionsMap(db, user.role) };
}

function requireAuth(req, res) {
  const user = getSessionUser(req);
  if (!user) {
    json(res, 401, { status: 'error', message: 'Authentication required' });
    return null;
  }
  return user;
}

function requirePermission(req, res, moduleKey, actionKey) {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (!hasPermission(user, moduleKey, actionKey)) {
    json(res, 403, {
      status: 'error',
      message: `Permission denied: ${moduleKey}:${actionKey}`
    });
    return null;
  }
  return user;
}

function upsertClientAndCreateQuery(payload, actor = null) {
  const createdByName = actor?.name || 'Website Visitor';
  const createdById = actor?.id ?? null;
  const name = String(payload.name || payload.customer_name || '').trim();
  const mobile = String(payload.mobile || '').replace(/[^0-9+]/g, '').trim();
  if (!name || mobile.replace(/\D/g, '').length < 7) {
    throw Object.assign(new Error('Valid name and mobile number are required'), { statusCode: 422 });
  }

  const email = String(payload.email || '').trim();
  const destination = String(payload.destination || '').trim();
  const packageTitle = String(payload.package_title || payload.packageTitle || '').trim();
  const packageSlug = String(payload.package_slug || payload.packageSlug || '').trim();
  const serviceType = String(payload.service_type || 'Holiday Package').trim();
  const travelDate = String(payload.travel_date || payload.travelDate || '').trim();
  const nights = Math.max(0, Number(payload.nights) || 0);
  const adults = Math.max(1, Number(payload.adults) || 2);
  const children = Math.max(0, Number(payload.children) || 0);
  const budget = Math.max(0, Number(payload.budget || payload.estimatedAmount) || 0);
  const status = ALLOWED_STATUSES.includes(payload.status) ? payload.status : 'New';
  const priority = ALLOWED_PRIORITIES.includes(payload.priority) ? payload.priority : 'Warm';
  const source = String(payload.source || 'website').trim();
  const page = String(payload.page || '').trim();
  const utmJson = payload.utm ? JSON.stringify(payload.utm) : '';
  const followUpAt = String(payload.follow_up_at || '').trim();
  const notes = String(payload.notes || payload.notes_summary || payload.message || '').trim();
  const assignedTo = payload.assigned_to ? Number(payload.assigned_to) : null;
  const digits = mobile.replace(/\D/g, '').slice(-10);

  return db.transaction(() => {
    let client = db.prepare('SELECT id FROM clients WHERE deleted_at IS NULL AND mobile LIKE ? LIMIT 1').get(`%${digits}`);
    if (!client) {
      const c = db
        .prepare('INSERT INTO clients (name, mobile, email, created_by) VALUES (?, ?, ?, ?)')
        .run(name, mobile, email, createdById);
      client = { id: c.lastInsertRowid };
    } else if (actor !== null) {
      db.prepare("UPDATE clients SET name = ?, email = COALESCE(NULLIF(?, ''), email), updated_at = datetime('now') WHERE id = ?").run(
        name,
        email,
        client.id
      );
    }

    const tempCode = `TG-TMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const q = db
      .prepare(
        `INSERT INTO queries (
          query_code, client_id, customer_name, mobile, email, destination, package_title, package_slug, service_type,
          travel_date, nights, adults, children, budget, status, priority, source, page, utm_json,
          assigned_to, follow_up_at, notes_summary, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        tempCode, client.id, name, mobile, email, destination, packageTitle, packageSlug, serviceType,
        travelDate, nights, adults, children, budget, status, priority, source, page, utmJson,
        assignedTo, followUpAt, notes, createdById
      );

    const queryId = Number(q.lastInsertRowid);
    const code = generateQueryCode(queryId);
    db.prepare('UPDATE queries SET query_code = ? WHERE id = ?').run(code, queryId);

    const insTl = db.prepare('INSERT INTO query_timeline (query_id, action_type, description, created_by) VALUES (?, ?, ?, ?)');
    insTl.run(queryId, 'created', `Query ${code} created via ${source}`, createdByName);
    if (notes) insTl.run(queryId, 'note', notes, createdByName);

    return db
      .prepare(`SELECT q.*, u.name AS assigned_name FROM queries q LEFT JOIN crm_users u ON u.id = q.assigned_to WHERE q.id = ?`)
      .get(queryId);
  })();
}

export function createCrmServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
      const p = url.pathname.replace(/^\/api\/local-crm/, '');
      const ip = getClientIp(req);

      /* ── Auth ── */
      if (p === '/auth/login' && req.method === 'POST') {
        const body = await readBody(req);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const user = db.prepare('SELECT * FROM crm_users WHERE LOWER(email) = ? AND active = 1').get(email);
        if (!user || !verifyPassword(password, user.password_hash)) {
          return json(res, 401, { status: 'error', message: 'Invalid email or password' });
        }
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString().replace('T', ' ').slice(0, 19);
        db.prepare('INSERT INTO crm_sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);
        const cookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
        const permissions = getRolePermissionsMap(db, user.role);
        logAudit(db, {
          actor: { id: user.id, name: user.name, role: user.role },
          action: 'login',
          moduleKey: 'auth',
          recordId: user.id,
          summary: `${user.name} (${user.role}) signed in`,
          ip
        });
        return json(
          res,
          200,
          { status: 'success', user: { id: user.id, name: user.name, email: user.email, role: user.role, permissions } },
          { 'Set-Cookie': cookie }
        );
      }

      if (p === '/auth/logout' && req.method === 'POST') {
        const token = parseCookies(req)[COOKIE_NAME];
        if (token) db.prepare('DELETE FROM crm_sessions WHERE token = ?').run(token);
        return json(res, 200, { status: 'success' }, { 'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
      }

      if (p === '/auth/me' && req.method === 'GET') {
        const user = getSessionUser(req);
        return json(res, 200, { status: 'success', authenticated: Boolean(user), user });
      }

      /* ── Public website lead capture ── */
      if (p === '/leads' && req.method === 'POST') {
        if (!checkLeadRateLimit(ip)) {
          return json(res, 429, { status: 'error', message: 'Too many requests. Please try again later.' });
        }
        const body = await readBody(req);
        const created = upsertClientAndCreateQuery(body, null);
        logAudit(db, {
          actor: { id: null, name: 'Website Visitor', role: 'public' },
          action: 'create',
          moduleKey: 'queries',
          recordId: created.id,
          summary: `Website lead ${created.query_code} captured for ${created.customer_name}`,
          after: { query_code: created.query_code, mobile: created.mobile, destination: created.destination },
          ip
        });
        return json(res, 201, {
          status: 'success',
          query: { id: created.id, query_code: created.query_code, status: created.status }
        });
      }

      /* ── Users (for dropdowns) ── */
      if (p === '/users' && req.method === 'GET') {
        const user = requireAuth(req, res);
        if (!user) return;
        const canViewFull = hasPermission(user, 'users', 'view');
        const users = canViewFull
          ? db.prepare('SELECT id, name, email, role FROM crm_users WHERE active = 1 ORDER BY id ASC').all()
          : db.prepare('SELECT id, name FROM crm_users WHERE active = 1 ORDER BY id ASC').all();
        return json(res, 200, { status: 'success', users });
      }

      /* ── Admin: User & Role Management ── */
      if (p === '/admin/users' && req.method === 'GET') {
        if (!requirePermission(req, res, 'users', 'view')) return;
        const users = db
          .prepare('SELECT id, name, email, role, active, created_at, updated_at FROM crm_users ORDER BY id ASC')
          .all();
        return json(res, 200, { status: 'success', users });
      }

      if (p === '/admin/users' && req.method === 'POST') {
        const actor = requirePermission(req, res, 'users', 'create');
        if (!actor) return;
        const b = await readBody(req);
        const name = String(b.name || '').trim();
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        const role = ['admin', 'manager', 'agent'].includes(b.role) ? b.role : 'agent';
        if (!name || !email || password.length < 6) {
          return json(res, 422, { status: 'error', message: 'Name, valid email, and password (min 6 chars) required' });
        }
        const exists = db.prepare('SELECT id FROM crm_users WHERE LOWER(email) = ?').get(email);
        if (exists) return json(res, 409, { status: 'error', message: 'Email already exists' });
        const r = db
          .prepare('INSERT INTO crm_users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)')
          .run(name, email, hashPassword(password), role);
        const created = db
          .prepare('SELECT id, name, email, role, active, created_at FROM crm_users WHERE id = ?')
          .get(r.lastInsertRowid);
        logAudit(db, {
          actor,
          action: 'create',
          moduleKey: 'users',
          recordId: created.id,
          summary: `Created user ${created.name} (${created.role})`,
          after: { name: created.name, email: created.email, role: created.role },
          ip
        });
        return json(res, 201, { status: 'success', user: created });
      }

      const adminUserMatch = p.match(/^\/admin\/users\/(\d+)$/);
      if (adminUserMatch && req.method === 'PATCH') {
        const actor = requirePermission(req, res, 'users', 'edit');
        if (!actor) return;
        const targetId = Number(adminUserMatch[1]);
        const existing = db.prepare('SELECT id, name, email, role, active FROM crm_users WHERE id = ?').get(targetId);
        if (!existing) return json(res, 404, { status: 'error', message: 'User not found' });

        const b = await readBody(req);
        const nextRole = b.role && ['admin', 'manager', 'agent'].includes(b.role) ? b.role : existing.role;
        const nextActive = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;
        const nextName = b.name !== undefined ? String(b.name).trim() || existing.name : existing.name;

        if (targetId === actor.id && nextActive === 0) {
          return json(res, 422, { status: 'error', message: 'Cannot deactivate your own account' });
        }

        db.prepare("UPDATE crm_users SET name = ?, role = ?, active = ?, updated_at = datetime('now') WHERE id = ?")
          .run(nextName, nextRole, nextActive, targetId);
        if (nextActive === 0) {
          db.prepare('DELETE FROM crm_sessions WHERE user_id = ?').run(targetId);
        }
        const updated = db.prepare('SELECT id, name, email, role, active, created_at, updated_at FROM crm_users WHERE id = ?').get(targetId);
        logAudit(db, {
          actor,
          action: 'update',
          moduleKey: 'users',
          recordId: targetId,
          summary: `Updated user ${updated.name} (role: ${updated.role}, active: ${updated.active})`,
          before: existing,
          after: { name: updated.name, role: updated.role, active: updated.active },
          ip
        });
        return json(res, 200, { status: 'success', user: updated });
      }

      /* ── Roles & Permission Matrix ── */
      if (p === '/roles' && req.method === 'GET') {
        if (!requirePermission(req, res, 'users', 'view')) return;
        const roles = db.prepare('SELECT * FROM roles WHERE status = 1 ORDER BY id ASC').all();
        const enriched = roles.map((r) => ({
          ...r,
          permissions: getRolePermissionsMap(db, r.role_key)
        }));
        return json(res, 200, { status: 'success', roles: enriched, modules: RBAC_MODULES, actions: RBAC_ACTIONS });
      }

      const rolePermMatch = p.match(/^\/roles\/([a-z_]+)\/permissions$/);
      if (rolePermMatch && req.method === 'PATCH') {
        const actor = requirePermission(req, res, 'users', 'edit');
        if (!actor) return;
        const roleKey = rolePermMatch[1];
        if (roleKey === 'admin') {
          return json(res, 422, { status: 'error', message: 'Administrator role always retains full permissions' });
        }
        const role = db.prepare('SELECT * FROM roles WHERE role_key = ?').get(roleKey);
        if (!role) return json(res, 404, { status: 'error', message: 'Role not found' });

        const body = await readBody(req);
        const matrix = body.permissions || {};
        const before = getRolePermissionsMap(db, roleKey);
        const upsert = db.prepare(
          `INSERT INTO role_permissions (role_key, module_key, action_key, allowed)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(role_key, module_key, action_key) DO UPDATE SET allowed = excluded.allowed`
        );
        db.transaction(() => {
          for (const mod of RBAC_MODULES) {
            if (!matrix[mod.key]) continue;
            for (const act of RBAC_ACTIONS) {
              if (matrix[mod.key][act] === undefined) continue;
              upsert.run(roleKey, mod.key, act, matrix[mod.key][act] ? 1 : 0);
            }
          }
        })();
        const after = getRolePermissionsMap(db, roleKey);
        logAudit(db, {
          actor,
          action: 'permission_change',
          moduleKey: 'users',
          recordId: role.id,
          summary: `Updated permissions for role '${roleKey}'`,
          before,
          after,
          ip
        });
        return json(res, 200, { status: 'success', role_key: roleKey, permissions: after });
      }

      /* ── Audit Logs ── */
      if (p === '/audit-logs' && req.method === 'GET') {
        if (!requirePermission(req, res, 'audit', 'view')) return;
        const moduleKey = String(url.searchParams.get('module_key') || '').trim();
        const action = String(url.searchParams.get('action') || '').trim();
        const search = String(url.searchParams.get('q') || '').trim();

        const clauses = [];
        const params = [];
        if (moduleKey && moduleKey !== 'all') { clauses.push('module_key = ?'); params.push(moduleKey); }
        if (action && action !== 'all') { clauses.push('action = ?'); params.push(action); }
        if (search) {
          clauses.push('(summary LIKE ? OR actor_name LIKE ?)');
          params.push(`%${search}%`, `%${search}%`);
        }
        const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
        const logs = db
          .prepare(`SELECT * FROM audit_logs ${where} ORDER BY id DESC LIMIT 200`)
          .all(...params);
        return json(res, 200, { status: 'success', logs });
      }

      /* ── Global Search (Ctrl+K) ── */
      if (p === '/search' && req.method === 'GET') {
        const user = requireAuth(req, res);
        if (!user) return;
        const q = String(url.searchParams.get('q') || '').trim();
        if (!q) return json(res, 200, { status: 'success', results: [] });
        const like = `%${q}%`;
        const results = [];

        if (hasPermission(user, 'queries', 'view')) {
          const canAll = hasPermission(user, 'queries', 'view_all');
          const scopeSql = canAll ? '' : 'AND (assigned_to = ? OR (assigned_to IS NULL AND created_by = ?))';
          const scopeParams = canAll ? [] : [user.id, user.id];
          results.push(
            ...db
              .prepare(
                `SELECT id, query_code AS code, customer_name AS title, destination AS sub, 'queries' AS module
                 FROM queries WHERE deleted_at IS NULL ${scopeSql}
                 AND (query_code LIKE ? OR customer_name LIKE ? OR mobile LIKE ? OR destination LIKE ?) LIMIT 5`
              )
              .all(...scopeParams, like, like, like, like)
          );
        }

        if (hasPermission(user, 'clients', 'view')) {
          const canAll = hasPermission(user, 'clients', 'view_all');
          const scopeSql = canAll
            ? ''
            : 'AND (created_by = ? OR EXISTS (SELECT 1 FROM queries qr WHERE qr.client_id = clients.id AND qr.deleted_at IS NULL AND qr.assigned_to = ?))';
          const scopeParams = canAll ? [] : [user.id, user.id];
          results.push(
            ...db
              .prepare(
                `SELECT id, mobile AS code, name AS title, email AS sub, 'clients' AS module
                 FROM clients WHERE deleted_at IS NULL ${scopeSql}
                 AND (name LIKE ? OR mobile LIKE ? OR email LIKE ?) LIMIT 5`
              )
              .all(...scopeParams, like, like, like)
          );
        }

        if (hasPermission(user, 'itineraries', 'view')) {
          results.push(
            ...db
              .prepare("SELECT id, package_type AS code, title, destination AS sub, 'itineraries' AS module FROM itineraries WHERE title LIKE ? OR destination LIKE ? LIMIT 5")
              .all(like, like)
          );
        }

        if (hasPermission(user, 'bookings', 'view')) {
          results.push(
            ...db
              .prepare("SELECT id, booking_code AS code, client_name AS title, destination AS sub, 'bookings' AS module FROM bookings WHERE booking_code LIKE ? OR client_name LIKE ? OR destination LIKE ? LIMIT 5")
              .all(like, like, like)
          );
        }

        return json(res, 200, { status: 'success', results });
      }

      /* ── Organization Dashboard ── */
      if (p === '/dashboard' && req.method === 'GET') {
        const user = requirePermission(req, res, 'dashboard', 'view');
        if (!user) return;
        const canSeeAll = hasPermission(user, 'queries', 'view_all');
        const requestedUserId = url.searchParams.get('user_id');
        const effectiveUserId = canSeeAll ? requestedUserId : String(user.id);

        const clauses = ['deleted_at IS NULL'];
        const userParams = [];
        if (effectiveUserId && effectiveUserId !== 'all') {
          clauses.push('assigned_to = ?');
          userParams.push(Number(effectiveUserId));
        }
        const userFilter = `WHERE ${clauses.join(' AND ')}`;

        const totalQueries = db.prepare(`SELECT COUNT(*) AS c FROM queries ${userFilter}`).get(...userParams).c;
        const pipeline = db.prepare(`SELECT status, COUNT(*) AS count, COALESCE(SUM(budget), 0) AS value FROM queries ${userFilter} GROUP BY status`).all(...userParams);
        const serviceMix = db.prepare(`SELECT COALESCE(NULLIF(service_type, ''), 'Holiday Package') AS service, COUNT(*) AS count FROM queries ${userFilter} GROUP BY service`).all(...userParams);

        const canViewBookings = hasPermission(user, 'bookings', 'view');
        const canViewPayments = hasPermission(user, 'payments', 'view');

        const bookingTotals = canViewBookings
          ? db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS value, COALESCE(SUM(paid_amount), 0) AS paid, COALESCE(SUM(supplier_cost - supplier_paid), 0) AS supplier_due FROM bookings').get()
          : { count: 0, value: 0, paid: 0, supplier_due: 0 };
        const today = new Date().toISOString().slice(0, 10);
        const upcomingTours = canViewBookings
          ? db.prepare('SELECT * FROM bookings WHERE travel_start >= ? ORDER BY travel_start ASC LIMIT 5').all(today)
          : [];

        const followupScope = canSeeAll ? '' : 'AND (q.assigned_to = ? OR (q.assigned_to IS NULL AND q.created_by = ?))';
        const followupParams = canSeeAll ? [today] : [today, user.id, user.id];
        const todaysFollowups = db
          .prepare(`SELECT q.id, q.query_code, q.customer_name, q.destination, q.follow_up_at, q.status FROM queries q WHERE q.deleted_at IS NULL AND q.follow_up_at != '' AND substr(q.follow_up_at, 1, 10) <= ? AND q.status NOT IN ('Confirmed', 'Lost') ${followupScope} ORDER BY q.follow_up_at ASC LIMIT 6`)
          .all(...followupParams);

        const collectionReceived = canViewPayments
          ? db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE party_type = 'Client' AND status = 'Paid'").get().total
          : 0;
        const pendingSupplierPayments = canViewPayments
          ? db.prepare("SELECT * FROM payments WHERE party_type = 'Supplier' AND status != 'Paid' ORDER BY due_date ASC LIMIT 5").all()
          : [];
        const pendingSupplierTotal = canViewPayments
          ? db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE party_type = 'Supplier' AND status != 'Paid'").get().total
          : 0;
        const invoiceStatus = canViewPayments
          ? db.prepare("SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount FROM payments WHERE party_type = 'Client' GROUP BY status").all()
          : [];

        const monthlyTrend = db
          .prepare(
            `SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS total,
             SUM(CASE WHEN status = 'Confirmed' THEN 1 ELSE 0 END) AS won
             FROM queries ${userFilter} GROUP BY month ORDER BY month DESC LIMIT 6`
          )
          .all(...userParams)
          .reverse();

        return json(res, 200, {
          status: 'success',
          dashboard: {
            totalQueries,
            confirmedBookings: bookingTotals.count,
            confirmedValue: bookingTotals.value,
            upcomingDeparturesCount: upcomingTours.length,
            collectionReceived,
            pendingSupplierTotal,
            todaysFollowups,
            pipeline,
            serviceMix,
            pendingSupplierPayments,
            upcomingTours,
            invoiceStatus,
            monthlyTrend
          }
        });
      }

      /* ── Clients ── */
      if (p === '/clients' && req.method === 'GET') {
        const user = requirePermission(req, res, 'clients', 'view');
        if (!user) return;
        const q = String(url.searchParams.get('q') || '').trim();
        const canAll = hasPermission(user, 'clients', 'view_all');
        const clauses = ['c.deleted_at IS NULL'];
        const params = [];
        if (!canAll) {
          clauses.push('(c.created_by = ? OR EXISTS (SELECT 1 FROM queries qr2 WHERE qr2.client_id = c.id AND qr2.deleted_at IS NULL AND qr2.assigned_to = ?))');
          params.push(user.id, user.id);
        }
        if (q) {
          clauses.push('(c.name LIKE ? OR c.mobile LIKE ? OR c.email LIKE ?)');
          params.push(`%${q}%`, `%${q}%`, `%${q}%`);
        }
        const where = `WHERE ${clauses.join(' AND ')}`;
        const clients = db
          .prepare(
            `SELECT c.*, COUNT(qr.id) AS query_count, COALESCE(SUM(qr.budget), 0) AS total_budget
             FROM clients c LEFT JOIN queries qr ON qr.client_id = c.id AND qr.deleted_at IS NULL
             ${where} GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 200`
          )
          .all(...params);
        return json(res, 200, { status: 'success', clients });
      }

      if (p === '/clients' && req.method === 'POST') {
        const user = requirePermission(req, res, 'clients', 'create');
        if (!user) return;
        const b = await readBody(req);
        if (!b.name || !b.mobile) return json(res, 422, { status: 'error', message: 'Name and mobile required' });
        const r = db
          .prepare('INSERT INTO clients (name, mobile, email, city, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)')
          .run(b.name, b.mobile, b.email || '', b.city || '', b.notes || '', user.id);
        const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, {
          actor: user,
          action: 'create',
          moduleKey: 'clients',
          recordId: client.id,
          summary: `Created client ${client.name} (${client.mobile})`,
          after: { name: client.name, mobile: client.mobile },
          ip
        });
        return json(res, 201, { status: 'success', client });
      }

      /* ── Companies ── */
      if (p === '/companies' && req.method === 'GET') {
        if (!requirePermission(req, res, 'companies', 'view')) return;
        return json(res, 200, { status: 'success', companies: db.prepare('SELECT * FROM companies ORDER BY id DESC').all() });
      }
      if (p === '/companies' && req.method === 'POST') {
        const user = requirePermission(req, res, 'companies', 'create');
        if (!user) return;
        const b = await readBody(req);
        if (!b.name) return json(res, 422, { status: 'error', message: 'Company name required' });
        const r = db.prepare('INSERT INTO companies (name, industry, gst_number, contact_person, phone, email, city) VALUES (?, ?, ?, ?, ?, ?, ?)').run(b.name, b.industry || 'Corporate', b.gst_number || '', b.contact_person || '', b.phone || '', b.email || '', b.city || '');
        const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'companies', recordId: company.id, summary: `Created company ${company.name}`, after: company, ip });
        return json(res, 201, { status: 'success', company });
      }

      /* ── Queries ── */
      if (p === '/queries' && req.method === 'GET') {
        const user = requirePermission(req, res, 'queries', 'view');
        if (!user) return;
        const canAll = hasPermission(user, 'queries', 'view_all');
        const search = String(url.searchParams.get('q') || '').trim();
        const status = String(url.searchParams.get('status') || '').trim();
        const priority = String(url.searchParams.get('priority') || '').trim();
        const assignedTo = String(url.searchParams.get('assigned_to') || '').trim();
        const followup = String(url.searchParams.get('followup') || '').trim();

        const clauses = ['q.deleted_at IS NULL'];
        const params = [];
        if (!canAll) {
          clauses.push('(q.assigned_to = ? OR (q.assigned_to IS NULL AND q.created_by = ?))');
          params.push(user.id, user.id);
        }
        if (search) {
          clauses.push('(q.query_code LIKE ? OR q.customer_name LIKE ? OR q.mobile LIKE ? OR q.destination LIKE ? OR q.package_title LIKE ?)');
          params.push(...Array(5).fill(`%${search}%`));
        }
        if (status && status !== 'All') { clauses.push('q.status = ?'); params.push(status); }
        if (priority && priority !== 'All') { clauses.push('q.priority = ?'); params.push(priority); }
        if (canAll && assignedTo && assignedTo !== 'All') {
          if (assignedTo === 'unassigned') clauses.push('q.assigned_to IS NULL');
          else { clauses.push('q.assigned_to = ?'); params.push(Number(assignedTo)); }
        }
        const today = new Date().toISOString().slice(0, 10);
        if (followup === 'today') {
          clauses.push("q.follow_up_at != '' AND substr(q.follow_up_at, 1, 10) <= ? AND q.status NOT IN ('Confirmed', 'Lost')");
          params.push(today);
        }

        const where = `WHERE ${clauses.join(' AND ')}`;
        const queries = db
          .prepare(`SELECT q.*, u.name AS assigned_name FROM queries q LEFT JOIN crm_users u ON u.id = q.assigned_to ${where} ORDER BY q.created_at DESC, q.id DESC LIMIT 300`)
          .all(...params);

        const statsScope = canAll ? 'WHERE deleted_at IS NULL' : 'WHERE deleted_at IS NULL AND (assigned_to = ? OR (assigned_to IS NULL AND created_by = ?))';
        const statsParams = canAll ? [] : [user.id, user.id];
        const byStatus = db.prepare(`SELECT status, COUNT(*) AS count, COALESCE(SUM(budget), 0) AS value FROM queries ${statsScope} GROUP BY status`).all(...statsParams);
        const followupsDue = db.prepare(`SELECT COUNT(*) AS c FROM queries ${statsScope} AND follow_up_at != '' AND substr(follow_up_at, 1, 10) <= ? AND status NOT IN ('Confirmed', 'Lost')`).get(...statsParams, today).c;

        return json(res, 200, { status: 'success', queries, stats: { byStatus, followupsDue } });
      }

      if (p === '/queries' && req.method === 'POST') {
        const user = requirePermission(req, res, 'queries', 'create');
        if (!user) return;
        const body = await readBody(req);
        const canAssign = hasPermission(user, 'queries', 'assign');
        const payload = {
          ...body,
          source: body.source || 'manual',
          assigned_to: canAssign ? (body.assigned_to ?? null) : user.id
        };
        const created = upsertClientAndCreateQuery(payload, user);
        logAudit(db, {
          actor: user,
          action: 'create',
          moduleKey: 'queries',
          recordId: created.id,
          summary: `Created query ${created.query_code} for ${created.customer_name}`,
          after: { query_code: created.query_code, status: created.status, assigned_to: created.assigned_to },
          ip
        });
        return json(res, 201, { status: 'success', query: created });
      }

      const idMatch = p.match(/^\/queries\/(\d+)$/);
      if (idMatch && req.method === 'GET') {
        const user = requirePermission(req, res, 'queries', 'view');
        if (!user) return;
        const id = Number(idMatch[1]);
        const query = db.prepare('SELECT q.*, u.name AS assigned_name FROM queries q LEFT JOIN crm_users u ON u.id = q.assigned_to WHERE q.id = ? AND q.deleted_at IS NULL').get(id);
        if (!query) return json(res, 404, { status: 'error', message: 'Query not found' });
        if (!canAccessQuery(user, query)) return json(res, 403, { status: 'error', message: 'Access denied to this query' });
        const timeline = db.prepare('SELECT * FROM query_timeline WHERE query_id = ? ORDER BY created_at DESC, id DESC').all(id);
        return json(res, 200, { status: 'success', query, timeline });
      }

      if (idMatch && req.method === 'PATCH') {
        const user = requirePermission(req, res, 'queries', 'edit');
        if (!user) return;
        const id = Number(idMatch[1]);
        const existing = db.prepare('SELECT * FROM queries WHERE id = ? AND deleted_at IS NULL').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Query not found' });
        if (!canAccessQuery(user, existing)) return json(res, 403, { status: 'error', message: 'Access denied to this query' });

        const body = await readBody(req);
        if (body.assigned_to !== undefined) {
          const nextAssigned = body.assigned_to === '' || body.assigned_to === null ? null : Number(body.assigned_to);
          if (String(existing.assigned_to ?? '') !== String(nextAssigned ?? '') && !hasPermission(user, 'queries', 'assign')) {
            return json(res, 403, { status: 'error', message: 'Permission denied: queries:assign' });
          }
        }

        const editable = ['customer_name', 'mobile', 'email', 'destination', 'package_title', 'service_type', 'travel_date', 'nights', 'adults', 'children', 'budget', 'status', 'priority', 'assigned_to', 'follow_up_at', 'notes_summary'];
        const sets = [];
        const vals = [];
        const logs = [];
        const beforeDiff = {};
        const afterDiff = {};

        for (const field of editable) {
          if (body[field] === undefined) continue;
          let nextVal = body[field];
          if (field === 'status' && !ALLOWED_STATUSES.includes(nextVal)) continue;
          if (field === 'priority' && !ALLOWED_PRIORITIES.includes(nextVal)) continue;
          if (field === 'assigned_to') nextVal = nextVal === '' || nextVal === null ? null : Number(nextVal);
          if (['nights', 'adults', 'children', 'budget'].includes(field)) nextVal = Number(nextVal) || 0;

          if (String(existing[field] ?? '') !== String(nextVal ?? '')) {
            sets.push(`${field} = ?`);
            vals.push(nextVal);
            beforeDiff[field] = existing[field];
            afterDiff[field] = nextVal;
            if (field === 'status') logs.push(['status', `Stage changed: ${existing.status} → ${nextVal}`]);
            else if (field === 'priority') logs.push(['priority', `Priority changed: ${existing.priority} → ${nextVal}`]);
            else if (field === 'follow_up_at') logs.push(['followup', nextVal ? `Follow-up scheduled for ${nextVal.replace('T', ' ')}` : 'Follow-up cleared']);
            else if (field === 'assigned_to') {
              const agent = nextVal ? db.prepare('SELECT name FROM crm_users WHERE id = ?').get(nextVal) : null;
              logs.push(['assign', agent ? `Assigned to ${agent.name}` : 'Unassigned']);
            }
          }
        }

        if (sets.length > 0) {
          sets.push("updated_at = datetime('now')");
          vals.push(id);
          db.transaction(() => {
            db.prepare(`UPDATE queries SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
            const insTl = db.prepare('INSERT INTO query_timeline (query_id, action_type, description, created_by) VALUES (?, ?, ?, ?)');
            for (const [type, desc] of logs) insTl.run(id, type, desc, user.name);
          })();
          const action = afterDiff.assigned_to !== undefined ? 'assign' : afterDiff.status !== undefined ? 'status_change' : 'update';
          logAudit(db, {
            actor: user,
            action,
            moduleKey: 'queries',
            recordId: id,
            summary: logs.map((l) => l[1]).join('; ') || `Updated query ${existing.query_code}`,
            before: beforeDiff,
            after: afterDiff,
            ip
          });
        }

        const updated = db.prepare('SELECT q.*, u.name AS assigned_name FROM queries q LEFT JOIN crm_users u ON u.id = q.assigned_to WHERE q.id = ?').get(id);
        const timeline = db.prepare('SELECT * FROM query_timeline WHERE query_id = ? ORDER BY created_at DESC, id DESC').all(id);
        return json(res, 200, { status: 'success', query: updated, timeline });
      }

      if (idMatch && req.method === 'DELETE') {
        const user = requirePermission(req, res, 'queries', 'delete');
        if (!user) return;
        const id = Number(idMatch[1]);
        const existing = db.prepare('SELECT * FROM queries WHERE id = ? AND deleted_at IS NULL').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Query not found' });
        if (!canAccessQuery(user, existing)) return json(res, 403, { status: 'error', message: 'Access denied to this query' });

        db.prepare("UPDATE queries SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
        logAudit(db, {
          actor: user,
          action: 'delete',
          moduleKey: 'queries',
          recordId: id,
          summary: `Soft-deleted query ${existing.query_code} (${existing.customer_name})`,
          before: { query_code: existing.query_code, status: existing.status },
          ip
        });
        return json(res, 200, { status: 'success' });
      }

      const notesMatch = p.match(/^\/queries\/(\d+)\/notes$/);
      if (notesMatch && req.method === 'POST') {
        const user = requirePermission(req, res, 'queries', 'edit');
        if (!user) return;
        const id = Number(notesMatch[1]);
        const existing = db.prepare('SELECT * FROM queries WHERE id = ? AND deleted_at IS NULL').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Query not found' });
        if (!canAccessQuery(user, existing)) return json(res, 403, { status: 'error', message: 'Access denied to this query' });

        const body = await readBody(req);
        const description = String(body.description || '').trim();
        const actionType = ['note', 'call', 'whatsapp', 'email', 'followup'].includes(body.action_type) ? body.action_type : 'note';
        if (!description) return json(res, 422, { status: 'error', message: 'Note cannot be empty' });

        db.transaction(() => {
          db.prepare('INSERT INTO query_timeline (query_id, action_type, description, created_by) VALUES (?, ?, ?, ?)').run(id, actionType, description, user.name);
          db.prepare("UPDATE queries SET notes_summary = ?, updated_at = datetime('now') WHERE id = ?").run(description, id);
        })();
        logAudit(db, {
          actor: user,
          action: 'update',
          moduleKey: 'queries',
          recordId: id,
          summary: `Logged ${actionType} on ${existing.query_code}`,
          after: { action_type: actionType, description },
          ip
        });
        return json(res, 201, { status: 'success', timeline: db.prepare('SELECT * FROM query_timeline WHERE query_id = ? ORDER BY created_at DESC, id DESC').all(id) });
      }

      /* ── Itineraries ── */
      if (p === '/itineraries' && req.method === 'GET') {
        if (!requirePermission(req, res, 'itineraries', 'view')) return;
        return json(res, 200, { status: 'success', itineraries: db.prepare('SELECT * FROM itineraries ORDER BY id DESC').all() });
      }
      if (p === '/itineraries' && req.method === 'POST') {
        const user = requirePermission(req, res, 'itineraries', 'create');
        if (!user) return;
        const b = await readBody(req);
        const r = db.prepare('INSERT INTO itineraries (title, destination, package_type, nights, days, price, website_show, overview) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(b.title || 'New Package', b.destination || '', b.package_type || 'FIT', Number(b.nights) || 4, Number(b.days) || 5, Number(b.price) || 0, b.website_show ? 1 : 0, b.overview || '');
        const it = db.prepare('SELECT * FROM itineraries WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'itineraries', recordId: it.id, summary: `Created itinerary ${it.title}`, after: it, ip });
        return json(res, 201, { status: 'success', itinerary: it });
      }
      const itMatch = p.match(/^\/itineraries\/(\d+)$/);
      if (itMatch && req.method === 'PATCH') {
        const user = requirePermission(req, res, 'itineraries', 'edit');
        if (!user) return;
        const b = await readBody(req);
        const id = Number(itMatch[1]);
        const existing = db.prepare('SELECT * FROM itineraries WHERE id = ?').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Itinerary not found' });
        if (b.website_show !== undefined) {
          db.prepare("UPDATE itineraries SET website_show = ?, updated_at = datetime('now') WHERE id = ?").run(b.website_show ? 1 : 0, id);
          logAudit(db, { actor: user, action: 'update', moduleKey: 'itineraries', recordId: id, summary: `Toggled website visibility for ${existing.title} -> ${b.website_show ? 'Live' : 'Hidden'}`, before: { website_show: existing.website_show }, after: { website_show: b.website_show ? 1 : 0 }, ip });
        }
        return json(res, 200, { status: 'success', itinerary: db.prepare('SELECT * FROM itineraries WHERE id = ?').get(id) });
      }

      /* ── Bookings ── */
      if (p === '/bookings' && req.method === 'GET') {
        if (!requirePermission(req, res, 'bookings', 'view')) return;
        return json(res, 200, { status: 'success', bookings: db.prepare('SELECT * FROM bookings ORDER BY id DESC').all() });
      }
      if (p === '/bookings' && req.method === 'POST') {
        const user = requirePermission(req, res, 'bookings', 'create');
        if (!user) return;
        const b = await readBody(req);
        const code = `BK-${new Date().getFullYear().toString().slice(-2)}${Math.floor(100 + Math.random() * 900)}`;
        const r = db.prepare('INSERT INTO bookings (booking_code, client_name, mobile, destination, package_title, travel_start, travel_end, pax_summary, total_amount, paid_amount, supplier_cost, supplier_paid, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(code, b.client_name || '', b.mobile || '', b.destination || '', b.package_title || '', b.travel_start || '', b.travel_end || '', b.pax_summary || '2 Adults', Number(b.total_amount) || 0, Number(b.paid_amount) || 0, Number(b.supplier_cost) || 0, Number(b.supplier_paid) || 0, b.status || 'Confirmed');
        const bk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'bookings', recordId: bk.id, summary: `Created booking ${bk.booking_code} for ${bk.client_name}`, after: bk, ip });
        return json(res, 201, { status: 'success', booking: bk });
      }

      /* ── Payments & Invoices ── */
      if (p === '/payments' && req.method === 'GET') {
        if (!requirePermission(req, res, 'payments', 'view')) return;
        return json(res, 200, { status: 'success', payments: db.prepare('SELECT * FROM payments ORDER BY id DESC').all() });
      }
      if (p === '/payments' && req.method === 'POST') {
        const user = requirePermission(req, res, 'payments', 'create');
        if (!user) return;
        const b = await readBody(req);
        const inv = `${b.party_type === 'Supplier' ? 'SUP' : 'INV'}-${Math.floor(1000 + Math.random() * 9000)}`;
        const r = db.prepare('INSERT INTO payments (invoice_no, party_type, party_name, amount, payment_mode, status, due_date, paid_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(inv, b.party_type || 'Client', b.party_name || '', Number(b.amount) || 0, b.payment_mode || 'UPI', b.status || 'Paid', b.due_date || '', b.status === 'Paid' ? new Date().toISOString().slice(0, 10) : '', b.notes || '');
        const pay = db.prepare('SELECT * FROM payments WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'payments', recordId: pay.id, summary: `Created ${pay.party_type} payment ${pay.invoice_no} (${pay.amount})`, after: pay, ip });
        return json(res, 201, { status: 'success', payment: pay });
      }
      const payMatch = p.match(/^\/payments\/(\d+)$/);
      if (payMatch && req.method === 'PATCH') {
        const user = requirePermission(req, res, 'payments', 'edit');
        if (!user) return;
        const id = Number(payMatch[1]);
        const existing = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Payment not found' });
        const b = await readBody(req);
        const nextStatus = b.status || 'Paid';
        db.prepare('UPDATE payments SET status = ?, paid_at = ? WHERE id = ?').run(nextStatus, nextStatus === 'Paid' ? new Date().toISOString().slice(0, 10) : '', id);
        logAudit(db, { actor: user, action: 'update', moduleKey: 'payments', recordId: id, summary: `Updated payment ${existing.invoice_no} status -> ${nextStatus}`, before: { status: existing.status }, after: { status: nextStatus }, ip });
        return json(res, 200, { status: 'success' });
      }

      /* ── Activities ── */
      if (p === '/activities' && req.method === 'GET') {
        const user = requirePermission(req, res, 'activities', 'view');
        if (!user) return;
        const canAll = hasPermission(user, 'activities', 'view_all');
        const scope = canAll ? 'WHERE a.deleted_at IS NULL' : 'WHERE a.deleted_at IS NULL AND (a.assigned_to = ? OR (a.assigned_to IS NULL AND a.created_by = ?))';
        const params = canAll ? [] : [user.id, user.id];
        return json(res, 200, { status: 'success', activities: db.prepare(`SELECT a.*, u.name AS assigned_name FROM activities a LEFT JOIN crm_users u ON u.id = a.assigned_to ${scope} ORDER BY a.due_at ASC`).all(...params) });
      }
      if (p === '/activities' && req.method === 'POST') {
        const user = requirePermission(req, res, 'activities', 'create');
        if (!user) return;
        const b = await readBody(req);
        const r = db.prepare('INSERT INTO activities (title, activity_type, due_at, assigned_to, status, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)').run(b.title || 'Follow-up', b.activity_type || 'Call', b.due_at || new Date().toISOString().slice(0, 16), user.id, 'Pending', b.notes || '', user.id);
        const act = db.prepare('SELECT * FROM activities WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'activities', recordId: act.id, summary: `Created activity: ${act.title}`, after: act, ip });
        return json(res, 201, { status: 'success', activity: act });
      }
      const actMatch = p.match(/^\/activities\/(\d+)$/);
      if (actMatch && req.method === 'PATCH') {
        const user = requirePermission(req, res, 'activities', 'edit');
        if (!user) return;
        const id = Number(actMatch[1]);
        const existing = db.prepare('SELECT * FROM activities WHERE id = ? AND deleted_at IS NULL').get(id);
        if (!existing) return json(res, 404, { status: 'error', message: 'Activity not found' });
        if (!canAccessActivity(user, existing)) return json(res, 403, { status: 'error', message: 'Access denied to this activity' });
        const b = await readBody(req);
        const nextStatus = b.status || 'Completed';
        db.prepare('UPDATE activities SET status = ? WHERE id = ?').run(nextStatus, id);
        logAudit(db, { actor: user, action: 'update', moduleKey: 'activities', recordId: id, summary: `Marked activity '${existing.title}' as ${nextStatus}`, before: { status: existing.status }, after: { status: nextStatus }, ip });
        return json(res, 200, { status: 'success' });
      }

      /* ── Travel Masters ── */
      if (p === '/masters' && req.method === 'GET') {
        if (!requirePermission(req, res, 'masters', 'view')) return;
        return json(res, 200, { status: 'success', masters: db.prepare('SELECT * FROM travel_masters ORDER BY category, name').all() });
      }
      if (p === '/masters' && req.method === 'POST') {
        const user = requirePermission(req, res, 'masters', 'create');
        if (!user) return;
        const b = await readBody(req);
        const r = db.prepare('INSERT INTO travel_masters (category, name, destination, supplier_name, rate, unit) VALUES (?, ?, ?, ?, ?, ?)').run(b.category || 'Hotel', b.name || '', b.destination || '', b.supplier_name || '', Number(b.rate) || 0, b.unit || 'Per Night');
        const m = db.prepare('SELECT * FROM travel_masters WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'masters', recordId: m.id, summary: `Added master ${m.category}: ${m.name}`, after: m, ip });
        return json(res, 201, { status: 'success', master: m });
      }

      /* ── WhatsApp & Mail Logs ── */
      if (p === '/comms' && req.method === 'GET') {
        const channel = url.searchParams.get('channel');
        const mod = channel === 'email' ? 'mail' : 'whatsapp';
        if (!requirePermission(req, res, mod, 'view')) return;
        const rows = channel
          ? db.prepare('SELECT * FROM comm_logs WHERE channel = ? ORDER BY id DESC LIMIT 100').all(channel)
          : db.prepare('SELECT * FROM comm_logs ORDER BY id DESC LIMIT 100').all();
        return json(res, 200, { status: 'success', logs: rows });
      }
      if (p === '/comms' && req.method === 'POST') {
        const b = await readBody(req);
        const mod = b.channel === 'email' ? 'mail' : 'whatsapp';
        const user = requirePermission(req, res, mod, 'create');
        if (!user) return;
        const r = db.prepare('INSERT INTO comm_logs (channel, recipient, subject, message, sent_by) VALUES (?, ?, ?, ?, ?)').run(b.channel || 'whatsapp', b.recipient || '', b.subject || '', b.message || '', user.name);
        const log = db.prepare('SELECT * FROM comm_logs WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: mod, recordId: log.id, summary: `Logged ${mod} message to ${log.recipient}`, ip });
        return json(res, 201, { status: 'success', log });
      }

      /* ── Attendance ── */
      if (p === '/attendance' && req.method === 'GET') {
        const user = requirePermission(req, res, 'attendance', 'view');
        if (!user) return;
        const today = new Date().toISOString().slice(0, 10);
        const activeShift = db.prepare("SELECT * FROM attendance_logs WHERE user_id = ? AND work_date = ? AND check_out = '' ORDER BY id DESC LIMIT 1").get(user.id, today);
        const canAll = hasPermission(user, 'attendance', 'view_all');
        const logs = canAll
          ? db.prepare('SELECT a.*, u.name AS user_name FROM attendance_logs a JOIN crm_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 50').all()
          : db.prepare('SELECT a.*, u.name AS user_name FROM attendance_logs a JOIN crm_users u ON u.id = a.user_id WHERE a.user_id = ? ORDER BY a.id DESC LIMIT 50').all(user.id);
        return json(res, 200, { status: 'success', activeShift, logs });
      }
      if (p === '/attendance/toggle' && req.method === 'POST') {
        const user = requirePermission(req, res, 'attendance', 'create');
        if (!user) return;
        const today = new Date().toISOString().slice(0, 10);
        const nowIso = new Date().toISOString();
        const open = db.prepare("SELECT * FROM attendance_logs WHERE user_id = ? AND work_date = ? AND check_out = '' ORDER BY id DESC LIMIT 1").get(user.id, today);
        if (open) {
          const mins = Math.max(1, Math.round((Date.now() - new Date(open.check_in).getTime()) / 60000));
          db.prepare("UPDATE attendance_logs SET check_out = ?, duration_minutes = ?, status = 'Checked Out' WHERE id = ?").run(nowIso, mins, open.id);
          return json(res, 200, { status: 'success', checkedIn: false });
        }
        db.prepare('INSERT INTO attendance_logs (user_id, work_date, check_in) VALUES (?, ?, ?)').run(user.id, today, nowIso);
        return json(res, 201, { status: 'success', checkedIn: true });
      }

      /* ── Marketing ── */
      if (p === '/marketing' && req.method === 'GET') {
        if (!requirePermission(req, res, 'marketing', 'view')) return;
        return json(res, 200, { status: 'success', campaigns: db.prepare('SELECT * FROM marketing_campaigns ORDER BY id DESC').all() });
      }
      if (p === '/marketing' && req.method === 'POST') {
        const user = requirePermission(req, res, 'marketing', 'create');
        if (!user) return;
        const b = await readBody(req);
        const r = db.prepare('INSERT INTO marketing_campaigns (name, channel, utm_campaign, budget) VALUES (?, ?, ?, ?)').run(b.name || '', b.channel || 'Meta Ads', b.utm_campaign || '', Number(b.budget) || 0);
        const c = db.prepare('SELECT * FROM marketing_campaigns WHERE id = ?').get(r.lastInsertRowid);
        logAudit(db, { actor: user, action: 'create', moduleKey: 'marketing', recordId: c.id, summary: `Created campaign ${c.name}`, after: c, ip });
        return json(res, 201, { status: 'success', campaign: c });
      }

      /* ── Website Settings ── */
      if (p === '/settings' && req.method === 'GET') {
        if (!requirePermission(req, res, 'settings', 'view')) return;
        const rows = db.prepare('SELECT key, value FROM website_settings').all();
        return json(res, 200, { status: 'success', settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
      }
      if (p === '/settings' && req.method === 'POST') {
        const user = requirePermission(req, res, 'settings', 'edit');
        if (!user) return;
        const b = await readBody(req);
        const upsert = db.prepare('INSERT INTO website_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
        db.transaction(() => {
          for (const [k, v] of Object.entries(b)) upsert.run(k, String(v ?? ''));
        })();
        logAudit(db, { actor: user, action: 'update', moduleKey: 'settings', summary: 'Updated website settings', after: b, ip });
        return json(res, 200, { status: 'success' });
      }

      json(res, 404, { status: 'error', message: 'Not found' });
    } catch (err) {
      json(res, err.statusCode || 500, { status: 'error', message: err.message || 'Server error' });
    }
  });
}

if (process.env.CRM_NO_LISTEN !== '1') {
  const server = createCrmServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`TripGalileo CRM server listening on http://127.0.0.1:${PORT}`);
  });
}
