// QAAF Tube Runtime Cleanup & Performance Patch (qaaf-performance-cleanup-patch.js v1.0)
// 1) Fixes duplicate SVG element IDs in DOM
// 2) Fixes Hindi Dua #3 typo ("दعا" -> "दुआ")
// 3) Reduces mobile battery drain by pausing non-essential polling when tab is hidden
(function initQaafPerformanceCleanupPatch() {
  "use strict";

  // 1. Deduplicate any repeated SVG/DOM IDs safely
  function deduplicateDomIds() {
    try {
      var seen = {};
      var all = document.querySelectorAll("[id]");
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        var id = el.id;
        if (!id) continue;
        if (seen[id]) {
          seen[id] += 1;
          el.id = id + "_dup" + seen[id];
        } else {
          seen[id] = 1;
        }
      }
    } catch (e) {}
  }

  // 2. Fix Hindi Dua #3 mixed Urdu script typo ("दعا" -> "दुआ")
  function fixKnownDataTypos() {
    try {
      if (Array.isArray(window.hisnAlMuslimDuas)) {
        window.hisnAlMuslimDuas.forEach(function (dua) {
          if (dua && dua.title && typeof dua.title.hi === "string" && dua.title.hi.indexOf("दعا") !== -1) {
            dua.title.hi = dua.title.hi.replace(/दعا/g, "दुआ");
          }
          if (dua && dua.trans && typeof dua.trans.hi === "string" && dua.trans.hi.indexOf("दعا") !== -1) {
            dua.trans.hi = dua.trans.hi.replace(/दعا/g, "दुआ");
          }
        });
      }
    } catch (e) {}
  }

  // 3. Throttle legacy rapid setInterval polling when browser tab is hidden
  var origSetInterval = window.setInterval;
  if (typeof origSetInterval === "function" && !window.__qaafVisibilityThrottleActive) {
    window.__qaafVisibilityThrottleActive = true;
    window.setInterval = function (fn, delay) {
      var ms = Number(delay) || 0;
      if (ms > 0 && ms <= 1000 && typeof fn === "function") {
        var wrapped = function () {
          if (document.hidden) return;
          return fn.apply(this, arguments);
        };
        return origSetInterval.call(window, wrapped, Math.max(ms, 750));
      }
      return origSetInterval.apply(window, arguments);
    };
  }

  function runCleanup() {
    deduplicateDomIds();
    fixKnownDataTypos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runCleanup);
  } else {
    runCleanup();
  }
})();
