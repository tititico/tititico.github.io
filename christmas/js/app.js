(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem("xmas." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("xmas." + k, JSON.stringify(v)); } catch {} },
  };
  const SONGS = window.SONGS, IMAGES = window.IMAGES;
  const byId = Object.fromEntries(SONGS.map((s) => [s.id, s]));
  const fmt = (t) => { t = Math.max(0, Math.floor(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= i18n ================= */
  const guessLang = () => { const l = (navigator.language || "en").toLowerCase(); return l.startsWith("zh") ? "zh" : l.startsWith("ja") ? "ja" : "en"; };
  const linkedLang = new URLSearchParams(location.search).get("lang");
  const savedLang = store.get("lang", null);
  let lang = [linkedLang, savedLang].find(l => Object.hasOwn(I18N, l)) || guessLang();
  const t = (k) => (I18N[lang][k] ?? I18N.en[k] ?? k);
  const songName = (s) => s.name[lang] || s.name.en;
  const songSub = (s) => s.user ? t("myMusic") : lang === "en" ? s.performer : `${s.name.en} · ${s.performer}`;

  function applyLang() {
    document.documentElement.lang = t("htmlLang");
    document.title = t("title");
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); el.title = t(el.dataset.i18nAria); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$(".lang button").forEach((b) => {
      b.classList.toggle("on", b.dataset.lang === lang);
      b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
    });
    updateFireButtons(); updateMode(); renderPlaylistSelect(); renderSongs(); updateNow(); updatePlayBtn(); updateCountdown(); updateCaption();
    $("#edit-list").textContent = editing ? t("done") : t("editList");
    resetDeleteBtn(); updateViewButtons();
    dispatchEvent(new Event("xmas:lang"));
  }
  $$(".lang button").forEach((b) => b.addEventListener("click", () => {
    lang = b.dataset.lang;
    store.set("lang", lang);
    applyLang();
    const url = new URL(location.href);
    if (url.searchParams.has("lang") && url.protocol !== "file:") {
      url.searchParams.set("lang", lang);
      history.replaceState(history.state, "", url);
    }
  }));

  /* ================= garland ================= */
  function buildGarland() {
    const g = $(".garland"); g.innerHTML = "";
    const colors = ["#ff4d4d", "#ffd166", "#4dd2ff", "#7cff7c", "#ff8ad8", "#ffb347"];
    const n = Math.max(10, Math.floor(innerWidth / 46));
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span"); b.className = "bulb";
      b.style.setProperty("--c", colors[i % colors.length]);
      b.style.setProperty("--d", `${(Math.random() * 2.4).toFixed(2)}s`);
      g.appendChild(b);
    }
  }
  buildGarland();
  let gTimer; addEventListener("resize", () => { clearTimeout(gTimer); gTimer = setTimeout(buildGarland, 200); });

  /* ================= countdown ================= */
  function updateCountdown() {
    const now = new Date();
    let target = new Date(now.getFullYear(), 11, 25);
    const el = $("#countdown");
    if (now.getMonth() === 11 && now.getDate() === 25) { el.innerHTML = t("christmasDay"); return; }
    if (now > target) target = new Date(now.getFullYear() + 1, 11, 25);
    const ms = target - now;
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    el.innerHTML = I18N[lang].countdown(d, h, m);
  }
  setInterval(updateCountdown, 30000);

  /* ================= snow ================= */
  const canvas = $("#snow"), cx = canvas.getContext("2d");
  let flakes = [], snowing = store.get("snow", !reduceMotion), W, H;
  function sizeCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(220, (W * H) / 9000));
    flakes = Array.from({ length: n }, () => newFlake(true));
  }
  function newFlake(anywhere) {
    const r = Math.random() ** 2 * 3.2 + 0.8;
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r, vy: 0.3 + r * 0.35, ph: Math.random() * 6.28, sw: 0.3 + Math.random() * 0.8, a: 0.5 + Math.random() * 0.5 };
  }
  let last = 0;
  function frame(ts) {
    const dt = Math.min(3, (ts - last) / 16.7 || 1); last = ts;
    cx.clearRect(0, 0, W, H);
    if (snowing) {
      for (const f of flakes) {
        f.ph += 0.01 * dt; f.y += f.vy * dt; f.x += Math.sin(f.ph) * f.sw * 0.5 * dt;
        if (f.y > H + 5) Object.assign(f, newFlake(false));
        cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283);
        cx.fillStyle = `rgba(255,255,255,${f.a})`; cx.fill();
      }
      requestAnimationFrame(frame);
    }
  }
  function setSnow(on) {
    snowing = on; store.set("snow", on);
    $("#snow-toggle").setAttribute("aria-pressed", on);
    if (on) requestAnimationFrame((ts) => { last = ts; frame(ts); }); else cx.clearRect(0, 0, W, H);
  }
  sizeCanvas(); addEventListener("resize", sizeCanvas);
  $("#snow-toggle").addEventListener("click", () => setSnow(!snowing));

  /* ================= gallery ================= */
  let cat = "all", slideIdx = 0, slideTimer;
  const slidesEl = $("#slides");
  const slideEls = IMAGES.map((img) => {
    const d = document.createElement("div"); d.className = "slide"; d.dataset.src = img.file; slidesEl.appendChild(d); return d;
  });
  const visible = () => IMAGES.map((_, i) => i).filter((i) => cat === "all" || IMAGES[i].cat === cat);
  function load(i) { const el = slideEls[i]; if (!el.style.backgroundImage) el.style.backgroundImage = `url("${el.dataset.src}")`; }
  function showSlide(n) {
    const vis = visible(); slideIdx = (n + vis.length) % vis.length;
    const cur = vis[slideIdx];
    load(cur); load(vis[(slideIdx + 1) % vis.length]);
    slideEls.forEach((el, i) => el.classList.toggle("active", i === cur));
    $("#slide-count").textContent = `${slideIdx + 1} / ${vis.length}`;
    updateCaption();
    clearInterval(slideTimer); slideTimer = setInterval(() => showSlide(slideIdx + 1), 7000);
  }
  function updateCaption() {
    const vis = visible(); const img = IMAGES[vis[slideIdx]]; if (!img) return;
    $("#slide-caption").textContent = `© ${img.artist || "Wikimedia Commons"} · ${img.license}`;
  }
  $("#prev-slide").addEventListener("click", () => showSlide(slideIdx - 1));
  $("#next-slide").addEventListener("click", () => showSlide(slideIdx + 1));
  $$("#filters .chip").forEach((b) => b.addEventListener("click", () => {
    cat = b.dataset.cat; $$("#filters .chip").forEach((x) => x.classList.toggle("on", x === b)); showSlide(0);
  }));
  let touchX = null;
  $("#gallery").addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  $("#gallery").addEventListener("touchend", (e) => {
    if (touchX == null) return; const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 50) showSlide(slideIdx + (dx < 0 ? 1 : -1));
  });

  /* ================= playlists ================= */
  let playlists = store.get("playlists", []);
  let viewId = store.get("view", "all");
  if (viewId !== "all" && viewId !== "mine" && !playlists.find((p) => p.id === viewId)) viewId = "all";
  let editing = false, userMusicLoaded = false;
  const listSongs = (id) => id === "all" ? SONGS.map((s) => s.id) : id === "mine" ? SONGS.filter((s) => s.user).map((s) => s.id) : (playlists.find((p) => p.id === id)?.songs || []).filter((x) => byId[x]);
  const savePlaylists = () => store.set("playlists", playlists);

  function renderPlaylistSelect() {
    const sel = $("#playlist-select"); sel.innerHTML = "";
    const add = (id, name, n) => { const o = document.createElement("option"); o.value = id; o.textContent = `${name} (${n} ${t("songs")})`; sel.appendChild(o); };
    add("all", t("allSongs"), SONGS.length);
    const mine = listSongs("mine").length;
    if (mine) add("mine", "♫ " + t("myMusic"), mine);
    else if (viewId === "mine" && userMusicLoaded) viewId = "all";
    playlists.forEach((p) => add(p.id, p.name, listSongs(p.id).length));
    sel.value = viewId;
    $("#list-actions").hidden = viewId === "all" || viewId === "mine";
  }
  $("#playlist-select").addEventListener("change", (e) => { viewId = e.target.value; store.set("view", viewId); setEditing(false); renderPlaylistSelect(); renderSongs(); });

  $("#new-list").addEventListener("click", () => {
    $("#new-list-form").hidden = false; const inp = $("#new-list-name");
    inp.value = `${t("myList")} ${playlists.length + 1}`; inp.focus(); inp.select();
  });
  $("#cancel-new").addEventListener("click", () => { $("#new-list-form").hidden = true; });
  $("#new-list-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#new-list-name").value.trim(); if (!name) return;
    const p = { id: "pl" + Date.now().toString(36), name, songs: [] };
    playlists.push(p); savePlaylists();
    $("#new-list-form").hidden = true;
    viewId = p.id; store.set("view", viewId); renderPlaylistSelect(); setEditing(true);
  });
  function setEditing(on) {
    editing = on; $("#edit-hint").hidden = !on;
    $("#edit-list").textContent = on ? t("done") : t("editList");
    $("#edit-list").classList.toggle("on", on);
    renderSongs();
  }
  $("#edit-list").addEventListener("click", () => setEditing(!editing));
  let delArmed = false, delTimer;
  function resetDeleteBtn() { delArmed = false; $("#delete-list").textContent = t("deleteList"); $("#delete-list").classList.remove("on"); }
  $("#delete-list").addEventListener("click", () => {
    if (!delArmed) { delArmed = true; $("#delete-list").textContent = t("confirmDelete"); clearTimeout(delTimer); delTimer = setTimeout(resetDeleteBtn, 3000); return; }
    playlists = playlists.filter((p) => p.id !== viewId); savePlaylists();
    if (playingListId === viewId) playingListId = "all";
    viewId = "all"; store.set("view", viewId); resetDeleteBtn(); setEditing(false); renderPlaylistSelect();
  });

  function renderSongs() {
    const ol = $("#songs"); ol.innerHTML = "";
    const pl = playlists.find((p) => p.id === viewId);
    const ids = editing ? SONGS.map((s) => s.id) : listSongs(viewId);
    if (!ids.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = t("emptyList"); ol.appendChild(li); return; }
    ids.forEach((id, i) => {
      const s = byId[id]; const li = document.createElement("li");
      const isCur = currentId === id;
      li.classList.toggle("playing", isCur && !editing);
      const lead = editing
        ? `<input type="checkbox" ${pl.songs.includes(id) ? "checked" : ""} aria-label="${songName(s)}">`
        : isCur ? `<span class="idx"><span class="eq"><i></i><i></i><i></i></span></span>` : `<span class="idx">${i + 1}</span>`;
      li.innerHTML = `${lead}<span class="name"><b></b><small></small></span><span class="dur">${fmt(s.dur)}</span>`;
      $("b", li).textContent = songName(s);
      $("small", li).textContent = songSub(s);
      if (s.user && !editing) {
        const x = document.createElement("button"); x.type = "button"; x.className = "song-x"; x.textContent = "×";
        x.title = t("removeSong"); x.setAttribute("aria-label", `${t("removeSong")}: ${songName(s)}`);
        x.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!x.classList.contains("armed")) {
            x.classList.add("armed"); x.textContent = t("confirmRemove");
            setTimeout(() => { if (x.isConnected) { x.classList.remove("armed"); x.textContent = "×"; } }, 3000); return;
          }
          removeUserSong(id);
        });
        $(".dur", li).appendChild(x);
      }
      if (editing) {
        const cb = $("input", li);
        const toggle = () => {
          if (cb.checked) { pl.songs = SONGS.map((x) => x.id).filter((x) => x === id || pl.songs.includes(x)); }
          else pl.songs = pl.songs.filter((x) => x !== id);
          savePlaylists(); renderPlaylistSelect();
          if (playingListId === viewId) rebuildOrder();
        };
        cb.addEventListener("change", toggle);
        li.addEventListener("click", (e) => { if (e.target !== cb) { cb.checked = !cb.checked; toggle(); } });
      } else {
        li.addEventListener("click", () => {
          if (currentId === id && playingListId === viewId) { togglePlay(); return; }
          playingListId = viewId; rebuildOrder(id); playId(id);
        });
      }
      ol.appendChild(li);
    });
    ol.classList.toggle("paused", audio.paused);
  }

  /* ================= player ================= */
  const audio = $("#audio");
  let mode = store.get("mode", "order");
  let playingListId = viewId, order = [], pos = 0, currentId = null;
  audio.volume = store.get("vol", 0.8); $("#volume").value = audio.volume;

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function rebuildOrder(startId = currentId) {
    const ids = listSongs(playingListId);
    if (mode === "shuffle") {
      order = shuffle(ids.filter((x) => x !== startId));
      if (startId && ids.includes(startId)) order.unshift(startId);
    } else order = ids;
    pos = Math.max(0, order.indexOf(startId));
  }
  function playId(id) {
    const s = byId[id]; if (!s) return;
    currentId = id; audio.src = s.file; audio.play().catch(() => {});
    // Cache on the song itself so late results cannot affect another track.
    if (s.user && !s.analysis) {
      s.analysis = window.analyzeRhythm(s.blob)
        .then(cues => { s.cues = cues; })
        .catch(err => console.warn("Music rhythm unavailable", err));
    }
    updateNow(); renderSongs();
  }
  function step(dir) {
    if (!order.length) rebuildOrder();
    if (!order.length) return;
    let p = pos + dir;
    if (p >= order.length) { if (mode === "shuffle") { const lastId = order[order.length - 1]; order = shuffle(order.slice()); if (order[0] === lastId && order.length > 1) order.push(order.shift()); } p = 0; }
    if (p < 0) p = order.length - 1;
    pos = p; playId(order[pos]);
  }
  function togglePlay() {
    if (!currentId) { playingListId = viewId; rebuildOrder(null); if (order.length) playId(order[0]); return; }
    audio.paused ? audio.play().catch(() => {}) : audio.pause();
  }
  function updateNow() {
    const s = byId[currentId];
    $("#now-title").textContent = s ? songName(s) : t("pickSong");
    $("#now-sub").textContent = s ? songSub(s) : "";
    if (s && "mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: songName(s), artist: s.user ? "" : s.performer, album: t("music") });
    }
  }
  function updatePlayBtn() {
    const playing = !audio.paused;
    $("#play").textContent = playing ? "❚❚" : "▶";
    $("#play").setAttribute("aria-label", playing ? t("pause") : t("play"));
    $("#disc").classList.toggle("spin", playing && !reduceMotion);
    $("#songs").classList.toggle("paused", !playing);
  }
  const MODES = { order: ["🔁", "modeOrder"], shuffle: ["🔀", "modeShuffle"], one: ["🔂", "modeOne"] };
  function updateMode() {
    const b = $("#mode"); b.dataset.mode = mode; b.textContent = MODES[mode][0];
    b.setAttribute("aria-label", t(MODES[mode][1])); b.title = t(MODES[mode][1]);
    $("#mode-label").textContent = t(MODES[mode][1]);
  }
  $("#mode").addEventListener("click", () => {
    mode = { order: "shuffle", shuffle: "one", one: "order" }[mode]; store.set("mode", mode);
    if (currentId) rebuildOrder(); updateMode();
  });
  $("#play").addEventListener("click", togglePlay);
  $("#next").addEventListener("click", () => step(1));
  $("#prev").addEventListener("click", () => { if (audio.currentTime > 3) audio.currentTime = 0; else step(-1); });
  $("#volume").addEventListener("input", (e) => { audio.volume = +e.target.value; store.set("vol", audio.volume); });
  audio.addEventListener("play", updatePlayBtn);
  audio.addEventListener("pause", updatePlayBtn);
  audio.addEventListener("ended", () => { if (mode === "one") { audio.currentTime = 0; audio.play(); } else step(1); });
  let seeking = false;
  const seek = $("#seek");
  seek.addEventListener("input", () => { seeking = true; $("#t-cur").textContent = fmt((seek.value / 1000) * (audio.duration || 0)); });
  seek.addEventListener("change", () => { if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; seeking = false; });
  audio.addEventListener("timeupdate", () => {
    if (seeking) return;
    $("#t-cur").textContent = fmt(audio.currentTime);
    seek.value = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0;
  });
  audio.addEventListener("loadedmetadata", () => { $("#t-dur").textContent = fmt(audio.duration); });
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => audio.play());
    navigator.mediaSession.setActionHandler("pause", () => audio.pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  }
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea, button")) return;
    if (e.code === "Space") { e.preventDefault(); togglePlay(); }
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  });

  /* ================= fireplace ================= */
  const fireVideo = $("#fire-video"), firebox = $(".firebox");
  let fireLit = false, cozyVideo = null;
  function setFire(on) {
    fireLit = on;
    if (on) { fireVideo.play().catch(() => {}); } else { fireVideo.pause(); if (document.body.classList.contains("cozy")) setCozy(false); }
    firebox.classList.toggle("lit", on);
    $("#fireplace").classList.toggle("glow", on);
    $("#fire-video-toggle").setAttribute("aria-pressed", on);
    updateFireButtons();
  }
  function updateFireButtons() {
    $("#fire-video-toggle span:last-child").textContent = fireLit ? t("putOut") : t("lightFire");
  }
  function setCozy(on) {
    document.body.classList.toggle("cozy", on);
    $("#cozy-toggle").setAttribute("aria-pressed", on);
    if (on) {
      if (!fireLit) setFire(true);
      if (!cozyVideo) {
        cozyVideo = fireVideo.cloneNode(true); cozyVideo.removeAttribute("id"); cozyVideo.removeAttribute("poster");
        cozyVideo.preload = "auto"; $("#cozy-bg").appendChild(cozyVideo);
      }
      cozyVideo.play().catch(() => {});
    } else if (cozyVideo) cozyVideo.pause();
  }
  $("#fire-video-toggle").addEventListener("click", () => setFire(!fireLit));
  $("#cozy-toggle").addEventListener("click", () => setCozy(!document.body.classList.contains("cozy")));
  $("#fire-sound-toggle").addEventListener("click", (e) => {
    const on = !FireAudio.on; on ? FireAudio.start() : FireAudio.stop();
    e.currentTarget.setAttribute("aria-pressed", on);
  });
  const fv = store.get("fireVol", 0.5); $("#fire-volume").value = fv; FireAudio.setVolume(fv);
  $("#fire-volume").addEventListener("input", (e) => { FireAudio.setVolume(+e.target.value); store.set("fireVol", +e.target.value); });

  /* ================= user music (kept in this browser, IndexedDB) ================= */
  const MusicDB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("xmas-music", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("songs", { keyPath: "id" });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = async (mode, fn) => {
      const db = await open();
      return new Promise((res, rej) => {
        const x = db.transaction("songs", mode); const out = fn(x.objectStore("songs"));
        x.oncomplete = () => res(out && out.result); x.onerror = () => rej(x.error); x.onabort = () => rej(x.error);
      });
    };
    return { all: () => tx("readonly", (st) => st.getAll()), put: (r) => tx("readwrite", (st) => st.put(r)), del: (id) => tx("readwrite", (st) => st.delete(id)) };
  })();
  const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm|weba)$/i;
  let statusTimer;
  function musicStatus(msg) {
    const el = $("#music-status"); el.textContent = msg; el.hidden = false;
    clearTimeout(statusTimer); statusTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }
  function addUserSong(rec) {
    const s = { id: rec.id, file: URL.createObjectURL(rec.blob), blob: rec.blob, name: { en: rec.name }, performer: "", dur: rec.dur, user: true };
    SONGS.push(s); byId[s.id] = s; return s;
  }
  function probeDuration(blob) {
    return new Promise((res) => {
      const a = new Audio(), url = URL.createObjectURL(blob);
      const done = (d) => { clearTimeout(tm); URL.revokeObjectURL(url); a.removeAttribute("src"); res(d); };
      const tm = setTimeout(() => done(null), 10000);
      a.preload = "metadata";
      a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0);
      a.onerror = () => done(null);
      a.src = url;
    });
  }
  $("#music-file").addEventListener("change", async (e) => {
    const files = [...e.target.files].filter((f) => f.type.startsWith("audio/") || AUDIO_EXT.test(f.name));
    e.target.value = "";
    let added = 0; const notes = [];
    for (const f of files) {
      const dur = await probeDuration(f);
      if (dur == null) { notes.push(t("musicBad")(f.name)); continue; }
      const rec = { id: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name.replace(/\.[^.]+$/, ""), blob: f, dur, created: Date.now() };
      try { await MusicDB.put(rec); } catch (err) { console.warn(err); notes.push(t("storageFull")); break; }
      addUserSong(rec); added++;
    }
    if (added) notes.unshift(t("musicAdded")(added));
    if (notes.length) musicStatus(notes.join(" "));
    if (added) {
      viewId = "mine"; store.set("view", viewId); setEditing(false); renderPlaylistSelect(); renderSongs();
      if (playingListId === "mine" || playingListId === "all") rebuildOrder();
    }
  });
  function removeUserSong(id) {
    const s = byId[id]; if (!s) return;
    if (currentId === id) {
      audio.pause(); audio.removeAttribute("src"); audio.load(); currentId = null;
      $("#t-cur").textContent = "0:00"; $("#t-dur").textContent = "0:00"; $("#seek").value = 0; updateNow(); updatePlayBtn();
    }
    SONGS.splice(SONGS.indexOf(s), 1); delete byId[id]; URL.revokeObjectURL(s.file);
    playlists.forEach((p) => { p.songs = p.songs.filter((x) => x !== id); }); savePlaylists();
    MusicDB.del(id).catch(() => {});
    order = order.filter((x) => x !== id); pos = Math.max(0, Math.min(pos, order.length - 1));
    renderPlaylistSelect(); renderSongs();
  }
  MusicDB.all().then((recs) => {
    (recs || []).sort((a, b) => a.created - b.created).forEach(addUserSong);
    userMusicLoaded = true; renderPlaylistSelect(); renderSongs();
  }).catch((err) => { userMusicLoaded = true; renderPlaylistSelect(); renderSongs(); console.warn("Saved music unavailable", err); });

  /* ================= fullscreen & greeting toggle ================= */
  const ICONS = {
    enter: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    exit: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    textOn: '<svg viewBox="0 0 24 24"><path d="M5 6h14M12 6v13"/></svg>',
    textOff: '<svg viewBox="0 0 24 24"><path d="M5 6h14M12 6v13M4 20L20 4"/></svg>',
  };
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  function toggleFullscreen(el, videoFallback) {
    if (fsElement()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) req.call(el)?.catch?.(() => {});
    else if (videoFallback?.webkitEnterFullscreen) videoFallback.webkitEnterFullscreen(); // iPhone Safari
  }
  let heroTextHidden = store.get("heroTextHidden", false);
  function updateViewButtons() {
    const fs = fsElement();
    [["#gallery-fs", "#gallery"], ["#fire-fs", ".firebox"]].forEach(([btn, box]) => {
      const on = fs === $(box), b = $(btn);
      b.innerHTML = on ? ICONS.exit : ICONS.enter;
      b.setAttribute("aria-label", t(on ? "exitFullscreen" : "fullscreen")); b.title = b.getAttribute("aria-label");
    });
    const tb = $("#hero-text-toggle");
    tb.innerHTML = heroTextHidden ? ICONS.textOff : ICONS.textOn;
    tb.setAttribute("aria-pressed", heroTextHidden);
    tb.setAttribute("aria-label", t(heroTextHidden ? "showText" : "hideText")); tb.title = tb.getAttribute("aria-label");
    $("#gallery").classList.toggle("notext", heroTextHidden);
  }
  $("#hero-text-toggle").addEventListener("click", () => { heroTextHidden = !heroTextHidden; store.set("heroTextHidden", heroTextHidden); updateViewButtons(); });
  $("#gallery-fs").addEventListener("click", () => toggleFullscreen($("#gallery")));
  $("#fire-fs").addEventListener("click", () => { if (!fireLit) setFire(true); toggleFullscreen(firebox, fireVideo); });
  $("#gallery").addEventListener("dblclick", (e) => { if (!e.target.closest("button")) toggleFullscreen($("#gallery")); });
  firebox.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) toggleFullscreen(firebox, fireVideo); });

  // In full screen: carry the snow along, and hide controls + cursor after 3 s without mouse movement.
  let idleTimer;
  function wake() {
    const fs = fsElement(); if (!fs) return;
    fs.classList.remove("idle"); clearTimeout(idleTimer);
    idleTimer = setTimeout(() => fs.classList.add("idle"), 3000);
  }
  ["mousemove", "touchstart", "keydown"].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
  function onFsChange() {
    const fs = fsElement();
    $$(".idle").forEach((el) => el.classList.remove("idle"));
    (fs || document.body).appendChild(canvas);
    const row = $("#buddy-row"); if (row) (fs || document.body).appendChild(row);
    updateViewButtons(); wake();
  }
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);

  /* ================= credits ================= */
  const credits = $("#credits");
  const addCredit = (label, item) => {
    const li = document.createElement("li"); const a = document.createElement("a");
    a.href = item.page; a.target = "_blank"; a.rel = "noopener"; a.textContent = label;
    li.append(a, ` — ${item.artist || item.performer || ""} · ${item.license}`); credits.appendChild(li);
  };
  SONGS.filter((s) => !s.user).forEach((s) => addCredit(`♪ ${s.name.en}`, s));
  IMAGES.forEach((i) => addCredit(`▣ ${i.title}`, i));
  if (window.VIDEO_CREDIT) addCredit(`▶ ${VIDEO_CREDIT.title}`, VIDEO_CREDIT);

  window.XmasApp = {
    t: (k) => t(k), audio,
    get cues() { return byId[currentId]?.cues ?? window.BEATS?.[currentId]; }
  };

  /* ================= boot ================= */
  setSnow(snowing);
  showSlide(0);
  applyLang();
})();
