/* Beranda: ringkasan progres, kategori, dan rekomendasi belajar. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var Data = window.Data;
  var CATS = ["TWK", "TIU", "TKP"];

  var statsEl, categoryGrid, materialsEl, continueSection, videoListEl, pathEl, readyEl;

  function accuracyOf(entry) {
    if (!entry || !entry.answered) return 0;
    return Math.round((entry.correct / entry.answered) * 100);
  }

  function init() {
    UI.initShell();
    statsEl = UI.qs("#home-stats");
    categoryGrid = UI.qs("#category-grid");
    materialsEl = UI.qs("#home-materials");
    continueSection = UI.qs("#continue-section");
    videoListEl = UI.qs("#home-video-list");
    pathEl = UI.qs("#home-path");
    readyEl = UI.qs("#home-ready");

    statsEl.addEventListener("click", function (event) {
      if (event.target.closest("[data-retry]")) loadHome();
    });

    loadHome();
  }

  function loadHome() {
    statsEl.innerHTML = UI.loadingState("Menyiapkan ringkasan belajar...");
    categoryGrid.innerHTML = "";
    materialsEl.innerHTML = "";
    continueSection.hidden = true;

    Data.getAll()
      .then(function (data) {
        if (!Array.isArray(data.materi) || !Array.isArray(data.soal) || !Array.isArray(data.tryout)) {
          throw new Error("Format data tidak dikenali");
        }
        render(data);
      })
      .catch(function () {
        statsEl.innerHTML = UI.errorState(
          "Tidak dapat memuat materi dan soal. Pastikan perangkat terhubung ke internet, lalu coba lagi."
        );
      });
  }

  function render(data) {
    var state = Store.get();
    var progress = state.progress;

    renderReadiness(data);
    renderStats(data, progress);
    renderContinue(data, progress);
    renderCategories(data, progress);
    renderMaterials(data, progress);
    renderPath(data, progress);
    renderVideos(data, progress);
    UI.hydrateIcons(document);
  }

  function formatVideoDuration(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    return minutes + ":" + String(rest).padStart(2, "0");
  }

  function renderVideos(data, progress) {
    if (!videoListEl) return;
    var videos = Array.isArray(data.video) ? data.video : [];
    if (!videos.length) return;
    var picks = videos.slice(0, 3);
    videoListEl.innerHTML = picks
      .map(function (video) {
        var watched = Store.isVideoWatched(video.id);
        var catClass = String(video.category || "").toLowerCase();
        return (
          '<a class="video-card card' + (watched ? " is-watched" : "") + '" href="video.html?v=' + encodeURIComponent(video.id) + '">' +
          '<span class="video-thumb">' +
          '<img src="https://i.ytimg.com/vi/' + encodeURIComponent(video.youtubeId || "") + '/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">' +
          '<span class="video-play">' + UI.icon("play") + "</span>" +
          '<span class="video-duration">' + formatVideoDuration(video.durationSec) + "</span>" +
          "</span>" +
          '<span class="video-body">' +
          '<span class="video-top"><span class="chip cat-' + catClass + '">' + UI.escapeHtml(video.category) + "</span>" +
          (watched ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Ditonton</span>" : "") +
          "</span>" +
          "<strong>" + UI.escapeHtml(video.title) + "</strong>" +
          "<span>" + UI.escapeHtml(video.topic || "") + " • " + UI.formatDurationLong(video.durationSec) + "</span>" +
          "</span>" +
          "</a>"
        );
      })
      .join("");
  }

  function renderPath(data, progress) {
    if (!pathEl) return;
    var totalMaterials = data.materi.length || 0;
    var doneMaterials = data.materi.filter(function (item) {
      return Store.isMaterialCompleted(item.id);
    }).length;
    var videos = Array.isArray(data.video) ? data.video : [];
    var watchedVideos = videos.filter(function (v) { return Store.isVideoWatched(v.id); }).length;
    var history = progress.history || [];
    var practiceSessions = history.filter(function (h) { return h.mode === "practice"; }).length;
    var fullResults = history.filter(function (h) { return h.tryoutId === "tryout-lengkap"; });
    var fullBest = fullResults.length
      ? Math.round(Math.max.apply(null, fullResults.map(function (h) { return Number(h.score) || 0; })))
      : null;

    var steps = [
      {
        icon: "book",
        title: "Materi inti",
        detail: doneMaterials + "/" + totalMaterials + " selesai",
        pct: totalMaterials ? Math.round((doneMaterials / totalMaterials) * 100) : 0,
        done: totalMaterials > 0 && doneMaterials >= totalMaterials,
        href: "materi.html",
        cta: "Buka",
      },
      {
        icon: "video",
        title: "Video singkat",
        detail: watchedVideos + "/" + videos.length + " ditonton",
        pct: videos.length ? Math.round((watchedVideos / videos.length) * 100) : 0,
        done: videos.length > 0 && watchedVideos >= videos.length,
        href: "video.html",
        cta: "Tonton",
      },
      {
        icon: "target",
        title: "Latihan",
        detail: practiceSessions ? practiceSessions + " sesi selesai" : "Per topik atau kategori",
        pct: Math.min(100, practiceSessions * 34),
        done: practiceSessions >= 3,
        href: "tryout.html#topik",
        cta: "Latihan",
      },
      {
        icon: "clipboard",
        title: "Simulasi",
        detail: fullBest !== null ? "Terbaik " + fullBest + "/100" : "100 soal • 100 menit",
        pct: fullResults.length ? Math.max(20, fullBest || 0) : 0,
        done: fullResults.length > 0 && fullBest !== null && fullBest >= 65,
        href: "tryout.html?tryout=tryout-lengkap",
        cta: "Tryout",
      },
    ];

    pathEl.innerHTML = steps
      .map(function (step, index) {
        return (
          '<li class="path-step card' + (step.done ? " is-done" : "") + '">' +
          '<div class="path-step-top">' +
          '<span class="path-num">' + (step.done ? UI.icon("check") : index + 1) + "</span>" +
          '<span class="path-icon">' + UI.icon(step.icon) + "</span>" +
          "</div>" +
          "<h3>" + UI.escapeHtml(step.title) + "</h3>" +
          "<p>" + UI.escapeHtml(step.detail) + "</p>" +
          '<div class="progress"><div class="progress-bar" style="width: ' + step.pct + '%"></div></div>' +
          '<a class="path-link" href="' + step.href + '">' + UI.escapeHtml(step.cta) + UI.icon("arrowRight") + "</a>" +
          "</li>"
        );
      })
      .join("");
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
        var meta = UI.categoryMeta(item.code);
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
      "<h2>" + UI.escapeHtml(r.status) + "</h2>" +
      "<p>" + UI.escapeHtml(r.message) + "</p>" +
      '<a class="ready-detail-link" href="progres.html#kesiapan">Lihat rincian' + UI.icon("arrowRight") + "</a>" +
      "</div>" +
      "</div>" +
      '<div class="ready-cats">' + catRows + "</div>" +
      '<a class="ready-next" href="' + rec.href + '">' +
      '<span class="ready-next-icon">' + UI.icon(rec.icon) + "</span>" +
      '<span class="ready-next-body"><small>Langkah berikutnya</small><strong>' + UI.escapeHtml(rec.label) + "</strong></span>" +
      UI.icon("arrowRight") +
      "</a>" +
      '<p class="ready-foot">Ambang referensi: TWK 65 • TIU 80 • TKP 74.</p>';
  }

  function renderStats(data, progress) {
    var totalMaterials = data.materi.length;
    var doneMaterials = data.materi.filter(function (item) {
      return Store.isMaterialCompleted(item.id);
    }).length;
    var accuracy = progress.answered ? Math.round((progress.correct / progress.answered) * 100) + "%" : "—";
    var tryoutScores = progress.history
      .filter(function (item) { return item.mode === "tryout"; })
      .map(function (item) { return item.score; });
    var bestTryout = tryoutScores.length ? Math.round(Math.max.apply(null, tryoutScores)) + '<small>/100</small>' : "—";

    var items = [
      { label: "Soal dikerjakan", value: UI.formatNumber(progress.answered), icon: "clipboard" },
      { label: "Akurasi total", value: accuracy, icon: "target" },
      { label: "Materi selesai", value: doneMaterials + '<small>/' + totalMaterials + '</small>', icon: "book" },
      { label: "Tryout terbaik", value: bestTryout, icon: "medal" },
    ];

    statsEl.innerHTML = items
      .map(function (item) {
        return (
          '<article class="stat-card card">' +
          '<div class="stat-top"><span class="stat-icon" data-icon="' + item.icon + '"></span><span>' + item.label + "</span></div>" +
          '<div class="stat-value">' + item.value + "</div>" +
          "</article>"
        );
      })
      .join("");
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

  var CATEGORY_BLURB = {
    TWK: "Pancasila, UUD 1945, kebangsaan",
    TIU: "Logika, verbal, numerik",
    TKP: "Pelayanan, integritas, kolaborasi",
  };

  function renderCategories(data, progress) {
    categoryGrid.innerHTML = CATS.map(function (code) {
      var meta = UI.categoryMeta(code);
      var materi = data.materi.filter(function (item) { return item.category === code; });
      var done = materi.filter(function (item) { return Store.isMaterialCompleted(item.id); }).length;
      var entry = progress.byCategory[code];
      var accuracy = accuracyOf(entry);
      var materialPct = materi.length ? Math.round((done / materi.length) * 100) : 0;

      return (
        '<a class="category-card theme-' + code.toLowerCase() + '" href="materi.html?kategori=' + code + '">' +
        '<div class="category-head">' +
        '<span class="category-icon" data-icon="' + meta.icon + '"></span>' +
        '<span class="category-code">' + code + "</span>" +
        "</div>" +
        "<h3>" + UI.escapeHtml(meta.short) + "</h3>" +
        "<p>" + UI.escapeHtml(CATEGORY_BLURB[code] || "") + "</p>" +
        '<div class="category-stats">' +
        '<div class="cs-row"><span>Materi</span><strong>' + done + "/" + materi.length + "</strong></div>" +
        '<div class="progress"><div class="progress-bar bar-' + code.toLowerCase() + '" style="width: ' + materialPct + '%"></div></div>' +
        '<div class="cs-row"><span>Akurasi</span><strong>' + (entry.answered ? accuracy + "%" : "—") + "</strong></div>" +
        "</div>" +
        '<span class="category-cta">Buka materi<span data-icon="arrowRight"></span></span>' +
        "</a>"
      );
    }).join("");
  }

  function renderMaterials(data, progress) {
    var picks = CATS.map(function (code) {
      var items = data.materi.filter(function (item) { return item.category === code; });
      return (
        items.find(function (item) { return !Store.isMaterialCompleted(item.id); }) || items[0]
      );
    }).filter(Boolean);

    materialsEl.innerHTML = picks
      .map(function (item) {
        var meta = UI.categoryMeta(item.category);
        var done = Store.isMaterialCompleted(item.id);
        return (
          '<a class="mini-material" href="materi.html?slug=' + encodeURIComponent(item.id) + '">' +
          '<span class="mini-material-icon" data-icon="' + meta.icon + '"></span>' +
          '<span class="mini-material-body">' +
          "<strong>" + UI.escapeHtml(item.title) + "</strong>" +
          "<span>" + item.category + " • " + item.readMinutes + " menit baca" + (done ? " • Selesai" : "") + "</span>" +
          "</span>" +
          '<span data-icon="chevronRight"></span>' +
          "</a>"
        );
      })
      .join("");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
