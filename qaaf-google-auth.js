// QAAF Tube Real Direct Login with Gmail (Firebase Authentication Google Provider)
// Preserves 100% compatibility with legacy /qaaf_users_vault.json and /qaaf_global_state/registeredUsersJson.json
(function initQaafRealGoogleAuth() {
  "use strict";

  // =========================================================================
  // STEP 1 (PHASE 2): Paste your Firebase Web App Config from Firebase Console
  // Firebase Console -> Project Settings -> General -> Your apps -> Web app
  // =========================================================================
  window.QAAF_FIREBASE_WEB_CONFIG = window.QAAF_FIREBASE_WEB_CONFIG || {
    apiKey: "AIzaSyB9hQFlDZQuRHowA38zjA1BpMcg2TM6OjM",
    authDomain: "qaaftube-6f251.firebaseapp.com",
    databaseURL: "https://qaaftube-6f251-default-rtdb.firebaseio.com",
    projectId: "qaaftube-6f251",
    storageBucket: "qaaftube-6f251.firebasestorage.app",
    messagingSenderId: "906988783604",
    appId: "1:906988783604:web:74c1cb79bb7cef2e9bdba1"
  };

  function isRealFirebaseConfigured() {
    var cfg = window.QAAF_FIREBASE_WEB_CONFIG || {};
    return Boolean(
      cfg.apiKey &&
      cfg.apiKey.indexOf("PASTE_") === -1 &&
      cfg.authDomain &&
      cfg.projectId
    );
  }

  function ensureFirebaseApp() {
    if (typeof window.firebase === "undefined" || !window.firebase.auth) {
      return null;
    }
    if (!window.firebase.apps || window.firebase.apps.length === 0) {
      window.firebase.initializeApp(window.QAAF_FIREBASE_WEB_CONFIG);
    }
    return window.firebase.auth();
  }

  // Merge verified Google Firebase user cleanly into QAAF Tube legacy user store
  function syncVerifiedGoogleUserToQaaf(fbUser) {
    if (!fbUser || !fbUser.email) return null;
    var email = String(fbUser.email).trim().toLowerCase();
    var displayName = String(fbUser.displayName || email.split("@")[0]).trim();
    var existingMap = (window.registeredUsersMap && typeof window.registeredUsersMap === "object")
      ? window.registeredUsersMap
      : {};
    var prev = existingMap[email] || {};

    var mergedUser = Object.assign({}, prev, {
      name: prev.name || displayName,
      userKey: email,
      email: email,
      firebaseUid: fbUser.uid,
      photoURL: fbUser.photoURL || prev.photoURL || "",
      emailVerified: Boolean(fbUser.emailVerified),
      authProvider: "GoogleFirebase",
      pass: prev.pass || ("GoogleOAuth_" + fbUser.uid.slice(0, 8)),
      recWord: prev.recWord || "makkah",
      pin: prev.pin || localStorage.getItem("qaaf_parent_pin_6") || "123456",
      isPro: Boolean(prev.isPro),
      createdAt: prev.createdAt || new Date().toLocaleDateString(),
      lastLoginAt: new Date().toISOString()
    });

    existingMap[email] = mergedUser;
    window.registeredUsersMap = existingMap;

    try {
      localStorage.setItem("qaaf_registered_users", JSON.stringify(existingMap));
      localStorage.setItem("qaaf_user_email", email);
      localStorage.setItem("qaaf_last_gmail_email", email);
      localStorage.setItem("qaaf_auth_provider", "GoogleFirebase");
      localStorage.setItem("qaaf_parent_pin_6", mergedUser.pin);
    } catch (e) {}

    if (typeof window.setQaafCurrentUser === "function") {
      try { window.setQaafCurrentUser(email); } catch (e) {}
    }
    if (typeof window.restoreUserPersonalDataFromCloud === "function") {
      try { window.restoreUserPersonalDataFromCloud(email); } catch (e) {}
    }
    if (typeof window.syncQaafUsersWithCloudNow === "function") {
      try { window.syncQaafUsersWithCloudNow(false); } catch (e) {}
    }
    if (typeof window.saveUserPersonalDataToCloud === "function") {
      try { window.saveUserPersonalDataToCloud(); } catch (e) {}
    }
    if (typeof window.syncCurrentUserProStatus === "function") {
      try { window.syncCurrentUserProStatus(); } catch (e) {}
    }
    if (typeof window.syncAccountUI === "function") {
      try { window.syncAccountUI(); } catch (e) {}
    }
    if (typeof window.closeAccountModal === "function") {
      try { window.closeAccountModal(); } catch (e) {}
    }
    if (typeof window.showSyncToast === "function") {
      window.showSyncToast("Signed in with Google: " + email);
    }

    return mergedUser;
  }

  // Primary entry point for "Continue with Google" button on qaaftube.com
  window.qaafSignInWithRealGoogle = function () {
    if (!isRealFirebaseConfigured()) {
      console.warn("[QAAF Auth] Firebase Web Config not filled yet; falling back to legacy Quick Gmail.");
      if (typeof window.__qaafLegacyQuickGoogleSignIn === "function") {
        return window.__qaafLegacyQuickGoogleSignIn();
      }
      return Promise.resolve(null);
    }

    var auth = ensureFirebaseApp();
    if (!auth) {
      console.warn("[QAAF Auth] Firebase Auth SDK not loaded in index.html; falling back.");
      if (typeof window.__qaafLegacyQuickGoogleSignIn === "function") {
        return window.__qaafLegacyQuickGoogleSignIn();
      }
      return Promise.resolve(null);
    }

    var provider = new window.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    // Use popup on desktop/standard browsers; fall back to redirect if popup blocked or inside mobile WebView
    return auth.signInWithPopup(provider)
      .then(function (result) {
        return syncVerifiedGoogleUserToQaaf(result && result.user);
      })
      .catch(function (err) {
        var code = (err && err.code) || "";
        if (
          code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment" ||
          code === "auth/web-storage-unsupported"
        ) {
          return auth.signInWithRedirect(provider);
        }
        if (code !== "auth/popup-closed-by-user" && typeof window.showSyncToast === "function") {
          window.showSyncToast("Google Sign-In error: " + (err.message || code));
        }
        return null;
      });
  };

  window.qaafSignOutRealGoogle = function () {
    var auth = ensureFirebaseApp();
    if (auth && typeof auth.signOut === "function") {
      return auth.signOut().catch(function () {});
    }
    return Promise.resolve();
  };

  // Complete redirect sign-in on page reload & hook legacy signInWithGoogleAccount
  function bootGoogleAuth() {
    if (typeof window.signInWithGoogleAccount === "function" && !window.__qaafLegacyQuickGoogleSignIn) {
      window.__qaafLegacyQuickGoogleSignIn = window.signInWithGoogleAccount;
      window.signInWithGoogleAccount = function () {
        if (isRealFirebaseConfigured() && ensureFirebaseApp()) {
          return window.qaafSignInWithRealGoogle();
        }
        return window.__qaafLegacyQuickGoogleSignIn.apply(this, arguments);
      };
    }

    if (isRealFirebaseConfigured()) {
      var auth = ensureFirebaseApp();
      if (auth) {
        auth.getRedirectResult().then(function (res) {
          if (res && res.user) syncVerifiedGoogleUserToQaaf(res.user);
        }).catch(function () {});
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootGoogleAuth);
  } else {
    bootGoogleAuth();
  }
})();
