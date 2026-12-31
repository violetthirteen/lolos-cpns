/*
 * Gerbang login sederhana untuk Lolos CPNS.
 *
 * Catatan penting: situs ini statis (tanpa server), jadi pengecekan akun
 * dilakukan di browser. Ini cukup untuk membatasi akses santai ke dua akun
 * pribadi, tetapi BUKAN keamanan tingkat server: siapa pun yang membuka
 * source code tetap bisa melihat daftar hash dan melewati gerbang ini.
 */
(function () {
  "use strict";

  var AUTH_KEY = "lolos-cpns:auth";
  var SALT_PREFIX = "lolos-cpns:";
  var ACCOUNTS = {
    bobob23: { hash: "790cf21aa3dd90d66812ae51e08840786993005458ef7f8feb54d8e4ff1dd0bf" },
    bubub23: { hash: "cc69a8a5e1fe93a34235e09273b3052eb26b80f88bc538869f7d8636c99b9bd9" },
  };

  /* SHA-256 dalam JS murni agar tetap jalan di HTTP biasa (bukan hanya HTTPS). */
  var SHA_K = [
    1116352408, 1899447441, -1245643825, -373957723, 961987163, 1508970993, -1841331548, -1424204075,
    -670586216, 310598401, 607225278, 1426881987, 1925078388, -2132889090, -1680079193, -1046744716,
    -459576895, -272742522, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
    -1740746414, -1473132947, -1341970488, -1084653625, -958395405, -710438585, 113926993, 338241895,
    666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, -2117940946, -1838011259,
    -1564481375, -1474664885, -1035236496, -949202525, -778901479, -694614492, -200395387, 275423344,
    430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779,
    1955562222, 2024104815, -2067236844, -1933114872, -1866530822, -1538233109, -1090935817, -965641998,
  ];

  function sha256(text) {
    var bytes = [];
    var i, j;
    for (i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code < 128) bytes.push(code);
      else if (code < 2048) {
        bytes.push(192 | (code >> 6), 128 | (code & 63));
      } else {
        bytes.push(224 | (code >> 12), 128 | ((code >> 6) & 63), 128 | (code & 63));
      }
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var high = Math.floor(bitLen / 4294967296);
    var low = bitLen >>> 0;
    bytes.push((high >>> 24) & 255, (high >>> 16) & 255, (high >>> 8) & 255, high & 255);
    bytes.push((low >>> 24) & 255, (low >>> 16) & 255, (low >>> 8) & 255, low & 255);

    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    function rotr(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var w = new Array(64);
    for (var offset = 0; offset < bytes.length; offset += 64) {
      for (i = 0; i < 16; i++) {
        j = offset + i * 4;
        w[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
      }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + SHA_K[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) | 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0] + a) | 0;
      H[1] = (H[1] + b) | 0;
      H[2] = (H[2] + c) | 0;
      H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0;
      H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0;
      H[7] = (H[7] + h) | 0;
    }
    var result = "";
    for (i = 0; i < 8; i++) {
      var word = (H[i] >>> 0).toString(16);
      while (word.length < 8) word = "0" + word;
      result += word;
    }
    return result;
  }

  function hashPassword(username, password) {
    return sha256(SALT_PREFIX + username + ":" + password);
  }

  function normalize(username) {
    return String(username || "").trim().toLowerCase();
  }

  function readSession() {
    try {
      var raw = JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
      if (raw && typeof raw.u === "string" && Object.prototype.hasOwnProperty.call(ACCOUNTS, raw.u)) {
        return raw;
      }
    } catch (error) {
      /* abaikan */
    }
    return null;
  }

  function getUser() {
    var session = readSession();
    return session ? session.u : null;
  }

  function login(username, password) {
    var name = normalize(username);
    var account = Object.prototype.hasOwnProperty.call(ACCOUNTS, name) ? ACCOUNTS[name] : null;
    if (!account || !password) {
      return { ok: false, message: "Username atau password salah." };
    }
    if (hashPassword(name, String(password)) !== account.hash) {
      return { ok: false, message: "Username atau password salah." };
    }
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ u: name, t: Date.now() }));
    } catch (error) {
      return { ok: false, message: "Browser tidak dapat menyimpan sesi. Muat ulang halaman lalu coba lagi." };
    }
    return { ok: true, user: name };
  }

  function logout() {
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch (error) {
      /* abaikan */
    }
  }

  function storageKey(base) {
    var user = getUser();
    return user ? base + ":" + user : base;
  }

  function safeNext(search) {
    var params = new URLSearchParams(search || "");
    var next = params.get("next") || "";
    if (/^(index|materi|video|tryout|progres)\.html(\?[^#]*)?$/.test(next)) return next;
    return "index.html";
  }

  function injectUserChip() {
    var user = getUser();
    if (!user) return;
    var actions = document.querySelector(".header-actions");
    if (!actions || actions.querySelector(".user-chip")) return;
    var chip = document.createElement("div");
    chip.className = "user-chip";
    chip.title = "Masuk sebagai " + user;
    var avatar = document.createElement("span");
    avatar.className = "user-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = user.charAt(0).toUpperCase();
    var name = document.createElement("span");
    name.className = "user-name";
    name.textContent = user;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "user-logout";
    button.setAttribute("data-logout", "");
    button.setAttribute("aria-label", "Keluar dari akun " + user);
    button.title = "Keluar";
    button.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>';
    button.addEventListener("click", function () {
      logout();
      location.replace("login.html");
    });
    chip.appendChild(avatar);
    chip.appendChild(name);
    chip.appendChild(button);
    actions.insertBefore(chip, actions.firstChild);
  }

  window.Auth = {
    getUser: getUser,
    login: login,
    logout: logout,
    storageKey: storageKey,
    safeNext: safeNext,
    accounts: Object.keys(ACCOUNTS),
  };

  var isLoginPage = document.documentElement.getAttribute("data-auth-public") === "true";
  if (isLoginPage) return;

  if (!getUser()) {
    var target = location.pathname.split("/").pop() || "index.html";
    if (target === "login.html") return;
    var next = target + location.search;
    location.replace("login.html?next=" + encodeURIComponent(next));
    return;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectUserChip);
  } else {
    injectUserChip();
  }

  window.addEventListener("pageshow", function (event) {
    if (event.persisted && !getUser()) location.replace("login.html");
  });
})();
