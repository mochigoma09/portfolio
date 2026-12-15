/**
 * Masahiro Goto — Kinetic Monograph Runtime (v6 Optimized)
 * Zero Dependencies / Strict CSP Compliant (script-src 'self')
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Fallback if boot.js was not executed before main.js */
  root.classList.add("js-ready");

  /* ========================================================================
     1. Event-Driven Ambient Light Canvas + Zero-Thrashing Scroll & Parallax
     ======================================================================== */
  var canvas = document.getElementById("ambient-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var shaftCanvas = ctx ? document.createElement("canvas") : null;
  var shaftCtx = shaftCanvas ? shaftCanvas.getContext("2d") : null;
  var progressEl = document.querySelector(".scroll-progress");
  var drawerEl = document.getElementById("mobile-nav-dialog");
  var headerEl = document.querySelector(".site-header");
  var heroMedia = document.querySelector(".hero__media");
  var lastClose = "";
  var nextClose = "0";
  var apertures = Array.prototype.map.call(document.querySelectorAll("[data-aperture]"), function (el) {
    return { el: el, last: "", next: "" };
  });
  var lastScrollY = window.scrollY || 0;

  var photoFrames = Array.prototype.slice.call(document.querySelectorAll(".photo-frame"));
  var supportsIO = "IntersectionObserver" in window;
  var depthQuery = window.matchMedia("(min-width: 901px)");
  var frames = photoFrames.map(function (frame) {
    var fig = frame.closest("[data-depth]");
    return {
      frame: frame,
      fig: fig,
      depth: fig ? parseFloat(fig.getAttribute("data-depth")) || 0 : 0,
      isNear: !supportsIO,
      lastPy: "",
      nextPy: "",
      lastFy: "",
      nextFy: ""
    };
  });

  var cachedVh = window.innerHeight || 800;
  var cachedScrollable = Math.max(0, root.scrollHeight - cachedVh);
  var scrollP = 0;
  var lastProgressP = "";
  var drawnScrollP = -1;
  var mouseX = 0.65;
  var mouseY = 0.28;
  var targetX = 0.65;
  var targetY = 0.28;
  var rafId = 0;
  var lastDrawTime = 0;
  var AMBIENT_FRAME_MS = 32; /* ~30fps cap while active, 0fps when idle */

  function refreshViewportMetrics() {
    cachedVh = window.innerHeight || 800;
    cachedScrollable = Math.max(0, root.scrollHeight - cachedVh);
    sizeAmbientCanvas();
  }

  /* Canvas keeps the viewport's aspect at a tiny resolution; CSS upscaling softens every edge. */
  function sizeAmbientCanvas() {
    if (!canvas) return;
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 800;
    var long = 320;
    var cw = vw >= vh ? long : Math.max(96, Math.round(long * vw / vh));
    var ch = vw >= vh ? Math.max(96, Math.round(long * vh / vw)) : long;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      drawnScrollP = -1;
    }
  }

  /*
   * A day of light: the page reads as one day, from the morning atrium (Pl. 01)
   * to the lantern-lit alley (Pl. 08) that hands over to the dark closing band.
   * Ground stays light enough for --ink-muted to keep >= 4.5:1 at every stop.
   */
  var DAY = [
    { p: 0.0, ground: [235, 238, 240], light: [253, 254, 255], a: 0.95, angle: -64, x: 0.84 },
    { p: 0.3, ground: [239, 239, 235], light: [255, 255, 251], a: 0.95, angle: -52, x: 0.6 },
    { p: 0.6, ground: [240, 232, 220], light: [255, 249, 237], a: 0.9, angle: -40, x: 0.34 },
    { p: 0.84, ground: [224, 221, 220], light: [247, 240, 236], a: 0.7, angle: -27, x: 0.08 },
    { p: 1.0, ground: [216, 215, 216], light: [238, 234, 233], a: 0.5, angle: -22, x: -0.02 }
  ];

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function sampleDay(p) {
    var i = 0;
    while (i < DAY.length - 2 && p > DAY[i + 1].p) i++;
    var s0 = DAY[i];
    var s1 = DAY[i + 1];
    var t = Math.max(0, Math.min(1, (p - s0.p) / (s1.p - s0.p)));
    t = t * t * (3 - 2 * t);
    return {
      ground: [mix(s0.ground[0], s1.ground[0], t), mix(s0.ground[1], s1.ground[1], t), mix(s0.ground[2], s1.ground[2], t)],
      light: [mix(s0.light[0], s1.light[0], t), mix(s0.light[1], s1.light[1], t), mix(s0.light[2], s1.light[2], t)],
      a: mix(s0.a, s1.a, t),
      angle: mix(s0.angle, s1.angle, t),
      x: mix(s0.x, s1.x, t)
    };
  }

  function rgb(c, alpha) {
    return "rgba(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + "," + alpha + ")";
  }

  /* Window mullions: three soft shafts of different widths, like light through a curtain wall */
  var SHAFTS = [
    { off: 0, width: 0.085, gain: 1 },
    { off: 0.115, width: 0.032, gain: 0.9 },
    { off: 0.19, width: 0.06, gain: 0.85 },
    { off: 0.285, width: 0.02, gain: 0.7 },
    { off: 0.36, width: 0.045, gain: 0.6 }
  ];

  function drawAmbientCanvas() {
    if (!ctx || !canvas) return;
    var w = canvas.width;
    var h = canvas.height;
    var still = reduceMotionQuery.matches;
    var day = sampleDay(still ? 0.32 : scrollP);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = rgb(day.ground, 1);
    ctx.fillRect(0, 0, w, h);

    var target = shaftCtx || ctx;
    if (shaftCtx) {
      shaftCanvas.width = w;
      shaftCanvas.height = h;
    }

    var diag = Math.sqrt(w * w + h * h);
    var rad = day.angle * Math.PI / 180;
    var px = still ? 0 : (mouseX - 0.5) * 0.06;
    var py = still ? 0 : (mouseY - 0.5) * 0.04;

    for (var i = 0; i < SHAFTS.length; i++) {
      var s = SHAFTS[i];
      var bw = s.width * w * (w < h ? 1.6 : 1);
      var cx = (day.x + s.off + px) * w;
      var cy = (0.35 + py) * h;
      target.setTransform(Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), cx, cy);
      var g = target.createLinearGradient(0, -bw, 0, bw);
      var peak = day.a * s.gain;
      g.addColorStop(0, rgb(day.light, 0));
      g.addColorStop(0.3, rgb(day.light, peak));
      g.addColorStop(0.7, rgb(day.light, peak));
      g.addColorStop(1, rgb(day.light, 0));
      target.fillStyle = g;
      target.fillRect(-diag, -bw, diag * 2, bw * 2);
    }
    target.setTransform(1, 0, 0, 1, 0, 0);

    if (shaftCtx) {
      /* Light falls fully in the margins and only faintly across the reading column */
      var wide = w > h;
      var m = shaftCtx.createLinearGradient(0, 0, w, 0);
      m.addColorStop(0, "rgba(0,0,0,1)");
      m.addColorStop(wide ? 0.12 : 0.04, "rgba(0,0,0,1)");
      m.addColorStop(wide ? 0.2 : 0.12, "rgba(0,0,0,0.3)");
      m.addColorStop(wide ? 0.82 : 0.88, "rgba(0,0,0,0.3)");
      m.addColorStop(wide ? 0.9 : 0.96, "rgba(0,0,0,1)");
      m.addColorStop(1, "rgba(0,0,0,1)");
      shaftCtx.globalCompositeOperation = "destination-in";
      shaftCtx.fillStyle = m;
      shaftCtx.fillRect(0, 0, w, h);
      shaftCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(shaftCanvas, 0, 0);
    }

    drawnScrollP = scrollP;
  }

  function tickAmbient(now) {
    rafId = 0;
    if (reduceMotionQuery.matches || document.hidden || !ctx) return;

    if (now - lastDrawTime < AMBIENT_FRAME_MS) {
      rafId = window.requestAnimationFrame(tickAmbient);
      return;
    }
    lastDrawTime = now;

    var dx = targetX - mouseX;
    var dy = targetY - mouseY;
    var ds = Math.abs(scrollP - drawnScrollP);

    if (Math.abs(dx) < 0.0012 && Math.abs(dy) < 0.0012 && ds < 0.001) {
      mouseX = targetX;
      mouseY = targetY;
      drawAmbientCanvas();
      /* Settled: sleep completely until next input event */
      return;
    }

    mouseX += dx * 0.14;
    mouseY += dy * 0.14;
    drawAmbientCanvas();
    rafId = window.requestAnimationFrame(tickAmbient);
  }

  function wakeAmbient() {
    if (!ctx || reduceMotionQuery.matches || document.hidden || rafId) return;
    rafId = window.requestAnimationFrame(tickAmbient);
  }

  function updateParallaxAndScroll() {
    scrollP = cachedScrollable > 0
      ? Math.min(1, Math.max(0, window.scrollY / cachedScrollable))
      : 0;

    if (reduceMotionQuery.matches) {
      if (headerEl) headerEl.classList.remove("is-tucked");
      if (heroMedia && lastClose !== "0") {
        lastClose = "0";
        heroMedia.style.setProperty("--close", "0");
      }
      apertures.forEach(function (ap) {
        if (ap.last !== "1") {
          ap.last = "1";
          ap.el.style.setProperty("--open", "1");
        }
      });
      if (progressEl && lastProgressP !== "0") {
        lastProgressP = "0";
        progressEl.style.setProperty("--p", "0");
      }
      frames.forEach(function (item) {
        if (item.lastPy !== "0px") {
          item.lastPy = "0px";
          item.frame.style.setProperty("--py", "0px");
        }
        if (item.fig && item.lastFy !== "0px") {
          item.lastFy = "0px";
          item.fig.style.setProperty("--fy", "0px");
        }
      });
      return;
    }

    var pStr = scrollP.toFixed(4);
    if (progressEl && pStr !== lastProgressP) {
      lastProgressP = pStr;
      progressEl.style.setProperty("--p", pStr);
    }

    /* Batch all DOM reads before writes to prevent layout thrashing */
    var vh = cachedVh;
    var i;
    var item;
    var y = window.scrollY || 0;
    if (heroMedia) {
      var hr = heroMedia.getBoundingClientRect();
      var close = hr.bottom > 0 && hr.top < vh ? Math.max(0, Math.min(1, -hr.top / (hr.height * 0.9))) : (hr.bottom <= 0 ? 1 : 0);
      nextClose = (close * close).toFixed(3);
    }
    for (i = 0; i < apertures.length; i++) {
      var aTop = apertures[i].el.getBoundingClientRect().top;
      var open = Math.max(0, Math.min(1, (vh - aTop) / (vh * 0.8)));
      open = 1 - Math.pow(1 - open, 3);
      apertures[i].next = open.toFixed(3);
    }
    for (i = 0; i < frames.length; i++) {
      item = frames[i];
      if (!item.isNear) continue;
      var rect = item.frame.getBoundingClientRect();
      var center = rect.top + rect.height * 0.5 - (parseFloat(item.lastFy) || 0);
      var rel = Math.max(-1, Math.min(1, (center - vh * 0.5) / (vh * 0.7)));
      var maxShift = Math.min(22, rect.height * 0.042);
      item.nextPy = (rel * -maxShift).toFixed(2) + "px";
      item.nextFy = item.fig && depthQuery.matches ? (rel * item.depth * 56).toFixed(1) + "px" : "0px";
    }

    if (heroMedia && nextClose !== lastClose) {
      lastClose = nextClose;
      heroMedia.style.setProperty("--close", nextClose);
    }
    for (i = 0; i < apertures.length; i++) {
      if (apertures[i].next !== apertures[i].last) {
        apertures[i].last = apertures[i].next;
        apertures[i].el.style.setProperty("--open", apertures[i].next);
      }
    }

    if (headerEl && !(drawerEl && drawerEl.open)) {
      if (y < 240 || y < lastScrollY - 6) {
        headerEl.classList.remove("is-tucked");
      } else if (y > lastScrollY + 6 && y > 480) {
        headerEl.classList.add("is-tucked");
      }
    }
    if (Math.abs(y - lastScrollY) > 6) lastScrollY = y;

    for (i = 0; i < frames.length; i++) {
      item = frames[i];
      if (!item.isNear) continue;
      if (item.nextPy !== item.lastPy) {
        item.lastPy = item.nextPy;
        item.frame.style.setProperty("--py", item.nextPy);
      }
      if (item.fig && item.nextFy !== item.lastFy) {
        item.lastFy = item.nextFy;
        item.fig.style.setProperty("--fy", item.nextFy);
      }
    }
  }

  if (supportsIO && frames.length > 0) {
    var parallaxObserver = new IntersectionObserver(
      function (entries) {
        var needsUpdate = false;
        entries.forEach(function (entry) {
          for (var i = 0; i < frames.length; i++) {
            if (frames[i].frame === entry.target) {
              frames[i].isNear = entry.isIntersecting;
              entry.target.classList.toggle("is-near", entry.isIntersecting);
              if (entry.isIntersecting) needsUpdate = true;
              break;
            }
          }
        });
        if (needsUpdate) {
          updateParallaxAndScroll();
        }
      },
      { rootMargin: "320px 0px", threshold: 0 }
    );
    frames.forEach(function (item) {
      parallaxObserver.observe(item.frame);
    });
  } else {
    frames.forEach(function (item) {
      item.frame.classList.add("is-near");
    });
  }

  if ("ResizeObserver" in window && document.body) {
    var bodyResizeObserver = new ResizeObserver(function () {
      refreshViewportMetrics();
      updateParallaxAndScroll();
    });
    bodyResizeObserver.observe(document.body);
  }

  updateParallaxAndScroll();
  drawAmbientCanvas();

  var scrollTicking = false;
  var resizeHeaderTimer = 0;

  function onScroll() {
    invalidateActionRects();
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(function () {
        scrollTicking = false;
        updateParallaxAndScroll();
        if (!supportsIO) {
          revealVisibleItems();
          updateHeaderThemeFallback();
        }
        wakeAmbient();
      });
    }
  }

  function onResize() {
    refreshViewportMetrics();
    invalidateActionRects();
    onScroll();
    if (supportsIO) {
      if (resizeHeaderTimer) window.clearTimeout(resizeHeaderTimer);
      resizeHeaderTimer = window.setTimeout(setupHeaderObserver, 150);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  window.addEventListener(
    "pointermove",
    function (e) {
      if (reduceMotionQuery.matches) return;
      targetX = Math.max(0, Math.min(1, e.clientX / (window.innerWidth || 1)));
      targetY = Math.max(0, Math.min(1, e.clientY / (window.innerHeight || 1)));
      wakeAmbient();
    },
    { passive: true }
  );

  if (typeof reduceMotionQuery.addEventListener === "function") {
    reduceMotionQuery.addEventListener("change", function () {
      if (reduceMotionQuery.matches && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (reduceMotionQuery.matches && typeof developAllPhotos === "function") {
        developAllPhotos();
      }
      if (reduceMotionQuery.matches) {
        revealTargets.forEach(function (el) {
          markInView(el, true);
        });
        teardownVideos();
      } else {
        setupVideos();
        wakeAmbient();
      }
      updateParallaxAndScroll();
      drawAmbientCanvas();
    });
  }

  /* ========================================================================
     2. Safe Viewport Reveal + Staggered Lines & Hairline Drawing
     ======================================================================== */
  /* Closing signature: split into characters for a typeset stagger (decorative, aria-hidden) */
  Array.prototype.forEach.call(document.querySelectorAll(".signature__word"), function (word, wi) {
    var text = word.textContent || "";
    word.textContent = "";
    for (var c = 0; c < text.length; c++) {
      var ch = document.createElement("span");
      ch.className = "signature__char";
      ch.textContent = text.charAt(c);
      ch.style.setProperty("--i", String(c + wi * 9));
      word.appendChild(ch);
    }
  });

  /* Fit the signature to the measure exactly, whatever system font renders it */
  var signatureLine = document.querySelector(".signature__line");
  function fitSignature() {
    if (!signatureLine || !signatureLine.parentNode) return;
    var box = signatureLine.parentNode.clientWidth;
    signatureLine.style.fontSize = "";
    var w = signatureLine.getBoundingClientRect().width;
    if (!box || !w) return;
    var fs = parseFloat(getComputedStyle(signatureLine).fontSize) || 0;
    signatureLine.style.fontSize = (fs * (box / w) * 0.995).toFixed(2) + "px";
  }
  fitSignature();
  window.addEventListener("resize", fitSignature, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSignature);

  var revealTargets = Array.prototype.slice.call(
    document.querySelectorAll('.line-mask, [data-reveal="fade"], .photo-frame, .rule-line, .signature')
  );
  var introEl = document.querySelector(".intro");
  var introPending = !!introEl && root.classList.contains("is-intro") && !reduceMotionQuery.matches;
  var heroFrame = document.querySelector(".photo-frame--hero");
  if (!introPending) root.classList.remove("is-intro");

  function enterHero() {
    document.querySelectorAll(".hero .line-mask, .hero [data-reveal='fade'], .hero .photo-frame").forEach(function (el) {
      markInView(el, false);
    });
  }

  function markInView(el, immediate) {
    if (!el) return;
    if (!el.classList.contains("is-inview")) {
      el.classList.add("is-inview");
    }
    if (!el.classList.contains("photo-frame") || el.classList.contains("is-revealed")) {
      return;
    }
    if (immediate || reduceMotionQuery.matches) {
      el.classList.add("is-revealed");
      return;
    }
    var done = false;
    var finish = function () {
      if (done) return;
      done = true;
      el.removeEventListener("transitionend", onEnd);
      el.classList.add("is-revealed");
    };
    var onEnd = function (e) {
      if (e.target === el && e.propertyName === "clip-path") {
        finish();
      }
    };
    el.addEventListener("transitionend", onEnd);
    window.setTimeout(finish, 1100);
  }

  function revealVisibleItems() {
    var vh = cachedVh;
    revealTargets.forEach(function (el) {
      if (el.classList.contains("is-inview")) return;
      var rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        markInView(el, false);
      }
    });
  }

  if (supportsIO && !reduceMotionQuery.matches) {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            markInView(entry.target, false);
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.02 }
    );

    revealTargets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < cachedVh * 0.92 && !el.closest(".hero")) {
        markInView(el, false);
      } else if (!el.closest(".hero")) {
        revealObserver.observe(el);
      }
    });

    /* Hero entrance: after the intro hand-off, or on the next frame after paint */
    if (!introPending) {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(enterHero);
      });
    }
  } else {
    revealTargets.forEach(function (el) {
      markInView(el, true);
    });
  }

  /* ========================================================================
     2B. Monochrome-to-Color Film Development (First View & Focus/Hover)
     ======================================================================== */
  var colorStates = typeof WeakMap === "function" ? new WeakMap() : null;
  var colorObserver = null;

  function getColorState(frame) {
    if (!colorStates) return null;
    var st = colorStates.get(frame);
    if (!st) {
      st = { timerId: 0 };
      colorStates.set(frame, st);
    }
    return st;
  }

  function clearDevelopTimer(frame) {
    var st = getColorState(frame);
    if (st && st.timerId) {
      window.clearTimeout(st.timerId);
      st.timerId = 0;
    }
  }

  function developColor(frame) {
    if (!frame) return;
    clearDevelopTimer(frame);
    if (!frame.classList.contains("is-colored")) {
      frame.classList.add("is-colored");
    }
    if (colorObserver) {
      colorObserver.unobserve(frame);
    }
    onPhotoColored(frame);
  }

  function developAllPhotos() {
    photoFrames.forEach(function (frame) {
      developColor(frame);
    });
  }

  if (photoFrames.length > 0) {
    photoFrames.forEach(function (frame) {
      var triggerNow = function () {
        developColor(frame);
      };
      frame.addEventListener("focusin", triggerNow);
      frame.addEventListener("focus", triggerNow);
      frame.addEventListener("pointerenter", triggerNow, { passive: true });
      frame.addEventListener("pointerdown", triggerNow, { passive: true });
    });

    if (reduceMotionQuery.matches || !supportsIO) {
      developAllPhotos();
    } else {
      colorObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            var frame = entry.target;
            if (frame.classList.contains("is-colored")) {
              if (colorObserver) colorObserver.unobserve(frame);
              return;
            }
            if (entry.isIntersecting) {
              var st = getColorState(frame);
              if (st && st.timerId) return;
              var delay = frame.classList.contains("photo-frame--hero") ? 220 : 140;
              var tid = window.setTimeout(function () {
                developColor(frame);
              }, delay);
              if (st) {
                st.timerId = tid;
              }
            } else {
              clearDevelopTimer(frame);
            }
          });
        },
        { rootMargin: "0px 0px -4% 0px", threshold: 0.12 }
      );

      photoFrames.forEach(function (frame) {
        if (introPending && frame === heroFrame) return;
        colorObserver.observe(frame);
      });
    }
  }

  /* ========================================================================
     3. Live Tokyo (JST) Clock in Hero (aligned to minute boundary)
     ======================================================================== */
  var clockEl = document.getElementById("jst-clock");
  var jstFormatter = null;
  if (clockEl) {
    try {
      jstFormatter = new Intl.DateTimeFormat("ja-JP", {
        timeZone: "Asia/Tokyo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
    } catch (e) {
      jstFormatter = null;
    }
  }

  function updateJstClock() {
    if (!clockEl) return;
    if (jstFormatter) {
      clockEl.textContent = jstFormatter.format(new Date()) + " JST";
    } else {
      clockEl.textContent = "JST";
    }
  }

  function scheduleNextClockTick() {
    if (!clockEl || !jstFormatter) return;
    var now = new Date();
    var msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    window.setTimeout(function () {
      updateJstClock();
      scheduleNextClockTick();
    }, Math.max(1000, msToNextMinute));
  }

  if (clockEl) {
    updateJstClock();
    scheduleNextClockTick();
  }

  /* ========================================================================
     4. WAAPI Smooth Accordion for Works <details>
     ======================================================================== */
  var workItems = Array.prototype.slice.call(document.querySelectorAll(".work-item"));
  workItems.forEach(function (details) {
    var summary = details.querySelector(".work-item__summary");
    var content = details.querySelector(".work-item__detail");
    if (!summary || !content || typeof content.animate !== "function") return;

    var activeAnim = null;
    var isClosing = false;
    var isExpanding = false;

    summary.addEventListener("click", function (e) {
      if (reduceMotionQuery.matches) return;
      e.preventDefault();

      if (isClosing || !details.open) {
        openAccordion();
      } else if (isExpanding || details.open) {
        closeAccordion();
      }
    });

    function openAccordion() {
      if (activeAnim) activeAnim.cancel();
      isClosing = false;
      isExpanding = true;
      details.open = true;

      var fullHeight = content.scrollHeight;
      activeAnim = content.animate(
        [
          { height: "0px", opacity: 0, paddingBottom: "0px" },
          { height: fullHeight + "px", opacity: 1, paddingBottom: getComputedStyle(content).paddingBottom }
        ],
        { duration: 360, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      );
      activeAnim.onfinish = function () {
        isExpanding = false;
        activeAnim = null;
        refreshViewportMetrics();
      };
      activeAnim.oncancel = function () {
        isExpanding = false;
      };
    }

    function closeAccordion() {
      if (activeAnim) activeAnim.cancel();
      isExpanding = false;
      isClosing = true;

      var startHeight = content.offsetHeight;
      var padB = getComputedStyle(content).paddingBottom;
      activeAnim = content.animate(
        [
          { height: startHeight + "px", opacity: 1, paddingBottom: padB },
          { height: "0px", opacity: 0, paddingBottom: "0px" }
        ],
        { duration: 300, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      );
      activeAnim.onfinish = function () {
        details.open = false;
        isClosing = false;
        activeAnim = null;
        refreshViewportMetrics();
      };
      activeAnim.oncancel = function () {
        isClosing = false;
      };
    }
  });

  /* ========================================================================
     6. Magnetic Subtle Pointer Follow on Primary Text Actions (Cached Rect)
     ======================================================================== */
  var actionStates = [];
  function invalidateActionRects() {
    for (var i = 0; i < actionStates.length; i++) {
      actionStates[i].rect = null;
    }
  }

  if (window.matchMedia("(hover: hover)").matches) {
    var actions = Array.prototype.slice.call(document.querySelectorAll(".text-action"));
    actions.forEach(function (el) {
      var st = {
        el: el,
        rect: null,
        raf: 0,
        clientX: 0,
        clientY: 0
      };
      actionStates.push(st);

      el.addEventListener(
        "pointerenter",
        function () {
          if (reduceMotionQuery.matches) return;
          st.rect = el.getBoundingClientRect();
        },
        { passive: true }
      );

      el.addEventListener(
        "pointermove",
        function (e) {
          if (reduceMotionQuery.matches) return;
          st.clientX = e.clientX;
          st.clientY = e.clientY;
          if (st.raf) return;
          st.raf = window.requestAnimationFrame(function () {
            st.raf = 0;
            if (!st.rect) st.rect = el.getBoundingClientRect();
            if (!st.rect || !st.rect.width || !st.rect.height) return;
            var dx = ((st.clientX - st.rect.left) / st.rect.width - 0.5) * 6;
            var dy = ((st.clientY - st.rect.top) / st.rect.height - 0.5) * 4;
            el.style.setProperty("--mx", dx.toFixed(2) + "px");
            el.style.setProperty("--my", dy.toFixed(2) + "px");
          });
        },
        { passive: true }
      );

      el.addEventListener("pointerleave", function () {
        if (st.raf) {
          window.cancelAnimationFrame(st.raf);
          st.raf = 0;
        }
        st.rect = null;
        el.style.setProperty("--mx", "0px");
        el.style.setProperty("--my", "0px");
      });
    });
  }

  /* ========================================================================
     7. Active Navigation Highlighting & Dark Closing Header Transition
     ======================================================================== */
  var header = document.querySelector(".site-header");
  var closingBand = document.querySelector(".closing-band");
  var headerObserver = null;

  function applyHeaderTheme(isDark) {
    if (!header) return;
    if (isDark) {
      if (header.getAttribute("data-theme") !== "dark") {
        header.setAttribute("data-theme", "dark");
      }
    } else if (header.hasAttribute("data-theme")) {
      header.removeAttribute("data-theme");
    }
  }

  function updateHeaderThemeFallback() {
    if (!header || !closingBand) return;
    var hdrRect = header.getBoundingClientRect();
    var closeRect = closingBand.getBoundingClientRect();
    applyHeaderTheme(closeRect.top <= hdrRect.bottom + 24);
  }

  function setupHeaderObserver() {
    if (!header || !closingBand || !supportsIO) return;
    if (headerObserver) {
      headerObserver.disconnect();
      headerObserver = null;
    }
    var topZone = Math.round((header.offsetHeight || 68) + 24);
    var bottomMargin = Math.max(0, cachedVh - topZone);
    headerObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          applyHeaderTheme(entry.isIntersecting);
        });
      },
      { rootMargin: "0px 0px -" + bottomMargin + "px 0px", threshold: 0 }
    );
    headerObserver.observe(closingBand);
  }

  if (supportsIO) {
    setupHeaderObserver();
    updateHeaderThemeFallback();
  } else {
    updateHeaderThemeFallback();
  }

  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-nav__link[href^="#"]'));
  if (navLinks.length > 0 && supportsIO) {
    var sections = navLinks
      .map(function (link) {
        return document.getElementById(link.getAttribute("href").slice(1));
      })
      .filter(Boolean);

    function setCurrentNav(activeId) {
      navLinks.forEach(function (link) {
        if (link.getAttribute("href").slice(1) === activeId) {
          link.setAttribute("data-current", "true");
        } else {
          link.removeAttribute("data-current");
        }
      });
    }

    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setCurrentNav(entry.target.id);
          }
        });
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );

    sections.forEach(function (sec) {
      navObserver.observe(sec);
    });
  }

  /* ========================================================================
     8. Mobile Navigation Drawer (<dialog>)
     ======================================================================== */
  var drawer = document.getElementById("mobile-nav-dialog");
  var openBtn = document.getElementById("mobile-nav-open");
  var closeBtn = document.getElementById("mobile-nav-close");

  if (drawer && openBtn && closeBtn && typeof drawer.showModal === "function") {
    openBtn.addEventListener("click", function () {
      drawer.showModal();
      openBtn.setAttribute("aria-expanded", "true");
    });

    function closeDrawer() {
      if (drawer.open) {
        drawer.close();
      }
      openBtn.setAttribute("aria-expanded", "false");
    }

    closeBtn.addEventListener("click", closeDrawer);
    drawer.addEventListener("close", function () {
      openBtn.setAttribute("aria-expanded", "false");
    });
    drawer.addEventListener("click", function (event) {
      if (event.target === drawer) {
        closeDrawer();
      }
    });
    Array.prototype.forEach.call(drawer.querySelectorAll("a"), function (link) {
      link.addEventListener("click", closeDrawer);
    });
  }

  /* ========================================================================
     9. Cinemagraph plates — H.264 first, lazy-mounted, Safari/iOS safe
     ======================================================================== */
  var VIDEO_ASSET_VERSION = "20261215a";
  var videoFrames = Array.prototype.slice.call(document.querySelectorAll(".photo-frame[data-video]"));
  var videoStates = typeof WeakMap === "function" ? new WeakMap() : null;
  var approachObserver = null;
  var playObserver = null;

  function connectionBlocksVideo() {
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return false;
    if (conn.saveData === true) return true;
    var type = conn.effectiveType;
    return type === "slow-2g" || type === "2g";
  }

  function videosAllowed() {
    return videoFrames.length > 0 &&
      !reduceMotionQuery.matches &&
      !connectionBlocksVideo() &&
      videoStates !== null &&
      supportsIO;
  }

  function getVideoState(frame) {
    if (!videoStates) return null;
    var st = videoStates.get(frame);
    if (!st) {
      st = { mounted: false, inView: false, canPlay: false, dropping: false };
      videoStates.set(frame, st);
    }
    return st;
  }

  function onPhotoColored(frame) {
    revealVideoIfReady(frame);
  }

  function revealVideoIfReady(frame) {
    var st = getVideoState(frame);
    if (!st || !st.canPlay) return;
    if (!frame.classList.contains("is-colored")) return;
    frame.classList.add("is-video-ready");
  }

  function dropVideo(frame) {
    var st = getVideoState(frame);
    if (st && st.dropping) return;
    if (st) st.dropping = true;
    var video = frame.querySelector(".photo-frame__video");
    if (video) {
      video.pause();
      Array.prototype.forEach.call(video.querySelectorAll("source"), function (source) {
        source.removeAttribute("src");
        if (source.parentNode) source.parentNode.removeChild(source);
      });
      video.removeAttribute("src");
      video.load();
      if (video.parentNode) video.parentNode.removeChild(video);
    }
    frame.classList.remove("is-video-ready");
    if (st) {
      st.mounted = false;
      st.canPlay = false;
      st.inView = false;
      st.dropping = false;
    }
  }

  function syncVideoPlayback(frame) {
    var video = frame.querySelector(".photo-frame__video");
    var st = getVideoState(frame);
    if (!video || !st) return;
    if (document.hidden || !st.inView) {
      video.pause();
      return;
    }
    var pending = video.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(function () {});
    }
  }

  function mountVideo(frame) {
    var st = getVideoState(frame);
    if (!st || st.mounted || !videosAllowed()) return;
    var id = frame.getAttribute("data-video") || "";
    if (!/^[a-z0-9-]+$/.test(id)) return;
    st.mounted = true;

    var video = document.createElement("video");
    video.className = "photo-frame__video";
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = false;
    video.controls = false;
    video.preload = "auto";
    video.tabIndex = -1;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.setAttribute("loop", "");
    video.setAttribute("disablepictureinpicture", "");
    video.setAttribute("disableremoteplayback", "");
    video.setAttribute("aria-hidden", "true");
    if ("disablePictureInPicture" in video) video.disablePictureInPicture = true;

    /* Prefer H.264 MP4 first for hardware decoding across Intel/Apple/iOS */
    var base = "./assets/videos/" + id;
    var query = "?v=" + VIDEO_ASSET_VERSION;
    var mp4 = document.createElement("source");
    mp4.type = "video/mp4";
    mp4.src = base + ".mp4" + query;
    var webm = document.createElement("source");
    webm.type = "video/webm";
    webm.src = base + ".webm" + query;
    video.appendChild(mp4);
    video.appendChild(webm);

    var markPlayable = function () {
      st.canPlay = true;
      revealVideoIfReady(frame);
    };

    video.addEventListener("playing", markPlayable);
    video.addEventListener("canplay", function () {
      markPlayable();
      syncVideoPlayback(frame);
    });
    video.addEventListener("error", function () {
      dropVideo(frame);
    });

    var plate = frame.querySelector(".photo-frame__plate") || frame;
    plate.appendChild(video);
    video.load();
    syncVideoPlayback(frame);
  }

  function teardownVideos() {
    if (approachObserver) {
      approachObserver.disconnect();
      approachObserver = null;
    }
    if (playObserver) {
      playObserver.disconnect();
      playObserver = null;
    }
    videoFrames.forEach(dropVideo);
  }

  function setupVideos() {
    if (!videosAllowed() || approachObserver) return;

    approachObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          mountVideo(entry.target);
          approachObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "200px 0px", threshold: 0 }
    );

    playObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var st = getVideoState(entry.target);
          if (st) st.inView = entry.isIntersecting;
          syncVideoPlayback(entry.target);
        });
      },
      { rootMargin: "0px", threshold: 0 }
    );

    videoFrames.forEach(function (frame) {
      approachObserver.observe(frame);
      playObserver.observe(frame);
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden) {
      wakeAmbient();
    }
    videoFrames.forEach(syncVideoPlayback);
  });

  var net = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (net && typeof net.addEventListener === "function") {
    net.addEventListener("change", function () {
      if (!videosAllowed()) teardownVideos();
      else setupVideos();
    });
  }

  setupVideos();

  /* ========================================================================
     10. Intro — Exposure: a negative opens through a slit shutter while the
         page loads, turns positive, then lands as the hero plate.
     ======================================================================== */
  function runIntro() {
    var frameEl = introEl.querySelector(".intro__frame");
    var imgEl = introEl.querySelector(".intro__img");
    var bgEl = introEl.querySelector(".intro__bg");
    var countEl = introEl.querySelector(".intro__count");
    var ruleEl = introEl.querySelector(".intro__rule");
    var steps = Array.prototype.slice.call(introEl.querySelectorAll(".intro__index li"));
    var canAnimate = frameEl && imgEl && bgEl && heroFrame && typeof frameEl.animate === "function";

    try {
      window.sessionStorage.setItem("mg-intro", "1");
    } catch (e) {}

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      root.classList.remove("is-intro");
      if (heroFrame) markInView(heroFrame, true);
      enterHero();
      refreshViewportMetrics();
      updateParallaxAndScroll();
      if (heroFrame) {
        window.setTimeout(function () {
          developColor(heroFrame);
        }, 260);
      }
    }

    if (!canAnimate || (window.scrollY || 0) > 8) {
      finish();
      return;
    }

    /* Hero plate sits at rest underneath, so the hand-off is pixel-identical */
    heroFrame.classList.add("is-inview", "is-revealed");

    var MIN_MS = 1500;
    var MAX_MS = 4200;
    var start = performance.now();
    var shown = 0;
    var real = 0.2;
    var skipping = false;
    var geo = null;
    var imgReady = false;
    var opened = 0;

    function measure() {
      var r = heroFrame.getBoundingClientRect();
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var aw = Math.min(r.width, vw < 640 ? vw * 0.56 : Math.min(360, vw * 0.25));
      var ah = Math.min(r.height, aw * 1.25);
      geo = {
        r: r,
        dx: vw / 2 - (r.left + r.width / 2),
        dy: vh / 2 - (r.top + r.height / 2),
        aw: aw,
        ah: ah
      };
      frameEl.style.left = r.left + "px";
      frameEl.style.top = r.top + "px";
      frameEl.style.width = r.width + "px";
      frameEl.style.height = r.height + "px";
    }

    function aperture(openW) {
      var ix = (geo.r.width - openW) / 2;
      var iy = (geo.r.height - geo.ah) / 2;
      return "inset(" + iy.toFixed(1) + "px " + ix.toFixed(1) + "px)";
    }

    function restTransform() {
      return "translate3d(" + geo.dx.toFixed(1) + "px," + geo.dy.toFixed(1) + "px,0)";
    }

    measure();
    window.addEventListener("resize", measure, { passive: true });

    function bump(v) {
      real = Math.max(real, v);
    }
    var decode = imgEl.decode ? imgEl.decode() : Promise.resolve();
    function onImageReady() {
      imgReady = true;
      frameEl.classList.add("is-ready");
      bump(0.75);
    }
    decode.then(onImageReady, onImageReady);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { bump(real + 0.15); });
    }
    if (document.readyState === "complete") bump(1);
    else window.addEventListener("load", function () { bump(1); });

    function skip() {
      skipping = true;
    }
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (type) {
      window.addEventListener(type, skip, { passive: true, once: true });
    });

    function loadTick(now) {
      var elapsed = now - start;
      if (elapsed > MAX_MS) imgReady = true;
      var timeCap = skipping ? 1 : Math.min(1, elapsed / MIN_MS);
      var target = elapsed > MAX_MS ? 1 : Math.min(real >= 0.75 ? 1 : real, timeCap);
      shown = Math.min(target, shown + Math.max((target - shown) * (skipping ? 0.35 : 0.1), 0.008));

      /* The shutter stays a hairline slit until the plate has actually decoded */
      if (imgReady) opened += (shown - opened) * (skipping ? 0.4 : 0.14);
      var eased = 1 - Math.pow(1 - opened, 3);
      frameEl.style.transform = restTransform();
      frameEl.style.clipPath = aperture(1 + (geo.aw - 1) * eased);
      countEl.textContent = ("00" + Math.round(shown * 100)).slice(-3);
      ruleEl.style.setProperty("--load", shown.toFixed(3));
      for (var i = 0; i < steps.length; i++) {
        steps[i].classList.toggle("is-on", shown >= (i + 1) / (steps.length + 0.5));
      }

      if (shown >= 1 && opened > 0.985) {
        develop();
      } else {
        window.requestAnimationFrame(loadTick);
      }
    }

    function develop() {
      var dur = skipping ? 260 : 620;
      var anim = imgEl.animate(
        [
          { filter: "invert(1) sepia(0.75) saturate(2.4) hue-rotate(-12deg) contrast(1.05) grayscale(0)" },
          { filter: "invert(0) sepia(0) saturate(1) hue-rotate(0deg) contrast(1.06) grayscale(1)" }
        ],
        { duration: dur, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)", fill: "forwards" }
      );
      anim.onfinish = function () {
        window.setTimeout(leave, skipping ? 0 : 160);
      };
    }

    function leave() {
      window.removeEventListener("resize", measure);
      measure();
      introEl.classList.add("is-leaving");
      var flight = 1150;
      var ease = "cubic-bezier(0.83, 0, 0.17, 1)";

      var fly = frameEl.animate(
        [
          { transform: restTransform(), clipPath: aperture(geo.aw) },
          { transform: "translate3d(0,0,0)", clipPath: "inset(0px 0px)" }
        ],
        { duration: flight, easing: ease, fill: "forwards" }
      );
      bgEl.animate(
        [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }],
        { duration: 980, delay: 240, easing: "cubic-bezier(0.76, 0, 0.24, 1)", fill: "forwards" }
      );
      window.setTimeout(function () {
        document.querySelectorAll(".hero .line-mask, .hero [data-reveal='fade']").forEach(function (el) {
          markInView(el, false);
        });
      }, flight * 0.62);
      fly.onfinish = finish;
      window.setTimeout(finish, flight + 1400);
    }

    window.requestAnimationFrame(loadTick);
  }

  if (introPending) {
    runIntro();
  }
})();
