/*
 * Hannah, TripGalileo's virtual receptionist: the welcome page every visitor meets first on "/".
 * The real talking video Hannah from Nexora (Kokoro + Ditto clips); TripGalileo knowledge and actions.
 *
 *   - index.html's <head> decides before the first paint whether she is shown (html.nx-hannah):
 *     first visit to "/" in each browser session; ?welcome shows her again, ?skipwelcome skips her.
 *   - The business site (React) renders underneath. "Skip introduction", the red button, or Hannah
 *     herself ("book a demo", "open the marketplace") remove the layer and act on the site.
 *   - window.NexoraHannah.open() opens her again from anywhere (e.g. a "Talk to Hannah" button).
 *
 *   hannah-video.js       her real talking video clips (one per sentence, plus names and an idle loop)
 *   hannah-voice.js       listening (microphone)
 *   hannah-brain.js       chooses her answer from the knowledge base
 *   hannah-knowledge.json what she knows; edit this file to train her
 *   /api/hannah.php       AI answers for questions her knowledge doesn't cover (Groq; key stays on the server)
 *
 * Events for the host site: '<prefix>hannah-lead' (detail = lead), '<prefix>hannah-demo' (detail = lead),
 * '<prefix>hannah-navigate' (detail = { to }); prefix 'tg:' by default.
 *
 * Configurable for any website: set window.HANNAH_CONFIG before this script, e.g.
 *   { brandName, logoUrl, brandSub, contactEmail, storageKey, eventPrefix, openAttr, sections: {1:'id',…},
 *     base, apiUrl }      (defaults below are TripGalileo's)
 * URL flags: ?welcome, ?skipwelcome, ?hannahlocal (no AI/cloud voice), ?hannahmute, ?hannahsim.
 */
