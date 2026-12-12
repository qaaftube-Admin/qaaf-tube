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
      directUrl: "https://pub-5241f011e0704a3799e1dda07aca985d.r2.dev/bike-racing/index.html?v=20261209",
      launcher: function () {
        if (typeof window.openQaafBikeRacing3DNow === "function") return window.openQaafBikeRacing3DNow();
        return false;
      }
    },
    {
      slug: "desk-racer-pro",
      aliases: ["3dg_desk_racer", "desk-racer", "deskracer", "game_3d_01_desk_racer"],
      title: "Desk Racer Pro",
      directUrl: "https://pub-5241f011e0704a3799e1dda07aca985d.r2.dev/desk-racer-pro/index.html?v=20261209",
      launcher: function () {
        if (typeof window.openInstalledGameModal === "function") return window.openInstalledGameModal("game_3d_01_desk_racer");
        if (typeof window.openAndPlayGame === "function") return window.openAndPlayGame("3dg_desk_racer");
        return false;
      }
    },
    {
      slug: "qaaf-canvas",
      aliases: ["qaaf_canvas", "qaaf-studio", "g_qaaf_canvas", "canvas"],
      title: "QAAF Canvas",
      directUrl: "https://qaaftube.com/?game=qaaf-canvas",
      launcher: function () {
        if (typeof window.openAndPlayGame === "function") return window.openAndPlayGame("g_qaaf_canvas");
        if (typeof window.switchKidsTab === "function") return window.switchKidsTab("games");
        return false;
      }
    },
    {
      slug: "asma-ul-husna-coloring",
      aliases: ["asma_coloring", "coloring", "asma-ul-husna", "qaaf_coloring", "g_coloring"],
      title: "Asma-ul-Husna Coloring",
      directUrl: "https://qaaftube.com/?game=asma-ul-husna-coloring",
      launcher: function () {
        if (typeof window.openAndPlayGame === "function") return window.openAndPlayGame("g_coloring");
        if (typeof window.switchKidsTab === "function") return window.switchKidsTab("games");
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
            if (typeof window.openInstalledGameModal === "function" && Array.isArray(window.REAL_GAMES_CATALOG) && window.REAL_GAMES_CATALOG.some(function (x) { return x && x.id === item.id; })) {
              return window.openInstalledGameModal(item.id);
            }
            if (typeof window.openAndPlayGame === "function") return window.openAndPlayGame(item.id || itemSlug);
            if (typeof window.launchMiniGame === "function") return window.launchMiniGame(item.id || itemSlug);
            if (typeof window.switchKidsTab === "function") return window.switchKidsTab("games");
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
    } else if (type === "shorts" && value) {
      url.searchParams.set("shorts", String(value).trim());
    } else if (type === "blog" && value) {
      url.searchParams.set("blog", slugify(value));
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
      target.searchParams.delete("shorts");
      target.searchParams.delete("blog");
      target.searchParams.delete("channel");
      target.searchParams.delete("section");
      if (type && value) {
        target.searchParams.set(type, (type === "game" || type === "section" || type === "blog") ? slugify(value) : String(value).trim());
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
  var lastAppliedRouteKey = "";
  function applyCurrentUrlRoute(isPopstate) {
    try {
      var searchStr = window.location.search || "";
      if (!isPopstate && searchStr && lastAppliedRouteKey === searchStr) return;
      lastAppliedRouteKey = searchStr;

      var params = new URLSearchParams(searchStr);
      var gameSlug = params.get("game");
      var watchId = params.get("watch");
      var shortsId = params.get("shorts");
      var blogSlug = params.get("blog");
      var channelName = params.get("channel");
      var section = params.get("section");

      if (gameSlug) {
        var sp = document.getElementById("startupSplashModal");
        if (sp) sp.classList.add("hidden");
        var game = findCanonicalGame(gameSlug);
        if (game && typeof game.launcher === "function") {
          setTimeout(function () { game.launcher(); }, 250);
        }
        return;
      }

      if (shortsId && typeof window.openVideoPlayer === "function") {
        var spShort = document.getElementById("startupSplashModal");
        if (spShort) spShort.classList.add("hidden");
        var pmShort = document.getElementById("playerModal");
        if (!(isPopstate && pmShort && !pmShort.classList.contains("hidden") && window.currentPlayingVideoId === shortsId)) {
          setTimeout(function () { window.openVideoPlayer(shortsId); }, 300);
        }
        return;
      }

      if (watchId && typeof window.openVideoPlayer === "function") {
        // qaaf-player-ui.js checkAndPlayUrlWatchParam already handles initial ?watch=; only handle on popstate
        var pmWatch = document.getElementById("playerModal");
        if (isPopstate && !(pmWatch && !pmWatch.classList.contains("hidden") && window.currentPlayingVideoId === watchId)) {
          setTimeout(function () { window.openVideoPlayer(watchId); }, 150);
        }
        return;
      }

      if (blogSlug) {
        if (typeof window.openQaafBlog === "function") {
          setTimeout(function () { window.openQaafBlog(blogSlug); }, 250);
        } else if (typeof window.openBlogPost === "function") {
          setTimeout(function () { window.openBlogPost(blogSlug); }, 250);
        }
        return;
      }

      if (channelName) {
        if (typeof window.openChannelFromPlayer === "function") {
          setTimeout(function () { window.openChannelFromPlayer(channelName); }, 250);
        } else if (typeof window.pickChannelFromTopBar === "function") {
          setTimeout(function () { window.pickChannelFromTopBar(channelName); }, 250);
        }
        return;
      }

      if (section) {
        var normSec = slugify(section);
        if (normSec === "games" && typeof window.switchKidsTab === "function") {
          setTimeout(function () { window.switchKidsTab("games"); }, 300);
        } else if (normSec === "duas" && typeof window.showRandomHisnDua === "function") {
          setTimeout(function () { window.showRandomHisnDua(); }, 300);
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
        var curParams = new URLSearchParams(window.location.search || "");
        var alreadyBike = slugify(curParams.get("game") || "") === "bike-racing-3d";
        if (!alreadyBike) window.qaafSetRoute("game", "bike-racing-3d", false);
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
        if (videoId) {
          var v = Array.isArray(window.videosData) ? window.videosData.find(function (x) { return x && x.id === videoId; }) : null;
          var routeType = (v && typeof window.isVideoShort === "function" && window.isVideoShort(v)) ? "shorts" : "watch";
          var curParams = new URLSearchParams(window.location.search || "");
          if (curParams.get(routeType) !== String(videoId)) {
            window.qaafSetRoute(routeType, videoId, false);
          }
        }
        return origWatch.apply(this, arguments);
      };
    }
  }

  window.addEventListener("popstate", function () { applyCurrentUrlRoute(true); });

  function boot() {
    attachRouteHooks();
    syncGamesCountBadge();
    applyCurrentUrlRoute(false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.QAAF_CANONICAL_GAMES = CANONICAL_GAMES;
})();
