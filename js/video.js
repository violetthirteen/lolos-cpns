/* Halaman video: katalog, pemutar video, transkrip, dan tandai ditonton. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var Data = window.Data;
  var VALID = ["TWK", "TIU", "TKP"];

  var els = {};
  var videos = [];
  var materi = [];
  var soal = [];
  var filter = "all";
  var current = null;

  function normalizeFilter(value) {
    var upper = String(value || "").toUpperCase();
    return VALID.indexOf(upper) !== -1 ? upper : "all";
  }

  function formatClock(seconds) {
    var total = Math.max(0, Math.floor(Number(seconds) || 0));
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    return String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
  }

  function posterUrl(video) {
    if (video && video.youtubeId) {
      return "https://i.ytimg.com/vi/" + encodeURIComponent(video.youtubeId) + "/hqdefault.jpg";
    }
    return (video && video.poster) || "";
  }

  function init() {
    UI.initShell();
    els.pageHead = UI.qs("#video-page-head");
    els.view = UI.qs("#video-view");
    els.detail = UI.qs("#video-detail");
    els.list = UI.qs("#video-list");
    els.empty = UI.qs("#video-empty");
    els.count = UI.qs("#video-count");
    els.filters = UI.qs("#video-filters");

    bindEvents();
    loadVideos();
  }

  function bindEvents() {
    els.filters.addEventListener("click", function (event) {
      var button = event.target.closest("[data-video-filter]");
      if (!button) return;
      filter = normalizeFilter(button.dataset.videoFilter);
      updateChips();
      renderList();
    });

    function handleRetry(event) {
      if (event.target.closest("[data-retry]")) {
        Data.clearCache();
        loadVideos();
      }
    }
    els.list.addEventListener("click", handleRetry);
    els.empty.addEventListener("click", function (event) {
      if (event.target.closest("[data-video-filter]")) {
        filter = "all";
        updateChips();
        renderList();
        return;
      }
      handleRetry(event);
    });

    els.detail.addEventListener("click", function (event) {
      if (event.target.closest("[data-retry]")) {
        Data.clearCache();
        loadVideos();
        return;
      }
      var toggle = event.target.closest("#watch-toggle");
      if (toggle && current) {
        var next = !Store.isVideoWatched(current.id);
        Store.setVideoWatched(current.id, next, { title: current.title, category: current.category });
        updateWatchState(current);
        UI.toast(
          next
            ? "Video ditandai sudah ditonton. +15 XP masuk ke progresmu."
            : "Tanda sudah ditonton dibatalkan.",
          next ? "success" : "info"
        );
        var btn = els.detail.querySelector("#watch-toggle");
        if (btn) btn.focus();
        return;
      }
    });
  }

  function loadVideos() {
    setListView(true);
    els.list.innerHTML = '<div style="grid-column: 1 / -1">' + UI.loadingState("Memuat video...") + "</div>";
    Data.getAll()
      .then(function (data) {
        if (!Array.isArray(data.video)) throw new Error("Format video tidak dikenali");
        videos = data.video;
        materi = Array.isArray(data.materi) ? data.materi : [];
        soal = Array.isArray(data.soal) ? data.soal : [];
        route();
      })
      .catch(function () {
        els.list.innerHTML =
          '<div style="grid-column: 1 / -1">' +
          UI.errorState("Tidak dapat memuat video. Pastikan perangkat terhubung ke internet, lalu coba lagi.") +
          "</div>";
      });
  }

  function setListView(show) {
    els.pageHead.hidden = !show;
    els.view.hidden = !show;
    els.detail.hidden = show;
    if (show) {
      els.detail.innerHTML = "";
      current = null;
    }
  }

  function route() {
    var id = new URLSearchParams(window.location.search).get("v");
    if (id) {
      showDetail(id, false);
    } else {
      showList();
    }
  }

  function updateChips() {
    UI.qsa("[data-video-filter]", els.filters).forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.videoFilter === filter ? "true" : "false");
    });
  }

  function showList() {
    setListView(true);
    updateChips();
    renderList();
    window.scrollTo(0, 0);
  }

  function cardHtml(video, compact) {
    var watched = Store.isVideoWatched(video.id);
    var catClass = String(video.category || "").toLowerCase();
    var lengthText = compact ? UI.formatDurationLong(video.durationSec) : UI.formatDurationLong(video.durationSec);
    return (
      '<a class="video-card card' + (watched ? " is-watched" : "") + '" href="video.html?v=' + encodeURIComponent(video.id) + '">' +
      '<span class="video-thumb">' +
      '<img src="' + UI.escapeHtml(posterUrl(video)) + '" alt="" loading="lazy" width="480" height="360">' +
      '<span class="video-play">' + UI.icon("play") + "</span>" +
      '<span class="video-duration">' + formatClock(video.durationSec) + "</span>" +
      "</span>" +
      '<span class="video-body">' +
      '<span class="video-top">' +
      '<span class="chip cat-' + catClass + '">' + UI.escapeHtml(video.category) + "</span>" +
      (watched ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Ditonton</span>" : "") +
      "</span>" +
      "<strong>" + UI.escapeHtml(video.title) + "</strong>" +
      "<span>" + UI.escapeHtml(video.description) + "</span>" +
      '<span class="video-meta">' + UI.icon("clock") + UI.escapeHtml(lengthText) + " • " + UI.escapeHtml(video.topic || video.category) + "</span>" +
      "</span>" +
      "</a>"
    );
  }

  function renderList() {
    var items = videos.filter(function (v) {
      return filter === "all" || v.category === filter;
    });
    if (!items.length) {
      els.list.hidden = true;
      els.list.innerHTML = "";
      els.empty.hidden = false;
      els.empty.innerHTML = UI.emptyState({
        icon: "video",
        title: "Belum ada video di kategori ini",
        message: "Coba pilih kategori lain atau tampilkan semua video.",
        actionHtml: '<button type="button" class="btn btn-ghost btn-sm" data-video-filter="all">Tampilkan semua</button>',
      });
      UI.hydrateIcons(els.empty);
      els.count.textContent = "0 dari " + videos.length + " video";
      return;
    }
    els.empty.hidden = true;
    els.list.hidden = false;
    els.list.innerHTML = items.map(function (v) { return cardHtml(v, false); }).join("");
    els.count.textContent =
      "Menampilkan " + items.length + " dari " + videos.length + " video" + (filter !== "all" ? " • " + filter : "");
  }

  function relatedMateri(video) {
    if (!video.materi) return null;
    return materi.find(function (m) { return m.id === video.materi; }) || null;
  }

  function topicPracticeUrl(video) {
    var related = soal.filter(function (q) { return q.video === video.id; });
    var counts = {};
    related.forEach(function (q) {
      var key = q.category + "|" + q.topic;
      counts[key] = (counts[key] || 0) + 1;
    });
    var bestKey = null;
    Object.keys(counts).forEach(function (key) {
      if (counts[key] >= 4 && (!bestKey || counts[key] > counts[bestKey])) bestKey = key;
    });
    if (bestKey) {
      var parts = bestKey.split("|");
      return "tryout.html?topik=" + encodeURIComponent(parts[1]) + "&kategori=" + encodeURIComponent(parts[0]);
    }
    return "tryout.html?mode=latihan&kategori=" + encodeURIComponent(video.category);
  }

  function showDetail(id, scrollToTop) {
    var video = videos.find(function (v) { return v.id === id; });
    setListView(false);
    if (!video) {
      els.detail.innerHTML =
        '<a class="back-link" href="video.html"><span data-icon="arrowLeft"></span>Semua video</a>' +
        UI.emptyState({
          icon: "video",
          title: "Video tidak ditemukan",
          message: "Video yang kamu cari mungkin sudah dipindahkan atau tautannya keliru.",
          actionHtml: '<a class="btn btn-primary btn-sm" href="video.html">Lihat semua video</a>',
        });
      UI.hydrateIcons(els.detail);
      if (scrollToTop) window.scrollTo(0, 0);
      return;
    }
    current = video;
    renderDetail(video);
    if (scrollToTop) window.scrollTo(0, 0);
  }

  function updateWatchState(video) {
    var watched = Store.isVideoWatched(video.id);
    var badgeSlot = els.detail.querySelector("#watch-badge");
    if (badgeSlot) {
      badgeSlot.innerHTML = watched
        ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Sudah ditonton</span>"
        : '<span class="badge">Belum ditonton</span>';
    }
    var button = els.detail.querySelector("#watch-toggle");
    if (button) {
      button.className = "btn btn-block " + (watched ? "btn-ghost" : "btn-soft");
      button.innerHTML = UI.icon(watched ? "refresh" : "checkCircle") + "<span>" + (watched ? "Batalkan tanda ditonton" : "Tandai sudah ditonton") + "</span>";
    }
    var related = els.detail.querySelectorAll("[data-video-id='" + video.id + "']");
    related.forEach(function (node) {
      node.classList.toggle("is-watched", watched);
    });
  }

  function renderDetail(video) {
    var watched = Store.isVideoWatched(video.id);
    var catClass = String(video.category || "").toLowerCase();
    var mat = relatedMateri(video);
    var practiceUrl = topicPracticeUrl(video);
    var others = videos.filter(function (v) { return v.id !== video.id; });

    var pointsHtml = (video.points || [])
      .map(function (point) {
        return "<li>" + UI.escapeHtml(point) + "</li>";
      })
      .join("");
    var youtubeId = video.youtubeId || "";
    var watchUrl = "https://www.youtube.com/watch?v=" + encodeURIComponent(youtubeId);
    var embedUrl =
      "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(youtubeId) +
      "?rel=0&modestbranding=1&hl=id";

    var actionsHtml =
      '<button type="button" id="watch-toggle" class="btn btn-block ' + (watched ? "btn-ghost" : "btn-soft") + '">' +
      UI.icon(watched ? "refresh" : "checkCircle") +
      "<span>" + (watched ? "Batalkan tanda ditonton" : "Tandai sudah ditonton") + "</span></button>" +
      (mat
        ? '<a class="btn btn-primary btn-block" href="materi.html?slug=' + encodeURIComponent(mat.id) + '">' + UI.icon("book") + "<span>Baca materi terkait</span></a>"
        : "") +
      '<a class="btn btn-ghost btn-block" href="' + practiceUrl + '">' + UI.icon("target") + "<span>Latihan soal topik ini</span></a>";

    var othersHtml = others
      .map(function (v) {
        return (
          '<a class="mini-video" href="video.html?v=' + encodeURIComponent(v.id) + '">' +
          '<span class="mini-video-thumb"><img src="' + UI.escapeHtml(posterUrl(v)) + '" alt="" loading="lazy" width="480" height="360">' +
          '<span class="mini-video-play">' + UI.icon("play") + "</span></span>" +
          '<span class="mini-video-body"><strong>' + UI.escapeHtml(v.title) + "</strong>" +
          "<span>" + UI.escapeHtml(v.category) + " • " + UI.formatDurationLong(v.durationSec) +
          (Store.isVideoWatched(v.id) ? " • Ditonton" : "") + "</span></span>" +
          "</a>"
        );
      })
      .join("");

    els.detail.innerHTML =
      '<a class="back-link" href="video.html"><span data-icon="arrowLeft"></span>Semua video</a>' +
      '<div class="watch-layout">' +
      '<div class="watch-main">' +
      '<div class="player-card card">' +
      '<iframe id="lesson-video" src="' + UI.escapeHtml(embedUrl) + '" title="' + UI.escapeHtml(video.title) + '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
      "</div>" +
      '<article class="watch-info card">' +
      '<div class="watch-chips">' +
      '<span class="chip cat-' + catClass + '">' + UI.escapeHtml(video.category) + "</span>" +
      '<span class="badge badge-info">' + UI.icon("video") + "Video YouTube</span>" +
      '<span id="watch-badge">' +
      (watched
        ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Sudah ditonton</span>"
        : '<span class="badge">Belum ditonton</span>') +
      "</span>" +
      "</div>" +
      "<h1>" + UI.escapeHtml(video.title) + "</h1>" +
      "<p>" + UI.escapeHtml(video.description) + "</p>" +
      '<div class="meta-row">' +
      '<span class="meta-item">' + UI.icon("clock") + UI.formatDurationLong(video.durationSec) + "</span>" +
      '<span class="meta-item">' + UI.icon("target") + UI.escapeHtml(video.topic || "") + "</span>" +
      '<span class="meta-item">' + UI.icon("users") + "YouTube • " + UI.escapeHtml(video.channel || "Kanal YouTube") + "</span>" +
      "</div>" +
      '<div class="watch-actions">' + actionsHtml +
      '<a class="btn btn-ghost btn-block" href="' + UI.escapeHtml(watchUrl) + '" target="_blank" rel="noopener noreferrer">' + UI.icon("play") + "<span>Tonton langsung di YouTube</span></a>" +
      "</div>" +
      "</article>" +
      '<section class="points-card card" aria-labelledby="points-heading">' +
      '<div class="panel-head"><h2 id="points-heading">' + UI.icon("list") + "Poin penting</h2><span>Catatan belajar singkat</span></div>" +
      (pointsHtml
        ? '<ol class="points-list">' + pointsHtml + "</ol>"
        : '<p class="muted">Poin penting belum tersedia untuk video ini.</p>') +
      "</section>" +
      "</div>" +
      '<aside class="watch-aside">' +
      '<div class="aside-card card">' +
      "<h2>" + UI.icon("rocket") + "Langkah belajar" + "</h2>" +
      '<ol class="tip-list">' +
      "<li>Tonton videonya, lalu tekan Tandai sudah ditonton agar progres dan XP-mu bertambah.</li>" +
      "<li>Baca materi terkait untuk versi lengkap dengan contoh soal.</li>" +
      "<li>Kerjakan latihan topik untuk menguji pemahamanmu.</li>" +
      "</ol>" +
      "</div>" +
      '<div class="aside-card card">' +
      "<h2>" + UI.icon("film") + "Video lainnya" + "</h2>" +
      '<div class="mini-video-list">' + othersHtml + "</div>" +
      "</div>" +
      "</aside>" +
      "</div>";

    UI.hydrateIcons(els.detail);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
