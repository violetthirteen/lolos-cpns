/*
 * Utilitas antarmuka bersama: ikon, tema, toast, dialog konfirmasi,
 * dan format tanggal/angka/durasi.
 */
(function () {
  "use strict";

  var Icons = window.Icons;

  var CATEGORIES = {
    TWK: {
      code: "TWK",
      name: "Tes Wawasan Kebangsaan",
      short: "Wawasan Kebangsaan",
      description: "Pancasila, UUD 1945, Bhinneka Tunggal Ika, dan wawasan kebangsaan.",
      icon: "scale",
      colorClass: "cat-twk",
    },
    TIU: {
      code: "TIU",
      name: "Tes Intelegensia Umum",
      short: "Intelegensia Umum",
      description: "Logika verbal, numerik, deret angka, dan kemampuan analisis.",
      icon: "logic",
      colorClass: "cat-tiu",
    },
    TKP: {
      code: "TKP",
      name: "Tes Karakteristik Pribadi",
      short: "Karakteristik Pribadi",
      description: "Pelayanan publik, integritas, kolaborasi, dan adaptasi digital.",
      icon: "users",
      colorClass: "cat-tkp",
    },
  };

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function icon(name, extraClass) {
    return Icons.get(name, extraClass);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function escapeWithBreaks(value) {
    return escapeHtml(value).replace(/\r?\n/g, "<br>");
  }

  function asDate(value) {
    var date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? new Date() : date;
  }

  function formatDate(value) {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(asDate(value));
    } catch (error) {
      return asDate(value).toLocaleDateString();
    }
  }

  function formatDateTime(value) {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(asDate(value));
    } catch (error) {
      return asDate(value).toLocaleString();
    }
  }

  function formatShortDay(value) {
    try {
      return new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(asDate(value));
    } catch (error) {
      return "";
    }
  }

  function formatDuration(totalSeconds) {
    var seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
  }

  function formatDurationLong(totalSeconds) {
    var seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    if (minutes === 0) return rest + " detik";
    if (rest === 0) return minutes + " menit";
    return minutes + " menit " + rest + " detik";
  }

  function formatNumber(value) {
    var number = Number(value) || 0;
    try {
      return new Intl.NumberFormat("id-ID").format(number);
    } catch (error) {
      return String(number);
    }
  }

  function categoryMeta(code) {
    return CATEGORIES[code] || { code: code, name: code, short: code, description: "", icon: "book", colorClass: "" };
  }

  function hydrateIcons(root) {
    qsa("[data-icon]", root).forEach(function (element) {
      if (element.dataset.iconReady === "1") return;
      var name = element.dataset.icon;
      element.insertAdjacentHTML("afterbegin", icon(name));
      element.dataset.iconReady = "1";
    });
  }

  /* ---------- Tema ---------- */

  function updateThemeToggles(theme) {
    qsa("[data-theme-toggle]").forEach(function (button) {
      var nextLabel = theme === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap";
      button.innerHTML = icon(theme === "dark" ? "sun" : "moon");
      button.setAttribute("aria-label", nextLabel);
      button.setAttribute("title", nextLabel);
    });
  }

  function applyTheme(theme) {
    var safeTheme = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = safeTheme;
    var meta = qs('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", safeTheme === "light" ? "#fafafa" : "#000000");
    updateThemeToggles(safeTheme);
  }

  function toggleTheme() {
    var next = window.Store.getTheme() === "dark" ? "light" : "dark";
    window.Store.setTheme(next);
    applyTheme(next);
  }

  /* ---------- Toast ---------- */

  var toastTimer = null;

  function toast(message, type) {
    var kind = type || "info";
    var element = qs("#toast");
    if (!element) {
      element = document.createElement("div");
      element.id = "toast";
      element.className = "toast";
      element.setAttribute("role", "status");
      element.setAttribute("aria-live", "polite");
      document.body.appendChild(element);
    }
    var iconName = kind === "success" ? "checkCircle" : kind === "error" ? "alert" : "info";
    element.innerHTML = icon(iconName) + "<span>" + escapeHtml(message) + "</span>";
    element.dataset.type = kind;
    element.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      element.classList.remove("is-visible");
    }, 3400);
  }

  /* ---------- Dialog konfirmasi ---------- */

  function confirmDialog(options) {
    var opts = options || {};
    return new Promise(function (resolve) {
      var previousFocus = document.activeElement;
      var overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      overlay.innerHTML =
        '<div class="modal card" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-desc">' +
        '<div class="modal-icon" data-modal-icon></div>' +
        '<h2 id="modal-title"></h2>' +
        '<p id="modal-desc"></p>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" data-modal="cancel"></button>' +
        '<button type="button" class="btn" data-modal="confirm"></button>' +
        "</div></div>";

      qs("#modal-title", overlay).textContent = opts.title || "Konfirmasi";
      qs("#modal-desc", overlay).textContent = opts.message || "";
      var iconBox = qs("[data-modal-icon]", overlay);
      iconBox.innerHTML = icon(opts.danger ? "alert" : opts.icon || "info");
      iconBox.classList.toggle("is-danger", Boolean(opts.danger));

      var cancelButton = qs('[data-modal="cancel"]', overlay);
      var confirmButton = qs('[data-modal="confirm"]', overlay);
      cancelButton.textContent = opts.cancelText || "Batal";
      confirmButton.textContent = opts.confirmText || "Lanjutkan";
      confirmButton.classList.add(opts.danger ? "btn-danger" : "btn-primary");

      var closed = false;

      function close(result) {
        if (closed) return;
        closed = true;
        document.removeEventListener("keydown", onKeydown, true);
        overlay.classList.remove("is-open");
        document.body.classList.remove("modal-open");
        window.setTimeout(function () {
          overlay.remove();
        }, 180);
        if (previousFocus && typeof previousFocus.focus === "function") {
          try {
            previousFocus.focus();
          } catch (error) {
            /* abaikan */
          }
        }
        resolve(result);
      }

      function onKeydown(event) {
        if (event.key === "Escape") {
          event.preventDefault();
          close(false);
          return;
        }
        if (event.key !== "Tab") return;
        var focusables = [cancelButton, confirmButton];
        var index = focusables.indexOf(document.activeElement);
        if (event.shiftKey) {
          if (index <= 0) {
            event.preventDefault();
            confirmButton.focus();
          }
        } else if (index === focusables.length - 1) {
          event.preventDefault();
          cancelButton.focus();
        }
      }

      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) close(false);
        if (event.target.closest('[data-modal="cancel"]')) close(false);
        if (event.target.closest('[data-modal="confirm"]')) close(true);
      });

      document.addEventListener("keydown", onKeydown, true);
      document.body.appendChild(overlay);
      document.body.classList.add("modal-open");
      window.requestAnimationFrame(function () {
        overlay.classList.add("is-open");
        confirmButton.focus();
      });
    });
  }

  /* ---------- State tampilan ---------- */

  function loadingState(message) {
    return (
      '<div class="state-card card">' +
      '<span class="spinner" aria-hidden="true"></span>' +
      "<p>" + escapeHtml(message || "Memuat data...") + "</p>" +
      "</div>"
    );
  }

  function errorState(message) {
    return (
      '<div class="state-card card" role="alert">' +
      '<div class="state-icon">' + icon("alert") + "</div>" +
      "<h2>Data belum bisa dimuat</h2>" +
      "<p>" + escapeHtml(message || "Periksa koneksi internet lalu coba lagi.") + "</p>" +
      '<button type="button" class="btn btn-primary" data-retry>' + icon("refresh") + "<span>Coba lagi</span></button>" +
      "</div>"
    );
  }

  function emptyState(options) {
    var opts = options || {};
    return (
      '<div class="state-card card">' +
      '<div class="state-icon">' + icon(opts.icon || "bookmark") + "</div>" +
      "<h3>" + escapeHtml(opts.title || "Belum ada data") + "</h3>" +
      "<p>" + escapeHtml(opts.message || "") + "</p>" +
      (opts.actionHtml || "") +
      "</div>"
    );
  }

  /* ---------- Inisialisasi kerangka halaman ---------- */

  function initShell() {
    applyTheme(window.Store.getTheme());
    hydrateIcons();
    qsa("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
    document.addEventListener("click", function (event) {
      var toggle = event.target.closest("[data-theme-toggle]");
      if (toggle) toggleTheme();
    });
  }

  window.UI = {
    CATEGORIES: CATEGORIES,
    qs: qs,
    qsa: qsa,
    icon: icon,
    escapeHtml: escapeHtml,
    escapeWithBreaks: escapeWithBreaks,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    formatShortDay: formatShortDay,
    formatDuration: formatDuration,
    formatDurationLong: formatDurationLong,
    formatNumber: formatNumber,
    categoryMeta: categoryMeta,
    hydrateIcons: hydrateIcons,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme,
    toast: toast,
    confirmDialog: confirmDialog,
    loadingState: loadingState,
    errorState: errorState,
    emptyState: emptyState,
    initShell: initShell,
  };
})();
