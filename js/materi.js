/* Halaman materi: daftar, pencarian, filter, dan detail materi. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var Data = window.Data;
  var VALID = ["TWK", "TIU", "TKP"];

  var materi = [];
  var videoList = [];
  var filter = "all";
  var query = "";
  var els = {};
  var practiceState = {};

  function letterAt(index) {
    return String.fromCharCode(65 + index);
  }

  function normalizeFilter(value) {
    var upper = String(value || "").toUpperCase();
    return VALID.indexOf(upper) !== -1 ? upper : "all";
  }

  function init() {
    UI.initShell();
    els.pageHead = UI.qs("#materi-page-head");
    els.view = UI.qs("#materi-view");
    els.detail = UI.qs("#materi-detail");
    els.list = UI.qs("#materi-list");
    els.empty = UI.qs("#materi-empty");
    els.count = UI.qs("#materi-count");
    els.search = UI.qs("#materi-search");
    els.filters = UI.qs("#materi-filters");

    filter = normalizeFilter(new URLSearchParams(window.location.search).get("kategori"));
    bindEvents();
    loadMateri();
  }

  function bindEvents() {
    els.search.addEventListener("input", function () {
      query = els.search.value.trim().toLowerCase();
      if (!els.view.hidden) renderList();
    });

    els.filters.addEventListener("click", function (event) {
      var button = event.target.closest("[data-kategori]");
      if (!button) return;
      setFilter(button.dataset.kategori);
    });

    function handleListClick(event) {
      if (event.target.closest("[data-retry]")) {
        Data.clearCache();
        loadMateri();
        return;
      }
      if (event.target.closest('[data-action="reset-filter"]')) {
        resetFilters();
      }
    }

    els.list.addEventListener("click", handleListClick);
    els.empty.addEventListener("click", handleListClick);

    els.detail.addEventListener("click", function (event) {
      var toggle = event.target.closest('[data-action="toggle-complete"]');
      if (toggle) {
        toggleComplete(toggle.dataset.id);
        return;
      }
      var opt = event.target.closest("[data-practice-opt]");
      if (opt) {
        var article = opt.closest("[data-practice-item]");
        answerPractice(opt.dataset.material, Number(opt.dataset.q), Number(opt.dataset.opt), article);
        return;
      }
      var resetBtn = event.target.closest('[data-action="reset-practice"]');
      if (resetBtn) {
        resetPractice(resetBtn.dataset.id);
        return;
      }
      if (event.target.closest("[data-retry]")) {
        Data.clearCache();
        loadMateri();
      }
    });
  }

  function loadMateri() {
    els.pageHead.hidden = false;
    els.detail.hidden = true;
    els.view.hidden = false;
    els.empty.hidden = true;
    els.count.textContent = "";
    els.list.hidden = false;
    els.list.innerHTML = '<div style="grid-column: 1 / -1">' + UI.loadingState("Memuat materi...") + "</div>";

    Data.getAll()
      .then(function (data) {
        if (!Array.isArray(data.materi)) throw new Error("Format materi tidak dikenali");
        materi = data.materi;
        videoList = Array.isArray(data.video) ? data.video : [];
        route();
      })
      .catch(function () {
        els.list.innerHTML =
          '<div style="grid-column: 1 / -1">' +
          UI.errorState("Tidak dapat memuat materi. Pastikan perangkat terhubung ke internet, lalu coba lagi.") +
          "</div>";
      });
  }

  function route() {
    var slug = new URLSearchParams(window.location.search).get("slug");
    if (slug) {
      showDetail(slug, true);
    } else {
      showList();
    }
  }

  function updateChips() {
    UI.qsa("[data-kategori]", els.filters).forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.kategori === filter ? "true" : "false");
    });
  }

  function setFilter(value) {
    var next = normalizeFilter(value);
    if (next === filter && !query) return;
    filter = next;
    query = "";
    els.search.value = "";
    var url = filter === "all" ? "materi.html" : "materi.html?kategori=" + filter;
    window.history.replaceState(null, "", url);
    renderList();
  }

  function resetFilters() {
    filter = "all";
    query = "";
    els.search.value = "";
    window.history.replaceState(null, "", "materi.html");
    renderList();
    els.search.focus();
  }

  function getFiltered() {
    return materi.filter(function (item) {
      if (filter !== "all" && item.category !== filter) return false;
      if (!query) return true;
      var sections = (item.sections || [])
        .map(function (section) {
          return [section.heading, (section.paragraphs || []).join(" "), (section.bullets || []).join(" "), section.note || ""].join(" ");
        })
        .join(" ");
      var practiceText = (item.practice || [])
        .map(function (p) { return [p.question, p.tip || "", (p.steps || []).join(" ")].join(" "); })
        .join(" ");
      var haystack = [item.title, item.summary, item.category, item.difficulty, item.formula || "", (item.tags || []).join(" "), sections, practiceText]
        .join(" ")
        .toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
  }

  function cardHtml(item) {
    var done = Store.isMaterialCompleted(item.id);
    var catClass = item.category.toLowerCase();
    var tags = (item.tags || [])
      .slice(0, 3)
      .map(function (tag) { return '<span class="tag">' + UI.escapeHtml(tag) + "</span>"; })
      .join("");

    return (
      '<a class="material-card' + (done ? " is-done" : "") + '" href="materi.html?slug=' + encodeURIComponent(item.id) + '">' +
      '<div class="material-top">' +
      '<span class="chip cat-' + catClass + '">' + UI.escapeHtml(item.category) + "</span>" +
      (done
        ? '<span class="badge badge-success"><span data-icon="checkCircle"></span>Selesai</span>'
        : '<span class="badge">' + UI.escapeHtml(item.difficulty || "Materi") + "</span>") +
      "</div>" +
      '<h3 class="material-title">' + UI.escapeHtml(item.title) + "</h3>" +
      '<p class="material-summary">' + UI.escapeHtml(item.summary) + "</p>" +
      (tags ? '<div class="material-tags">' + tags + "</div>" : "") +
      '<div class="material-foot">' +
      '<span class="meta-item"><span data-icon="clock"></span>' + item.readMinutes + " menit baca</span>" +
      (item.video ? '<span class="meta-item"><span data-icon="video"></span>Video</span>' : "") +
      (item.practice && item.practice.length ? '<span class="meta-item"><span data-icon="target"></span>Kuis</span>' : "") +
      '<span class="material-cta">' + (done ? "Baca lagi" : "Pelajari") + '<span data-icon="arrowRight"></span></span>' +
      "</div>" +
      "</a>"
    );
  }

  function renderList() {
    updateChips();
    var items = getFiltered();

    if (!items.length) {
      els.list.hidden = true;
      els.list.innerHTML = "";
      els.empty.hidden = false;
      els.empty.innerHTML = UI.emptyState({
        icon: "search",
        title: "Materi tidak ditemukan",
        message: "Coba kata kunci lain atau ubah filter kategori.",
        actionHtml: '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-filter">Reset filter</button>',
      });
      UI.hydrateIcons(els.empty);
      els.count.textContent = "0 dari " + materi.length + " materi";
      return;
    }

    els.empty.hidden = true;
    els.list.hidden = false;
    els.list.innerHTML = items.map(cardHtml).join("");
    els.count.textContent =
      "Menampilkan " + items.length + " dari " + materi.length + " materi" +
      (filter !== "all" ? " • " + filter : "") +
      (query ? ' • pencarian "' + els.search.value.trim() + '"' : "");
    UI.hydrateIcons(els.list);
  }

  function showList() {
    els.pageHead.hidden = false;
    els.view.hidden = false;
    els.detail.hidden = true;
    els.detail.innerHTML = "";
    renderList();
  }

  function showDetail(slug, scrollToTop) {
    els.view.hidden = true;
    els.pageHead.hidden = true;
    els.detail.hidden = false;

    var index = materi.findIndex(function (item) { return item.id === slug; });
    if (index === -1) {
      els.detail.innerHTML =
        '<a class="back-link" href="materi.html"><span data-icon="arrowLeft"></span>Semua materi</a>' +
        UI.emptyState({
          icon: "search",
          title: "Materi tidak ditemukan",
          message: "Materi yang kamu cari mungkin sudah dipindahkan atau tautannya keliru.",
          actionHtml: '<a class="btn btn-primary btn-sm" href="materi.html">Lihat semua materi</a>',
        });
      UI.hydrateIcons(els.detail);
      if (scrollToTop) window.scrollTo(0, 0);
      return;
    }

    renderDetail(index);
    if (scrollToTop) window.scrollTo(0, 0);
  }

  function formatVideoDuration(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    return minutes + ":" + String(rest).padStart(2, "0");
  }

  function videoBlockHtml(item) {
    if (!item.video) return "";
    var video = videoList.find(function (v) { return v.id === item.video; }) || null;
    var watched = Store.isVideoWatched(item.video);
    var title = video ? video.title : "Video pembelajaran " + item.category;
    var desc = video ? video.description : "Tonton video singkat untuk memperkuat konsep materi ini.";
    var poster = video && video.youtubeId ? "https://i.ytimg.com/vi/" + encodeURIComponent(video.youtubeId) + "/hqdefault.jpg" : "";
    var duration = video ? formatVideoDuration(video.durationSec) : "";
    return (
      '<a class="material-video card" href="video.html?v=' + encodeURIComponent(item.video) + '">' +
      '<span class="material-video-thumb">' +
      (poster ? '<img src="' + UI.escapeHtml(poster) + '" alt="" loading="lazy" width="480" height="360">' : "") +
      '<span class="material-video-play">' + UI.icon("play") + "</span>" +
      (duration ? '<span class="material-video-duration">' + duration + "</span>" : "") +
      "</span>" +
      '<span class="material-video-body">' +
      '<span class="material-video-kicker">' + UI.icon("video") + (watched ? "Sudah ditonton" : "Video singkat") + "</span>" +
      "<strong>" + UI.escapeHtml(title) + "</strong>" +
      "<span>" + UI.escapeHtml(desc) + "</span>" +
      "</span>" +
      "</a>"
    );
  }

  function formulaBlockHtml(item) {
    if (!item.formula) return "";
    return (
      '<section class="content-section formula-card card">' +
      '<span class="formula-label">' + UI.icon("sparkles") + "Rumus &amp; pola cepat</span>" +
      '<p class="formula-text">' + UI.escapeWithBreaks(item.formula) + "</p>" +
      "</section>"
    );
  }

  function practiceFeedbackHtml(q, selected) {
    var correct = selected === q.answer;
    var stepsHtml =
      Array.isArray(q.steps) && q.steps.length
        ? '<ol class="practice-steps">' +
          q.steps
            .map(function (step, i) {
              return '<li style="--i:' + i + '">' + UI.escapeHtml(step) + "</li>";
            })
            .join("") +
          "</ol>"
        : "";
    var tipHtml = q.tip
      ? '<p class="practice-tip">' + UI.icon("lightbulb") + "<span>" + UI.escapeHtml(q.tip) + "</span></p>"
      : "";
    return (
      '<div class="practice-feedback ' + (correct ? "is-correct" : "is-wrong") + '">' +
      '<div class="practice-verdict">' +
      UI.icon(correct ? "checkCircle" : "alert") +
      "<strong>" + (correct ? "Tepat!" : "Belum tepat. Jawaban benar: " + letterAt(q.answer)) + "</strong>" +
      "</div>" +
      stepsHtml +
      tipHtml +
      "</div>"
    );
  }

  function practiceItemHtml(item, q, qIndex, selected) {
    var answered = selected !== undefined && selected !== null;
    var optionsHtml = q.options
      .map(function (option, optIndex) {
        var cls = "practice-opt";
        if (answered) {
          if (optIndex === q.answer) cls += " is-correct";
          else if (optIndex === selected) cls += " is-wrong";
        }
        return (
          '<button type="button" class="' + cls + '" data-practice-opt data-material="' + UI.escapeHtml(item.id) + '" data-q="' + qIndex + '" data-opt="' + optIndex + '"' +
          (answered ? " disabled" : "") +
          ' aria-pressed="' + (optIndex === selected ? "true" : "false") + '">' +
          '<span class="option-letter">' + letterAt(optIndex) + "</span>" +
          "<span>" + UI.escapeHtml(option) + "</span>" +
          "</button>"
        );
      })
      .join("");
    return (
      '<article class="practice-item" data-practice-item data-q="' + qIndex + '">' +
      '<div class="practice-question">' +
      '<span class="practice-num">' + (qIndex + 1) + "</span>" +
      '<p>' + UI.escapeWithBreaks(q.question) + "</p>" +
      "</div>" +
      '<div class="practice-options" role="group" aria-label="Pilihan jawaban soal ' + (qIndex + 1) + '">' + optionsHtml + "</div>" +
      (answered ? practiceFeedbackHtml(q, selected) : "") +
      "</article>"
    );
  }

  function practiceBlockHtml(item) {
    var list = item.practice || [];
    if (!list.length) return "";
    var state = practiceState[item.id] || {};
    var answeredCount = list.filter(function (_, i) { return state[i] !== undefined; }).length;
    var saved = Store.getMaterialQuiz(item.id);
    return (
      '<section class="practice-block card" id="practice" aria-labelledby="practice-heading">' +
      '<div class="practice-head">' +
      '<span class="eyebrow">Praktik langsung</span>' +
      '<h2 id="practice-heading">Uji pemahamanmu</h2>' +
      "<p>Pilih satu jawaban. Pembahasan dan langkah penyelesaian langsung muncul setelah kamu menjawab.</p>" +
      (saved
        ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Tercatat: " + saved.correct + "/" + saved.total + " tepat</span>"
        : "") +
      "</div>" +
      '<div class="practice-list">' +
      list
        .map(function (q, i) { return practiceItemHtml(item, q, i, state[i]); })
        .join("") +
      "</div>" +
      '<div class="practice-foot">' +
      '<span class="practice-progress-text">' + answeredCount + " dari " + list.length + " soal dijawab</span>" +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-practice" data-id="' + UI.escapeHtml(item.id) + '">' +
      UI.icon("refresh") + "<span>Ulangi praktik</span></button>" +
      "</div>" +
      "</section>"
    );
  }

  function renderDetail(index) {
    var item = materi[index];
    var meta = UI.categoryMeta(item.category);
    var done = Store.isMaterialCompleted(item.id);
    var prev = materi[index - 1];
    var next = materi[index + 1];
    var catClass = item.category.toLowerCase();

    var sectionsHtml = (item.sections || [])
      .map(function (section, sectionIndex) {
        var paragraphs = (section.paragraphs || [])
          .map(function (text) { return "<p>" + UI.escapeHtml(text) + "</p>"; })
          .join("");
        var bullets =
          section.bullets && section.bullets.length
            ? "<ul>" + section.bullets.map(function (text) { return "<li>" + UI.escapeHtml(text) + "</li>"; }).join("") + "</ul>"
            : "";
        var note = section.note
          ? '<div class="content-note">' + UI.icon("lightbulb") + "<div>" + UI.escapeHtml(section.note) + "</div></div>"
          : "";
        return (
          '<section class="content-section card">' +
          '<span class="section-num">' + String(sectionIndex + 1).padStart(2, "0") + "</span>" +
          "<h2>" + UI.escapeHtml(section.heading) + "</h2>" +
          paragraphs + bullets + note +
          "</section>"
        );
      })
      .join("");

    var keyHtml = (item.keyPoints || [])
      .map(function (text) { return "<li>" + UI.icon("checkCircle") + "<span>" + UI.escapeHtml(text) + "</span></li>"; })
      .join("");
    var tipHtml = (item.examTips || [])
      .map(function (text) { return "<li>" + UI.escapeHtml(text) + "</li>"; })
      .join("");

    var heroHtml =
      '<header class="detail-hero card">' +
      '<div class="material-top">' +
      '<span class="chip cat-' + catClass + '">' + UI.escapeHtml(item.category + " • " + meta.short) + "</span>" +
      (done ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Selesai dipelajari</span>" : "") +
      "</div>" +
      "<h1>" + UI.escapeHtml(item.title) + "</h1>" +
      "<p>" + UI.escapeHtml(item.summary) + "</p>" +
      '<div class="meta-row">' +
      '<span class="meta-item">' + UI.icon("clock") + item.readMinutes + " menit baca</span>" +
      '<span class="meta-item">' + UI.icon("layers") + (item.sections || []).length + " bagian</span>" +
      (item.video ? '<span class="meta-item">' + UI.icon("video") + "1 video</span>" : "") +
      (item.practice && item.practice.length ? '<span class="meta-item">' + UI.icon("target") + item.practice.length + " soal praktik</span>" : "") +
      '<span class="meta-item">' + UI.icon("sparkles") + UI.escapeHtml(item.difficulty || "Materi") + "</span>" +
      "</div>" +
      "</header>";

    var asideHtml =
      '<aside class="detail-aside">' +
      '<div class="aside-card card"><h2>' + UI.icon("target") + 'Poin kunci</h2><ul class="key-list">' + keyHtml + "</ul></div>" +
      '<div class="aside-card card"><h2>' + UI.icon("lightbulb") + 'Tips ujian</h2><ol class="tip-list">' + tipHtml + "</ol></div>" +
      '<div class="aside-card card">' +
      (done ? '<p class="detail-progress-note">' + UI.icon("checkCircle") + "Sudah ditandai selesai</p>" : "") +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-block ' + (done ? "btn-ghost" : "btn-soft") + '" data-action="toggle-complete" data-id="' + UI.escapeHtml(item.id) + '">' +
      UI.icon(done ? "refresh" : "checkCircle") +
      "<span>" + (done ? "Batalkan tanda selesai" : "Tandai sudah dipelajari") + "</span></button>" +
      '<a class="btn btn-primary btn-block" href="tryout.html?mode=latihan&kategori=' + meta.code + '">' +
      UI.icon("clipboard") + "<span>Latihan soal " + meta.code + "</span></a>" +
      "</div></div>" +
      "</aside>";

    var navHtml = "";
    if (prev || next) {
      navHtml =
        '<nav class="detail-nav" aria-label="Materi sebelumnya dan berikutnya">' +
        (prev
          ? '<a class="btn btn-ghost btn-sm" href="materi.html?slug=' + encodeURIComponent(prev.id) + '"><span data-icon="arrowLeft"></span>' + UI.escapeHtml(prev.category) + " sebelumnya</a>"
          : "<span></span>") +
        (next
          ? '<a class="btn btn-ghost btn-sm" href="materi.html?slug=' + encodeURIComponent(next.id) + '">' + UI.escapeHtml(next.category) + ' berikutnya<span data-icon="arrowRight"></span></a>'
          : "") +
        "</nav>";
    }

    els.detail.innerHTML =
      '<a class="back-link" href="materi.html"><span data-icon="arrowLeft"></span>Semua materi</a>' +
      heroHtml +
      '<div class="detail-layout">' +
      '<article class="detail-main">' +
      videoBlockHtml(item) +
      formulaBlockHtml(item) +
      sectionsHtml +
      practiceBlockHtml(item) +
      navHtml +
      "</article>" +
      asideHtml +
      "</div>";

    UI.hydrateIcons(els.detail);
  }

  function answerPractice(materialId, qIndex, optIndex, articleEl) {
    var item = materi.find(function (m) { return m.id === materialId; });
    if (!item || !Array.isArray(item.practice) || !item.practice[qIndex]) return;
    var state = practiceState[materialId] || (practiceState[materialId] = {});
    if (state[qIndex] !== undefined) return;
    state[qIndex] = optIndex;

    if (articleEl) {
      articleEl.outerHTML = practiceItemHtml(item, item.practice[qIndex], qIndex, optIndex);
    }
    UI.hydrateIcons(els.detail);

    var list = item.practice;
    var answered = list.filter(function (_, i) { return state[i] !== undefined; }).length;
    var progressText = els.detail.querySelector(".practice-progress-text");
    if (progressText) progressText.textContent = answered + " dari " + list.length + " soal dijawab";

    if (answered === list.length) {
      var correct = list.reduce(function (sum, q, i) {
        return sum + (state[i] === q.answer ? 1 : 0);
      }, 0);
      var previous = Store.getMaterialQuiz(materialId);
      if (!previous || previous.correct !== correct || previous.total !== list.length) {
        Store.setMaterialQuiz(materialId, { correct: correct, total: list.length }, { title: item.title, category: item.category });
        UI.toast(
          "Praktik selesai: " + correct + "/" + list.length + " soal tepat. Progres tersimpan di perangkat ini.",
          correct === list.length ? "success" : "info"
        );
      }
      var badge = els.detail.querySelector(".practice-head .badge");
      var practiceHead = els.detail.querySelector(".practice-head");
      if (practiceHead && !badge) {
        var span = document.createElement("span");
        span.className = "badge badge-success";
        span.innerHTML = UI.icon("checkCircle") + " Tercatat: " + correct + "/" + list.length + " tepat";
        practiceHead.appendChild(span);
      } else if (badge) {
        badge.innerHTML = UI.icon("checkCircle") + " Tercatat: " + correct + "/" + list.length + " tepat";
      }
    }
  }

  function resetPractice(materialId) {
    var item = materi.find(function (m) { return m.id === materialId; });
    if (!item) return;
    delete practiceState[materialId];
    var currentIndex = materi.findIndex(function (m) { return m.id === materialId; });
    if (currentIndex === -1) return;
    renderDetail(currentIndex);
    var block = els.detail.querySelector("#practice");
    if (block) block.scrollIntoView({ behavior: "smooth", block: "start" });
    UI.toast("Praktik diulang dari awal. Tanda tercatat tetap tersimpan.", "info");
  }

  function toggleComplete(id) {
    var index = materi.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;
    var nextState = !Store.isMaterialCompleted(id);
    var item = materi.find(function (m) { return m.id === id; });
    Store.setMaterialCompleted(id, nextState, item ? { title: item.title, category: item.category } : null);
    renderDetail(index);
    UI.toast(
      nextState ? "Materi ditandai selesai. Progres tersimpan di perangkat ini." : "Tanda selesai dibatalkan.",
      nextState ? "success" : "info"
    );
    var button = els.detail.querySelector('[data-action="toggle-complete"]');
    if (button) button.focus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
