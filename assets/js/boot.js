(function (d, w) {
  var root = d.documentElement;
  root.classList.add("js-ready");
  function quietTransition(e) {
    var vt = e.viewTransition;
    if (!vt) return;
    ["ready", "finished", "updateCallbackDone"].forEach(function (k) {
      if (vt[k] && vt[k].catch) vt[k].catch(function () {});
    });
  }
  w.addEventListener("pagereveal", quietTransition);
  w.addEventListener("pageswap", quietTransition);
  try {
    if (
      !location.hash &&
      !w.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !w.sessionStorage.getItem("mg-intro")
    ) {
      root.classList.add("is-intro");
      if ("scrollRestoration" in history) history.scrollRestoration = "manual";
      w.setTimeout(function () {
        root.classList.remove("is-intro");
      }, 9000);
    }
  } catch (e) {}
})(document, window);
