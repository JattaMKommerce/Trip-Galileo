import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev-only mirror of public/api/crm.php so `npm run dev` talks to the real CRM.
 * The key comes from .env.local (CRM_API_KEY=...) and is never sent to the browser.
 */
function crmDevProxy(env: Record<string, string>): Plugin {
  const READ_ENDPOINTS = ['packages', 'package', 'website.settings', 'meta'];
  const READ_TABLES = [
    'website_content', 'website_destinations', 'website_themes', 'travel_themes', 'custom_destinations',
    'packages', 'package_days', 'package_services', 'package_options', 'package_terms', 'git_slots', 'package_slots'
  ];
  const LEAD_FIELDS = ['name', 'mobile', 'email', 'destination', 'travel_date', 'nights', 'adults', 'children', 'budget', 'message'];
  const base = env.CRM_BASE_URL || 'https://tripgalileo.com/crm/api/';

  return {
    name: 'crm-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/crm.php', async (req, res) => {
        const send = (code: number, body: unknown) => {
          res.statusCode = code;
          res.setHeader('Content-Type', 'application/json');
          res.end(typeof body === 'string' ? body : JSON.stringify(body));
        };
        if (!env.CRM_API_KEY) return send(500, { status: 'error', message: 'CRM_API_KEY missing in .env.local' });

        const url = new URL(req.url || '', 'http://local');
        const q = Object.fromEntries(url.searchParams);
        const headers: Record<string, string> = { 'X-CRM-API-Key': env.CRM_API_KEY, Accept: 'application/json' };

        try {
          if (q.endpoint === 'lead.create') {
            if (req.method !== 'POST') return send(405, { status: 'error', message: 'POST required' });
            const raw = await new Promise<string>((resolve) => {
              let d = '';
              req.on('data', (c) => (d += c));
              req.on('end', () => resolve(d));
            });
            const input = JSON.parse(raw || '{}');
            if (input.website) return send(200, { status: 'success' });
            const body = Object.fromEntries(LEAD_FIELDS.filter((k) => input[k] !== undefined && input[k] !== '').map((k) => [k, input[k]]));
            const r = await fetch(`${base}?endpoint=lead.create`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            return send(r.status, await r.text());
          }
          if (req.method !== 'GET') return send(405, { status: 'error', message: 'GET required' });
          if (q.endpoint === 'select' ? !READ_TABLES.includes(q.table) : !READ_ENDPOINTS.includes(q.endpoint)) {
            return send(403, { status: 'error', message: 'Not allowed' });
          }
          const r = await fetch(`${base}?${new URLSearchParams(q)}`, { headers });
          return send(r.status, await r.text());
        } catch (e) {
          return send(502, { status: 'error', message: (e as Error).message });
        }
      });
    }
  };
}

/** Local dev runs on http:// — drop the Secure flag so Safari / LAN-IP browsers keep the login session cookie. */
function stripSecureCookie(proxyRes: import('http').IncomingMessage) {
  const sc = proxyRes.headers['set-cookie'];
  if (sc) proxyRes.headers['set-cookie'] = sc.map((c) => c.replace(/;\s*secure/gi, '').replace(/;\s*samesite=none/gi, '; SameSite=Lax'));
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), crmDevProxy(env)],
    server: {
      port: 5173,
      host: true,
      proxy: {
        // Local Node.js + SQLite CRM backend
        '/api/local-crm': {
          target: `http://127.0.0.1:${env.CRM_SERVER_PORT || '3001'}`,
          changeOrigin: true
        },
        // Customer login (client portal) → the existing tripgalileo.com login backend, cookies kept on localhost.
        '/api/client-auth.php': {
          target: env.CLIENT_AUTH_ORIGIN || 'https://tripgalileo.com',
          changeOrigin: true,
          secure: true,
          rewrite: () => '/ajax/client-auth.php',
          cookieDomainRewrite: '',
          configure: (proxy) => proxy.on('proxyRes', stripSecureCookie)
        },
        // Invoice / itinerary / ticket downloads for signed-in customers
        '/api/client-document.php': {
          target: env.CLIENT_AUTH_ORIGIN || 'https://tripgalileo.com',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace('/api/client-document.php', '/client-document.php'),
          cookieDomainRewrite: '',
          configure: (proxy) => proxy.on('proxyRes', stripSecureCookie)
        }
      }
    }
  };
});
