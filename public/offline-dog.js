/*
 * Galileo, the TripGalileo dog: shown when the phone has no internet (the app's offline page and the
 * "No connection" screen). He sits and wags his tail; tap and he runs, jumping over suitcases.
 * Plain JavaScript, no files to load: it works offline. TGDog.mount(canvas) → stop()
 */
(function () {
  'use strict';
  var INK = '#26233A', PURPLE = '#5D5699', GOLD = '#D9AE55', CREAM = '#F3E6C8', FUR = '#C98B4A', FUR_D = '#9A6331';

  function mount(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var W = 0, H = 0, GROUND = 0;
    function size() {
      var r = canvas.getBoundingClientRect();
      W = r.width || 320; H = r.height || 160;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GROUND = H - 26;
    }
    size();

    var state = 'sit';            // sit → run → over
    var t = 0, speed = 0, score = 0, best = 0, y = 0, vy = 0, bags = [], next = 0, clouds = [], raf = 0, last = 0;
    try { best = +localStorage.getItem('tg.dog.best') || 0; } catch (e) { /* ignore */ }
    for (var c = 0; c < 3; c++) clouds.push({ x: Math.random() * W, y: 14 + Math.random() * 40, s: 0.6 + Math.random() * 0.6 });

    function reset() { speed = 4.2; score = 0; y = 0; vy = 0; bags = []; next = 60; state = 'run'; }
    function jump() {
      if (state === 'sit' || state === 'over') { reset(); return; }
      if (y === 0) vy = 11.2;
    }
    function onKey(e) { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); } }
    function onTap(e) { e.preventDefault(); jump(); }
    canvas.addEventListener('pointerdown', onTap);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', size);

    function rr(x, yy, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); }

    // the dog, standing on the ground at (x, ground - lift); legs move when running
    function dog(x, lift, running, sitting) {
      var g = GROUND - lift, k = Math.sin(t * 0.45), wag = Math.sin(t * (sitting ? 0.35 : 0.6)) * 0.6;
      ctx.save(); ctx.translate(x, g);
      // tail
      ctx.save(); ctx.translate(-20, sitting ? -16 : -26); ctx.rotate(-0.9 + wag);
      ctx.fillStyle = FUR; rr(-3, -16, 6, 18, 3); ctx.fill(); ctx.restore();
      // back legs and front legs
      ctx.fillStyle = FUR_D;
      if (sitting) { rr(-18, -10, 16, 10, 5); ctx.fill(); rr(8, -16, 6, 16, 3); ctx.fill(); rr(15, -16, 6, 16, 3); ctx.fill(); }
      else {
        var a = running ? k * 5 : 0;
        rr(-16 + a, -14, 6, 14, 3); ctx.fill(); rr(-8 - a, -14, 6, 14, 3); ctx.fill();
        rr(8 - a, -14, 6, 14, 3); ctx.fill(); rr(15 + a, -14, 6, 14, 3); ctx.fill();
      }
      // body
      ctx.fillStyle = FUR;
      if (sitting) { ctx.save(); ctx.translate(-2, -20); ctx.rotate(-0.45); rr(-16, -9, 34, 20, 10); ctx.fill(); ctx.restore(); }
      else { rr(-22, -32, 46, 20, 10); ctx.fill(); }
      // collar with a gold tag
      var hx = sitting ? 14 : 22, hy = sitting ? -40 : -36;
      ctx.fillStyle = PURPLE; rr(hx - 9, hy + 8, 13, 5, 2); ctx.fill();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(hx - 2, hy + 15, 2.6, 0, 7); ctx.fill();
      // head, muzzle, ear, eye, nose
      ctx.fillStyle = FUR; rr(hx - 8, hy - 12, 22, 20, 9); ctx.fill();
      ctx.fillStyle = CREAM; rr(hx + 6, hy - 3, 13, 10, 5); ctx.fill();
      ctx.fillStyle = FUR_D; ctx.save(); ctx.translate(hx - 4, hy - 9); ctx.rotate(0.25 + (running ? k * 0.15 : wag * 0.1)); rr(-5, 0, 9, 18, 4); ctx.fill(); ctx.restore();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + 7, hy - 4, 2.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + 18, hy - 1, 2.6, 0, 7); ctx.fill();
      if (state === 'over') { ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx + 5, hy - 6); ctx.lineTo(hx + 9, hy - 2); ctx.moveTo(hx + 9, hy - 6); ctx.lineTo(hx + 5, hy - 2); ctx.stroke(); }
      ctx.restore();
    }

    function bag(b) {
      ctx.save(); ctx.translate(b.x, GROUND);
      ctx.fillStyle = b.c; rr(0, -b.h, b.w, b.h, 4); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.w * 0.3, -b.h); ctx.lineTo(b.w * 0.3, -b.h - 6); ctx.lineTo(b.w * 0.7, -b.h - 6); ctx.lineTo(b.w * 0.7, -b.h); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(b.w * 0.2, -b.h + 4, 3, b.h - 8); ctx.fillRect(b.w * 0.7, -b.h + 4, 3, b.h - 8);
      ctx.restore();
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last < 15) return;
      last = now; t++;
      ctx.clearRect(0, 0, W, H);
      // clouds and ground
      ctx.fillStyle = '#ECEAF4';
      clouds.forEach(function (cl) {
        cl.x -= (state === 'run' ? speed * 0.15 : 0.15) * cl.s; if (cl.x < -60) cl.x = W + 20;
        ctx.beginPath(); ctx.arc(cl.x, cl.y, 10 * cl.s, 0, 7); ctx.arc(cl.x + 14 * cl.s, cl.y - 5 * cl.s, 13 * cl.s, 0, 7); ctx.arc(cl.x + 30 * cl.s, cl.y, 10 * cl.s, 0, 7); ctx.fill();
      });
      ctx.strokeStyle = '#CFCCE0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke();
      ctx.fillStyle = '#DAD7E8';
      for (var gx = -((t * (state === 'run' ? speed : 0)) % 40); gx < W; gx += 40) ctx.fillRect(gx, GROUND + 8, 10, 2);

      var dx = Math.min(70, W * 0.18);
      if (state === 'run') {
        score += speed / 40; speed = Math.min(10, speed + 0.0018);
        vy -= 0.62; y = Math.max(0, y + vy); if (y === 0) vy = 0;
        if (--next <= 0) {
          var big = Math.random() < 0.35;
          bags.push({ x: W + 10, w: big ? 30 : 22, h: big ? 34 : 24, c: [PURPLE, GOLD, '#8C86C2'][Math.floor(Math.random() * 3)] });
          next = 55 + Math.floor(Math.random() * 60) - speed * 2;
        }
        bags.forEach(function (b) { b.x -= speed; });
        bags = bags.filter(function (b) { return b.x > -40; });
        for (var i = 0; i < bags.length; i++) {
          var b = bags[i];
          if (b.x < dx + 24 && b.x + b.w > dx - 16 && y < b.h - 4) {
            state = 'over';
            if (score > best) { best = Math.floor(score); try { localStorage.setItem('tg.dog.best', String(best)); } catch (e) { /* ignore */ } }
          }
        }
      }
      bags.forEach(bag);
      dog(dx, y, state === 'run' && y === 0, state === 'sit');

      ctx.fillStyle = INK; ctx.textAlign = 'right'; ctx.font = '600 13px system-ui, sans-serif';
      if (state !== 'sit') ctx.fillText(String(Math.floor(score)).padStart(5, '0') + (best ? '   Best ' + best : ''), W - 8, 18);
      ctx.textAlign = 'center'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = PURPLE;
      if (state === 'sit') ctx.fillText(opts.hint || 'Tap to play while you wait', W / 2, 26);
      if (state === 'over') ctx.fillText('Oops! Tap to try again', W / 2, 26);
    }
    raf = requestAnimationFrame(frame);

    return function stop() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onTap);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', size);
    };
  }

  window.TGDog = { mount: mount };
})();
