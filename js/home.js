/* Beranda: ringkasan kesiapan dan langkah belajar berikutnya. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var Data = window.Data;

  var readyEl, continueSection, greetingEl;

  function init() {
    UI.initShell();
    readyEl = UI.qs("#home-ready");
    continueSection = UI.qs("#continue-section");
    greetingEl = UI.qs("#home-greeting");

    if (greetingEl) {
      var user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : "";
      greetingEl.textContent = user ? "Halo, " + user : "Halo";
    }

    loadHome();
  }

  function loadHome() {
    readyEl.innerHTML = UI.loadingState("Menyiapkan ringkasan belajar...");
    continueSection.hidden = true;

    Data.getAll()
      .then(function (data) {
        if (!Array.isArray(data.materi) || !Array.isArray(data.soal) || !Array.isArray(data.tryout)) {
          throw new Error("Format data tidak dikenali");
        }
        render(data);
      })
      .catch(function () {
        readyEl.innerHTML = UI.errorState(
          "Tidak dapat memuat materi dan soal. Pastikan perangkat terhubung ke internet, lalu coba lagi."
        );
      });
  }

  function render(data) {
    var state = Store.get();
    renderReadiness(data);
    renderContinue(data, state.progress);
    UI.hydrateIcons(document);
  }

  function renderReadiness(data) {
    if (!readyEl) return;
    var r = Store.readiness({
      materials: data.materi.length || 0,
      videos: Array.isArray(data.video) ? data.video.length : 0,
    });
    var circumference = 2 * Math.PI * 52;
    var offset = circumference * (1 - Math.max(0, Math.min(100, r.index)) / 100);
    var catRows = r.categories
      .map(function (item) {
        var width = Math.max(0, Math.min(100, item.score));
        var thresholdLeft = Math.max(0, Math.min(100, item.threshold));
        return (
          '<div class="ready-cat">' +
          '<div class="ready-cat-top">' +
          '<span class="ready-cat-name"><i class="cat-dot cat-dot-' + item.code.toLowerCase() + '"></i>' + item.code + "</span>" +
          '<span class="ready-cat-score' + (item.passed ? " is-pass" : "") + '">' + item.displayScore +
          '<small>/' + item.threshold + "</small></span>" +
          "</div>" +
          '<div class="ready-track">' +
          '<div class="ready-fill bar-' + item.code.toLowerCase() + '" style="width: ' + width + '%"></div>' +
          '<span class="ready-marker" style="left: ' + thresholdLeft + '%" title="Ambang ' + item.threshold + '"></span>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    var rec = r.recommendation;

    readyEl.innerHTML =
      '<div class="ready-top">' +
      '<span class="chip">Indeks kesiapan</span>' +
      '<span class="ready-status level-' + r.level + '">' + UI.icon(r.ready ? "shield" : r.level >= 3 ? "flame" : "compass") + UI.escapeHtml(r.status) + "</span>" +
      "</div>" +
      '<div class="ready-main">' +
      '<div class="ready-ring" role="img" aria-label="Indeks kesiapan ' + r.index + ' dari 100">' +
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="readyGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#82aaff"/><stop offset=".55" stop-color="#6fd6c0"/><stop offset="1" stop-color="#e6bc6a"/>' +
      "</linearGradient></defs>" +
      '<circle class="ready-ring-track" cx="60" cy="60" r="52"/>' +
      '<circle class="ready-ring-value" cx="60" cy="60" r="52" style="stroke-dasharray: ' + circumference.toFixed(2) + "; stroke-dashoffset: " + offset.toFixed(2) + '"/>' +
      "</svg>" +
      '<div class="ready-ring-center"><strong>' + r.index + "</strong><span>/100</span></div>" +
      "</div>" +
      '<div class="ready-copy">' +
      "<p>" + UI.escapeHtml(r.message) + "</p>" +
      '<a class="ready-detail-link" href="progres.html#kesiapan">Lihat rincian' + UI.icon("arrowRight") + "</a>" +
      "</div>" +
      "</div>" +
      '<div class="ready-cats">' + catRows + "</div>" +
      '<a class="ready-next" href="' + rec.href + '">' +
      '<span class="ready-next-icon">' + UI.icon(rec.icon) + "</span>" +
      '<span class="ready-next-body"><small>Langkah berikutnya</small><strong>' + UI.escapeHtml(rec.label) + "</strong></span>" +
      UI.icon("arrowRight") +
      "</a>";
  }

  function renderContinue(data, progress) {
    var active = progress.active;
    var html = "";

    if (active) {
      var remaining = active.deadlineAt - Date.now();
      var hasTime = remaining > 0;
      html =
        '<a class="continue-card" href="tryout.html?lanjut=1">' +
        '<span class="continue-icon" data-icon="' + (hasTime ? "play" : "timer") + '"></span>' +
        '<span class="continue-body">' +
        "<span>" + (hasTime ? "Sesi belum selesai" : "Waktu sesi habis") + "</span>" +
        "<strong>" + UI.escapeHtml(active.title) + "</strong>" +
        "<small>" +
        (hasTime
          ? "Sisa waktu " + UI.formatDuration(remaining / 1000) + " • lanjutkan sekarang"
          : "Buka untuk melihat hasil dan pembahasan") +
        "</small>" +
        "</span>" +
        '<span data-icon="arrowRight"></span>' +
        "</a>";
    } else {
      var nextMaterial = data.materi.find(function (item) {
        return !Store.isMaterialCompleted(item.id);
      });

      if (nextMaterial) {
        html =
          '<a class="continue-card" href="materi.html?slug=' + encodeURIComponent(nextMaterial.id) + '">' +
          '<span class="continue-icon" data-icon="book"></span>' +
          '<span class="continue-body">' +
          "<span>" + (progress.answered || Object.keys(progress.materials).length ? "Lanjut belajar" : "Mulai dari sini") + "</span>" +
          "<strong>" + UI.escapeHtml(nextMaterial.title) + "</strong>" +
          "<small>" + UI.categoryMeta(nextMaterial.category).code + " • " + nextMaterial.readMinutes + " menit baca</small>" +
          "</span>" +
          '<span data-icon="arrowRight"></span>' +
          "</a>";
      } else {
        html =
          '<a class="continue-card" href="tryout.html?tryout=mini-skd">' +
          '<span class="continue-icon" data-icon="clipboard"></span>' +
          '<span class="continue-body">' +
          "<span>Semua materi selesai</span>" +
          "<strong>Uji kemampuanmu di Tryout Mini SKD</strong>" +
          "<small>15 soal • 15 menit • pembahasan lengkap</small>" +
          "</span>" +
          '<span data-icon="arrowRight"></span>' +
          "</a>";
      }
    }

    continueSection.innerHTML = html;
    continueSection.hidden = false;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