(function () {
  'use strict';

  var USER = window.HANNAH_CONFIG || {};
  var BASE = USER.base || '/hannah-ai/';
  var V = '2';
  var CONFIG = {
    brandName: 'TripGalileo',
    brandSub: 'Powered by Jatta M Kommerce',
    contactEmail: 'ops.tripgalileo@gmail.com',
    eventPrefix: 'tg:',
    openAttr: 'data-tg-hannah',
    // tour steps / "phase" actions → element ids on the host page
    sections: { 1: 'video', 2: 'product', 3: 'demos', 4: 'ai', 5: 'how', 6: 'app', 7: 'marketplace' },
    // the presentation moves on by itself this long after each line (ms); 0 = wait for Next
    tourAutoNext: 2200,
    storageKey: 'tg-hannah-entered',
    // dock: a floating "Ask Hannah" button; clicking it opens her in a panel on the left while the
    // page stays usable. false = the old full-screen welcome.
    dock: true,
    // the floating "Ask Hannah" button; off on TripGalileo (open her from the hero bar or any [data-tg-hannah] element)
    launcher: false,
    launcherLabel: 'Ask Hannah',
    launcherSub: 'AI travel assistant',
    // where she is: { page: 'business' | 'marketplace' | 'customer' | 'crm' | 'demo', name } (also window.HANNAH_CONTEXT)
    context: null,
    // her full-page product tour (the React page at this path drives it); opening Hannah anywhere else goes there
    demoPath: '/hannah',
    // the business page (her tour sections live there); travellers' marketplace is '/'
    homePath: '/business',
    knowledgeUrl: BASE + 'hannah-knowledge.json?v=' + V,
    plateUrl: BASE + 'video/poster.jpg?v=' + V,   // her still picture if the videos can't play
    rigUrl: null,
    avatarUrl: BASE + 'video/profile.jpg?v=' + V,   // head-and-shoulders, never a tight face crop
    logoUrl: '/images/brand/tripgalileo-logo.png',
    // her real talking videos (Kokoro voice + Ditto video, made in the Kaggle notebook: scripts/hannah/).
    // A sentence without a clip yet is shown in writing beside her live video.
    videoBase: BASE + 'video/',
    videoVersion: '5',
    langBase: BASE + 'lang/',
    // AI answers + her Groq voice, through our server (key stays there). ?hannahlocal turns it off.
    apiUrl: /[?&]hannahlocal\b/.test(location.search) ? null : '/api/hannah.php',
    // every conversation is saved in the CRM as an enquiry with its transcript (api/chat-log.php)
    chatLogUrl: '/api/chat-log.php',
    // Hannah is a guide: she presents TripGalileo and answers what her presentation covers. Any other
    // question goes to Lexi, the website's chat assistant (she says so and hands it over).
    guideOnly: true,
    guideOnlyReply: 'I’m your guide for this presentation, so Lexi, our chat assistant, is the best one to answer that. Tap below and she’ll help you.',
    // each spoken question is also recorded and saved in the CRM (api/hannah-audio.php), after the
    // visitor has been told; null = never record
    audioUrl: '/api/hannah-audio.php',
    privacyUrl: '/privacy',
    silentRestarts: 3          // hands-free listening stops after this many silent turns
  };
  Object.keys(USER).forEach(function (k) { if (USER[k] !== undefined) CONFIG[k] = USER[k]; });
  var BRAND = CONFIG.brandName;
  function ctx() {
    var c = window.HANNAH_CONTEXT || CONFIG.context || {};
    return { page: c.page || 'business', name: c.name || '' };
  }
  // on the product-tour page the page leads: it greets, runs the tour and shows the product screens
  function onDemo() { return ctx().page === 'demo'; }
  // suggested questions under her video, for each place she can be
  var CHIPS = CONFIG.chips || {
    business: ['What is ' + BRAND + '?', 'Give me a tour', 'How does the AI work?', 'Book a demo'],
    marketplace: ['Plan a trip for me', 'Help with flights or hotels', 'Do I need a visa for Dubai?', 'Best time to visit Kashmir?'],
    customer: ['Where are my bookings?', 'What documents do I need?', 'Help me plan my next trip', 'Talk to the team'],
    demo: ['Show me the AI', 'How do payments work?', 'Where do enquiries come from?'],
    crm: ['How do I add a new lead?', 'How do I make an itinerary with AI?', 'How do I send a quotation?', 'How do I track payments?']
  };

  // used only if hannah-knowledge.json cannot be loaded
  var FALLBACK_KB = {
    assistant: { name: 'Hannah', role: 'AI guide' },
    company: { contactEmail: CONFIG.contactEmail },
    greeting: { first: 'Hello and welcome to ' + BRAND + '! I’m Hannah, your virtual receptionist. How can I help you today?',
      placeholder: 'Ask me about ' + BRAND + ', or book a demo...' },
    topics: [], navigation: [], smallTalk: [], roles: {}, domainWords: [],
    replies: {
      offTopic: ['I’m sorry, I can’t look that up right now. You can explore the website, or email ' + CONFIG.contactEmail + ' and the team will help.'],
      unknownNexora: ['I’m sorry, I can’t look that up right now. Please email ' + CONFIG.contactEmail + ' and the team will help.'],
      notUnderstood: ['I’m sorry, I didn’t catch that. Could you say it another way?'],
      confused: ['No problem. You can explore the website, or email ' + CONFIG.contactEmail + '.'],
      navigate: { enter: 'Of course. Taking you into the website now.' }
    }
  };

  var html = document.documentElement;
  var X = function () { return window.experience; };
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params = new URLSearchParams(location.search);

  var ui = null;
  var customChips = null;   // suggestions set by the host page (NexoraHannah.chips)
  var inerted = [];
  var lenisWasRunning = false;
  var muted = params.has('hannahmute');

  /* Helpers ---------------------------------------------------------------------------------- */

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    (kids || []).forEach(function (c) {
      if (c == null) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  var ICON = {
    arrow: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8.5" y="3" width="7" height="11.5" rx="3.5" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    micOff: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="8.5" y="3" width="7" height="11.5" rx="3.5" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    end: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.2 13.6c4.9-4.4 12.7-4.4 17.6 0l-1.9 2.6a1.2 1.2 0 0 1-1.5.4l-2.3-1.1a1.2 1.2 0 0 1-.7-1.1v-1.6a11 11 0 0 0-4.8 0v1.6c0 .5-.3.9-.7 1.1l-2.3 1.1a1.2 1.2 0 0 1-1.5-.4l-1.9-2.6Z" fill="currentColor"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 11.2 19.2 4.6c.6-.3 1.2.3.9.9l-6.6 14.7c-.3.7-1.3.6-1.5-.1l-1.6-5.4-5.4-1.6c-.7-.2-.8-1.2-.1-1.5Z" fill="currentColor"/><path d="m10.4 13.6 3.7-3.7" stroke="#F0D384" stroke-width="1.6" stroke-linecap="round"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    collapse: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 10h-5V5M5 14h5v5M14 10l6-6M10 14l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="6" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="18" cy="12" r="1.7" fill="currentColor"/></svg>',
    spark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5c.4 3.1 1.9 5.2 5.5 6.5-3.6 1.3-5.1 3.4-5.5 6.5-.4-3.1-1.9-5.2-5.5-6.5 3.6-1.3 5.1-3.4 5.5-6.5Z" fill="currentColor"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  var LOGO = CONFIG.logoUrl ? '<img class="hn__logoImg" src="' + CONFIG.logoUrl + '" alt="' + BRAND + '">' : '<span class="hn__brandName">' + BRAND + '</span>';
  var WAVES = '<svg class="hn__waves" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="hnw1" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#948BD0" stop-opacity=".55"/><stop offset="1" stop-color="#E6E4F4" stop-opacity="0"/></linearGradient>' +
    '<linearGradient id="hnw2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#948BD0" stop-opacity=".42"/><stop offset="1" stop-color="#E1DFF1" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="M0 760C180 700 300 760 420 840S640 900 700 900H0Z" fill="url(#hnw1)"/>' +
    '<path d="M0 820C160 790 260 830 360 900H0Z" fill="#948BD0" fill-opacity=".22"/>' +
    '<path d="M1600 640C1440 700 1330 800 1240 900H1600Z" fill="url(#hnw1)"/>' +
    '<path d="M1600 0V170C1520 120 1470 60 1450 0Z" fill="url(#hnw2)"/></svg>';

  function remember() {
    try { sessionStorage.setItem(CONFIG.storageKey, '1'); } catch (e) { /* private mode: fine */ }
  }
  function clock() {
    try { return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
  }

  /* The layer -------------------------------------------------------------------------------- */

  function build(mode) {
    var returning = mode === 'return' || CONFIG.dock;

    var video = h('div', { class: 'hn__video hnf' });
    var state = h('span', { class: 'hn__state', text: '' });
    var tag = h('div', { class: 'hn__tag' }, [
      h('p', { class: 'hn__name', html: ICON.spark + '<span>Hannah</span>' }),
      h('p', { class: 'hn__role', 'data-state': 'ready' }, [h('i', { 'aria-hidden': 'true' }), h('span', { text: 'AI guide' }), state])
    ]);
    var expand = h('button', { type: 'button', class: 'hn__icon hn__expand', 'aria-label': 'Full screen', title: 'Full screen', html: ICON.expand });
    var callMic = h('button', { type: 'button', class: 'hn__round hn__callMic', 'aria-pressed': 'false', 'aria-label': 'Talk to Hannah with your microphone', title: 'Talk with your voice', html: ICON.mic });
    var end = h('button', { type: 'button', class: 'hn__round hn__end', 'aria-label': returning ? 'End conversation and go back to ' + BRAND : 'End conversation and enter ' + BRAND, title: 'End conversation', html: ICON.end });
    var more = h('button', { type: 'button', class: 'hn__icon hn__more', 'aria-label': 'More options', title: 'More options', 'aria-haspopup': 'true', 'aria-expanded': 'false', html: ICON.more });
    var menu = h('div', { class: 'hn__menu', role: 'menu', hidden: true }, [
      h('button', { type: 'button', role: 'menuitem', 'data-do': 'mute', text: 'Mute Hannah’s voice' }),
      h('button', { type: 'button', role: 'menuitem', 'data-do': 'restart', text: 'Start again' }),
      h('button', { type: 'button', role: 'menuitem', 'data-do': 'enter', text: returning ? 'Back to ' + BRAND : 'Enter ' + BRAND })
    ]);
    var tap = h('button', { type: 'button', class: 'hn__tap', hidden: true, html: ICON.sound + '<span>Tap to hear Hannah</span>' });
    var mute = h('button', { type: 'button', class: 'hn__round hn__mute', 'aria-pressed': muted ? 'true' : 'false',
      'aria-label': 'Mute Hannah', title: 'Mute', html: muted ? ICON.soundOff : ICON.sound });
    var call = h('section', { class: 'hn__call', 'aria-label': 'Hannah, ' + BRAND + '’s AI guide' }, [
      video, tag, expand, tap, h('div', { class: 'hn__callBtns' }, CONFIG.dock ? [mute, end] : [callMic, end]), more, menu
    ]);

    var log = h('section', { class: 'hn__log', 'aria-label': 'Conversation', 'aria-live': 'polite', 'aria-relevant': 'additions' });
    var chips = h('div', { class: 'hn__chips', role: 'group', 'aria-label': 'Suggested questions' });

    var input = h('input', { type: 'text', class: 'hn__input', id: 'hn-input', autocomplete: 'off', enterkeyhint: 'send',
      'aria-label': 'Message Hannah', maxlength: '400', placeholder: 'Ask me about ' + BRAND + ', or book a demo...' });
    var askMic = h('button', { type: 'button', class: 'hn__askMic', 'aria-pressed': 'false', 'aria-label': 'Speak instead of typing', title: 'Speak', html: ICON.mic });
    var send = h('button', { type: 'submit', class: 'hn__send', 'aria-label': 'Send', title: 'Send', html: ICON.send });
    var form = h('form', { class: 'hn__ask', autocomplete: 'off' },
      CONFIG.dock ? [h('div', { class: 'hn__field' }, [input, send]), askMic] : [askMic, input, send]);
    var note = h('p', { class: 'hn__note', role: 'status', hidden: true });
    var askLexi = h('button', { type: 'button', class: 'hn__recNo', text: 'Ask Lexi' });
    askLexi.addEventListener('click', function () { emit(CONFIG.eventPrefix + 'open-chat', {}); });
    var about = h('p', { class: 'hn__note hn__about' }, [
      h('span', { text: 'Hannah is an AI guide who presents ' + BRAND + '. For any other question, ' }),
      askLexi,
      h('span', { text: ', our chat assistant.' })
    ]);
    // told once per visit, when the microphone is first turned on
    var recNo = h('button', { type: 'button', class: 'hn__recNo', text: 'Don\u2019t record my voice' });
    var recNote = h('p', { class: 'hn__note hn__recNote', role: 'status', hidden: true }, [
      h('span', { text: 'Your voice questions are recorded and saved with this chat so our team can help you. ' }),
      h('a', { href: CONFIG.privacyUrl, target: '_blank', rel: 'noopener', text: 'Privacy policy' }),
      h('span', { text: ' \u00b7 ' }),
      recNo
    ]);

    var skip = CONFIG.dock
      ? h('button', { type: 'button', class: 'hn__skip hn__close', 'aria-label': 'Close Hannah', title: 'Close', html: '<span aria-hidden="true">&times;</span>' })
      : h('button', { type: 'button', class: 'hn__skip', html: '<span>' + (returning ? 'Back to ' + BRAND : 'Skip Introduction') + '</span>' + ICON.arrow });

    // the guided tour's small window: what she is saying, and Next / End tour
    var pipCap = h('p', { class: 'hn__pipCap' });
    var pipEnd = h('button', { type: 'button', class: 'hn__pipBtn hn__pipEnd', text: 'End tour' });
    var pipNext = h('button', { type: 'button', class: 'hn__pipBtn hn__pipNext', text: 'Next' });
    var pipBar = h('div', { class: 'hn__pip' }, [pipCap, h('div', { class: 'hn__pipBtns' }, [pipEnd, pipNext])]);

    var root = h('div', {
      id: 'hannah', class: 'hn' + (CONFIG.dock ? ' hn--dock' : ''), role: 'dialog', 'aria-modal': CONFIG.dock ? 'false' : 'true',
      'aria-label': 'Hannah, ' + BRAND + '’s AI guide', tabindex: '-1', 'data-lenis-prevent': true
    }, [
      h('div', { class: 'hn__bg', html: WAVES }),
      h('div', { class: 'hn__inner' }, [
        CONFIG.dock ? null : h('header', { class: 'hn__bar' }, [
          h('div', { class: 'hn__brand', html: LOGO + '<span class="hn__brandText"><span class="hn__brandSub">' + (CONFIG.brandSub || '') + '</span></span>' }),
          skip
        ]),
        // side panel: her video, what she is saying, the tour buttons, suggestions, the message box
        h('main', { class: 'hn__main' }, CONFIG.dock ? [call, log, pipBar, chips, form, note, recNote, about] : [call, pipBar, chips, log, form, note, recNote, about])
      ])
    ]);

    // Wheel, touch and keys inside the layer are Hannah's: the site's scroll and phase handlers
    // listen on window and must not move the page underneath.
    ['wheel', 'touchstart', 'touchmove', 'touchend', 'keydown', 'keyup'].forEach(function (t) {
      root.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });

    return {
      mode: mode, root: root, call: call, video: video, role: tag.querySelector('.hn__role'), state: state,
      expand: expand, callMic: callMic, end: end, mute: mute, more: more, menu: menu, tap: tap, log: log,
      form: form, input: input, askMic: askMic, send: send, note: note, recNote: recNote, recNo: recNo, skip: skip, chips: chips,
      pipCap: pipCap, pipNext: pipNext, pipEnd: pipEnd, pip: false, siteStarted: false,
      leaving: false, convo: null
    };
  }

  /* The conversation ------------------------------------------------------------------------- */

  function Conversation(u) {
    this.ui = u;
    this.kb = FALLBACK_KB;
    this.lang = 'en';
    this.pack = null;
    this.packs = {};
    this.langsReady = ['en'];
    this.brain = null;
    this.voice = null;
    this.face = null;
    this.handsFree = false;   // mic on: she listens again after each reply
    this.silent = 0;
    this.greetingBlocked = false;
    this.userSpoke = false;
    this.saying = null;       // the reply being spoken: { el, text, raf }
    this.liveUser = null;     // the visitor's words while they speak
    this.token = 0;           // bumps on restart / close so stale callbacks do nothing
    this.closed = false;
    this.player = null;       // her talking videos (hannah-video.js)
    this.history = [];        // recent turns, sent to the AI for context
    this.aiDown = false;
  }

  // the old animated photo: used only when the videos are missing
  Conversation.prototype.makeFace = function () {
    var u = this.ui;
    u.video.className = 'hn__video hnf';
    this.face = window.NexoraHannahFace ? window.NexoraHannahFace(u.video, {
      plateUrl: CONFIG.plateUrl, rigUrl: CONFIG.rigUrl,
      onReady: function () { u.call.classList.add('is-ready'); }
    }) : null;
    if (!this.face) u.video.appendChild(h('img', { class: 'hnf__poster', src: CONFIG.plateUrl, alt: '' }));
  };

  Conversation.prototype.start = function () {
    var self = this, u = this.ui;
    var clipsReady = Promise.resolve(false);
    if (CONFIG.videoBase && window.NexoraHannahVideo) {
      u.video.className = 'hn__video';
      this.player = window.NexoraHannahVideo(u.video, {
        base: CONFIG.videoBase,
        version: CONFIG.videoVersion,
        manifestUrl: CONFIG.videoBase + 'manifest.json?v=' + CONFIG.videoVersion,
        poster: CONFIG.videoBase + 'poster.jpg?v=' + CONFIG.videoVersion,
        onReady: function (ok) { if (ok) u.call.classList.add('is-ready'); }
      });
      clipsReady = this.player.ready.then(function (ok) {
        if (!ok && !self.closed) {
          self.player.destroy();
          self.player = null;
          u.video.innerHTML = '';
          self.makeFace();
        }
        return ok;
      });
    } else {
      this.makeFace();
    }

    var kbReady = fetch(CONFIG.knowledgeUrl).then(function (r) {
      if (!r.ok) throw new Error('knowledge ' + r.status);
      return r.json();
    }).catch(function (e) {
      if (window.console) console.warn('[Hannah] knowledge base unavailable, using a minimal one:', e && e.message);
      return FALLBACK_KB;
    }).then(function (kb) {
      return kb;
    });
    Promise.all([kbReady, clipsReady]).then(function (res) {
      var kb = res[0];
      if (self.closed) return;
      self.kb = kb;
      self.brain = window.NexoraHannahBrain ? window.NexoraHannahBrain(kb) : null;
      loadLearned();
      var vcfg = Object.assign({}, kb.voice || {}, { simulate: params.has('hannahsim'), apiUrl: CONFIG.apiUrl });
      self.voice = window.NexoraHannahVoice ? window.NexoraHannahVoice(vcfg) : null;
      if (self.face && self.voice) self.face.setMouthSource(function (now) { return self.voice.mouth(now); });
      if (kb.greeting && kb.greeting.placeholder) u.input.placeholder = kb.greeting.placeholder;
      if (!self.voice || !self.voice.listener.supported()) {
        u.callMic.hidden = true;
        u.askMic.hidden = true;
      }
      self.syncMute();
      self.langsReady = ['en'];
      if (self.brain && self.brain.setLanguages) self.brain.setLanguages(['en']);
      self.greet();
    });
    this.bind();
  };

  Conversation.prototype.bind = function () {
    var self = this, u = this.ui;

    u.form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = u.input.value.trim();
      if (!text) { u.input.focus(); return; }
      u.input.value = '';
      self.fromVisitor(text);
    });
    u.input.addEventListener('input', function () {
      // typing while she listens: the visitor has chosen the keyboard
      if (self.listening()) self.stopListening(true);
    });
    [u.callMic, u.askMic].forEach(function (b) {
      b.addEventListener('click', function () { self.toggleMic(); });
    });
    u.end.addEventListener('click', function () { leave(0); });
    u.mute.addEventListener('click', function () {
      muted = !muted;
      self.syncMute();
      if (muted && self.voice) self.voice.cancel();   // on video she keeps talking, silently
    });
    u.pipNext.addEventListener('click', function () { self.tourButton(true); });
    u.pipEnd.addEventListener('click', function () { self.tourButton(false); });
    u.skip.addEventListener('click', function () { leave(0); });
    u.tap.addEventListener('click', function () { if (!self.soundOn()) self.replayGreeting(); });
    // the browser lets her speak only after the visitor has interacted with the page
    u.video.addEventListener('click', function () { if (self.greetingBlocked && !self.soundOn()) self.replayGreeting(); });

    u.more.addEventListener('click', function (e) {
      e.stopPropagation();
      self.menu(u.menu.hidden);
    });
    u.menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]');
      if (!b) return;
      self.menu(false);
      var d = b.getAttribute('data-do');
      if (d === 'mute') { muted = !muted; self.syncMute(); if (muted && self.voice) self.voice.cancel(); }   // on video she keeps talking, silently
      else if (d === 'restart') self.restart();
      else if (d === 'enter') leave(0);
    });
    u.root.addEventListener('click', function (e) {
      if (!u.menu.hidden && !u.menu.contains(e.target)) self.menu(false);
    });
    u.root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !u.menu.hidden) { self.menu(false); u.more.focus(); }
    });

    var fsEl = u.call;
    if (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen) {
      u.expand.addEventListener('click', function () {
        var on = document.fullscreenElement || document.webkitFullscreenElement;
        if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
      });
      this.onFs = function () {
        var on = (document.fullscreenElement || document.webkitFullscreenElement) === fsEl;
        u.expand.innerHTML = on ? ICON.collapse : ICON.expand;
        u.expand.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
        u.expand.title = on ? 'Exit full screen' : 'Full screen';
      };
      document.addEventListener('fullscreenchange', this.onFs);
      document.addEventListener('webkitfullscreenchange', this.onFs);
    } else {
      u.expand.hidden = true;
    }
  };

  Conversation.prototype.menu = function (open) {
    var u = this.ui;
    u.menu.hidden = !open;
    u.more.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var mb = u.menu.querySelector('[data-do="mute"]');
      mb.textContent = muted ? 'Unmute Hannah’s voice' : 'Mute Hannah’s voice';
      mb.focus();
    }
  };

  // stop whatever she is saying (video or voice)
  Conversation.prototype.hush = function () {
    if (this.player) this.player.cancel();
    if (this.voice) this.voice.cancel();
  };

  Conversation.prototype.syncMute = function () {
    if (this.player) this.player.setMuted(muted);
    if (this.voice) this.voice.muted = muted;
    this.ui.call.classList.toggle('is-muted', muted);
    var m = this.ui.mute;
    m.innerHTML = muted ? ICON.soundOff : ICON.sound;
    m.setAttribute('aria-pressed', muted ? 'true' : 'false');
    m.setAttribute('aria-label', muted ? 'Unmute Hannah' : 'Mute Hannah');
    m.title = muted ? 'Unmute' : 'Mute';
  };

  Conversation.prototype.setState = function (state, label) {
    var u = this.ui;
    u.role.setAttribute('data-state', state);
    u.state.textContent = label ? ' · ' + label : '';
    if (this.face) this.face.setMood({ listening: 'listening', thinking: 'thinking', speaking: 'speaking' }[state] || 'idle');
  };

  /* Messages */

  // In the side panel only the current exchange shows (the visitor's question and her answer), like a
  // caption under her video. Earlier lines are hidden first and removed at the next turn, so a
  // microphone attempt that hears nothing can bring her last sentence back (unturn).
  Conversation.prototype.turn = function (who) {
    if (!CONFIG.dock) return;
    if (who === 'user' || this.lastWho === 'hannah') {
      Array.prototype.slice.call(this.ui.log.children).forEach(function (el) {
        if (el.classList.contains('is-past')) el.remove(); else el.classList.add('is-past');
      });
    }
    this.lastWho = who;
  };
  Conversation.prototype.unturn = function () {
    if (!CONFIG.dock) return;
    Array.prototype.forEach.call(this.ui.log.querySelectorAll('.is-past'), function (el) { el.classList.remove('is-past'); });
    this.lastWho = 'hannah';
  };

  Conversation.prototype.bubble = function (who, text) {
    var u = this.ui;
    chatLog.add(who, text);
    this.turn(who);
    var row = h('div', { class: 'hn__msg hn__msg--' + who });
    if (who === 'hannah') row.appendChild(h('img', { class: 'hn__avatar', src: CONFIG.avatarUrl, alt: '' }));
    var body = h('div', { class: 'hn__msgBody' });
    var b = h('p', { class: 'hn__bubble' });
    if (who === 'hannah') {
      // the full text for screen readers at once; on screen it appears as she says it
      b.appendChild(h('span', { class: 'hn__sr', text: 'Hannah: ' + text }));
      var said = h('span', { class: 'hn__said', 'aria-hidden': 'true' });
      var rest = h('span', { class: 'hn__unsaid', 'aria-hidden': 'true', text: text });
      b.appendChild(said);
      b.appendChild(rest);
    } else {
      b.appendChild(h('span', { class: 'hn__sr', text: 'You: ' }));
      b.appendChild(document.createTextNode(text));
    }
    body.appendChild(b);
    body.appendChild(h('p', { class: 'hn__time', text: clock() }));
    row.appendChild(body);
    u.log.appendChild(row);
    this.scroll();
    return row;
  };

  Conversation.prototype.scroll = function () {
    var log = this.ui.log;
    log.scrollTo ? log.scrollTo({ top: log.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' }) : (log.scrollTop = log.scrollHeight);
  };

  function reveal(row, text, n) {
    var said = row.querySelector('.hn__said'), rest = row.querySelector('.hn__unsaid');
    if (!said) return;
    // never cut a word in half
    if (n < text.length) { var sp = text.lastIndexOf(' ', n); n = sp > 0 ? sp : 0; }
    if (said.textContent.length === n) return false;
    said.textContent = text.slice(0, n);
    rest.textContent = text.slice(n);
    return true;
  }

  /*
   * Hannah says something: a bubble that fills in word by word as her voice speaks it, and her
   * face lip-syncs to the same words. Resolves when she has finished.
   */
  // what her video plays for a reply: her clip of the visitor's name first (when the line starts
  // with it), then the sentence
  function partsOf(key, name) { return name ? [{ name: name }, key] : key; }

  Conversation.prototype.say = function (text, mood, row, key, name) {
    var self = this, token = this.token;
    if (this.saying) this.finishSaying();
    row = row || this.bubble('hannah', text);
    var s = { row: row, text: text, raf: 0 };
    this.saying = s;
    this.setState('speaking', 'Speaking');
    if (this.face && mood && mood !== 'speaking') this.face.setMood(mood);
    var player = this.player && this.player.manifest ? this.player : null;
    var parts = partsOf(key || text, name);
    var clip = player && player.has(parts);

    var tick = function (now) {
      if (self.saying !== s) return;
      var p = clip ? player.progress() : self.voice ? self.voice.progress(now) : 1;
      // keep the newest words in view while the bubble grows
      var n = Math.round(text.length * p);
      if (reveal(row, text, n)) self.ui.log.scrollTop = self.ui.log.scrollHeight;
      if (self.ui.pipCap) self.ui.pipCap.textContent = text;
      s.raf = requestAnimationFrame(tick);
    };
    var blocked = function () {
      if (token !== self.token) return;
      self.greetingBlocked = true;
      self.ui.tap.hidden = false;
    };
    if (clip) {
      // her real talking video for this sentence
      reveal(row, text, 0);
      s.raf = requestAnimationFrame(tick);
      return player.speak(parts, { onBlocked: blocked }).then(function (ok) {
        if (self.saying === s) self.finishSaying();
        return ok;
      });
    }
    if (player || !this.voice || muted || !this.voice.available()) {
      // no clip for this sentence (or no voice): she shows it in writing
      reveal(row, text, text.length);
      return new Promise(function (res) {
        // a moment to read before she moves on
        setTimeout(function () { if (self.saying === s) self.finishSaying(); res(true); }, Math.min(2400, 500 + text.length * 12));
      });
    }
    reveal(row, text, 0);
    s.raf = requestAnimationFrame(tick);
    return this.voice.speak(text, {
      onStart: function () { if (self.face && mood && mood !== 'speaking') self.face.setMood(mood); },
      onBlocked: blocked
    }).then(function (ok) {
      if (self.saying === s) self.finishSaying();
      return ok;
    });
  };

  Conversation.prototype.finishSaying = function () {
    var s = this.saying;
    if (!s) return;
    this.saying = null;
    cancelAnimationFrame(s.raf);
    reveal(s.row, s.text, s.text.length);
    this.setState('ready');
  };

  Conversation.prototype.greet = function () {
    var self = this, c = ctx();
    if (onDemo()) {
      this.showChips();
      emit(CONFIG.eventPrefix + 'hannah-ready', {});
      return;
    }
    var known = c.name ? String(c.name).trim().split(/\s+/)[0] : '';
    if (known && this.brain && this.brain.setName) this.brain.setName(known);
    var key = this.brain ? this.brain.greeting(known ? 'return' : this.ui.mode) : FALLBACK_KB.greeting.first;
    var text = this.localize({ text: key, key: key }).text;
    if (known) text = known + ', ' + text.charAt(0).toLowerCase() + text.slice(1);
    this.showChips();
    if (this.face) this.face.setMood('welcome');
    this.greetRow = this.bubble('hannah', text);
    this.greetText = text;
    this.greetKey = key;
    if (this.langsReady.length > 1) this.languagePicker(true);
    this.say(text, 'welcome', this.greetRow, key, known || undefined).then(function () { self.afterReply(); });
  };

  // suggested questions for where she is (business page, marketplace, My Account, CRM)
  Conversation.prototype.showChips = function () {
    var self = this, box = this.ui.chips;
    if (!box) return;
    box.innerHTML = '';
    (customChips || CHIPS[ctx().page] || CHIPS.business || []).forEach(function (q) {
      var b = h('button', { type: 'button', class: 'hn__chip', text: q });
      b.addEventListener('click', function () { self.fromVisitor(q); });
      box.appendChild(b);
    });
  };

  // a line from the host page (the product tour): true when she said it all, false when the visitor
  // interrupted (asked something, switched the mic on) or she was closed
  Conversation.prototype.present = function (text, name) {
    var self = this;
    // with the visitor's first name: her clip of their name, then the line ("Asha, hi, I'm Hannah…")
    var shown = name ? name + ', ' + text.charAt(0).toLowerCase() + text.slice(1) : text;
    if (this.closed) return Promise.resolve(false);
    this.token++;
    var token = this.token, asked = this.asked || 0;
    this.hush();
    this.finishSaying();
    if (this.ui.chips) this.ui.chips.classList.remove('is-used');
    return this.say(shown, 'speaking', null, text, name || undefined).then(function () {
      var ok = token === self.token && (self.asked || 0) === asked && !self.closed;
      if (ok) self.afterReply();
      return ok;
    });
  };

  // her video kept talking silently because the browser held back the sound: the visitor's first
  // touch anywhere turns it on, mid-sentence (true if it did)
  Conversation.prototype.soundOn = function () {
    if (!this.player || !this.player.unblock || !this.player.unblock()) return false;
    this.greetingBlocked = false;
    this.ui.tap.hidden = true;
    return true;
  };

  Conversation.prototype.replayGreeting = function () {
    var self = this;
    this.greetingBlocked = false;
    this.ui.tap.hidden = true;
    if (this.userSpoke || !this.greetRow) return;
    this.say(this.greetText, 'welcome', this.greetRow, this.greetKey).then(function () { self.afterReply(); });
  };

  /* The visitor speaks or types */

  Conversation.prototype.fromVisitor = function (text) {
    var self = this, token = this.token;
    this.asked = (this.asked || 0) + 1;
    emit(CONFIG.eventPrefix + 'hannah-asked', { text: text });
    this.userSpoke = true;
    this.greetingBlocked = false;
    this.ui.tap.hidden = true;
    this.hush();
    this.finishSaying();
    if (this.liveUser) { this.liveUser.remove(); this.liveUser = null; }
    this.bubble('user', text);
    var line = chatLog.last();
    // suggestions go once used, unless the page keeps its own (the product tour's "Continue the tour")
    if (this.ui.chips && !customChips) this.ui.chips.classList.add('is-used');
    this.hideNote();
    this.setState('thinking', 'Thinking');
    this.lastText = text;
    // answers TripGalileo's team approved come first, then her own knowledge, then the AI
    var local = learnedReply(text) ||
      (this.brain ? this.brain.reply(text) : { text: FALLBACK_KB.replies.unknownNexora[0], mood: 'apologetic', fallback: true });
    if (onDemo() && local && local.tour) {
      // "give me a tour" on the tour page: the page runs its own product tour
      if (this.brain && this.brain.state) this.brain.state.tour = -1;
      this.setState('ready');
      emit(CONFIG.eventPrefix + 'hannah-tour', {});
      return;
    }
    var t0 = performance.now();
    // the knowledge base answers what it knows (instant, exact, with navigation); anything else
    // goes to the AI on the server, grounded in the same knowledge base
    if (local && local.fallback && CONFIG.guideOnly) {
      if (line) line.unsure = true;
      local = { text: CONFIG.guideOnlyReply, mood: 'speaking', action: { type: 'chat', q: text } };
    }
    var answer = local && local.fallback ? this.askAI(text).then(function (ai) {
      // she could not really answer: "Hannah learning" in the CRM shows these first
      if (line && (!ai || ai.handoff)) line.unsure = true;
      if (!ai) return Object.assign({}, local, { action: local.action || { type: 'chat', q: text } });
      if (self.brain) self.brain.clearPending();
      return { text: ai.text, mood: 'speaking', action: ai.handoff ? { type: 'chat', q: text } : null };
    }) : Promise.resolve(local);
    answer.then(function (r) {
      if (token !== self.token || self.closed) return;
      if (r) { self.remember('user', text); self.remember('assistant', r.text); }
      if (r && self.player && r.text) self.player.preload(partsOf(r.key || r.text, r.name));
      // a short, natural pause before answering (the AI's own thinking time counts towards it)
      var pause = Math.max(0, 450 + Math.min(700, text.length * 8) - (performance.now() - t0));
      setTimeout(function () { if (token === self.token) self.respond(r); }, pause);
    });
    return line;
  };

  // Hannah answers: the guided tour moves the website, lead details are kept, actions run after
  Conversation.prototype.respond = function (r) {
    var self = this, token = this.token;
    if (this.closed) return;
    if (!r) { this.afterReply(); return; }
    // written in another language she speaks: switch, then answer it
    if (r.switchLang && this.brain && this.lastText) {
      var said = this.lastText;
      this.setLanguage(r.switchLang).then(function (ok) {
        if (token !== self.token || self.closed) return;
        var r2 = ok ? self.brain.reply(said) : null;
        if (!r2 || r2.switchLang) { self.afterReply(); return; }
        self.respond(r2);
      });
      return;
    }
    var tour = r.tour || null;
    if (tour && tour.step != null) { pip(true); showPhase(tour.phase); setPipButtons(false, tour.last); }
    else if (tour && tour.finish) pip(false);
    if (r.lead) saveLead(r.lead);
    this.say(this.localize(r).text, r.mood || 'speaking', null, r.key || r.text, r.name).then(function (ok) {
      if (token !== self.token || self.closed) return;
      if (r.action && r.action.type === 'languages') { self.languagePicker(); self.afterReply(); return; }
      if (tour && tour.step != null) {
        setPipButtons(true, tour.last);
        self.setState('ready');
        if (CONFIG.tourAutoNext) setTimeout(function () { if (token === self.token && !self.closed && ui && ui.pip) self.tourButton(true, true); }, CONFIG.tourAutoNext);
        return;
      }
      if (tour && tour.stop) { setTimeout(function () { if (token === self.token) leave(0); }, ok ? 400 : 1500); return; }
      if (r.action && r.action.type === 'chat') { act(r.action, r.lead); self.afterReply(); return; }
      if (r.action) { setTimeout(function () { if (token === self.token) act(r.action, r.lead); }, ok ? 250 : 900); return; }
      if (r.end) { self.handsFree = false; self.syncMic(); }
      self.afterReply();
    });
  };

  /* Languages ----------------------------------------------------------------------------------- */

  // the languages she speaks, as buttons in the chat (also under her greeting)
  Conversation.prototype.languagePicker = function (intro) {
    var self = this, u = this.ui;
    var labels = {};
    ((this.kb.languages || {}).list || []).forEach(function (l) { labels[l.code] = l.label; });
    var old = u.log.querySelector('.hn__langs');
    if (old) old.remove();
    var row = h('div', { class: 'hn__langs' + (intro ? ' hn__langs--intro' : ''), role: 'group', 'aria-label': 'Choose a language' });
    if (intro) row.appendChild(h('span', { class: 'hn__langsCap', text: 'Choose your language' }));
    // in the knowledge base's order: English, the Indian languages, then the rest of the world
    var order = ((this.kb.languages || {}).list || []).map(function (l) { return l.code; });
    var codes = this.langsReady.slice().sort(function (a, b) {
      var x = order.indexOf(a), y = order.indexOf(b);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
    });
    codes.forEach(function (code) {
      var label = labels[code] || code;
      var b = h('button', { class: 'hn__lang', type: 'button', lang: code, text: label });
      if (code === self.lang) b.setAttribute('aria-pressed', 'true');
      b.addEventListener('click', function () {
        row.remove();
        self.userSpoke = true;
        self.token++;
        self.hush();
        self.finishSaying();
        self.bubble('user', label);
        var token = self.token;
        self.setLanguage(code).then(function () {
          if (token !== self.token || self.closed) return;
          // at the very start she greets again in that language; later she just carries on in it
          var st = self.brain && self.brain.state;
          var key = st && st.stage === 'name' && !st.data.name ? self.greetKey : ((self.kb.replies || {}).langSwitched || self.greetKey);
          self.respond({ text: key, key: key, mood: 'welcome' });
        });
        u.input.focus();
      });
      row.appendChild(b);
    });
    u.log.appendChild(row);
    this.scroll();
  };

  // speech recognition language for each of her languages
  var SPEECH = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', mr: 'mr-IN', gu: 'gu-IN',
    pa: 'pa-IN', bn: 'bn-IN', or: 'or-IN', ur: 'ur-IN', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', pt: 'pt-BR', ja: 'ja-JP', zh: 'zh-CN' };

  // the visitor's language: her words (nexora/hannah-lang/<code>.json) and her videos in it
  Conversation.prototype.setLanguage = function (code) {
    var self = this;
    var pack = code === 'en' ? Promise.resolve(null) : this.packs[code] ? Promise.resolve(this.packs[code]) :
      fetch(CONFIG.langBase + code + '.json?v=' + CONFIG.videoVersion).then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    var clips = this.player && code !== 'en' ?
      this.player.addLanguage(code, CONFIG.videoBase + code + '/', CONFIG.videoBase + code + '/manifest.json?v=' + CONFIG.videoVersion) : Promise.resolve(true);
    return Promise.all([pack, clips]).then(function (res) {
      var p = res[0];
      if (code !== 'en' && !p) return false;
      if (p) self.packs[code] = p;
      self.lang = code;
      self.pack = p;
      if (self.brain) self.brain.setLanguage(code, p);
      if (self.player) self.player.setLanguage(code);
      // the microphone listens in the visitor's language too
      if (self.voice && self.voice.listener) self.voice.listener.lang = SPEECH[code] || 'en-IN';
      var ph = (p && p.placeholder) || (self.kb.greeting || {}).placeholder;
      if (ph) self.ui.input.placeholder = ph;
      try { sessionStorage.setItem(CONFIG.storageKey + '-lang', code); } catch (e) { /* private mode */ }
      return true;
    });
  };

  // what the chat shows for a reply, in the visitor's language (her video plays the same sentence's clip)
  Conversation.prototype.localize = function (r) {
    var key = String(r.key || r.text || '').replace(/\s+/g, ' ').trim();
    var line = this.pack && this.pack.lines && this.pack.lines[key];
    if (!line) return { text: r.text };
    var name = this.brain && this.brain.state.data.name ? this.brain.state.data.name.split(' ')[0] : '';
    var t = name ? line.text.replace(/\{name\}/g, name) : line.text.replace(/^\{name\}[,!،，、]?\s*/, '').replace(/\{name\}/g, '');
    return { text: t };
  };

  // the tour's own buttons
  Conversation.prototype.tourButton = function (next, auto) {
    if (!this.brain || this.closed) return;
    this.token++;
    this.hush();
    this.finishSaying();
    var r = next ? this.brain.tourNext() : this.brain.tourEnd();
    if (!auto) this.bubble('user', next ? 'Next' : 'End the tour');
    this.respond(r);
  };


  // the last few turns, so the AI understands follow-up questions
  Conversation.prototype.remember = function (role, content) {
    this.history.push({ role: role, content: String(content).slice(0, 600) });
    if (this.history.length > 8) this.history.splice(0, this.history.length - 8);
  };

  // ask the AI (Groq, through our server; the key never reaches the browser). Resolves with the
  // answer text, or null when the AI is unavailable, so the knowledge base answers instead.
  Conversation.prototype.askAI = function (text) {
    var self = this;
    if (!CONFIG.apiUrl || this.aiDown || !window.fetch) return Promise.resolve(null);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 9000);
    return fetch(CONFIG.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chat', message: text, history: this.history, context: ctx() }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          // not configured / not deployed: stop asking for the rest of the visit
          if (r.status === 404 || r.status === 405 || r.status === 403 || (j && j.error === 'not_configured')) self.aiDown = true;
          throw new Error((j && (j.detail || j.error)) || 'http ' + r.status);
        }
        return j && j.text ? { text: String(j.text), handoff: !!j.handoff } : null;
      });
    }).catch(function (e) {
      if (window.console) console.warn('[Hannah] AI unavailable, answering from the knowledge base:', e && e.message);
      return null;
    }).then(function (t) { clearTimeout(timer); return t; });
  };

  Conversation.prototype.afterReply = function () {
    if (this.closed) return;
    this.setState('ready');
    if (this.handsFree) this.listen();
    else if (this.face) this.face.setMood('idle');
  };

  /* Microphone */

  Conversation.prototype.listening = function () { return !!(this.voice && this.voice.listener.on); };

  Conversation.prototype.toggleMic = function () {
    this.handsFree = !this.handsFree;
    this.silent = 0;
    this.greetingBlocked = false;
    this.ui.tap.hidden = true;
    this.syncMic();
    if (this.handsFree) {
      this.recordingNotice();
      // talking over Hannah: she stops and listens (and a tour pauses, so it does not talk over the
      // visitor and throw away what they say)
      this.token++;
      this.hush();
      this.finishSaying();
      this.listen();
    } else {
      this.stopListening(false);
      this.setState('ready');
      if (this.voice) this.voice.listener.release();
    }
  };

  // Recording needs the visitor to know: the notice shows when the microphone is first turned on in
  // a visit, with a link to the privacy policy and a "Don't record my voice" button (remembered).
  var REC_KEY = 'tg-hannah-record';
  Conversation.prototype.recordingNotice = function () {
    var self = this, u = this.ui, listener = this.voice && this.voice.listener;
    if (!listener || !CONFIG.audioUrl || !listener.recorder.ok) return;
    var no = false, told = false;
    try { no = localStorage.getItem(REC_KEY) === 'no'; told = sessionStorage.getItem(REC_KEY) === 'told'; } catch (e) { /* private mode */ }
    listener.record = !no;
    if (no || told) return;
    try { sessionStorage.setItem(REC_KEY, 'told'); } catch (e) { /* private mode */ }
    u.recNote.hidden = false;
    if (!u.recNo.onclick) {
      u.recNo.onclick = function () {
        try { localStorage.setItem(REC_KEY, 'no'); } catch (e) { /* private mode */ }
        listener.record = false;
        listener.recorder.off = true;
        listener.release();
        self.dropRecordings = true;
        u.recNote.hidden = true;
        self.showNote('OK, your voice will not be recorded. What you say is still written in the chat.');
      };
    }
  };

  // Answers approved by TripGalileo staff in the CRM ("Hannah learning"), fetched once per visit.
  // A question matches when it has the same words, or nearly all the same words.
  var learned = null;
  function words(t) {
    return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(function (w) {
      return w && !/^(a|an|the|i|you|we|to|of|for|in|on|is|are|do|does|can|could|my|me|your|please|hi|hello|hannah)$/.test(w);
    });
  }
  function loadLearned() {
    if (learned || !CONFIG.apiUrl || !window.fetch) return;
    learned = [];
    fetch(CONFIG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'learned' }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        (j && Array.isArray(j.answers) ? j.answers : []).forEach(function (x) {
          var w = words(x.q);
          if (w.length && x.a) learned.push({ w: w, a: String(x.a) });
        });
      })
      .catch(function () { /* the AI still knows them */ });
  }
  function learnedReply(text) {
    if (!learned || !learned.length) return null;
    var w = words(text), best = null, bestScore = 0;
    if (!w.length) return null;
    learned.forEach(function (x) {
      var same = 0;
      w.forEach(function (t) { if (x.w.indexOf(t) >= 0) same++; });
      var score = same / (w.length + x.w.length - same);
      if (score > bestScore) { bestScore = score; best = x; }
    });
    var exact = bestScore === 1, close = bestScore >= 0.75 && w.length >= 3 && best.w.length >= 3;
    return best && (exact || close) ? { text: best.a, mood: 'speaking' } : null;
  }

  // a spoken question's recording → the CRM; the transcript line then links to it
  var audioCount = 0;
  Conversation.prototype.saveRecording = function (line, recording) {
    var self = this;
    if (!line || !recording || !CONFIG.audioUrl || !window.fetch) return;
    recording.then(function (blob) {
      if (!blob || self.dropRecordings || !chatLog.id()) return;
      var n = ++audioCount;
      var url = CONFIG.audioUrl + '?c=' + encodeURIComponent(chatLog.id()) + '&n=' + n;
      return fetch(url, { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob })
        .then(function (r) { if (r.ok) line.audio = n; });
    }).catch(function () { /* not saved: the words are still in the transcript */ });
  };

  Conversation.prototype.syncMic = function () {
    var u = this.ui, on = this.handsFree;
    [u.callMic, u.askMic].forEach(function (b) {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-on', on);
    });
    u.callMic.title = on ? 'Stop listening' : 'Talk with your voice';
    u.askMic.title = on ? 'Stop listening' : 'Speak';
  };

  Conversation.prototype.listen = function () {
    var self = this, token = this.token, lastNod = 0;
    if (!this.voice || this.closed || this.listening()) return;
    var started = this.voice.listener.start({
      onInterim: function (t) {
        if (token !== self.token) return;
        if (!self.liveUser) {
          self.liveUser = self.bubble('user', '');
          self.liveUser.classList.add('is-live');
        }
        var b = self.liveUser.querySelector('.hn__bubble');
        b.lastChild.textContent = t;
        self.scroll();
        var now = Date.now();
        if (self.face && now - lastNod > 2600) { lastNod = now; self.face.nod(); }
      },
      onFinal: function (t, recording) {
        if (token !== self.token) { if (recording) recording.then(function () {}); return; }
        self.silent = 0;
        self.saveRecording(self.fromVisitor(t), recording);
      },
      onError: function (code) {
        if (token !== self.token) return;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          self.handsFree = false; self.syncMic();
          self.showNote((self.kb.replies && self.kb.replies.micBlocked) || 'The microphone is blocked. You can type your question instead.');
        } else if (code === 'audio-capture') {
          self.handsFree = false; self.syncMic();
          self.showNote('No microphone was found. You can type your question instead.');
        } else if (code === 'network') {
          self.handsFree = false; self.syncMic();
          self.showNote('Voice input needs an internet connection. You can type your question instead.');
        }
      },
      onEnd: function (heard) {
        if (token !== self.token) return;
        if (self.liveUser && !heard) { self.liveUser.remove(); self.liveUser = null; self.unturn(); }
        if (heard || !self.handsFree || self.closed) return;
        if (self.saying) return;
        if (++self.silent >= CONFIG.silentRestarts) {
          self.handsFree = false; self.syncMic(); self.setState('ready');
          self.showNote('I stopped listening. Tap the microphone whenever you want to talk.');
          return;
        }
        setTimeout(function () { if (token === self.token && self.handsFree && !self.saying) self.listen(); }, 250);
      }
    });
    if (started) this.setState('listening', 'Listening');
    else if (this.handsFree) { this.handsFree = false; this.syncMic(); }
  };

  Conversation.prototype.stopListening = function (discard) {
    if (this.voice) this.voice.listener.stop(discard);
    if (this.liveUser && discard) { this.liveUser.remove(); this.liveUser = null; this.unturn(); }
  };

  Conversation.prototype.showNote = function (t) { this.ui.note.textContent = t; this.ui.note.hidden = false; };
  Conversation.prototype.hideNote = function () { this.ui.note.hidden = true; };

  Conversation.prototype.restart = function () {
    this.token++;
    this.hush();
    this.stopListening(true);
    this.finishSaying();
    this.handsFree = false;
    this.syncMic();
    this.userSpoke = false;
    this.ui.log.innerHTML = '';
    this.lastWho = null;
    this.hideNote();
    if (this.brain) this.brain = window.NexoraHannahBrain(this.kb);
    this.greet();
  };

  Conversation.prototype.close = function () {
    chatLog.flush();
    this.closed = true;
    this.token++;
    this.hush();
    if (this.voice) { this.stopListening(true); this.voice.listener.release(); }
    if (this.player) this.player.destroy();
    if (this.saying) cancelAnimationFrame(this.saying.raf);
    this.saying = null;
    if (this.face) this.face.destroy();
    if (this.onFs) {
      document.removeEventListener('fullscreenchange', this.onFs);
      document.removeEventListener('webkitfullscreenchange', this.onFs);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    }
  };

  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { /* old browser */ }
  }

  // tour steps / "phase" actions → sections of the business page
  var SECTIONS = CONFIG.sections || {};

  // Hannah acts on a request
  function act(action, lead) {
    if (!action) return;
    if (onDemo() && action.type === 'phase') { emit(CONFIG.eventPrefix + 'hannah-show', { phase: action.phase || 0 }); return; }
    if (onDemo() && action.type === 'panel') { emit(CONFIG.eventPrefix + 'hannah-demo', lead || savedLead() || {}); return; }
    if (action.type === 'phase') { if (CONFIG.dock) scrollToSection(action.phase || 0); else leave(action.phase || 0); }
    else if (action.type === 'panel') { leave(0); setTimeout(function () { emit(CONFIG.eventPrefix + 'hannah-demo', lead || savedLead() || {}); }, 450); }
    else if (action.type === 'page') {
      if (!CONFIG.dock) leave(0);
      setTimeout(function () { emit(CONFIG.eventPrefix + 'hannah-navigate', { to: action.to || '/explore' }); }, CONFIG.dock ? 0 : 300);
    }
    else if (action.type === 'enter') { if (!CONFIG.dock) leave(0); }
    else if (action.type === 'chat') { chatButton(action.q || ''); }
  }

  // "Continue in chat": hands the question to the website's AI chat assistant (it listens for tg:open-chat)
  function chatButton(q) {
    if (!ui || !ui.log || CONFIG.chatHandoff === false) return;
    var b = h('button', { type: 'button', class: 'hn__chip hn__handoff', text: 'Ask Lexi, our chat assistant \u2192' });
    b.addEventListener('click', function () { emit(CONFIG.eventPrefix + 'open-chat', { question: q }); });
    var row = h('div', { class: 'hn__msg hn__msg--hannah hn__msg--action' }, [b]);
    ui.log.appendChild(row);
    if (ui.convo) ui.convo.scroll();
  }

  /* The visitor's details (lead): kept in this tab and sent to the site, which saves it in the CRM */

  var LEAD_KEY = CONFIG.storageKey + '-lead';
  function saveLead(d) {
    d = Object.assign({}, d, { at: new Date().toISOString(), page: location.href });
    try { sessionStorage.setItem(LEAD_KEY, JSON.stringify(d)); } catch (e) { /* private mode */ }
    emit(CONFIG.eventPrefix + 'hannah-lead', d);
  }
  function savedLead() {
    try { return JSON.parse(sessionStorage.getItem(LEAD_KEY) || 'null'); } catch (e) { return null; }
  }

  /* Every conversation goes to the CRM (api/chat-log.php) as an enquiry with the whole transcript.
     It is sent when the visitor has been quiet for 2 minutes, closes Hannah or leaves the page;
     whatever is said after that is sent later as the next part. Nothing is sent until the visitor
     has said something. */
  var chatLog = (function () {
    var id = '', part = 1, turns = [], timer = 0, lastLine = null;
    function newId() {
      var a = new Uint8Array(12);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
      else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
      return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    function fromVisitor() { return turns.some(function (t) { return t.who === 'user'; }); }
    function add(who, text) {
      text = String(text || '').replace(/\s+/g, ' ').trim();
      if (!CONFIG.chatLogUrl || !text) return;
      if (!id) id = newId();
      turns.push({ who: who === 'user' ? 'user' : 'bot', text: text.slice(0, 1500), at: new Date().toISOString() });
      lastLine = turns[turns.length - 1];
      if (!fromVisitor() && turns.length > 40) turns.shift();   // a long tour with no questions: keep the latest lines
      clearTimeout(timer);
      timer = setTimeout(flush, 120000);
      if (turns.length >= 100) flush();
    }
    function flush() {
      clearTimeout(timer);
      if (!CONFIG.chatLogUrl || !fromVisitor()) return;
      var body = JSON.stringify({ bot: 'hannah', id: id, part: part, page: location.pathname, lead: savedLead() || undefined, turns: turns });
      turns = [];
      part++;
      try {
        fetch(CONFIG.chatLogUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: body.length < 60000 })
          .catch(function () { /* offline: this part is lost, the next one still goes */ });
      } catch (e) { /* very old browser */ }
    }
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    // the line just added (a recording or "could not answer" is noted on it until it is sent)
    return { add: add, flush: flush, last: function () { return lastLine; }, id: function () { return id; } };
  })();

  /* The guided tour: Hannah in a small window while the page scrolls to each section ---------- */

  function pip(on) {
    if (!ui || !!ui.pip === on) return;
    if (CONFIG.dock) { ui.pip = on; ui.root.classList.toggle('is-touring', on); return; }
    ui.pip = on;
    ui.root.classList.toggle('is-pip', on);
    ui.root.setAttribute('aria-modal', on ? 'false' : 'true');
    if (on) { remember(); setInert(false); html.classList.remove('nx-hannah'); }
    else { html.classList.add('nx-hannah'); setInert(true); ui.root.focus({ preventScroll: true }); }
  }
  function scrollToSection(phase) {
    var id = SECTIONS[phase];
    var tries = 0;
    if (id && !document.getElementById(id) && CONFIG.homePath !== false && location.pathname !== (CONFIG.homePath || '/')) {
      emit(CONFIG.eventPrefix + 'hannah-navigate', { to: CONFIG.homePath || '/' });
    }
    (function go() {
      var el = id && document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); spotlight(el); return; }
      if (++tries < 40) setTimeout(go, 150);
    })();
  }
  function spotlight(el) {
    var t = el.querySelector('.bz-head') || el;
    t.classList.remove('hn-spot');
    void t.offsetWidth;   // restart the animation if it is already showing
    t.classList.add('hn-spot');
    setTimeout(function () { t.classList.remove('hn-spot'); }, 2600);
  }
  function showPhase(phase) { if (ui && phase) scrollToSection(phase); }
  function setPipButtons(enabled, last) {
    if (!ui || !ui.pipNext) return;
    ui.pipNext.textContent = last ? 'Finish tour' : 'Next';
    ui.pipNext.disabled = false;
    ui.pipNext.classList.toggle('is-ready', enabled);
  }

  /* Opening and leaving ---------------------------------------------------------------------- */

  function setInert(on) {
    if (on) {
      Array.prototype.forEach.call(document.body.children, function (el) {
        if (el === ui.root || el.tagName === 'SCRIPT' || el.inert) return;
        el.inert = true;
        inerted.push(el);
      });
    } else {
      inerted.forEach(function (el) { el.inert = false; });
      inerted = [];
    }
  }

  function open(mode) {
    if (ui) return;
    ui = build(mode);
    document.body.appendChild(ui.root);
    if (CONFIG.dock) { setLauncher(false); html.classList.add('hn-docked'); }
    else { html.classList.add('nx-hannah'); setInert(true); }
    ui.convo = new Conversation(ui);
    ui.convo.start();
    ui.root.focus({ preventScroll: true });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (ui) ui.root.classList.add('is-in'); });
    });
  }

  function leave(phase) {
    if (!ui || ui.leaving) return;
    var closing = ui;
    closing.leaving = true;
    remember();
    closing.convo.close();
    if (!CONFIG.dock) setInert(false);
    html.classList.remove('nx-hannah');
    html.classList.remove('hn-docked');
    if (CONFIG.dock) setLauncher(true);
    closing.root.classList.add('is-leaving');
    ui = null;
    emit(CONFIG.eventPrefix + 'hannah-closed', {});
    setTimeout(function () { closing.root.remove(); }, reduceMotion ? 0 : 650);
    if (phase) setTimeout(function () { scrollToSection(phase); }, 350);
    else if (!CONFIG.dock && closing.mode !== 'return' && !closing.pip) window.scrollTo(0, 0);
  }

  // outside her product-tour page, opening Hannah takes the visitor there (q: a question to ask her)
  function openOrGo(q) {
    if (CONFIG.demoPath && location.pathname !== CONFIG.demoPath) {
      emit(CONFIG.eventPrefix + 'hannah-navigate', { to: CONFIG.demoPath + (q ? '?q=' + encodeURIComponent(q) : '') });
      return;
    }
    open('return');
    if (q) setTimeout(function () { if (ui && ui.convo) ui.convo.fromVisitor(q); }, 250);
  }

  ['pointerdown', 'keydown'].forEach(function (t) {
    document.addEventListener(t, function () { if (ui && ui.convo) ui.convo.soundOn(); }, true);
  });

  // any element with the open attribute (data-tg-hannah by default) opens her again
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[' + CONFIG.openAttr + ']');
    if (!b) return;
    e.preventDefault();
    openOrGo();
  });

  window.NexoraHannah = {
    open: function (q) { openOrGo(q); },
    // for the product-tour page: Hannah says a line; resolves true if she finished it uninterrupted
    present: function (text, name) { return ui && ui.convo ? ui.convo.present(text, name) : Promise.resolve(false); },
    // the host page's suggestions under her words
    chips: function (list) {
      customChips = list && list.length ? list : null;
      if (ui && ui.convo) { ui.convo.showChips(); ui.chips.classList.remove('is-used'); }
    },
    // stop talking and listening at once, but stay open (e.g. the page's session has ended)
    stop: function () {
      if (!ui || !ui.convo) return;
      var c = ui.convo;
      c.token++;
      c.hush();
      c.finishSaying();
      c.handsFree = false;
      c.syncMic();
      c.stopListening(true);
    },
    close: function () { leave(0); },
    enter: function (phase) { leave(phase || 0); },
    isOpen: function () { return !!ui; },
    lead: savedLead,
    // for manual testing in the console: NexoraHannah.ask('how much does it cost?')
    ask: function (text) { if (ui && ui.convo) ui.convo.fromVisitor(text); }
  };

  /* The floating "Ask Hannah" button ------------------------------------------------------------- */
  var launcher = null;
  function setLauncher(show) {
    if (!CONFIG.dock || !CONFIG.launcher) return;
    if (!launcher) {
      launcher = h('button', { type: 'button', class: 'hn-launch', 'aria-label': CONFIG.launcherLabel + ' — ' + CONFIG.launcherSub },
        [h('span', { class: 'hn-launch__pic' }, [h('img', { src: CONFIG.avatarUrl, alt: '' }), h('i', { class: 'hn-launch__dot', 'aria-hidden': 'true' })]),
         h('span', { class: 'hn-launch__txt' }, [h('b', { text: CONFIG.launcherLabel }), h('small', { text: CONFIG.launcherSub })]),
         h('em', { class: 'hn-launch__ai', text: 'AI' })]);
      launcher.addEventListener('click', function () {
        var seen = false;
        try { seen = !!sessionStorage.getItem(CONFIG.storageKey); } catch (e) { /* private mode */ }
        open(seen ? 'return' : 'welcome');
      });
      document.body.appendChild(launcher);
      requestAnimationFrame(function () { launcher.classList.add('is-in'); });
    }
    launcher.hidden = !show;
  }

  if (CONFIG.dock) {
    html.classList.remove('nx-hannah');
    setLauncher(true);
    if (/[?&](welcome|hannah)(=|&|$)/.test(location.search)) open('welcome');
  } else if (html.classList.contains('nx-hannah')) open('welcome');
})();
