import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';

/**
 * Dev-only mirror of public/api/crm.php so `npm run dev` talks to the real CRM.
 * The key comes from .env.local (CRM_API_KEY=...) and is never sent to the browser.
 */
function crmDevProxy(env: Record<string, string>): Plugin {
  const READ_ENDPOINTS = ['packages', 'package', 'website.settings', 'meta', 'agency.list'];
  const AGENCY_POST_ENDPOINTS = new Set([
    'agency.signup', 'agency.login', 'agency.dashboard', 'agency.package.create',
    'agency.package.update', 'agency.package.toggle', 'agency.booking.update',
    'agency.profile.update'
  ]);
  const READ_TABLES = [
    'website_content', 'website_destinations', 'website_themes', 'travel_themes', 'custom_destinations',
    'packages', 'package_days', 'package_services', 'package_options', 'package_terms', 'git_slots', 'package_slots'
  ];
  const LEAD_FIELDS = [
    'name', 'mobile', 'email', 'from_destination', 'destination', 'travel_date', 'nights', 'adults', 'children', 'budget', 'message',
    'source', 'package_id', 'package_slug', 'package_title', 'page', 'utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'fbclid'
  ];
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
          if (AGENCY_POST_ENDPOINTS.has(q.endpoint)) {
            if (req.method !== 'POST') return send(405, { status: 'error', message: 'POST required' });
            const raw = await new Promise<string>((resolve) => {
              let d = '';
              req.on('data', (c) => (d += c));
              req.on('end', () => resolve(d));
            });
            // Same rule as public/api/crm.php: only a signed CRM token identifies an agency.
            const input = JSON.parse(raw || '{}');
            delete input.agency_id;
            if (q.endpoint !== 'agency.signup' && q.endpoint !== 'agency.login' && !/^[A-Za-z0-9_-]{10,}\.[a-f0-9]{64}$/.test(String(input.token || ''))) {
              return send(401, { status: 'error', message: 'Your partner session has expired. Please sign in again.' });
            }
            const r = await fetch(`${base}?endpoint=${encodeURIComponent(q.endpoint)}`, {
              method: 'POST',
              headers: { ...headers, 'Content-Type': 'application/json' },
              body: JSON.stringify(input)
            });
            return send(r.status, await r.text());
          }
          if (q.endpoint === 'lead.create') {
            if (req.method !== 'POST') return send(405, { status: 'error', message: 'POST required' });
            const raw = await new Promise<string>((resolve) => {
              let d = '';
              req.on('data', (c) => (d += c));
              req.on('end', () => resolve(d));
            });
            const input = JSON.parse(raw || '{}');
            if (input.website) return send(200, { status: 'success' });
            // testing on this computer: enquiries are only printed here, unless DEV_SEND_LEADS=1 in .env.local
            if (env.DEV_SEND_LEADS !== '1') {
              console.log('\n[dev] enquiry NOT sent to the CRM (set DEV_SEND_LEADS=1 to send):', JSON.stringify(input));
              return send(200, { status: 'success', data: { lead_id: 0 }, dev: 'not sent' });
            }
            const body = Object.fromEntries(LEAD_FIELDS.filter((k) => input[k] !== undefined && input[k] !== '').map((k) => [k, input[k]]));
            const r = await fetch(`${base}?endpoint=lead.create`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            return send(r.status, await r.text());
          }
          if (req.method !== 'GET') return send(405, { status: 'error', message: 'GET required' });
          if (q.endpoint === 'select' ? !READ_TABLES.includes(q.table) : !READ_ENDPOINTS.includes(q.endpoint)) {
            return send(403, { status: 'error', message: 'Not allowed' });
          }
          const r = await fetch(`${base}?${new URLSearchParams(q)}`, { headers });
          // same as public/api/crm.php: a CRM without partner accounts
          if (q.endpoint === 'agency.list' && r.status === 404) return send(200, { status: 'success', agencies: [], available: false });
          return send(r.status, await r.text());
        } catch (e) {
          return send(502, { status: 'error', message: (e as Error).message });
        }
      });

      if (!env.CLIENT_AUTH_ORIGIN) {
        const localSessions = new Map<string, { client_id: number; token: string; client: Record<string, unknown> }>();
        const AUTH_ACTIONS = new Set([
          'session', 'logout', 'request_otp', 'verify_otp', 'email_login', 'signup_password',
          'forgot_password', 'reset_password', 'profile', 'update_profile', 'bookings',
          'quotation', 'quotation_action', 'quotation_token_view', 'quotation_token_action',
          'travellers', 'save_traveller', 'delete_traveller', 'documents', 'upload_document',
          'delete_document', 'download_query_document', 'confirm_sandbox_payment', 'receipt', 'submit_review'
        ]);
        const NEED_SESSION = new Set([
          'profile', 'update_profile', 'bookings', 'quotation', 'quotation_action',
          'travellers', 'save_traveller', 'delete_traveller', 'documents', 'upload_document',
          'delete_document', 'download_query_document', 'confirm_sandbox_payment', 'receipt', 'submit_review'
        ]);
        const SET_SESSION = new Set(['verify_otp', 'email_login', 'signup_password', 'reset_password']);
        const phpBase = `http://127.0.0.1:${env.PHP_CRM_PORT || '8080'}/api.php`;

        server.middlewares.use('/api/client-auth.php', async (req, res) => {
          const send = (code: number, body: unknown) => {
            res.statusCode = code;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(typeof body === 'string' ? body : JSON.stringify(body));
          };
          if (req.method !== 'POST') return send(405, { status: 'error', message: 'POST required' });
          const raw = await new Promise<string>((resolve) => {
            let d = '';
            req.on('data', (c) => (d += c));
            req.on('end', () => resolve(d));
          });
          let input: Record<string, unknown> = {};
          try { input = JSON.parse(raw || '{}'); } catch { return send(400, { status: 'error', message: 'Invalid JSON' }); }
          const action = String(input.action || '').trim();
          if (!AUTH_ACTIONS.has(action)) return send(400, { status: 'error', message: 'Invalid action' });

          const cookieHdr = String(req.headers.cookie || '');
          const sidMatch = cookieHdr.match(/(?:^|;\s*)tg_local_client_sid=([a-f0-9]+)/i);
          const sid = sidMatch ? sidMatch[1] : '';
          const sess = sid ? localSessions.get(sid) : undefined;

          if (action === 'session') {
            return send(200, sess ? { status: 'success', authenticated: true, client: sess.client } : { status: 'success', authenticated: false });
          }
          if (action === 'logout') {
            if (sid) localSessions.delete(sid);
            res.setHeader('Set-Cookie', 'tg_local_client_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
            return send(200, { status: 'success', authenticated: false });
          }
          if (!env.CRM_API_KEY) return send(500, { status: 'error', message: 'CRM_API_KEY missing in .env.local' });

          const payload: Record<string, unknown> = { ...input };
          delete payload.action;
          if (NEED_SESSION.has(action)) {
            if (!sess) return send(401, { status: 'error', message: 'Client login required' });
            payload.client_id = sess.client_id;
            payload.token = sess.token;
          }

          try {
            const r = await fetch(`${phpBase}?endpoint=${encodeURIComponent(`client.auth.${action}`)}`, {
              method: 'POST',
              headers: { 'X-CRM-API-Key': env.CRM_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify(payload)
            });
            const text = await r.text();
            let json: Record<string, unknown> | null = null;
            try { json = JSON.parse(text); } catch { json = null; }
            if (json && json.status === 'success' && SET_SESSION.has(action) && json.client && typeof json.client === 'object') {
              const newSid = crypto.randomBytes(24).toString('hex');
              const cObj = json.client as Record<string, unknown>;
              localSessions.set(newSid, { client_id: Number(cObj.id || 0), token: String(json.token || ''), client: cObj });
              res.setHeader('Set-Cookie', `tg_local_client_sid=${newSid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`);
              delete json.token;
              return send(r.status, json);
            }
            if (json && json.status === 'success' && (action === 'profile' || action === 'update_profile') && sess && json.client && typeof json.client === 'object') {
              sess.client = json.client as Record<string, unknown>;
            }
            return send(r.status, text);
          } catch (e) {
            return send(502, { status: 'error', message: (e as Error).message });
          }
        });
      }
    }
  };
}

