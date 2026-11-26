import { RBAC_MODULES, RBAC_ACTIONS } from './migrations.mjs';

const SENSITIVE_KEY_RE = /password|secret|token|api_?key|authorization/i;

export function redactSensitive(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => redactSensitive(item));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redactSensitive(v);
    }
    return out;
  }
  return value;
}

export function getRolePermissionsMap(db, roleKey) {
  const map = {};
  for (const m of RBAC_MODULES) {
    map[m.key] = {};
    for (const a of RBAC_ACTIONS) {
      map[m.key][a] = roleKey === 'admin';
    }
  }
  if (roleKey === 'admin') return map;

  const rows = db
    .prepare('SELECT module_key, action_key, allowed FROM role_permissions WHERE role_key = ?')
    .all(roleKey);
  for (const row of rows) {
    if (!map[row.module_key]) map[row.module_key] = {};
    map[row.module_key][row.action_key] = Boolean(row.allowed);
  }
  return map;
}

export function hasPermission(user, moduleKey, actionKey) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(user.permissions?.[moduleKey]?.[actionKey]);
}

export function canAccessQuery(user, query) {
  if (!user || !query) return false;
  if (hasPermission(user, 'queries', 'view_all')) return true;
  if (query.assigned_to !== null && query.assigned_to !== undefined) {
    return Number(query.assigned_to) === Number(user.id);
  }
  return Number(query.created_by) === Number(user.id);
}

export function canAccessActivity(user, activity) {
  if (!user || !activity) return false;
  if (hasPermission(user, 'activities', 'view_all')) return true;
  if (activity.assigned_to !== null && activity.assigned_to !== undefined) {
    return Number(activity.assigned_to) === Number(user.id);
  }
  return Number(activity.created_by) === Number(user.id);
}

export function getClientIp(req) {
  if (process.env.CRM_TRUST_PROXY === '1' || process.env.CRM_TRUST_PROXY === 'true') {
    const fwd = req?.headers?.['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  }
  return req?.socket?.remoteAddress || '';
}

export function logAudit(db, { actor, action, moduleKey, recordId = null, summary, before = null, after = null, ip = '' }) {
  try {
    const safeBefore = before ? JSON.stringify(redactSensitive(before)) : '';
    const safeAfter = after ? JSON.stringify(redactSensitive(after)) : '';
    db.prepare(
      `INSERT INTO audit_logs (
        actor_id, actor_name, actor_role, action, module_key, record_id, summary, before_json, after_json, ip_address
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      actor?.id ?? null,
      actor?.name || 'System',
      actor?.role || 'system',
      action,
      moduleKey,
      recordId !== null && recordId !== undefined ? Number(recordId) : null,
      summary,
      safeBefore,
      safeAfter,
      ip
    );
  } catch (err) {
    console.error('[audit-log-error]', err?.message || 'Audit write failed');
  }
}
