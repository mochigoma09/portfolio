/**
 * Masahiro Goto — Kinetic Monograph Runtime (v5)
 * Zero Dependencies / Strict CSP Compliant (script-src 'self')
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Progressive enhancement flag */
  root.classList.add("js-ready");

  /* ========================================================================
     1. Living Architectural Light Field (Canvas2D) + Scroll Progress & Parallax
     ======================================================================== */
  var canvas = document.getElementById("ambient-canvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var photoImgs = Array.prototype.slice.call(document.querySelectorAll(".photo-frame__img"));
  var frames = photoImgs.map(function (img) {
    return { img: img, frame: img.closest(".photo-frame") };
  });

  var scrollP = 0;
  var mouseX = 0.65;
  var mouseY = 0.28;
  var targetX = 0.65;
  var targetY = 0.28;
  var animStart = performance.now();
  var rafId = 0;

  function drawAmbientCanvas(now) {
    if (!ctx || !canvas) return;
    var w = canvas.width;
    var h = canvas.height;
    var t = reduceMotionQuery.matches ? 0 : (now - animStart) * 0.00028;

    /* Smooth pointer damping */
    mouseX += (targetX - mouseX) * 0.05;
    mouseY += (targetY - mouseY) * 0.05;

    /* Base canvas rests strictly within -5 luminance of --surface-white (#f9f9f7) */
    ctx.fillStyle = "rgb(244, 244, 242)";
    ctx.fillRect(0, 0, w, h);

    if (!reduceMotionQuery.matches) {
      /* Moving architectural daylight aperture (+5 to -5 luminance range vs --surface-white) */
      var gx1 = w * (0.15 + 0.7 * scrollP + Math.sin(t) * 0.05 + (mouseX - 0.5) * 0.14);
      var gy1 = h * (0.18 + 0.64 * scrollP + Math.cos(t * 0.8) * 0.05 + (mouseY - 0.5) * 0.12);
      var r1 = Math.max(w, h) * 0.72;

      var grad1 = ctx.createRadialGradient(gx1, gy1, 0, gx1, gy1, r1);
      grad1.addColorStop(0, "rgba(255, 255, 254, 0.92)");
      grad1.addColorStop(0.55, "rgba(250, 250, 248, 0.48)");
      grad1.addColorStop(1, "rgba(244, 244, 242, 0)");
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function updateParallaxAndScroll() {
    var scrollable = root.scrollHeight - window.innerHeight;
    scrollP = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;

    if (reduceMotionQuery.matches) {
      root.style.setProperty("--p", "0");
      frames.forEach(function (item) {
        item.img.style.setProperty("--py", "0px");
      });
      return;
    }

    root.style.setProperty("--p", scrollP.toFixed(4));

    var vh = window.innerHeight || 800;
    frames.forEach(function (item) {
      if (!item.frame) return;
      var rect = item.frame.getBoundingClientRect();
      var center = rect.top + rect.height * 0.5;
      var rel = Math.max(-1, Math.min(1, (center - vh * 0.5) / (vh * 0.7)));
      item.img.style.setProperty("--py", (rel * -22).toFixed(2) + "px");
    });
  }

  function tick(now) {
    drawAmbientCanvas(now);
    if (!reduceMotionQuery.matches) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  updateParallaxAndScroll();
  drawAmbientCanvas(performance.now());
  if (!reduceMotionQuery.matches) {
    rafId = window.requestAnimationFrame(tick);
  }

  var scrollTicking = false;
  function onScrollOrResize() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(function () {
        scrollTicking = false;
        updateParallaxAndScroll();
        revealVisibleItems();
        updateHeaderTheme();
      });
    }
  }

  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });

  window.addEventListener(
    "pointermove",
    function (e) {
      if (reduceMotionQuery.matches) return;
      targetX = Math.max(0, Math.min(1, e.clientX / (window.innerWidth || 1)));
      targetY = Math.max(0, Math.min(1, e.clientY / (window.innerHeight || 1)));
    },
    { passive: true }
  );

  if (typeof reduceMotionQuery.addEventListener === "function") {
    reduceMotionQuery.addEventListener("change", function () {
      if (reduceMotionQuery.matches && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!reduceMotionQuery.matches && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
      if (reduceMotionQuery.matches && typeof developAllPhotos === "function") {
        developAllPhotos();
      }
      updateParallaxAndScroll();
      drawAmbientCanvas(performance.now());
    });
  }

  /* ========================================================================
     2. Safe Viewport Reveal + Staggered Lines & Hairline Drawing
     ======================================================================== */
  var revealTargets = Array.prototype.slice.call(
    document.querySelectorAll('.line-mask, [data-reveal="fade"], .photo-frame, .rule-line')
  );

  function revealVisibleItems() {
    var vh = window.innerHeight || 800;
    revealTargets.forEach(function (el) {
      if (el.classList.contains("is-inview")) return;
      var rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.classList.add("is-inview");
      }
    });
  }

  if ("IntersectionObserver" in window && !reduceMotionQuery.matches) {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.02 }
    );

    revealTargets.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < (window.innerHeight || 800) * 0.92 && !el.closest(".hero")) {
        el.classList.add("is-inview");
      } else if (!el.closest(".hero")) {
        revealObserver.observe(el);
      }
    });

    /* Hero entrance triggered smoothly on next frame after paint */
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.querySelectorAll(".hero .line-mask, .hero [data-reveal='fade'], .hero .photo-frame").forEach(function (el) {
          el.classList.add("is-inview");
        });
      });
    });
  } else {
    revealTargets.forEach(function (el) {
      el.classList.add("is-inview");
    });
  }

  /* ========================================================================
     2B. Monochrome-to-Color Film Development (First View & Focus/Hover)
     ======================================================================== */
  var photoFrames = Array.prototype.slice.call(document.querySelectorAll(".photo-frame"));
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

    if (reduceMotionQuery.matches || !("IntersectionObserver" in window)) {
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
     3. Live Tokyo (JST) Clock in Hero
     ======================================================================== */
  var clockEl = document.getElementById("jst-clock");
  function updateJstClock() {
    if (!clockEl) return;
    try {
      var now = new Date();
      var fmt = new Intl.DateTimeFormat("ja-JP", {
        timeZone: "Asia/Tokyo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(now);
      clockEl.textContent = fmt + " JST";
    } catch (e) {
      clockEl.textContent = "JST";
    }
  }
  if (clockEl) {
    updateJstClock();
    window.setInterval(updateJstClock, 15000);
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
      };
      activeAnim.oncancel = function () {
        isClosing = false;
      };
    }
  });

  /* ========================================================================
     6. Magnetic Subtle Pointer Follow on Primary Text Actions
     ======================================================================== */
  if (window.matchMedia("(hover: hover)").matches) {
    var actions = Array.prototype.slice.call(document.querySelectorAll(".text-action"));
    actions.forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        if (reduceMotionQuery.matches) return;
        var rect = el.getBoundingClientRect();
        var dx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
        var dy = ((e.clientY - rect.top) / rect.height - 0.5) * 4;
        el.style.setProperty("--mx", dx.toFixed(2) + "px");
        el.style.setProperty("--my", dy.toFixed(2) + "px");
      });
      el.addEventListener("pointerleave", function () {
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

  function updateHeaderTheme() {
    if (!header || !closingBand) return;
    var hdrRect = header.getBoundingClientRect();
    var closeRect = closingBand.getBoundingClientRect();
    if (closeRect.top <= hdrRect.bottom + 24) {
      header.setAttribute("data-theme", "dark");
    } else {
      header.removeAttribute("data-theme");
    }
  }
  updateHeaderTheme();

  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.site-nav__link[href^="#"]'));
  if (navLinks.length > 0 && "IntersectionObserver" in window) {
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
})();
