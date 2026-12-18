/* ============================================================
   RENOFY homepage walkthrough — scroll-driven film in a
   liquid-crystal glass card. Same engine as the standalone
   walkthrough site (renofyca.github.io/renofy-walkthrough),
   including the Dec 18 smoothness fixes:
   - frames lazy-load only when the section approaches the
     viewport (nothing downloads on page load)
   - anchor-first tier-1 fill (pool 10), decode-warm settles
   - tier-2 3840 frames windowed around the viewer as 2560px
     ImageBitmaps with eviction (never all 840 decoded)
   - canvas backing capped at 2560x1440 in hi mode
   - temporal blend painting, cached scroll geometry,
     style writes only on change
   Frame assets are served from the walkthrough Pages site so
   this repo does not carry ~340 MB of frames.
   ============================================================ */
(function () {
  "use strict";
  var BASE = "https://renofyca.github.io/renofy-walkthrough/assets/";
  var canvas = document.getElementById("walkCanvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d", { desynchronized: true });
  var walk = document.getElementById("house-tour");
  var stage = walk.querySelector(".walk-stage");
  var steps = Array.prototype.slice.call(walk.querySelectorAll(".walk-step"));
  var counter = document.getElementById("walkCounter");
  var progressFill = document.getElementById("walkProgressFill");
  var loadingPill = document.getElementById("walkLoading");
  var STEP_COUNT = steps.length;
  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* noop */ }

  var FRAME_FPS = 12, FRAME_COUNT = 840, FRAME_W = 1920, FRAME_H = 1080;
  var FRAME_VER = "5";
  var FRAME_DIR = BASE + "frames/";
  var usePortraitSet = false;
  var FRAME_EXT = "webp";
  var AVIF_PROBE = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAbAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAABAAAAAQAAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAjbWRhdAoKAAAAAq//jV8wCDINEADMAhBAggIAAAgBbg==";
  var ANCHOR_STEP = 12, ANCHORS = [];
  function buildAnchors() { ANCHORS = []; for (var ai = 0; ai < FRAME_COUNT; ai += ANCHOR_STEP) ANCHORS.push(ai); }
  buildAnchors();
  var frames = new Array(FRAME_COUNT);
  var frameState = new Uint8Array(FRAME_COUNT);
  var frameRequested = new Uint8Array(FRAME_COUNT);
  var anchorsAttempted = 0, anchorsOK = 0, framesAttempted = 0, framesOK = 0;
  var framesActive = false, drawnFrame = -1, drawnKey = "";
  var scrollDir = 1, currentFrameIdx = 0;
  var hiMode = false, hiStarted = false;
  var hiFrames = new Array(FRAME_COUNT);
  var hiState = new Uint8Array(FRAME_COUNT);
  var hiRequested = new Uint8Array(FRAME_COUNT);
  var duration = FRAME_COUNT / FRAME_FPS, shownTime = 0;
  var rafId = null, inView = false, displayStep = -1, started = false;
  var posterImg = null, posterReady = false;

  var VIEW_W = 1920, VIEW_H = 1080, stageAspect = 16 / 9;
  function sizeCanvas() {
    var cr = canvas.getBoundingClientRect();
    if (cr.width > 0 && cr.height > 0) stageAspect = cr.width / cr.height;
    if (canvas.width !== VIEW_W || canvas.height !== VIEW_H) { canvas.width = VIEW_W; canvas.height = VIEW_H; }
    drawnFrame = -1; drawnKey = "";
    drawCurrent();
  }
  window.addEventListener("resize", sizeCanvas);

  function drawCover(img, iw, ih) {
    var cw = canvas.width, ch = canvas.height;
    if (!iw || !ih || !cw || !ch) return;
    var s = Math.max(stageAspect / iw, 1 / ih);
    var sw = stageAspect / s, sh = 1 / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, cw, ch);
  }
  function frameIndexFor(t) { return Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(t * FRAME_FPS))); }
  function pickLoaded(fi) {
    if (!hiMode) {
      if (frameState[fi] === 1) return { idx: fi, hi: false };
      for (var d0 = 1; d0 < FRAME_COUNT; d0++) {
        var fwd0 = fi + d0 * scrollDir, back0 = fi - d0 * scrollDir;
        if (fwd0 >= 0 && fwd0 < FRAME_COUNT && frameState[fwd0] === 1) return { idx: fwd0, hi: false };
        if (back0 >= 0 && back0 < FRAME_COUNT && frameState[back0] === 1) return { idx: back0, hi: false };
        if (fi + d0 >= FRAME_COUNT && fi - d0 < 0) break;
      }
      return null;
    }
    if (hiState[fi] === 1) return { idx: fi, hi: true };
    if (frameState[fi] === 1) return { idx: fi, hi: false };
    for (var d = 1; d < FRAME_COUNT; d++) {
      var cands = [fi + d * scrollDir, fi - d * scrollDir];
      for (var ci = 0; ci < 2; ci++) {
        var x = cands[ci];
        if (x < 0 || x >= FRAME_COUNT) continue;
        if (hiState[x] === 1) return { idx: x, hi: true };
        if (frameState[x] === 1) return { idx: x, hi: false };
      }
      if (fi + d >= FRAME_COUNT && fi - d < 0) break;
    }
    return null;
  }
  function paintPick(p) {
    if (p.hi) { var hf = hiFrames[p.idx]; drawCover(hf, hf.naturalWidth || hf.width || 3840, hf.naturalHeight || hf.height || 2160); }
    else drawCover(frames[p.idx], FRAME_W, FRAME_H);
  }
  var lastPaintPos = -1;
  function drawFrame() {
    var pos = shownTime * FRAME_FPS;
    var i0 = Math.max(0, Math.min(FRAME_COUNT - 1, Math.floor(pos)));
    var frac = pos - i0;
    var p0 = pickLoaded(i0);
    if (!p0) return;
    if (drawnFrame >= 0 && Math.abs(p0.idx - i0) > 24) return;
    var p1 = null, aStep = 0;
    var slowEnough = lastPaintPos < 0 || Math.abs(pos - lastPaintPos) <= 1.5;
    if (slowEnough && frac > 0.02 && i0 + 1 < FRAME_COUNT && p0.idx === i0) {
      var exact1 = null;
      if (hiMode) {
        if (hiState[i0 + 1] === 1) exact1 = { idx: i0 + 1, hi: true };
        else if (frameState[i0 + 1] === 1) exact1 = { idx: i0 + 1, hi: false };
      } else if (frameState[i0 + 1] === 1) exact1 = { idx: i0 + 1, hi: false };
      if (exact1) { p1 = exact1; aStep = Math.round(frac * 12); }
    }
    var key = (p0.idx * 2 + (p0.hi ? 1 : 0)) + "|" + (p1 ? (p1.idx * 2 + (p1.hi ? 1 : 0)) : -1) + "|" + aStep;
    if (key === drawnKey) return;
    drawnKey = key;
    drawnFrame = p0.idx * 2 + (p0.hi ? 1 : 0);
    lastPaintPos = pos;
    paintPick(p0);
    if (p1 && aStep > 0) { ctx.save(); ctx.globalAlpha = aStep / 12; paintPick(p1); ctx.restore(); }
  }
  function drawCurrent() {
    if (framesActive) { drawFrame(); return; }
    if (posterReady) drawCover(posterImg, posterImg.naturalWidth, posterImg.naturalHeight);
  }

  /* ---- frame loading (starts only when section approaches) ---- */
  function frameURL(i) { return FRAME_DIR + "f" + ("0000" + i).slice(-4) + "." + FRAME_EXT + "?v=" + FRAME_VER; }
  function frameSettled(i, ok) {
    frameState[i] = ok ? 1 : 2;
    framesAttempted++;
    if (ok) framesOK++;
    if (i % ANCHOR_STEP === 0) { anchorsAttempted++; if (ok) anchorsOK++; }
    if (!framesActive && anchorsAttempted >= ANCHORS.length && anchorsOK >= ANCHORS.length * 0.8) framesActive = true;
    if (!framesActive && framesOK >= 36) framesActive = true;
    if (framesActive && loadingPill) loadingPill.classList.remove("on");
    if (framesAttempted >= FRAME_COUNT && framesOK >= 36) {
      framesActive = true;
      if (loadingPill) loadingPill.classList.remove("on");
      if (hiMode && !hiStarted) { hiStarted = true; loadHiFrames(); }
    }
    if (framesActive && Math.abs(i - currentFrameIdx) <= 30) drawCurrent();
  }
  function loadFrames() {
    var anchorPtr = 0, POOL = usePortraitSet ? 8 : 10;
    function nextIndex() {
      while (anchorPtr < ANCHORS.length) {
        var a = ANCHORS[anchorPtr++];
        if (!frameRequested[a]) { frameRequested[a] = 1; return a; }
      }
      var best = -1, bestScore = Infinity;
      for (var i = 0; i < FRAME_COUNT; i++) {
        if (frameRequested[i]) continue;
        var ahead = (i - currentFrameIdx) * scrollDir;
        var score = ahead >= 0 ? ahead : 100000 - ahead;
        if (score < bestScore) { bestScore = score; best = i; }
      }
      if (best >= 0) frameRequested[best] = 1;
      return best;
    }
    function worker() {
      var i = nextIndex();
      if (i < 0) return;
      var img = new Image();
      try { img.decoding = "async"; } catch (e) { /* older browsers */ }
      img.onload = function () {
        frames[i] = img;
        if (img.decode) img.decode().then(function () { frameSettled(i, true); worker(); },
                                          function () { frameSettled(i, true); worker(); });
        else { frameSettled(i, true); worker(); }
      };
      img.onerror = function () { frameSettled(i, false); worker(); };
      img.src = frameURL(i);
    }
    for (var k = 0; k < POOL; k++) worker();
  }

  /* ---- tier 2: windowed 3840 -> 2560 ImageBitmaps ---- */
  var HI_LOAD_RADIUS = 100, HI_KEEP_RADIUS = 140, HI_POOL = 3;
  var hiWorkers = 0, lastHiKickIdx = -999;
  function hiFrameURL(i) { return BASE + "frames-3840/f" + ("0000" + i).slice(-4) + ".avif?v=" + FRAME_VER; }
  function hiNextIndex() {
    var lo = Math.max(0, currentFrameIdx - HI_LOAD_RADIUS);
    var hi = Math.min(FRAME_COUNT - 1, currentFrameIdx + HI_LOAD_RADIUS);
    var best = -1, bestScore = Infinity;
    for (var i = lo; i <= hi; i++) {
      if (hiRequested[i]) continue;
      var ahead = (i - currentFrameIdx) * scrollDir;
      var score = ahead >= 0 ? ahead : 100000 - ahead;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best >= 0) hiRequested[best] = 1;
    return best;
  }
  function hiWorker() {
    var i = hiNextIndex();
    if (i < 0) { hiWorkers--; return false; }
    var img = new Image();
    try { img.decoding = "async"; } catch (e) { /* older browsers */ }
    img.onload = function () {
      var done = function (bmp) {
        if (bmp && bmp.width > 2560) { try { bmp.close(); } catch (e) { /* noop */ } bmp = null; }
        hiFrames[i] = bmp || img;
        hiState[i] = 1;
        if (framesActive && Math.abs(i - currentFrameIdx) <= 30) drawCurrent();
        hiWorker();
      };
      if (window.createImageBitmap) {
        try {
          createImageBitmap(img, { resizeWidth: 2560, resizeHeight: 1440, resizeQuality: "high" })
            .then(done, function () { done(null); });
          return;
        } catch (e) { /* fall through */ }
      }
      if (img.decode) img.decode().then(function () { done(null); }, function () { done(null); });
      else done(null);
    };
    img.onerror = function () { hiState[i] = 2; hiWorker(); };
    img.src = hiFrameURL(i);
    return true;
  }
  function hiKick() { while (hiWorkers < HI_POOL) { hiWorkers++; if (!hiWorker()) break; } }
  function evictHiFrames() {
    for (var i = 0; i < FRAME_COUNT; i++) {
      if (hiState[i] === 1 && Math.abs(i - currentFrameIdx) > HI_KEEP_RADIUS) {
        var f = hiFrames[i];
        if (f && f.close) { try { f.close(); } catch (e) { /* noop */ } }
        hiFrames[i] = null; hiState[i] = 0; hiRequested[i] = 0;
      }
    }
  }
  function loadHiFrames() { hiKick(); }

  function isPortraitPhone() {
    try {
      var r = stage.getBoundingClientRect();
      var w = r.width > 0 ? r.width : window.innerWidth;
      var h = r.height > 0 ? r.height : window.innerHeight;
      return h > w && w <= 900;
    } catch (e) { return false; }
  }
  function computeHiMode() {
    if (FRAME_EXT !== "avif" || usePortraitSet) return false;
    try {
      var conn = navigator.connection;
      if (conn && (conn.saveData || conn.effectiveType === "slow-2g" || conn.effectiveType === "2g")) return false;
      var r = stage.getBoundingClientRect();
      var w = (r.width > 0 ? r.width : window.innerWidth) * (window.devicePixelRatio || 1);
      return w >= 2000;
    } catch (e) { return false; }
  }
  var orientTimer = null;
  window.addEventListener("orientationchange", function () {
    if (!started) return;
    clearTimeout(orientTimer);
    orientTimer = setTimeout(function () {
      var want = FRAME_EXT === "avif" && isPortraitPhone();
      if (want !== usePortraitSet) location.reload();
    }, 350);
  });

  function start() {
    if (started) return;
    started = true;
    if (loadingPill && !reduced) loadingPill.classList.add("on");
    posterImg = new Image();
    posterImg.onload = function () { posterReady = true; drawCurrent(); };
    posterImg.src = BASE + "poster.jpg";
    sizeCanvas();
    if (reduced) { if (loadingPill) loadingPill.classList.remove("on"); return; }
    var finished = false;
    function begin() {
      if (finished) return;
      finished = true;
      usePortraitSet = FRAME_EXT === "avif" && isPortraitPhone();
      if (usePortraitSet) {
        FRAME_DIR = BASE + "frames-portrait/";
        FRAME_W = 1080; FRAME_H = 2160; VIEW_W = 1080; VIEW_H = 2160;
        ANCHOR_STEP = 6; buildAnchors();
      }
      hiMode = computeHiMode();
      if (hiMode) { VIEW_W = 2560; VIEW_H = 1440; }
      sizeCanvas();
      loadFrames();
      setTimeout(function () { if (hiMode && !hiStarted) { hiStarted = true; loadHiFrames(); } }, 45000);
      setTimeout(function () { if (loadingPill) loadingPill.classList.remove("on"); }, 20000);
    }
    try {
      var probe = new Image();
      probe.onload = function () { if (probe.naturalWidth > 0) FRAME_EXT = "avif"; begin(); };
      probe.onerror = function () { begin(); };
      setTimeout(begin, 1500);
      probe.src = AVIF_PROBE;
    } catch (e) { begin(); }
  }

  /* ---- scroll -> time ---- */
  var walkTop = 0, walkTotal = 1;
  function measureWalk() {
    walkTop = walk.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
    walkTotal = Math.max(1, walk.offsetHeight - window.innerHeight);
  }
  measureWalk();
  window.addEventListener("resize", measureWalk);
  window.addEventListener("load", measureWalk);
  function scrollProgress() {
    var p = ((window.scrollY || window.pageYOffset || 0) - walkTop) / walkTotal;
    return Math.max(0, Math.min(1, p));
  }
  var STEP_FADE = 0.30;
  function updateSteps() {
    var dp = duration > 0 ? shownTime / duration : 0;
    var sf = Math.max(0.5, Math.min(STEP_COUNT - 0.5, dp * STEP_COUNT));
    var best = 0, bestO = -1;
    for (var i = 0; i < steps.length; i++) {
      var d = sf - (i + 0.5);
      var o = Math.max(0, Math.min(1, (0.5 + STEP_FADE / 2 - Math.abs(d)) / STEP_FADE));
      var oKey = o.toFixed(3);
      if (steps[i]._oKey !== oKey) {
        steps[i]._oKey = oKey;
        var st = steps[i].style;
        st.opacity = oKey;
        st.transform = "translateY(" + ((1 - o) * 14).toFixed(1) + "px)";
        st.visibility = o <= 0 ? "hidden" : "visible";
      }
      if (o > bestO) { bestO = o; best = i; }
    }
    if (best !== displayStep) {
      displayStep = best;
      if (counter) counter.textContent = ("0" + (best + 1)) + " / 0" + STEP_COUNT;
    }
  }
  var lastTickMs = 0;
  function tick(now) {
    if (!inView) { rafId = null; lastTickMs = 0; return; }
    var p = scrollProgress();
    var pKey = (p * 100).toFixed(2);
    if (progressFill && pKey !== tick._pKey) { tick._pKey = pKey; progressFill.style.width = pKey + "%"; }
    var dt = lastTickMs && now ? now - lastTickMs : 16.667;
    lastTickMs = now || 0;
    dt = Math.min(Math.max(dt, 0), 100);
    var ease = 1 - Math.pow(1 - 0.16, dt / 16.667);
    var targetTime = p * duration;
    var diff = targetTime - shownTime;
    if (Math.abs(diff) > 0.0005) {
      shownTime += diff * ease;
      if (Math.abs(targetTime - shownTime) <= 0.0005) shownTime = targetTime;
    }
    updateSteps();
    var fiNow = frameIndexFor(shownTime);
    if (fiNow !== currentFrameIdx) {
      scrollDir = fiNow > currentFrameIdx ? 1 : -1;
      currentFrameIdx = fiNow;
      if (hiStarted && Math.abs(fiNow - lastHiKickIdx) >= 20) {
        lastHiKickIdx = fiNow;
        evictHiFrames();
        hiKick();
      }
    }
    if (framesActive) drawFrame();
    rafId = requestAnimationFrame(tick);
  }
  /* Lazy start: nothing downloads until the section is within
     ~1.2 viewports; the scrub loop runs only while it is near. */
  var startIO = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) { start(); startIO.disconnect(); }
  }, { rootMargin: "120% 0px 120% 0px" });
  startIO.observe(stage);
  var io = new IntersectionObserver(function (entries) {
    inView = entries[0].isIntersecting;
    if (inView && rafId === null) rafId = requestAnimationFrame(tick);
  }, { rootMargin: "60% 0px 60% 0px" });
  io.observe(stage);
  sizeCanvas();
})();
