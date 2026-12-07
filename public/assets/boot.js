/* Runs before first paint: marks JS as available and decides whether to play the intro. */
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  try {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && !sessionStorage.getItem("ca-intro")) {
      d.classList.add("intro");
      sessionStorage.setItem("ca-intro", "1");
    }
  } catch (e) { /* storage unavailable: skip the intro */ }
})();
