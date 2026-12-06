/* Bierdeckel-Flip – die Grüne Dolde zum Ausprobieren (hopfentreff.de) */
(function () {
  'use strict';

  var canvas = document.getElementById('bd-canvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var box = document.getElementById('bd-box');

  var W = 800, H = 400;
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  var attemptsEl = document.getElementById('bd-attempts');
  var meterEl = document.getElementById('bd-meter');
  var meterLabel = document.getElementById('bd-meter-label');
  var barEl = document.getElementById('bd-bar');
  var fillEl = document.getElementById('bd-fill');
  var zonesEl = document.getElementById('bd-zones');
  var markerEl = document.getElementById('bd-marker');
  var cardEl = document.getElementById('bd-card');
  var cardTitle = document.getElementById('bd-card-title');
  var cardText = document.getElementById('bd-card-text');
  var cardBtn = document.getElementById('bd-card-btn');

  // ---------- Einstellungen (hier lässt sich die Schwierigkeit ändern) ----------
  var MAX_ATTEMPTS = 3;
  var TABLE_Y = 250, TABLE_X0 = 110, TABLE_X1 = 740;
  var R = 30;                       // Radius des Bierdeckels
  var L_MIN = 100, L_RANGE = 560;   // Reichweite: 100 bis 660 px
  var TOL = 20;                     // so genau muss die Landung sein (px)
  var HIT_SPOTS = [0.1, 0.5, 0.9];  // Treffpunkte für 1, 2 oder 3 volle Drehungen
  var TURN_TOL = 0.08;              // erlaubte Abweichung in Drehungen
  var BASE_SPEED = 0.75;            // Durchläufe des Balkens pro Sekunde
  var SPEED_UP = 1.18;              // pro Versuch schneller
  var GLASS_H = 84, GLASS_TOP = 26; // Höhe und halbe Mündungsbreite
  var RIM_Y = TABLE_Y - GLASS_H;

  var logoImg = new Image();
  logoImg.src = (box && box.dataset.logo) || '/images/logo.png';

  // ---------- Hintergrund (einmal vorgezeichnet) ----------
  var bg = document.createElement('canvas');
  bg.width = W * DPR; bg.height = H * DPR;
  (function () {
    var g = bg.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    var wall = g.createLinearGradient(0, 0, 0, 230);
    wall.addColorStop(0, '#F6EEDC'); wall.addColorStop(1, '#EBDDBF');
    g.fillStyle = wall; g.fillRect(0, 0, W, 232);
    g.fillStyle = '#2F4A2B'; g.fillRect(0, 232, W, 100);
    g.strokeStyle = '#4F6B3A'; g.lineWidth = 2.5;
    for (var x = 10; x < W; x += 80) {
      g.beginPath(); g.roundRect ? g.roundRect(x, 244, 72, 76, 5) : g.rect(x, 244, 72, 76); g.stroke();
    }
    g.fillStyle = '#7B4A24'; g.fillRect(0, 228, W, 9);
    var fl = g.createLinearGradient(0, 332, 0, 400);
    fl.addColorStop(0, '#8E5A2B'); fl.addColorStop(1, '#6F4120');
    g.fillStyle = fl; g.fillRect(0, 332, W, 68);
    g.fillStyle = '#5A3217'; g.fillRect(0, 332, W, 4);
    g.strokeStyle = 'rgba(106,63,29,.5)'; g.lineWidth = 2;
    [362, 388].forEach(function (y) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); });
    // Schatten und Tisch
    g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(430, 360, 330, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6F4120';
    g.fillRect(150, 272, 18, 88); g.fillRect(682, 272, 18, 88);
    g.fillStyle = '#5A3217'; g.fillRect(124, 272, 602, 12);
    g.fillStyle = '#8E5A2B'; g.beginPath();
    g.moveTo(TABLE_X0 + 6, TABLE_Y); g.lineTo(TABLE_X1 - 6, TABLE_Y);
    g.quadraticCurveTo(TABLE_X1, TABLE_Y, TABLE_X1, TABLE_Y + 6); g.lineTo(TABLE_X1, TABLE_Y + 16);
    g.quadraticCurveTo(TABLE_X1, TABLE_Y + 22, TABLE_X1 - 6, TABLE_Y + 22); g.lineTo(TABLE_X0 + 6, TABLE_Y + 22);
    g.quadraticCurveTo(TABLE_X0, TABLE_Y + 22, TABLE_X0, TABLE_Y + 16); g.lineTo(TABLE_X0, TABLE_Y + 6);
    g.quadraticCurveTo(TABLE_X0, TABLE_Y, TABLE_X0 + 6, TABLE_Y); g.fill();
    g.fillStyle = '#B07A42'; g.fillRect(TABLE_X0 + 4, TABLE_Y, TABLE_X1 - TABLE_X0 - 8, 6);
    g.strokeStyle = 'rgba(106,61,27,.35)'; g.lineWidth = 1.6;
    [[260, 8], [430, 14], [590, 9]].forEach(function (a) { g.beginPath(); g.moveTo(a[0], TABLE_Y + 8); g.lineTo(a[0] + 40, TABLE_Y + 8); g.stroke(); });
  })();

  // ---------- Zustand ----------
  var st = { mode: 'intro', attempt: 0, t0: 0, speed: BASE_SPEED, gx: 520, pStar: 0.5, p: 0, o: 0,
             handX: 100, flip: null, confetti: 0, wobbleT: -1, cardAction: null, lockAt: 0 };
  var results = [];   // 'miss' pro Versuch

  function tri(f) { f = f % 1; return f < 0.5 ? f * 2 : 2 - f * 2; }
  function now() { return performance.now(); }

  // ---------- Anzeige ----------
  function miniIcon(state) {
    if (state === 'won') {
      return '<svg width="30" height="30" viewBox="-4 -4 30 30" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="#C9DDB0" stroke="#2F4A2B" stroke-width="2"/><path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="#2F4A2B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    var fill = state === 'used' ? '#D8CDB4' : '#F6F0E4', stroke = state === 'used' ? '#9C927F' : '#2F4A2B';
    var x = state === 'used' ? '<path d="M7 7l8 8M15 7l-8 8" stroke="#9C927F" stroke-width="2" stroke-linecap="round"/>' : '<circle cx="11" cy="11" r="5" fill="none" stroke="#2F4A2B" stroke-width="1.5" opacity=".5"/>';
    var glow = state === 'now' ? '<circle cx="11" cy="11" r="12.5" fill="none" stroke="#E0A030" stroke-width="2"/>' : '';
    return '<svg width="30" height="30" viewBox="-4 -4 30 30" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/>' + x + glow + '</svg>';
  }
  function renderAttempts() {
    var h = '';
    for (var i = 0; i < MAX_ATTEMPTS; i++) {
      var s = i < st.attempt ? 'used' : (i === st.attempt && (st.mode === 'power' || st.mode === 'hit' || st.mode === 'flip') ? 'now' : 'free');
      if (i === st.attempt && st.mode === 'result') s = st.won ? 'won' : 'used';
      h += miniIcon(s);
    }
    attemptsEl.innerHTML = h;
    attemptsEl.setAttribute('aria-label', 'Versuch ' + Math.min(st.attempt + 1, MAX_ATTEMPTS) + ' von ' + MAX_ATTEMPTS);
  }
  function showCard(title, text, btn, action) {
    cardTitle.textContent = title; cardText.textContent = text; cardBtn.textContent = btn;
    cardEl.hidden = false; meterEl.hidden = true; st.cardAction = action;
  }
  function hideCard() { cardEl.hidden = true; st.cardAction = null; }
  function setZones(kind) {
    var h = '';
    if (kind === 'power') {
      h = '<span class="bd-zone" style="left:' + ((st.pStar - TOL / L_RANGE) * 100).toFixed(2) + '%;width:' + (2 * TOL / L_RANGE * 100).toFixed(2) + '%"></span>';
    } else {
      HIT_SPOTS.forEach(function (s) {
        var w = 2 * TURN_TOL / 2.5 * 100;
        h += '<span class="bd-zone" style="left:' + (s * 100 - w / 2).toFixed(2) + '%;width:' + w.toFixed(2) + '%"></span>';
      });
    }
    zonesEl.innerHTML = h;
  }

  // ---------- Ablauf ----------
  function startAttempt() {
    hideCard();
    st.mode = 'power';
    st.gx = 400 + Math.round(Math.random() * 220);
    st.pStar = (st.gx - TABLE_X0 - L_MIN) / L_RANGE;
    st.speed = BASE_SPEED * Math.pow(SPEED_UP, st.attempt);
    st.t0 = now(); st.lockAt = now() + 250;
    st.flip = null; st.wobbleT = -1; st.confetti = 0; st.handX = 100; st.attemptDone = false; st.won = false;
    meterEl.hidden = false; meterLabel.textContent = 'Kraft';
    setZones('power');
    renderAttempts();
  }
  function newGame() { st.attempt = 0; startAttempt(); }

  function lock() {
    var t = now();
    if (t < st.lockAt) return;
    var m = tri((t - st.t0) / 1000 * st.speed);
    if (st.mode === 'power') {
      st.p = m; st.mode = 'hit'; st.t0 = t; st.lockAt = t + 250;
      meterLabel.textContent = 'Treffpunkt'; setZones('hit');
    } else if (st.mode === 'hit') {
      st.o = m; launch(t);
    }
  }

  function launch(t) {
    var p = st.p, o = st.o, gx = st.gx;
    var turns = 0.75 + 2.5 * o, k = Math.round(turns * 2), turnErr = Math.abs(turns - Math.round(turns));
    var xl = TABLE_X0 + L_MIN + p * L_RANGE, dx = xl - gx;
    var res, landX = xl, landY = TABLE_Y - 3, onGlass = false, msg;
    if (Math.abs(dx) <= TOL) {
      onGlass = true; landX = gx; landY = RIM_Y - 3;
      if (turnErr <= TURN_TOL) res = 'win';
      else if (k % 2 === 1) { res = 'down'; msg = 'Der Bierdeckel liegt auf dem Glas, aber das Logo ist unten.'; }
      else { res = 'tilt'; msg = 'Der Bierdeckel landet schief und kippt vom Glas.'; }
    } else if (Math.abs(dx) <= TOL + 16) {
      res = 'glass'; landX = gx + (dx < 0 ? -50 : 50); msg = 'Der Bierdeckel stößt gegen das Glas.';
    } else if (dx < 0) { res = 'short'; msg = 'Zu kurz: der Bierdeckel bleibt vor dem Glas liegen.'; }
    else if (xl > TABLE_X1 - 12) { res = 'long'; landY = 352; msg = 'Viel zu weit: der Bierdeckel fliegt vom Tisch.'; }
    else { res = 'long'; msg = 'Zu weit: der Bierdeckel fliegt hinter das Glas.'; }
    var T = 750 + 0.6 * (landX - TABLE_X0);
    st.flip = { t0: t, startFlight: t + 70, T: T, x0: TABLE_X0, y0: TABLE_Y - 3, x1: landX, y1: landY,
                H: 115 + 0.1 * (landX - TABLE_X0), turns: turns, k: k, res: res, onGlass: onGlass, msg: msg, done: false };
    st.handX = 80 + o * 60;
    st.mode = 'flip';
    meterEl.hidden = true;
    renderAttempts();
  }

  function finish() {
    var f = st.flip;
    f.done = true;
    st.mode = 'result'; st.attemptDone = true;
    if (f.res === 'win') {
      st.won = true; st.confetti = now();
      renderAttempts();
      showCard('Geschafft!', 'Das Logo liegt oben. Die Gruppe zahlt deinen gesamten Hopfengenuss des Abends.', 'Nochmal', newGame);
    } else if (st.attempt + 1 < MAX_ATTEMPTS) {
      var left = MAX_ATTEMPTS - st.attempt - 1;
      renderAttempts();
      showCard('Daneben!', f.msg + ' Noch ' + left + (left === 1 ? ' Versuch.' : ' Versuche.'), 'Nächster Versuch', function () { st.attempt++; startAttempt(); });
    } else {
      renderAttempts();
      showCard('Leider nicht', 'Diesmal zahlst du selbst. Aber du darfst es noch einmal probieren.', 'Nochmal', newGame);
    }
  }

  // ---------- Zeichnen ----------
  function drawCoaster(x, y, theta) {
    var up = Math.cos(theta) > 0, ry = R * 0.42;
    ctx.save(); ctx.translate(x, y); ctx.rotate(theta);
    ctx.fillStyle = '#B8A782'; ctx.beginPath(); ctx.ellipse(0, 3, R, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = up ? '#F6F0E4' : '#E6DABB'; ctx.strokeStyle = '#B8A782'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, R, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (up) {
      if (logoImg.complete && logoImg.naturalWidth) {
        var lw = R * 1.86, lh = lw * 1.04 * 0.42;
        ctx.drawImage(logoImg, -lw / 2, -lh / 2, lw, lh);
      }
    } else {
      ctx.strokeStyle = '#C9B98F'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.64, ry * 0.64, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlass(gx, wobble) {
    ctx.save(); ctx.translate(gx, TABLE_Y); ctx.rotate(wobble);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 1, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    var g = ctx.createLinearGradient(0, -66, 0, -6);
    g.addColorStop(0, '#F0B840'); g.addColorStop(1, '#D98E1E');
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.strokeStyle = '#2F4A2B'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-GLASS_TOP, -GLASS_H); ctx.lineTo(GLASS_TOP, -GLASS_H); ctx.lineTo(17, -3); ctx.lineTo(-17, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-22, -66); ctx.lineTo(22, -66); ctx.lineTo(16, -7); ctx.lineTo(-16, -7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFDF6'; ctx.strokeStyle = '#2F4A2B'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-GLASS_TOP - 1, -GLASS_H + 2);
    ctx.bezierCurveTo(-GLASS_TOP - 7, -GLASS_H - 8, -16, -GLASS_H - 16, -8, -GLASS_H - 9);
    ctx.bezierCurveTo(-2, -GLASS_H - 17, 12, -GLASS_H - 17, 15, -GLASS_H - 8);
    ctx.bezierCurveTo(GLASS_TOP + 6, -GLASS_H - 10, GLASS_TOP + 4, -GLASS_H + 2, GLASS_TOP + 1, -GLASS_H + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function drawHand(hx, lift) {
    // Hand im Profil wie auf dem Foto: Zeigefinger gestreckt nach rechts, die anderen Finger
    // eingerollt, der Daumen liegt davor. Sie kommt von links und tippt den Bierdeckel von unten an.
    var SKIN = '#F2C9A1', SHADE = '#DDA97D', LINE = '#3B2B1A', NAIL = '#F9E1CC';
    var tx = 84 + (hx - 80) * 52 / 60, ty = 305 - lift;   // Fingerspitze
    var ox = tx - 69, oy = ty + 9;                          // Ursprung der Hand
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function seg(c, w, x0, y0, x1, y1) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

    // Unterarm und hochgekrempelter Ärmel
    var wx = ox - 44, wy = oy + 12;
    seg(LINE, 36, wx, wy, wx - 110, wy + 36); seg(SKIN, 31, wx, wy, wx - 110, wy + 36);
    seg(LINE, 54, wx - 36, wy + 12, wx - 130, wy + 42); seg('#FFFDF6', 49, wx - 36, wy + 12, wx - 130, wy + 42);
    seg('#E3DCCB', 6, wx - 28, wy - 14, wx - 44, wy + 38);

    // Hand (x zeigt zur Fingerspitze, y nach unten)
    ctx.translate(ox, oy);
    function cap(x0, y0, x1, y1, w, fill) { seg(LINE, w + 4.4, x0, y0, x1, y1); seg(fill || SKIN, w, x0, y0, x1, y1); }
    ctx.fillStyle = SKIN; ctx.strokeStyle = LINE; ctx.lineWidth = 2.4;
    rrect(-46, -16, 64, 52, 16); ctx.fill(); ctx.stroke();
    cap(6, -9, 62, -9, 14);
    seg(SHADE, 1.8, 26, -15, 26, -3); seg(SHADE, 1.8, 45, -15, 45, -3);
    var ys = [33, 21, 9], xs = [26, 30, 33];
    for (var i = 0; i < 3; i++) {
      cap(xs[i], ys[i], 3, ys[i], 12);
      ctx.fillStyle = NAIL; rrect(-1, ys[i] - 3.8, 7.5, 7.6, 3.2); ctx.fill();
    }
    cap(-8, -3, 25, 14, 13);
    ctx.save(); ctx.translate(25, 14); ctx.rotate(0.45); ctx.fillStyle = NAIL; rrect(-3.5, -4.2, 8, 8.4, 3.4); ctx.fill(); ctx.restore();
    ctx.restore();
  }

  function star(x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (var i = 0; i < 8; i++) { var a = Math.PI / 4 * i - Math.PI / 2, rr = i % 2 ? r * 0.32 : r; ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    ctx.closePath(); ctx.fill();
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0, W, H);

    var f = st.flip, tt = t || now();
    var wob = 0;
    if (st.wobbleT > 0) { var tau = (tt - st.wobbleT) / 1000; wob = 0.07 * Math.sin(22 * tau) * Math.exp(-5 * tau); }
    drawGlass(st.gx, wob);

    // Bierdeckel
    var cx = TABLE_X0, cy = TABLE_Y - 3, th = 0, lift = 0;
    if (f) {
      var el = tt - f.startFlight, u = el / f.T;
      lift = tt - f.t0 < 110 ? (tt - f.t0) / 110 * 42 : Math.max(0, 42 - (tt - f.t0 - 110) / 260 * 42);
      if (u < 0) { cx = f.x0; cy = f.y0; th = 0; }
      else if (u < 1) {
        cx = f.x0 + (f.x1 - f.x0) * u;
        cy = f.y0 + (f.y1 - f.y0) * u - 4 * f.H * u * (1 - u);
        th = 2 * Math.PI * f.turns * u;
      } else {
        var s = (tt - f.startFlight - f.T);
        cx = f.x1; cy = f.y1; th = 2 * Math.PI * f.turns;
        var target = Math.PI * f.k;
        th = th + (target - th) * Math.min(1, s / 200);
        if (f.res === 'glass' && f.wob0 === undefined) { f.wob0 = true; st.wobbleT = tt - 120; }
        if (f.res === 'short') { cx = f.x1 + 16 * (1 - Math.exp(-s / 120)); }
        if (f.res === 'long' && f.y1 === 352) { cy = f.y1; }
        if (f.res === 'tilt') {
          if (s > 220) {
            var q = Math.min(1, (s - 220) / 320);
            cx = f.x1 + 46 * q; cy = f.y1 + (TABLE_Y - 3 - f.y1) * q * q; th = target + (Math.PI * (f.k % 2 ? 1 : 2) - target) * q;
            if (!f.wob1) { f.wob1 = true; st.wobbleT = tt; }
          }
        }
      }
      if (f.res === 'long' && f.y1 === 352 && u >= 1) { cy = 352; }
      var endT = f.res === 'tilt' ? 760 : 520;
      if (!f.done && u >= 1 && (tt - f.startFlight - f.T) > endT) finish();
    }
    drawHand(st.mode === 'hit' ? 80 + tri((tt - st.t0) / 1000 * st.speed) * 60 : st.handX, lift);
    drawCoaster(cx, cy, th);

    // Glückwunsch-Funken
    if (st.confetti) {
      var ce = (tt - st.confetti) / 1000;
      if (ce < 3) {
        var a = Math.min(1, ce * 3) * (ce > 2.4 ? (3 - ce) / 0.6 : 1);
        ctx.globalAlpha = Math.max(0, a);
        var gx = st.gx;
        star(gx - 70, 120 - ce * 8, 16, '#FFFFFF'); star(gx + 74, 130 - ce * 6, 12, '#E0A030');
        star(gx - 20, 72 - ce * 8, 10, '#E0A030'); star(gx + 30, 92 - ce * 5, 14, '#FFFFFF'); star(gx - 110, 170 - ce * 4, 9, '#FFFFFF');
        ctx.globalAlpha = 1;
      }
    }

    // Balken
    if (st.mode === 'power' || st.mode === 'hit') {
      var m = tri((tt - st.t0) / 1000 * st.speed);
      fillEl.style.width = (m * 100).toFixed(1) + '%';
      markerEl.style.left = (m * 100).toFixed(1) + '%';
    }
  }

  function frame(ts) { draw(now()); requestAnimationFrame(frame); }

  // ---------- Steuerung ----------
  function action() {
    if (st.mode === 'power' || st.mode === 'hit') lock();
    else if (st.cardAction) st.cardAction();
  }
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) action(); }
  });
  canvas.addEventListener('touchstart', function (e) { e.preventDefault(); action(); }, { passive: false });
  canvas.addEventListener('mousedown', function () { action(); });
  cardBtn.addEventListener('click', function () { if (st.cardAction) st.cardAction(); });

  // ---------- Start ----------
  st.mode = 'intro';
  meterEl.hidden = true;
  cardTitle.textContent = 'Bierdeckel-Flip';
  cardText.textContent = 'Flippe den Bierdeckel von unten über die Tischkante auf dein Glas, mit dem Logo nach oben. Tippe erst bei der Kraft und dann beim Treffpunkt in den goldenen Bereich. Du hast drei Versuche.';
  cardBtn.textContent = 'Start';
  st.cardAction = newGame;
  renderAttempts();
  requestAnimationFrame(frame);
})();
