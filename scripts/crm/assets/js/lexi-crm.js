/*
 * Lexi, TripGalileo's AI chat assistant, inside the CRM (loaded on every page by footerinc.php).
 * Added 2026-12-07: replaces the "Ask Hannah" button (Hannah is only the presenter on the business page).
 *
 * - Answers come from the same place as the website's Lexi: /api/lexi.php (TripGalileo's trained bot),
 *   then /api/hannah.php in text mode if that is down. Both live on tripgalileo.com, the CRM's own site.
 * - The round button can be dragged anywhere on the screen so it never covers a CRM button;
 *   the spot is remembered in this browser (localStorage), and the chat opens towards the free side.
 * - Staff chats are not saved as CRM enquiries.
 * - Every message is shown as plain text (never HTML).
 */
(function () {
  'use strict';
  if (window.__tgLexiCrm) return;
  window.__tgLexiCrm = true;

  var CFG = window.LEXI_CRM_CONFIG || {};
  var LEXI = CFG.lexiUrl || '/api/lexi.php';
  var BACKUP = CFG.backupUrl || '/api/hannah.php';
  var POS = 'tg.crm.lexi.pos';
  var STORE = 'tg.crm.lexi.msgs';
  var SID = 'tg.crm.lexi.sid';
  var BTN = 56;
  var WELCOME = "Hi, I'm Lexi 👋 Ask me about trips, visas or TripGalileo.";
  var CHIPS = ['What is TripGalileo?', 'Do you help with visas?', 'Best time to visit Dubai?', 'What documents are needed for Thailand?'];

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'html') n.innerHTML = attrs[k];   // only for our own fixed icons below
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k, s) { try { return JSON.parse((s || localStorage).getItem(k) || 'null'); } catch (e) { return null; } }
  function sid() {
    try {
      var v = sessionStorage.getItem(SID);
      if (!v) {
        var a = new Uint8Array(12);
        (window.crypto || window.msCrypto).getRandomValues(a);
        v = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        sessionStorage.setItem(SID, v);
      }
      return v;
    } catch (e) { return 'crm' + Date.now().toString(16) + 'abcdef'; }
  }

  var ICON_SPARK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>';
  var ICON_X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>';
  var ICON_NEW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';

  function start() {
    var msgs = load(STORE, sessionStorage) || [];
    var open = false, busy = false;

    var root = el('div', { class: 'tglx', role: 'complementary', 'aria-label': 'Lexi, AI assistant' });
    var btn = el('button', { type: 'button', class: 'tglx-btn', 'aria-expanded': 'false', 'aria-label': 'Chat with Lexi, AI assistant (drag to move)', title: 'Chat with Lexi · drag to move', html: ICON_SPARK });
    var logEl = el('div', { class: 'tglx-log', 'aria-live': 'polite' });
    var input = el('textarea', { rows: '1', maxlength: '500', placeholder: 'Ask Lexi…', 'aria-label': 'Your message' });
    var send = el('button', { type: 'submit', class: 'tglx-send', 'aria-label': 'Send', html: ICON_SEND });
    var form = el('form', { class: 'tglx-in' }, [input, send]);
    var reset = el('button', { type: 'button', 'aria-label': 'New chat', title: 'New chat', html: ICON_NEW });
    var close = el('button', { type: 'button', 'aria-label': 'Close chat', title: 'Close', html: ICON_X });
    var head = el('header', { class: 'tglx-head' }, [
      el('span', { class: 'tglx-ic', html: ICON_SPARK }),
      el('div', null, [el('b', { text: 'Lexi' }), el('small', { text: 'TripGalileo · AI assistant' })]),
      reset, close
    ]);
    var panel = el('section', { class: 'tglx-panel', role: 'dialog', 'aria-label': 'Lexi chat', hidden: '' }, [
      head, logEl, form, el('footer', { class: 'tglx-foot', text: 'AI can make mistakes. Check important details.' })
    ]);
    root.appendChild(panel);
    root.appendChild(btn);
    document.body.appendChild(root);

    /* ---- position + drag ---- */
    var pos = load(POS);
    function clamp(p) {
      return {
        r: Math.round(Math.min(Math.max(8, p.r), Math.max(8, window.innerWidth - BTN - 8))),
        b: Math.round(Math.min(Math.max(8, p.b), Math.max(8, window.innerHeight - BTN - 8)))
      };
    }
    function place() {
      if (!pos || !isFinite(pos.r) || !isFinite(pos.b)) pos = { r: 22, b: 22 };
      pos = clamp(pos);
      root.style.right = pos.r + 'px';
      root.style.bottom = pos.b + 'px';
      var vw = window.innerWidth, vh = window.innerHeight;
      var left = vw - pos.r - BTN / 2 < vw / 2;
      var top = vh - pos.b - BTN / 2 < vh / 2;
      root.classList.toggle('is-left', left);
      root.classList.toggle('is-top', top);
      var room = top ? pos.b - 24 : vh - pos.b - BTN - 24;
      root.style.setProperty('--tglx-room', Math.max(260, room - 12) + 'px');
    }
    place();
    window.addEventListener('resize', place);

    var drag = null, dragged = false;
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var r = btn.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom, moved: false };
    });
    btn.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.sqrt(dx * dx + dy * dy) < 6) return;
        drag.moved = true;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        root.classList.add('is-dragging');
      }
      pos = { r: drag.r - dx, b: drag.b - dy };
      place();
    });
    function endDrag() {
      if (drag && drag.moved) { dragged = true; store(POS, pos); }
      drag = null;
      root.classList.remove('is-dragging');
    }
    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);

    /* ---- chat ---- */
    function bubble(role, text) {
      var b = el('div', { class: 'tglx-msg ' + (role === 'user' ? 'is-u' : 'is-a') });
      String(text).split(/\n{2,}/).forEach(function (para) {
        b.appendChild(el('p', { text: para.replace(/\n/g, ' ') }));
      });
      return b;
    }
    function render() {
      logEl.textContent = '';
      logEl.appendChild(bubble('assistant', WELCOME));
      msgs.forEach(function (m) { logEl.appendChild(bubble(m.role, m.content)); });
      if (busy) logEl.appendChild(el('div', { class: 'tglx-msg is-a tglx-typing' }, [el('i'), el('i'), el('i')]));
      if (!msgs.length && !busy) {
        var chips = el('div', { class: 'tglx-chips' });
        CHIPS.forEach(function (c) {
          var b = el('button', { type: 'button', text: c });
          b.addEventListener('click', function () { ask(c); });
          chips.appendChild(b);
        });
        logEl.appendChild(chips);
      }
      reset.hidden = !msgs.length;
      send.disabled = busy || !input.value.trim();
      logEl.scrollTop = logEl.scrollHeight;
    }
    function save() { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))); } catch (e) {} }

    function post(url, body, ms) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var t = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
      return fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        if (t) clearTimeout(t);
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j || {} }; });
      }, function () { if (t) clearTimeout(t); return { ok: false, j: {} }; });
    }

    function ask(q) {
      var text = String(q || '').trim();
      if (!text || busy) return;
      var history = msgs.slice(-8).map(function (m) { return { role: m.role, content: m.content }; });
      msgs.push({ role: 'user', content: text });
      input.value = '';
      busy = true; render();
      post(LEXI, { message: text.slice(0, 1000), session: sid() }, 55000).then(function (a) {
        if (a.ok && a.j.text) return { text: String(a.j.text) };
        if (a.ok && a.j.fallback) return { text: 'Sorry, I can only help with questions about TripGalileo and travel.' };
        return post(BACKUP, { action: 'chat', mode: 'text', message: text, history: history, context: { page: 'crm' } }, 20000).then(function (b) {
          return { text: b.ok && b.j.text ? String(b.j.text) : "I couldn't find a good answer to that right now. Please try again in a moment." };
        });
      }).then(function (res) {
        msgs.push({ role: 'assistant', content: res.text });
        busy = false; save(); render();
      });
      save();
    }

    function setOpen(v) {
      open = v;
      panel.hidden = !v;
      root.classList.toggle('is-open', v);
      btn.setAttribute('aria-expanded', v ? 'true' : 'false');
      btn.innerHTML = v ? ICON_X : ICON_SPARK;
      if (v) { place(); render(); setTimeout(function () { input.focus(); }, 150); }
    }
    btn.addEventListener('click', function () {
      if (dragged) { dragged = false; return; }
      setOpen(!open);
    });
    close.addEventListener('click', function () { setOpen(false); });
    reset.addEventListener('click', function () {
      msgs = []; save();
      try { sessionStorage.removeItem(SID); } catch (e) {}
      render();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    input.addEventListener('input', function () { send.disabled = busy || !input.value.trim(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) setOpen(false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
