// Christmas Friends: photos cut into a chibi figure, wearing a Santa hat,
// saved only in this browser (IndexedDB) and dancing to the music in a row.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const t = (k) => window.XmasApp.t(k);
  const audio = window.XmasApp.audio;
  const W = 300, H = 400; // design space of the figure
  const MAX_BUDDIES = 16;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= storage (IndexedDB) ================= */
  const DB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("xmas-buddies", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("buddies", { keyPath: "id" });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = async (mode, fn) => {
      const db = await open();
      return new Promise((res, rej) => {
        const x = db.transaction("buddies", mode); const st = x.objectStore("buddies");
        const out = fn(st); x.oncomplete = () => res(out && out.result); x.onerror = () => rej(x.error);
      });
    };
    return {
      all: () => tx("readonly", (st) => st.getAll()),
      put: (rec) => tx("readwrite", (st) => st.put(rec)),
      del: (id) => tx("readwrite", (st) => st.delete(id)),
      clear: () => tx("readwrite", (st) => st.clear()),
    };
  })();

  /* ================= figure geometry ================= */
  const HEAD = { x: 150, y: 150, r: 95 };
  function headPath(ctx) { ctx.moveTo(HEAD.x + HEAD.r, HEAD.y); ctx.arc(HEAD.x, HEAD.y, HEAD.r, 0, Math.PI * 2); }
  function bodyPath(ctx) {
    ctx.moveTo(115, 230); ctx.roundRect(95, 228, 110, 128, [34, 34, 40, 40]);
    ctx.moveTo(84 + 22, 282); ctx.ellipse(84, 282, 22, 40, 0.45, 0, Math.PI * 2);
    ctx.moveTo(216 + 22, 282); ctx.ellipse(216, 282, 22, 40, -0.45, 0, Math.PI * 2);
    ctx.moveTo(122 + 28, 360); ctx.ellipse(122, 360, 28, 17, 0, 0, Math.PI * 2);
    ctx.moveTo(178 + 28, 360); ctx.ellipse(178, 360, 28, 17, 0, 0, Math.PI * 2);
  }
  function figurePath(ctx, headOnly) { ctx.beginPath(); headPath(ctx); if (!headOnly) bodyPath(ctx); }

  function drawSuit(ctx) {
    ctx.save();
    // boots
    ctx.fillStyle = "#1d1d1f";
    figurePath(ctx); ctx.clip();
    ctx.fillRect(0, 335, W, 80);
    // red suit
    ctx.beginPath(); ctx.rect(0, 200, W, 140);
    const g = ctx.createLinearGradient(0, 230, 0, 350); g.addColorStop(0, "#e2363f"); g.addColorStop(1, "#a51d27");
    ctx.fillStyle = g; ctx.fill();
    // white fur: collar, cuffs, front stripe, hem
    ctx.fillStyle = "#fbf7ef";
    ctx.fillRect(140, 228, 20, 110);
    ctx.beginPath(); ctx.ellipse(150, 236, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(66, 312, 18, 10, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(234, 312, 18, 10, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(90, 330, 120, 12);
    // belt + buckle
    ctx.fillStyle = "#1d1d1f"; ctx.fillRect(90, 290, 120, 15);
    ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 4; ctx.strokeRect(138, 288, 24, 19);
    ctx.restore();
  }

  function drawHat(ctx) {
    ctx.save();
    ctx.translate(150, 100); ctx.rotate(-0.08); ctx.translate(-150, -100);
    // red cone flopping to the right
    const g = ctx.createLinearGradient(60, 20, 240, 110);
    g.addColorStop(0, "#f04650"); g.addColorStop(0.6, "#c8323c"); g.addColorStop(1, "#8f1d26");
    ctx.beginPath();
    ctx.moveTo(62, 102);
    ctx.bezierCurveTo(68, 28, 160, -4, 226, 26);
    ctx.quadraticCurveTo(266, 44, 258, 78);
    ctx.bezierCurveTo(232, 58, 214, 72, 240, 102);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.12)";
    ctx.beginPath(); ctx.moveTo(180, 100); ctx.bezierCurveTo(200, 60, 215, 45, 240, 40); ctx.quadraticCurveTo(250, 60, 240, 100); ctx.fill();
    // fluffy band
    ctx.fillStyle = "#fbf7ef"; ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.beginPath(); ctx.roundRect(46, 88, 208, 36, 18); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#ffffff";
    for (let x = 56; x <= 244; x += 14) { ctx.beginPath(); ctx.arc(x, 92 + (x % 28 ? 2 : -1), 8, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 7, 120, 7, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#e8e2d6";
    for (let x = 62; x <= 238; x += 22) { ctx.beginPath(); ctx.arc(x, 108, 2.2, 0, Math.PI * 2); ctx.fill(); }
    // pompom
    const pg = ctx.createRadialGradient(252, 74, 3, 258, 80, 22); pg.addColorStop(0, "#fff"); pg.addColorStop(1, "#ddd6c8");
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(258, 80, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // photo transform: centre, scale, rotation
  function drawPhoto(ctx, img, tf, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(tf.x, tf.y); ctx.rotate(tf.rot); ctx.scale(tf.s, tf.s);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }

  // Stroke only the outer edge of the figure (not where arms/feet overlap the body):
  // stroke on a scratch canvas, then erase everything inside the figure.
  function outerOutline(ctx, style) {
    const c = document.createElement("canvas"); c.width = ctx.canvas.width; c.height = ctx.canvas.height;
    const o = c.getContext("2d"); o.setTransform(ctx.getTransform());
    style(o); figurePath(o); o.stroke();
    o.globalCompositeOperation = "destination-out"; figurePath(o); o.fill();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore();
  }

  function render(ctx, img, tf, { preview, suit }) {
    ctx.clearRect(0, 0, W, H);
    if (preview) {
      ctx.fillStyle = "#0b1218"; ctx.fillRect(0, 0, W, H);
      drawPhoto(ctx, img, tf, 0.3);
    } else {
      // white sticker border with a soft shadow
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 12; ctx.lineJoin = "round";
      figurePath(ctx); ctx.stroke();
      ctx.restore();
    }
    if (suit) drawSuit(ctx);
    ctx.save(); figurePath(ctx, suit); ctx.clip(); drawPhoto(ctx, img, tf); ctx.restore();
    if (preview) {
      outerOutline(ctx, (o) => { o.setLineDash([9, 7]); o.lineWidth = 5; o.strokeStyle = "#e9c46a"; });
    } else if (suit) {
      ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; figurePath(ctx, true); ctx.stroke(); ctx.restore();
    }
    drawHat(ctx);
  }

  /* ================= editor ================= */
  const dlg = $("#buddy-editor"), cv = $("#buddy-canvas"), cx = cv.getContext("2d");
  cx.scale(cv.width / W, cv.height / H);
  let queue = [], queueTotal = 0, img = null, tf = null, base = 1;
  const zoomEl = $("#ed-zoom"), rotEl = $("#ed-rotate"), suitEl = $("#ed-suit");

  const draw = () => img && render(cx, img, tf, { preview: true, suit: suitEl.checked });
  async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode(); return im;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  async function nextInQueue() {
    while (queue.length) {
      const file = queue.shift();
      try { img = await loadImage(file); } catch { $("#buddy-count").textContent = t("badImage"); continue; }
      // cover the head circle by default; the face usually sits in the upper part of a photo
      base = Math.max(250 / img.width, 330 / img.height); // cover the whole figure
      tf = { x: 150, y: 215, s: base, rot: 0 };
      zoomEl.value = 0; rotEl.value = 0;
      $("#editor-queue").textContent = queueTotal > 1 ? `${queueTotal - queue.length} / ${queueTotal}` : "";
      $("#ed-skip").hidden = queue.length === 0;
      if (!dlg.open) dlg.showModal();
      draw(); return;
    }
    img = null; if (dlg.open) dlg.close();
  }
  $("#buddy-file").addEventListener("change", (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|avif)$/i.test(f.name));
    e.target.value = "";
    if (!files.length) return;
    queue = files; queueTotal = files.length; nextInQueue();
  });
  zoomEl.addEventListener("input", () => { tf.s = base * Math.exp(+zoomEl.value); draw(); });
  rotEl.addEventListener("input", () => { tf.rot = (+rotEl.value * Math.PI) / 180; draw(); });
  suitEl.addEventListener("change", draw);
  $("#ed-cancel").addEventListener("click", () => { queue = []; img = null; dlg.close(); });
  $("#ed-skip").addEventListener("click", nextInQueue);
  dlg.addEventListener("cancel", () => { queue = []; img = null; });

  // drag / pinch / wheel on the canvas
  const pts = new Map(); let pinch = null;
  const toDesign = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
  function zoomAt(p, factor) {
    const ns = Math.min(base * Math.exp(2), Math.max(base * Math.exp(-1.5), tf.s * factor)); const f = ns / tf.s;
    tf.x = p.x + (tf.x - p.x) * f; tf.y = p.y + (tf.y - p.y) * f; tf.s = ns;
    zoomEl.value = Math.log(tf.s / base); draw();
  }
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, toDesign(e)); pinch = null; });
  cv.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId) || !tf) return;
    const p = toDesign(e), prev = pts.get(e.pointerId);
    if (pts.size === 1) { tf.x += p.x - prev.x; tf.y += p.y - prev.y; pts.set(e.pointerId, p); draw(); return; }
    pts.set(e.pointerId, p);
    const [a, b] = [...pts.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) { tf.x += mid.x - pinch.mid.x; tf.y += mid.y - pinch.mid.y; zoomAt(mid, d / pinch.d); }
    pinch = { d, mid };
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { if (!tf) return; e.preventDefault(); zoomAt(toDesign(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

  $("#ed-ok").addEventListener("click", async () => {
    if (!img) return;
    const out = document.createElement("canvas"); out.width = W; out.height = H;
    render(out.getContext("2d"), img, tf, { preview: false, suit: suitEl.checked });
    const blob = await new Promise((r) => out.toBlob(r, "image/png"));
    const rec = { id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), blob, created: Date.now() };
    try { await DB.put(rec); } catch (err) { console.warn("Could not save buddy", err); }
    buddies.push({ ...rec, url: URL.createObjectURL(blob) });
    while (buddies.length > MAX_BUDDIES) removeBuddy(buddies[0].id);
    renderRow(rec.id);
    nextInQueue();
  });

  /* ================= the dancing row ================= */
  const row = $("#buddy-row");
  let buddies = [];
  let showRow = JSON.parse(localStorage.getItem("xmas.showBuddies") ?? "true");

  function renderRow(newId) {
    row.innerHTML = "";
    buddies.forEach((b, i) => {
      const el = document.createElement("div"); el.className = "buddy" + (b.id === newId ? " arrive" : "");
      el.dataset.id = b.id;
      el.innerHTML = `<div class="buddy-body"><img alt="" draggable="false"></div><button class="buddy-x" type="button">×</button>`;
      $("img", el).src = b.url;
      const x = $(".buddy-x", el); x.title = x.ariaLabel = t("removeBuddy");
      x.addEventListener("click", (e) => { e.stopPropagation(); removeBuddy(b.id); renderRow(); });
      el.addEventListener("click", () => jump(el, 1.7));
      row.appendChild(el);
    });
    row.hidden = !showRow || !buddies.length;
    document.body.classList.toggle("has-buddies", !row.hidden);
    const n = buddies.length;
    $("#buddy-count").textContent = t("buddyCount")(n);
    $("#buddy-clear").hidden = !n;
    $("#buddy-show").setAttribute("aria-pressed", showRow);
    row.style.setProperty("--n", Math.max(n, 1));
  }
  function removeBuddy(id) {
    const b = buddies.find((x) => x.id === id); if (!b) return;
    URL.revokeObjectURL(b.url); buddies = buddies.filter((x) => x.id !== id); DB.del(id).catch(() => {});
  }
  $("#buddy-show").addEventListener("click", () => { showRow = !showRow; localStorage.setItem("xmas.showBuddies", showRow); renderRow(); });
  let clearArmed = false, clearTimer;
  $("#buddy-clear").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (!clearArmed) { clearArmed = true; btn.textContent = t("confirmDelete"); clearTimeout(clearTimer); clearTimer = setTimeout(() => { clearArmed = false; btn.textContent = t("clearBuddies"); }, 3000); return; }
    clearArmed = false; btn.textContent = t("clearBuddies");
    buddies.forEach((b) => URL.revokeObjectURL(b.url)); buddies = []; DB.clear().catch(() => {}); renderRow();
  });
  addEventListener("xmas:lang", () => renderRow());

  DB.all().then((recs) => {
    buddies = (recs || []).sort((a, b) => a.created - b.created).map((r) => ({ ...r, url: URL.createObjectURL(r.blob) }));
    renderRow();
  }).catch(() => renderRow());

  /* ================= dancing to the music ================= */
  // Over http(s) we listen to the music to find its beat. Opened as a local file the browser
  // would silence analysed audio, so there we dance to a steady beat instead.
  let analyser = null, freq = null;
  function setupAnalyser() {
    if (analyser || location.protocol === "file:") return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const src = ac.createMediaElementSource(audio);
      analyser = ac.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.6;
      src.connect(analyser); analyser.connect(ac.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
      audio.addEventListener("play", () => ac.resume());
      ac.resume();
    } catch (err) { console.warn("Beat analysis unavailable", err); analyser = null; }
  }
  audio.addEventListener("play", setupAnalyser);

  // Each buddy is a little spring-mass toy:
  //  - "q" is a jelly spring for squash (−) / stretch (+), under-damped so it wobbles;
  //  - "y" is the jump height, with gravity;
  //  - "rot" follows the sway target through a softer spring, so it overshoots a bit.
  // A jump = crouch (squash) → launch (stretch) → fly → land (squash + wobble).
  const G = 10;              // gravity, in buddy-heights per s²
  const V0 = 1.75;           // launch speed for a normal beat → about 15% of its height
  const SQ_K = 260, SQ_C = 12;    // jelly spring (low damping = more wobble)
  const ROT_K = 90, ROT_C = 11;  // sway spring
  const CROUCH = 0.085;          // seconds of crouch before take-off
  const states = new WeakMap();
  const stateOf = (el) => {
    let st = states.get(el);
    if (!st) states.set(el, (st = { q: 0, qv: 0, y: 0, vy: 0, rot: 0, rv: 0, air: false, crouchAt: 0, launchAt: 0, str: 1 }));
    return st;
  };
  function jump(el, strength = 1, delay = 0) {
    if (reduceMotion) return;
    const st = stateOf(el), now = performance.now() / 1000;
    if (st.air || st.launchAt > now - 0.05) return;       // already on the way up
    st.str = strength; st.crouchAt = now + delay; st.launchAt = st.crouchAt + CROUCH;
  }
  function stepBuddy(st, dt, now, target) {
    if (st.crouchAt && now >= st.crouchAt) { st.qv -= 3.4 * st.str; st.crouchAt = 0; }              // crouch
    if (st.launchAt && now >= st.launchAt) {                                                           // take off
      st.vy = -V0 * Math.sqrt(st.str); st.air = true; st.qv += 5 * st.str; st.launchAt = 0;
    }
    if (st.air) {
      st.vy += G * dt; st.y += st.vy * dt;
      if (st.y >= 0 && st.vy > 0) { st.qv -= Math.min(5, st.vy * 2.4); st.y = 0; st.vy = 0; st.air = false; } // land
    }
    st.qv += (-SQ_K * st.q - SQ_C * st.qv) * dt; st.q += st.qv * dt;
    st.rv += (ROT_K * (target - st.rot) - ROT_C * st.rv) * dt; st.rot += st.rv * dt;
  }

  let phase = 0, amp = 0, energyAvg = 0, lastBeat = 0, last = performance.now();
  function onBeat(strength) {
    [...row.children].forEach((el, i) => jump(el, strength * (0.9 + Math.random() * 0.2), i * 0.045 + Math.random() * 0.02));
  }
  function tick(nowMs) {
    const dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
    const now = nowMs / 1000;
    const playing = !audio.paused && !audio.ended;
    if (playing && analyser) {
      analyser.getByteFrequencyData(freq);
      let sum = 0; for (let i = 1; i < 12; i++) sum += freq[i]; const energy = sum / (11 * 255);
      energyAvg += (energy - energyAvg) * 0.05;
      if (energy > energyAvg * 1.18 && energy > 0.25 && nowMs - lastBeat > 380) {
        lastBeat = nowMs; onBeat(Math.max(0.6, Math.min(1.3, (energy / Math.max(energyAvg, 0.01) - 1) * 3)));
      }
    } else if (playing && nowMs - lastBeat > 650) { lastBeat = nowMs; onBeat(0.8); }
    const targetAmp = reduceMotion ? 2 : playing ? 6 + 7 * Math.min(1, analyser ? energyAvg * 1.6 : 0.6) : 1.2;
    amp += (targetAmp - amp) * Math.min(1, dt * 3);
    phase += dt * Math.PI * 2 * (playing ? 0.85 : 0.3);
    if (!row.hidden) {
      const els = row.children;
      for (let i = 0; i < els.length; i++) {
        const el = els[i], st = stateOf(el), body = el.firstChild;
        const target = amp * Math.sin(phase + i * 0.7);
        // small fixed steps keep the springs stable even when a frame is slow
        let left = dt; while (left > 1e-4) { const h = Math.min(left, 1 / 240); stepBuddy(st, h, now, target); left -= h; }
        const h = el.offsetHeight || 120;
        const airStretch = st.air ? Math.min(0.08, Math.abs(st.vy) * 0.03) : 0;
        const sy = Math.max(0.72, Math.min(1.3, 1 + st.q + airStretch));
        const sx = 1 - (sy - 1) * 0.6;               // keep the volume: squashed = wider
        body.style.transform = `translateY(${(st.y * h).toFixed(1)}px) rotate(${st.rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
