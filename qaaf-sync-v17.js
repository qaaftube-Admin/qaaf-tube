// QAAF Tube Website Sync v17 (2026-12-12)
// 1. Policy-safe YouTube player cleanup (removes ad-covering Dua overlay & button)
// 2. Cross-platform Promo Media (Image & Animated GIF via qaaf_promo_media/<slot>.json)
// 3. Global Popup Card + Sponsor Bar Image/GIF + Optional Link Button (App <-> Web 100% synced)
// 4. Direct Channel & Video Block inside Website Admin Console (no flag needed first)
(function initQaafSyncV17() {
  "use strict";

  var FB_BASE = "https://qaaftube-6f251-default-rtdb.firebaseio.com";
  var MEDIA_PREFIX = "qaaf_media:";
  var CACHE_PREFIX = "qaaf_promo_media_web_v1_";

  // ------------------------------------------------------------------
  // A. POLICY-SAFE PLAYER CLEANUP (NO AD-COVERING OVERLAY)
  // ------------------------------------------------------------------
  function neutralizeAdDuaOverlay() {
    window.startAutomaticDuaCover = function () { return false; };
    window.finishAutomaticDuaCover = function () { return false; };
    window.triggerAdSimulation = function () { return false; };
    var ov = document.getElementById("duaAdOverlay");
    if (ov) {
      ov.classList.add("hidden");
      ov.style.display = "none";
    }
    document.querySelectorAll('button[onclick*="triggerAdSimulation"]').forEach(function (btn) {
      btn.style.display = "none";
    });
  }
  neutralizeAdDuaOverlay();
  setInterval(neutralizeAdDuaOverlay, 1500);

  // ------------------------------------------------------------------
  // B. CROSS-PLATFORM PROMO MEDIA HELPER (APP <-> WEBSITE)
  // ------------------------------------------------------------------
  function isGifUri(uri) {
    var s = String(uri || "").trim().toLowerCase();
    return s.indexOf("data:image/gif") === 0 || /\.gif(\?|#|$)/i.test(s) || s.indexOf("gif=1") !== -1;
  }

  function resolvePromoMedia(rawUrl) {
    var s = String(rawUrl || "").trim();
    if (!s) return Promise.resolve("");
    if (s.indexOf(MEDIA_PREFIX) !== 0) return Promise.resolve(s);
    var rest = s.slice(MEDIA_PREFIX.length);
    var parts = rest.split("?");
    var slot = (parts[0] || "").trim();
    if (!slot) return Promise.resolve("");
    var verMatch = (parts[1] || "").match(/(?:^|&)v=([^&]+)/);
    var ver = verMatch ? verMatch[1] : "";
    var cacheKey = CACHE_PREFIX + slot;
    try {
      var cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && cached.dataUri && (!ver || String(cached.v) === ver)) {
        return Promise.resolve(cached.dataUri);
      }
    } catch (e) {}
    return fetch(FB_BASE + "/qaaf_promo_media/" + encodeURIComponent(slot) + ".json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.dataUri) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify({ v: ver || String(data.updatedAt || Date.now()), dataUri: data.dataUri }));
          } catch (e) {}
          return String(data.dataUri);
        }
        return "";
      })
      .catch(function () { return ""; });
  }

  function optimizeImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("No file selected"));
      var isGif = String(file.type || "").toLowerCase().indexOf("gif") !== -1 || /\.gif$/i.test(file.name || "");
      if (isGif) {
        if (file.size > 1800000) {
          return reject(new Error("GIF is larger than 1.8 MB. Please pick a smaller GIF or paste a Cloudflare R2 URL."));
        }
        var gr = new FileReader();
        gr.onload = function () {
          resolve({ dataUri: String(gr.result || ""), isGif: true, sizeKB: Math.max(1, Math.round(file.size / 1024)) });
        };
        gr.onerror = function () { reject(new Error("Could not read GIF file.")); };
        gr.readAsDataURL(file);
        return;
      }
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var maxDim = 960;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            var ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          var dataUri = canvas.toDataURL("image/jpeg", 0.82);
          resolve({ dataUri: dataUri, isGif: false, sizeKB: Math.max(1, Math.round((dataUri.length * 0.75) / 1024)) });
        };
        img.onerror = function () { reject(new Error("Unsupported image format.")); };
        img.src = String(fr.result || "");
      };
      fr.onerror = function () { reject(new Error("Could not read image.")); };
      fr.readAsDataURL(file);
    });
  }

  function uploadPromoMediaWeb(slot, file) {
    return optimizeImageFile(file).then(function (opt) {
      var ts = Date.now();
      return fetch(FB_BASE + "/qaaf_promo_media/" + encodeURIComponent(slot) + ".json", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUri: opt.dataUri, isGif: opt.isGif, updatedAt: ts })
      }).then(function (res) {
        if (!res.ok) throw new Error("Cloud upload failed (HTTP " + res.status + ")");
        var pointer = MEDIA_PREFIX + slot + "?v=" + ts + (opt.isGif ? "&gif=1" : "");
        try {
          localStorage.setItem(CACHE_PREFIX + slot, JSON.stringify({ v: String(ts), dataUri: opt.dataUri }));
        } catch (e) {}
        return { pointer: pointer, isGif: opt.isGif, sizeKB: opt.sizeKB, dataUri: opt.dataUri };
      });
    });
  }

  // ------------------------------------------------------------------
  // C. GLOBAL POPUP ANNOUNCEMENT (IMAGE / ANIMATED GIF + LINK BUTTON)
  // ------------------------------------------------------------------
  function checkAndShowGlobalPopup() {
    fetch(FB_BASE + "/qaaf_broadcast_popup.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (popup) {
        if (!popup || !popup.enabled) return;
        var seenKey = "qaaf_seen_popup_" + String(popup.updatedAt || "1");
        if (sessionStorage.getItem(seenKey)) return;
        resolvePromoMedia(popup.imageUrl || "").then(function (imgSrc) {
          if (document.getElementById("qaafGlobalPopupModalV17")) return;
          var wrap = document.createElement("div");
          wrap.id = "qaafGlobalPopupModalV17";
          wrap.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:18px;";
          var card = document.createElement("div");
          card.style.cssText = "width:100%;max-width:400px;background:#0f172a;color:#f8fafc;border:2px solid #D4AF37;border-radius:20px;padding:18px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);";
          var titleHtml = '<h3 style="color:#D4AF37;font-size:18px;font-weight:900;margin:0 0 10px 0;">' + escapeHtml(popup.title || "QAAF Tube Announcement") + "</h3>";
          var imgHtml = imgSrc
            ? '<div style="margin-bottom:12px;">' +
              (popup.buttonUrl ? '<a href="' + escapeAttr(popup.buttonUrl) + '" target="_blank" rel="noopener">' : "") +
              '<img src="' + escapeAttr(imgSrc) + '" alt="" style="width:100%;max-height:210px;object-fit:cover;border-radius:12px;display:block;margin:0 auto;" />' +
              (popup.buttonUrl ? "</a>" : "") +
              "</div>"
            : "";
          var msgHtml = popup.message ? '<p style="font-size:14px;line-height:1.6;color:#e2e8f0;margin:0 0 14px 0;white-space:pre-line;">' + escapeHtml(popup.message) + "</p>" : "";
          var btnHtml = '<div style="display:flex;gap:10px;">' +
            (popup.buttonUrl
              ? '<a href="' + escapeAttr(popup.buttonUrl) + '" target="_blank" rel="noopener" style="flex:1;background:#164e3a;color:#fff;padding:10px 12px;border-radius:10px;font-weight:800;font-size:13px;text-decoration:none;">' + escapeHtml(popup.buttonText || "Open") + "</a>"
              : "") +
            '<button id="qaafCloseGlobalPopupV17" type="button" style="flex:1;background:#D4AF37;color:#06281E;padding:10px 12px;border-radius:10px;font-weight:900;font-size:13px;border:0;cursor:pointer;">OK / Close</button></div>';
          card.innerHTML = titleHtml + imgHtml + msgHtml + btnHtml;
          wrap.appendChild(card);
          document.body.appendChild(wrap);
          var closeFn = function () {
            sessionStorage.setItem(seenKey, "1");
            if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
          };
          var closeBtn = document.getElementById("qaafCloseGlobalPopupV17");
          if (closeBtn) closeBtn.addEventListener("click", closeFn);
          wrap.addEventListener("click", function (ev) { if (ev.target === wrap) closeFn(); });
        });
      })
      .catch(function () {});
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }

  // ------------------------------------------------------------------
  // D. SPONSOR BAR IMAGE / GIF SYNC (SUPPORTS BOTH ARRAY & OBJECT)
  // ------------------------------------------------------------------
  function syncSponsorBarVisual() {
    var rp = window.regionalPromos;
    if (!rp) return;
    var promo = Array.isArray(rp) ? rp[0] : (rp.GLOBAL || rp[0]);
    if (!promo) return;
    var rawImg = promo.imageUrl || promo.imgUrl || "";
    var bar = document.getElementById("promoTickerBar") || document.getElementById("sponsorBar");
    if (!bar || !rawImg) return;
    resolvePromoMedia(rawImg).then(function (imgSrc) {
      if (!imgSrc) return;
      var slot = document.getElementById("qaafSponsorImgSlotV17");
      if (!slot) {
        slot = document.createElement("div");
        slot.id = "qaafSponsorImgSlotV17";
        slot.style.cssText = "display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:2px 8px;";
        bar.insertBefore(slot, bar.firstChild);
      }
      var link = promo.linkUrl || "";
      var btnTxt = promo.buttonText || "Visit";
      slot.innerHTML =
        '<img src="' + escapeAttr(imgSrc) + '" alt="Sponsor" style="height:40px;max-width:260px;object-fit:contain;border-radius:6px;" />' +
        (promo.text ? '<span style="font-size:12px;font-weight:700;color:#f8fafc;">' + escapeHtml(promo.text) + "</span>" : "") +
        (link ? '<a href="' + escapeAttr(link) + '" target="_blank" rel="noopener" style="background:#164e3a;color:#fff;padding:4px 10px;border-radius:7px;font-size:11px;font-weight:800;text-decoration:none;">' + escapeHtml(btnTxt) + "</a>" : "");
    });
  }

  // ------------------------------------------------------------------
  // E. ADMIN CONSOLE ENHANCEMENTS: DIRECT BLOCK + 3-SLOT IMAGE/GIF UPLOAD
  // ------------------------------------------------------------------
  function injectAdminSyncTools() {
    var adminModal = document.getElementById("adminModal");
    if (!adminModal || adminModal.classList.contains("hidden")) return;
    if (document.getElementById("qaafAdminV17Panel")) return;

    var host = adminModal.querySelector(".overflow-y-auto") || adminModal;
    var panel = document.createElement("div");
    panel.id = "qaafAdminV17Panel";
    panel.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;background:#0b1324;border:1.5px solid #D4AF37;color:#f8fafc;";
    panel.innerHTML =
      '<div style="font-weight:900;color:#D4AF37;font-size:14px;margin-bottom:10px;">QAAF Direct Block & Cross-Platform Image/GIF Manager (App + Website)</div>' +
      // 1. Direct Block
      '<div style="background:#111c33;border:1px solid #dc2626;border-radius:10px;padding:10px;margin-bottom:12px;">' +
        '<div style="font-size:12px;font-weight:800;color:#f87171;margin-bottom:6px;">Direct Block Channel or Video (No Flag Needed)</div>' +
        '<input id="qaafDirectBlockInputV17" type="text" placeholder="Type channel name, video title, or YouTube ID..." style="width:100%;padding:8px 10px;border-radius:8px;background:#0f172a;color:#fff;border:1px solid #334155;font-size:12px;" />' +
        '<div id="qaafDirectBlockResultsV17" style="margin-top:8px;display:flex;flex-direction:column;gap:6px;"></div>' +
      "</div>" +
      // 2. Quick Image/GIF Upload for Popup & Sponsor
      '<div style="background:#111c33;border:1px solid #10b981;border-radius:10px;padding:10px;">' +
        '<div style="font-size:12px;font-weight:800;color:#34d399;margin-bottom:6px;">Upload Image / Animated GIF (Syncs Live to Website & Mobile App)</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
          '<label style="background:#164e3a;color:#fff;padding:7px 12px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">Upload Popup Image/GIF<input id="qaafUploadPopupV17" type="file" accept="image/gif,image/png,image/jpeg,image/webp" style="display:none;" /></label>' +
          '<label style="background:#0284c7;color:#fff;padding:7px 12px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">Upload Sponsor Image/GIF<input id="qaafUploadSponsorV17" type="file" accept="image/gif,image/png,image/jpeg,image/webp" style="display:none;" /></label>' +
          '<label style="background:#7c3aed;color:#fff;padding:7px 12px;border-radius:8px;font-size:11px;font-weight:800;cursor:pointer;">Upload Update Card Image/GIF<input id="qaafUploadUpdateV17" type="file" accept="image/gif,image/png,image/jpeg,image/webp" style="display:none;" /></label>' +
        "</div>" +
        '<div id="qaafUploadStatusV17" style="font-size:11px;color:#fbbf24;font-weight:700;"></div>' +
      "</div>";

    host.insertBefore(panel, host.firstChild);

    // Wire Direct Block Search
    var inp = document.getElementById("qaafDirectBlockInputV17");
    var resBox = document.getElementById("qaafDirectBlockResultsV17");
    inp.addEventListener("input", function () {
      var q = String(inp.value || "").trim().toLowerCase();
      resBox.innerHTML = "";
      if (!q) return;
      var vids = Array.isArray(window.videosData) ? window.videosData : [];
      var chCounts = {};
      var matchedVids = [];
      for (var i = 0; i < vids.length; i++) {
        var v = vids[i];
        if (!v) continue;
        var ch = String(v.channel || "").trim();
        if (ch && ch.toLowerCase().indexOf(q) !== -1) chCounts[ch] = (chCounts[ch] || 0) + 1;
        if (matchedVids.length < 6 && (String(v.title || "").toLowerCase().indexOf(q) !== -1 || ch.toLowerCase().indexOf(q) !== -1 || String(v.ytId || "").toLowerCase().indexOf(q) !== -1)) {
          matchedVids.push(v);
        }
      }
      Object.keys(chCounts).slice(0, 5).forEach(function (chName) {
        var row = document.createElement("div");
        row.style.cssText = "display:flex;justify-content:space-between;align-items:center;background:#1e293b;padding:6px 10px;border-radius:8px;gap:8px;";
        row.innerHTML = '<span style="font-size:12px;font-weight:700;">' + escapeHtml(chName) + " (" + chCounts[chName] + " videos)</span>";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Block Channel";
        btn.style.cssText = "background:#dc2626;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;";
        btn.onclick = function () {
          if (!confirm('Block channel "' + chName + '" across Website & Mobile App?')) return;
          if (!Array.isArray(window.bannedChannels)) window.bannedChannels = [];
          if (window.bannedChannels.indexOf(chName) === -1) window.bannedChannels.push(chName);
          if (Array.isArray(window.videosData)) {
            window.videosData = window.videosData.filter(function (x) { return x && x.channel !== chName; });
          }
          if (typeof window.syncGlobalStateToCloud === "function") window.syncGlobalStateToCloud();
          else if (typeof window.pushGlobalStateToFirebase === "function") window.pushGlobalStateToFirebase();
          inp.value = "";
          resBox.innerHTML = '<div style="color:#34d399;font-size:11px;font-weight:800;">Channel "' + escapeHtml(chName) + '" blocked live!</div>';
        };
        row.appendChild(btn);
        resBox.appendChild(row);
      });
      matchedVids.forEach(function (v) {
        var row = document.createElement("div");
        row.style.cssText = "display:flex;justify-content:space-between;align-items:center;background:#1e293b;padding:6px 10px;border-radius:8px;gap:8px;";
        row.innerHTML = '<span style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(v.title) + " • " + escapeHtml(v.channel) + "</span>";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Block Video";
        btn.style.cssText = "background:#d97706;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;flex-shrink:0;";
        btn.onclick = function () {
          if (!Array.isArray(window.blockedVideoIds)) window.blockedVideoIds = [];
          if (v.id && window.blockedVideoIds.indexOf(v.id) === -1) window.blockedVideoIds.push(v.id);
          if (v.ytId && window.blockedVideoIds.indexOf(v.ytId) === -1) window.blockedVideoIds.push(v.ytId);
          if (Array.isArray(window.videosData)) {
            window.videosData = window.videosData.filter(function (x) { return x && x.id !== v.id && x.ytId !== v.ytId; });
          }
          if (typeof window.syncGlobalStateToCloud === "function") window.syncGlobalStateToCloud();
          else if (typeof window.pushGlobalStateToFirebase === "function") window.pushGlobalStateToFirebase();
          row.remove();
        };
        row.appendChild(btn);
        resBox.appendChild(row);
      });
    });

    // Wire 3 Upload Inputs
    var st = document.getElementById("qaafUploadStatusV17");
    function bindUploader(id, slot) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("change", function () {
        var f = el.files && el.files[0];
        if (!f) return;
        st.textContent = "Uploading " + slot + " media to cloud...";
        uploadPromoMediaWeb(slot, f)
          .then(function (out) {
            if (slot === "popup") {
              return fetch(FB_BASE + "/qaaf_broadcast_popup.json")
                .then(function (r) { return r.ok ? r.json() : {}; })
                .then(function (cur) {
                  var next = Object.assign({ enabled: true, title: "QAAF Tube Announcement" }, cur || {}, { imageUrl: out.pointer, updatedAt: Date.now() });
                  return fetch(FB_BASE + "/qaaf_broadcast_popup.json", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
                })
                .then(function () { st.textContent = "Popup " + (out.isGif ? "Animated GIF" : "Image") + " (" + out.sizeKB + " KB) uploaded & synced live!"; });
            } else if (slot === "update") {
              return fetch(FB_BASE + "/qaaf_app_version.json")
                .then(function (r) { return r.ok ? r.json() : {}; })
                .then(function (cur) {
                  var next = Object.assign({ enabled: false, latestVersion: "2.0.10" }, cur || {}, { imageUrl: out.pointer });
                  return fetch(FB_BASE + "/qaaf_app_version.json", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
                })
                .then(function () { st.textContent = "App Update Card " + (out.isGif ? "Animated GIF" : "Image") + " (" + out.sizeKB + " KB) uploaded & synced live!"; });
            } else {
              var curPromo = (Array.isArray(window.regionalPromos) ? window.regionalPromos[0] : (window.regionalPromos && window.regionalPromos.GLOBAL)) || {};
              var nextPromo = Object.assign({}, curPromo, { imageUrl: out.pointer, imgUrl: out.pointer, updatedAt: Date.now() });
              if (!window.regionalPromos || typeof window.regionalPromos !== "object") window.regionalPromos = {};
              if (Array.isArray(window.regionalPromos)) window.regionalPromos[0] = nextPromo;
              else window.regionalPromos.GLOBAL = nextPromo;
              if (typeof window.syncGlobalStateToCloud === "function") window.syncGlobalStateToCloud();
              else if (typeof window.pushGlobalStateToFirebase === "function") window.pushGlobalStateToFirebase();
              syncSponsorBarVisual();
              st.textContent = "Sponsor " + (out.isGif ? "Animated GIF" : "Image") + " (" + out.sizeKB + " KB) uploaded & synced live!";
            }
          })
          .catch(function (err) {
            st.textContent = "Error: " + (err && err.message ? err.message : "Upload failed");
          });
      });
    }
    bindUploader("qaafUploadPopupV17", "popup");
    bindUploader("qaafUploadSponsorV17", "sponsor");
    bindUploader("qaafUploadUpdateV17", "update");
  }

  window.addEventListener("load", function () {
    setTimeout(checkAndShowGlobalPopup, 1400);
    setTimeout(syncSponsorBarVisual, 1800);
  });
  setInterval(injectAdminSyncTools, 1200);
})();