/** Local dev runs on http:// — drop the Secure flag so Safari / LAN-IP browsers keep the login session cookie. */
function stripSecureCookie(proxyRes: import('http').IncomingMessage) {
  const sc = proxyRes.headers['set-cookie'];
  if (sc) proxyRes.headers['set-cookie'] = sc.map((c) => c.replace(/;\s*secure/gi, '').replace(/;\s*samesite=none/gi, '; SameSite=Lax'));
}

/**
 * Mobile app build (VITE_API_ORIGIN=https://tripgalileo.com): Hannah's AI, voice, videos and picture come
 * from the live site, because the app carries the website but not her 140 MB of video clips.
 */
function hannahRemote(origin: string): Plugin {
  const o = origin.replace(/\/+$/, '');
  const cfg = { videoBase: `${o}/hannah/video/`, avatarUrl: `${o}/hannah/video/profile.jpg`, apiUrl: `${o}/api/hannah.php`, chatLogUrl: `${o}/api/chat-log.php` };
  return {
    name: 'hannah-remote',
    transformIndexHtml: (html) => html.replace('</head>', `  <script>window.HANNAH_CONFIG = Object.assign(${JSON.stringify(cfg)}, window.HANNAH_CONFIG || {});</script>\n  </head>`)
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), crmDevProxy(env), ...(env.VITE_API_ORIGIN ? [hannahRemote(env.VITE_API_ORIGIN)] : [])],
    server: {
      port: 5173,
      host: true,
      proxy: {
        // Cab / vendor portal (TripGalileo_Platform, Node.js on 127.0.0.1:8787)
        '/cab-partner': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        '/cab-admin': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        '/cab-assets': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        '/cab-api': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        '/stay-api': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        '/dev-portal': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        // the driver app (TripGalileo_Platform routes/driver.ts)
        '^/driver(/|\\?|$)': { target: `http://127.0.0.1:${env.CAB_PORTAL_PORT || '8787'}`, changeOrigin: false },
        // Local PHP CRM (TripGalileo_CRM_Working via php -S 127.0.0.1:8080)
        '/crm': {
          target: `http://127.0.0.1:${env.PHP_CRM_PORT || '8080'}`,
          changeOrigin: false,
          rewrite: (path) => path.replace(/^\/crm/, '') || '/',
          cookieDomainRewrite: '',
          configure: (proxy) => proxy.on('proxyRes', stripSecureCookie)
        },
        // Hannah (AI + voice): public/api/hannah.php run by PHP's built-in server
        //   GROQ_API_KEY=gsk_... php -S 127.0.0.1:8096 -t public
        '/api/hannah.php': {
          target: `http://127.0.0.1:${env.HANNAH_PHP_PORT || '8096'}`,
          changeOrigin: false
        },
        // chat transcripts → CRM enquiries, same PHP server as Hannah
        '/api/chat-log.php': {
          target: `http://127.0.0.1:${env.HANNAH_PHP_PORT || '8096'}`,
          changeOrigin: false
        },
        // Lexi chat bridge (iamkratu.ai), same PHP server as Hannah
        '/api/lexi.php': {
          target: `http://127.0.0.1:${env.HANNAH_PHP_PORT || '8096'}`,
          changeOrigin: false
        },
        // places on the holiday day plan (Wikipedia photos, OpenStreetMap restaurants), cached by public/api/places.php
        '/api/places.php': {
          target: `http://127.0.0.1:${env.PLACES_PHP_PORT || '8097'}`,
          changeOrigin: false
        },
        // weather on the /explore globe (MET Norway, cached), same PHP server as Hannah
        '/api/weather.php': {
          target: `http://127.0.0.1:${env.HANNAH_PHP_PORT || '8096'}`,
          changeOrigin: false
        },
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
        },
        // exchange rates and voice → the live endpoints (keys and caches live only on the server)
        '^/api/(fx|voice)\\.php': {
          target: 'https://tripgalileo.com',
          changeOrigin: true,
          secure: true,
          headers: { Origin: 'https://tripgalileo.com', Referer: 'https://tripgalileo.com/' }
        },
        // "Make your own package" AI planner → the live endpoint (the AI key lives only on the server)
        '/api/trip-planner.php': {
          target: 'https://tripgalileo.com',
          changeOrigin: true,
          secure: true,
          headers: { Origin: 'https://tripgalileo.com', Referer: 'https://tripgalileo.com/' }
        }
      }
    }
  };
});
