// QAAF Tube Canonical URL Router & Direct Shareable Links (qaaf-canonical-router.js v1.0)
// Gives every game, video, and section a clean shareable web URL (?game=<slug>, ?watch=<id>, ?section=<name>)
// Reused identically by both qaaftube.com and the QAAF Tube mobile app.
(function initQaafCanonicalRouter() {
  "use strict";

  var CANONICAL_BASE = "https://qaaftube.com/";

  // Master registry of canonical game slugs -> launch strategies & direct URLs
  var CANONICAL_GAMES = [
    {
      slug: "bike-racing-3d",
      aliases: ["3dg_bike_racing", "bike-racing", "bikeracing"],
      title: "Bike Racing 3D",
      directUrl: "https://qaaftube.com/games-3d/bike-racing/index.html",
      launcher: function () {
        if (typeof window.openQaafBikeRacing3DNow === "function") return window.openQaafBikeRacing3DNow();
        if (typeof window.launchQaaf3DGame === "function") return window.launchQaaf3DGame("3dg_bike_racing");
        if (typeof window.openGameModal === "function") return window.openGameModal("3dg_bike_racing");
        return false;
      }
    },
    {
      slug: "desk-racer-pro",
      aliases: ["3dg_desk_racer", "desk-racer", "deskracer"],
      title: "Desk Racer Pro",
      directUrl: "https://pub-5241f011e0704a3799e1dda07aca985d.r2.dev/desk-racer-pro/desk_racer_pro.html",
      launcher: function () {
        if (typeof window.launchQaaf3DGame === "function") return window.launchQaaf3DGame("3dg_desk_racer");
        if (typeof window.openGameModal === "function") return window.openGameModal("3dg_desk_racer");
        return false;
      }
    },
    {
      slug: "asma-ul-husna-coloring",
      aliases: ["asma_coloring", "coloring", "asma-ul-husna", "qaaf_coloring"],
      title: "Asma-ul-Husna Coloring",
      directUrl: "https://qaaftube.com/?game=asma-ul-husna-coloring",
      launcher: function () {
        if (typeof window.openQaafColoringGame === "function") return window.openQaafColoringGame();
        if (typeof window.launchRealGame === "function") return window.launchRealGame("asma-ul-husna-coloring");
        return false;
      }
    }
  ];

  function slugify(text) {
    return String(text || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function findCanonicalGame(querySlug) {
    var norm = slugify(querySlug);
    if (!norm) return null;
    for (var i = 0; i < CANONICAL_GAMES.length; i++) {
      var g = CANONICAL_GAMES[i];
      if (g.slug === norm) return g;
      for (var j = 0; j < g.aliases.length; j++) {
        if (slugify(g.aliases[j]) === norm) return g;
      }
    }
    // Dynamically search REAL_GAMES_CATALOG or gamesData for any other game
    var pools = [];
    if (Array.isArray(window.REAL_GAMES_CATALOG)) pools = pools.concat(window.REAL_GAMES_CATALOG);
    if (Array.isArray(window.gamesData)) pools = pools.concat(window.gamesData);
    if (Array.isArray(window.qaaf3dGamesList)) pools = pools.concat(window.qaaf3dGamesList);

    for (var k = 0; k < pools.length; k++) {
      var item = pools[k];
      if (!item) continue;
      var itemId = slugify(item.id || "");
      var itemSlug = slugify(item.slug || item.title || item.name || "");
      if (itemId === norm || itemSlug === norm) {
        return {
          slug: itemSlug || itemId,
          id: item.id || itemSlug,
          title: item.title || item.name || norm,
          directUrl: CANONICAL_BASE + "?game=" + encodeURIComponent(itemSlug || itemId),
          launcher: function () {
            if (typeof window.launchRealGame === "function") return window.launchRealGame(item.id || itemSlug);
            if (typeof window.openGameModal === "function") return window.openGameModal(item.id || itemSlug);
            if (typeof window.openGamesHubModal === "function") return window.openGamesHubModal();
            return false;
          }
        };
      }
    }
    return null;
  }

  // Build canonical shareable URL for any game, video, channel, or section
  window.qaafBuildCanonicalUrl = function (type, value) {
    var url = new URL(CANONICAL_BASE);
    if (type === "game" && value) {
      var matched = findCanonicalGame(value);
      url.searchParams.set("game", matched ? matched.slug : slugify(value));
    } else if (type === "watch" && value) {
      url.searchParams.set("watch", String(value).trim());
    } else if (type === "channel" && value) {
      url.searchParams.set("channel", String(value).trim());
    } else if (type === "section" && value) {
      url.searchParams.set("section", slugify(value));
    }
    return url.toString();
  };

  // Push clean URL to browser history without reloading page
  window.qaafSetRoute = function (type, value, replace) {
    try {
      var target = new URL(window.location.href);
      target.searchParams.delete("game");
      target.searchParams.delete("watch");
      target.searchParams.delete("channel");
      target.searchParams.delete("section");
      if (type && value) {
        target.searchParams.set(type, type === "game" || type === "section" ? slugify(value) : String(value).trim());
      }
      var fn = replace ? "replaceState" : "pushState";
      if (window.history && typeof window.history[fn] === "function") {
        window.history[fn]({ qaafType: type || "home", qaafValue: value || "" }, "", target.toString());
      }
    } catch (e) {}
  };

  window.qaafClearRoute = function () {
    window.qaafSetRoute(null, null, true);
  };

  // Copy direct share link with user toast feedback
  window.qaafCopyShareUrl = function (type, value) {
    var link = window.qaafBuildCanonicalUrl(type, value);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(link).then(function () {
        if (typeof window.showSyncToast === "function") {
          window.showSyncToast("Link copied: " + link);
        }
      }).catch(function () {
        window.prompt("Copy QAAF Tube link:", link);
      });
    } else {
      window.prompt("Copy QAAF Tube link:", link);
    }
    return link;
  };

  // Sync Games Hub count badge dynamically (fixes stale "5 Games" label)
  function syncGamesCountBadge() {
    try {
      var seen = {};
      var pools = [];
      if (Array.isArray(window.REAL_GAMES_CATALOG)) pools = pools.concat(window.REAL_GAMES_CATALOG);
      if (Array.isArray(window.gamesData)) pools = pools.concat(window.gamesData);
      if (Array.isArray(window.qaaf3dGamesList)) pools = pools.concat(window.qaaf3dGamesList);
      pools.forEach(function (g) {
        if (!g) return;
        var k = slugify(g.slug || g.id || g.title || "");
        if (k) seen[k] = true;
      });
      var total = Object.keys(seen).length;
      if (total <= 0) return;
      document.querySelectorAll("[data-qaaf-games-count], .qaaf-games-count-badge").forEach(function (el) {
        el.textContent = total + " Games";
      });
      // Replace exact legacy "5 Games" badges safely
      document.querySelectorAll("span, div, button").forEach(function (el) {
        if (el.children.length === 0 && el.textContent && el.textContent.trim() === "5 Games" && total !== 5) {
          el.textContent = total + " Games";
        }
      });
    } catch (e) {}
  }

  // Handle incoming canonical URL on initial page load or browser back/forward
  function applyCurrentUrlRoute() {
    try {
      var params = new URLSearchParams(window.location.search || "");
      var gameSlug = params.get("game");
      var watchId = params.get("watch");
      var section = params.get("section");

      if (gameSlug) {
        var game = findCanonicalGame(gameSlug);
        if (game && typeof game.launcher === "function") {
          setTimeout(function () { game.launcher(); }, 350);
        }
        return;
      }

      if (watchId && typeof window.openVideoPlayer === "function") {
        setTimeout(function () { window.openVideoPlayer(watchId); }, 350);
        return;
      }

      if (section) {
        var normSec = slugify(section);
        if (normSec === "games" && typeof window.openGamesHubModal === "function") {
          setTimeout(function () { window.openGamesHubModal(); }, 300);
        } else if (normSec === "duas" && typeof window.openDuasModal === "function") {
          setTimeout(function () { window.openDuasModal(); }, 300);
        }
      }
    } catch (e) {}
  }

  // Wrap common launchers once so opening a game/video updates the browser URL automatically
  function attachRouteHooks() {
    if (window.__qaafRouterHooked) return;
    window.__qaafRouterHooked = true;

    if (typeof window.openQaafBikeRacing3DNow === "function") {
      var origBike = window.openQaafBikeRacing3DNow;
      window.openQaafBikeRacing3DNow = function () {
        window.qaafSetRoute("game", "bike-racing-3d", false);
        return origBike.apply(this, arguments);
      };
    }

    if (typeof window.closeQaafBikeRacing3DNow === "function") {
      var origCloseBike = window.closeQaafBikeRacing3DNow;
      window.closeQaafBikeRacing3DNow = function () {
        window.qaafClearRoute();
        return origCloseBike.apply(this, arguments);
      };
    }

    if (typeof window.openVideoPlayer === "function") {
      var origWatch = window.openVideoPlayer;
      window.openVideoPlayer = function (videoId) {
        if (videoId) window.qaafSetRoute("watch", videoId, false);
        return origWatch.apply(this, arguments);
      };
    }
  }

  window.addEventListener("popstate", applyCurrentUrlRoute);

  function boot() {
    attachRouteHooks();
    syncGamesCountBadge();
    applyCurrentUrlRoute();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.QAAF_CANONICAL_GAMES = CANONICAL_GAMES;
})();
