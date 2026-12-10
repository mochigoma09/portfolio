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
  var progressEl = document.querySelector(".scroll-progress");

  var photoFrames = Array.prototype.slice.call(document.querySelectorAll(".photo-frame"));
  var supportsIO = "IntersectionObserver" in window;
  var frames = photoFrames.map(function (frame) {
    return {
      frame: frame,
      isNear: !supportsIO,
      lastPy: "",
      nextPy: ""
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
  }

  function drawAmbientCanvas() {
    if (!ctx || !canvas) return;
    var w = canvas.width;
    var h = canvas.height;

    /* Base canvas rests strictly within -5 luminance of --surface-white (#f9f9f7) */
    ctx.fillStyle = "rgb(244, 244, 242)";
    ctx.fillRect(0, 0, w, h);

    if (!reduceMotionQuery.matches) {
      var gx1 = w * (0.15 + 0.7 * scrollP + (mouseX - 0.5) * 0.14);
      var gy1 = h * (0.18 + 0.64 * scrollP + (mouseY - 0.5) * 0.12);
      var r1 = Math.max(w, h) * 0.72;

      var grad1 = ctx.createRadialGradient(gx1, gy1, 0, gx1, gy1, r1);
      grad1.addColorStop(0, "rgba(255, 255, 254, 0.92)");
      grad1.addColorStop(0.55, "rgba(250, 250, 248, 0.48)");
      grad1.addColorStop(1, "rgba(244, 244, 242, 0)");
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);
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
      if (progressEl && lastProgressP !== "0") {
        lastProgressP = "0";
        progressEl.style.setProperty("--p", "0");
      }
      frames.forEach(function (item) {
        if (item.lastPy !== "0px") {
          item.lastPy = "0px";
          item.frame.style.setProperty("--py", "0px");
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
    for (i = 0; i < frames.length; i++) {
      item = frames[i];
      if (!item.isNear) continue;
      var rect = item.frame.getBoundingClientRect();
      var center = rect.top + rect.height * 0.5;
      var rel = Math.max(-1, Math.min(1, (center - vh * 0.5) / (vh * 0.7)));
      var maxShift = Math.min(22, rect.height * 0.042);
      item.nextPy = (rel * -maxShift).toFixed(2) + "px";
    }

    for (i = 0; i < frames.length; i++) {
      item = frames[i];
      if (!item.isNear) continue;
      if (item.nextPy !== item.lastPy) {
        item.lastPy = item.nextPy;
        item.frame.style.setProperty("--py", item.nextPy);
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
  var revealTargets = Array.prototype.slice.call(
    document.querySelectorAll('.line-mask, [data-reveal="fade"], .photo-frame, .rule-line')
  );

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

    /* Hero entrance triggered smoothly on next frame after paint */
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.querySelectorAll(".hero .line-mask, .hero [data-reveal='fade'], .hero .photo-frame").forEach(function (el) {
          markInView(el, false);
        });
      });
    });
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
  var VIDEO_ASSET_VERSION = "20261210c";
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
})();
