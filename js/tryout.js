/* Halaman tryout: menu, sesi ber-timer, penilaian, pembahasan, dan riwayat. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var Data = window.Data;

  var els = {};
  var data = { materi: [], soal: [], tryout: [] };
  var bank = {};
  var session = null;
  var currentTryout = null;
  var timerId = null;
  var lastResult = null;
  var reviewFilter = "all";

  /* ---------- Utilitas ---------- */

  function params() {
    return new URLSearchParams(window.location.search);
  }

  function findTryout(id) {
    return data.tryout.find(function (item) { return item.id === id; }) || null;
  }

  function topicPool(category, topic) {
    return data.soal.filter(function (q) {
      return q.category === category && q.topic === topic;
    });
  }

  function topicTryout(category, topic) {
    var code = String(category || "").toUpperCase();
    if (["TWK", "TIU", "TKP"].indexOf(code) === -1 || !topic) return null;
    var pool = topicPool(code, topic);
    if (pool.length < 4) return null;
    return {
      id: "topik:" + code + ":" + topic,
      mode: "practice",
      title: "Latihan Topik: " + topic,
      shortTitle: "Topik " + topic,
      description: "Latihan terfokus " + pool.length + " soal topik " + topic + " (" + code + ") lengkap dengan pembahasan langkah demi langkah.",
      durationMinutes: 10,
      questionCount: Math.min(10, pool.length),
      category: code,
      topic: topic,
      categories: [code],
      thresholds: null,
      label: "Topik",
      featured: false,
    };
  }

  function resolveTryout(id) {
    var direct = findTryout(id);
    if (direct) return direct;
    if (typeof id === "string" && id.indexOf("topik:") === 0) {
      var parts = id.split(":");
      var code = parts[1];
      var topic = parts.slice(2).join(":");
      return topicTryout(code, topic);
    }
    return null;
  }

  function questionCountFor(tryout) {
    if (!tryout) return 0;
    if (tryout.composition) {
      return Object.keys(tryout.composition).reduce(function (sum, key) {
        return sum + (Number(tryout.composition[key]) || 0);
      }, 0);
    }
    var pool = poolFor(tryout);
    return Math.min(Number(tryout.questionCount) || pool.length, pool.length);
  }

  function poolFor(tryout) {
    if (tryout.topic) return topicPool(tryout.category, tryout.topic);
    if (tryout.category) {
      return data.soal.filter(function (q) { return q.category === tryout.category; });
    }
    return data.soal.slice();
  }

  function pickQuestions(tryout) {
    if (tryout.composition) {
      var picked = [];
      ["TWK", "TIU", "TKP"].forEach(function (code) {
        var need = Number(tryout.composition[code]) || 0;
        if (!need) return;
        var catPool = data.soal.filter(function (q) { return q.category === code; });
        picked = picked.concat(shuffle(catPool).slice(0, need));
      });
      return picked;
    }
    var pool = poolFor(tryout);
    var count = Math.min(Number(tryout.questionCount) || pool.length, pool.length);
    return shuffle(pool).slice(0, count);
  }

  function shuffle(list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function tryoutUrl(tryout) {
    if (tryout.topic) {
      return "tryout.html?topik=" + encodeURIComponent(tryout.topic) + "&kategori=" + encodeURIComponent(tryout.category);
    }
    if (tryout.mode === "practice" && tryout.category) {
      return "tryout.html?mode=latihan&kategori=" + encodeURIComponent(tryout.category);
    }
    return "tryout.html?tryout=" + encodeURIComponent(tryout.id);
  }

  function resultStartUrl(result) {
    var resolved = resolveTryout(result.tryoutId);
    if (resolved) return tryoutUrl(resolved);
    if (result.mode === "practice" && result.category) {
      return "tryout.html?mode=latihan&kategori=" + encodeURIComponent(result.category);
    }
    return "tryout.html?tryout=" + encodeURIComponent(result.tryoutId);
  }

  function findTryoutByParams(searchParams) {
    var directId = searchParams.get("tryout");
    if (directId) return findTryout(directId);
    var topik = searchParams.get("topik");
    if (topik) {
      var topicTry = topicTryout(searchParams.get("kategori"), topik);
      if (topicTry) return topicTry;
    }
    if (searchParams.get("mode") === "latihan") {
      var kategori = String(searchParams.get("kategori") || "").toUpperCase();
      return data.tryout.find(function (item) {
        return item.mode === "practice" && item.category === kategori;
      }) || null;
    }
    return null;
  }

  function topicLink(category, topic) {
    var code = String(category || "").toUpperCase();
    if (["TWK", "TIU", "TKP"].indexOf(code) === -1 || !topic) return null;
    return topicPool(code, topic).length >= 4
      ? "tryout.html?topik=" + encodeURIComponent(topic) + "&kategori=" + code
      : null;
  }

  function letterAt(index) {
    return String.fromCharCode(65 + index);
  }

  function countAnswered(active) {
    return active.questionIds.filter(function (id) { return active.answers[id] !== undefined; }).length;
  }

  /* ---------- Inisialisasi & pemuatan data ---------- */

  function init() {
    UI.initShell();
    els.pageHead = UI.qs("#tryout-page-head");
    els.menu = UI.qs("#tryout-menu");
    els.start = UI.qs("#tryout-start");
    els.exam = UI.qs("#exam-view");
    els.result = UI.qs("#result-view");
    els.questionCard = UI.qs("#question-card");
    els.qGrid = UI.qs("#q-grid");
    els.examTitle = UI.qs("#exam-title");
    els.examProgress = UI.qs("#exam-progress-text");
    els.timerPill = UI.qs("#timer-pill");
    els.timerText = UI.qs("#timer-text");
    els.sumAnswered = UI.qs("#sum-answered");
    els.sumFlagged = UI.qs("#sum-flagged");
    els.sumEmpty = UI.qs("#sum-empty");

    bindEvents();
    loadData();
  }

  function bindEvents() {
    els.menu.addEventListener("click", handleListClick);
    els.start.addEventListener("click", handleListClick);
    els.result.addEventListener("click", handleResultClick);

    els.qGrid.addEventListener("click", function (event) {
      var button = event.target.closest("[data-jump]");
      if (button && session) goTo(Number(button.dataset.jump));
    });

    els.questionCard.addEventListener("change", function (event) {
      if (!session) return;
      if (event.target && event.target.name === "answer") {
        selectAnswer(Number(event.target.value));
      }
    });

    els.questionCard.addEventListener("click", function (event) {
      if (!session) return;
      if (event.target.closest("#flag-btn")) {
        toggleFlag();
      } else if (event.target.closest("#prev-btn")) {
        goTo(session.current - 1);
      } else if (event.target.closest("#next-btn")) {
        if (session.current === session.questionIds.length - 1) {
          confirmSubmit();
        } else {
          goTo(session.current + 1);
        }
      }
    });

    UI.qs("#exam-submit").addEventListener("click", function () {
      confirmSubmit();
    });

    UI.qs("#exam-exit").addEventListener("click", confirmExit);
  }

  function handleListClick(event) {
    var startButton = event.target.closest("[data-start]");
    if (startButton) {
      var tryout = resolveTryout(startButton.dataset.start);
      if (!tryout) {
        UI.toast("Paket latihan tidak ditemukan.", "error");
        return;
      }
      /* Dari daftar tryout, buka dulu halaman aturan & ambang batas. */
      if (event.currentTarget === els.menu) {
        window.location.href = tryoutUrl(tryout);
      } else {
        handleStart(startButton.dataset.start);
      }
      return;
    }
    if (event.target.closest("[data-retry]")) retryLoad();
  }

  function handleResultClick(event) {
    if (event.target.closest("[data-retry]")) {
      retryLoad();
      return;
    }
    var filterButton = event.target.closest("[data-review-filter]");
    if (filterButton && lastResult) {
      reviewFilter = filterButton.dataset.reviewFilter;
      renderResultFilters();
      renderReview(lastResult);
    }
  }

  function retryLoad() {
    Data.clearCache();
    loadData();
  }

  function loadData() {
    setView("menu");
    els.menu.innerHTML = UI.loadingState("Memuat paket latihan...");

    Data.getAll()
      .then(function (result) {
        if (!Array.isArray(result.soal) || !Array.isArray(result.tryout) || !Array.isArray(result.materi)) {
          throw new Error("Format data tidak dikenali");
        }
        data = result;
        bank = {};
        data.soal.forEach(function (q) { bank[q.id] = q; });
        route();
      })
      .catch(function () {
        var message = "Tidak dapat memuat soal dan paket tryout. Pastikan perangkat terhubung ke internet, lalu coba lagi.";
        if (params().get("hasil") === "last") {
          setView("result");
          els.result.innerHTML = UI.errorState(message);
        } else {
          setView("menu");
          els.pageHead.hidden = false;
          els.menu.innerHTML = UI.errorState(message);
        }
      });
  }

  function route() {
    var searchParams = params();
    var active = Store.getActive();

    var hasil = searchParams.get("hasil");
    if (hasil) {
      var savedResult = hasil === "last" ? Store.get().progress.lastResult : Store.getResult(hasil);
      if (savedResult) {
        showResult(savedResult);
        return;
      }
      window.history.replaceState(null, "", "tryout.html");
    }

    if (searchParams.get("lanjut") === "1" && active) {
      resumeActive(active);
      return;
    }

    var tryout = findTryoutByParams(searchParams);
    if (tryout) {
      showStart(tryout);
    } else {
      showMenu();
    }
  }

  /* ---------- Tampilan menu & halaman mulai ---------- */

  function setView(name) {
    var isExam = name === "exam";
    document.body.classList.toggle("exam-mode", isExam);
    if (!isExam) stopTimer();
    els.pageHead.hidden = name !== "menu";
    els.menu.hidden = name !== "menu";
    els.start.hidden = name !== "start";
    els.exam.hidden = name !== "exam";
    els.result.hidden = name !== "result";
  }

  function showMenu() {
    stopTimer();
    session = null;
    currentTryout = null;
    setView("menu");
    renderMenu();
    window.scrollTo(0, 0);
  }

  function renderMenu() {
    var active = Store.getActive();
    var html = "";

    if (active) {
      var remaining = active.deadlineAt - Date.now();
      var expired = remaining <= 0;
      html +=
        '<div class="resume-banner">' +
        "<div>" +
        '<h2>' + UI.icon(expired ? "timer" : "clock") + (expired ? "Waktu sesi sudah habis" : "Sesi belum selesai") + "</h2>" +
        "<p><strong>" + UI.escapeHtml(active.title) + "</strong> • " +
        (expired
          ? "buka sesi untuk mengumpulkan jawaban dan melihat pembahasan."
          : "sisa waktu " + UI.formatDuration(remaining / 1000) + ". Jawabanmu sudah tersimpan otomatis.") +
        "</p>" +
        "</div>" +
        '<div class="resume-actions">' +
        '<a class="btn btn-primary" href="tryout.html?lanjut=1">' + UI.icon(expired ? "timer" : "play") + "<span>" + (expired ? "Lihat hasil" : "Lanjutkan sesi") + "</span></a>" +
        "</div>" +
        "</div>";
    }

    html += '<div class="tryout-grid">';
    data.tryout.forEach(function (tryout) {
      var meta = tryout.category ? UI.categoryMeta(tryout.category) : null;
      var count = questionCountFor(tryout);
      var chipClass = meta ? "cat-" + tryout.category.toLowerCase() : "cat-tiu";
      var iconName = tryout.mode === "tryout" ? "clipboard" : meta ? meta.icon : "layers";
      var categories = (tryout.categories || []).join(" • ");
      var featured = Boolean(tryout.featured);

      html +=
        '<article class="tryout-card card' + (featured ? " is-featured" : "") + '">' +
        '<div class="tryout-card-head">' +
        '<span class="tryout-icon">' + UI.icon(iconName) + "</span>" +
        '<span class="chip ' + chipClass + '">' + UI.escapeHtml(tryout.label || (tryout.mode === "tryout" ? "Tryout" : "Latihan")) + "</span>" +
        "</div>" +
        "<h3>" + UI.escapeHtml(tryout.title) + "</h3>" +
        "<p>" + UI.escapeHtml(tryout.description) + "</p>" +
        '<div class="meta-row">' +
        '<span class="meta-item">' + UI.icon("list") + count + " soal</span>" +
        '<span class="meta-item">' + UI.icon("clock") + UI.escapeHtml(tryout.durationMinutes) + " menit</span>" +
        '<span class="meta-item">' + UI.icon("layers") + UI.escapeHtml(categories) + "</span>" +
        (tryout.composition
          ? '<span class="meta-item">' + UI.icon("target") +
            Object.keys(tryout.composition).map(function (k) { return k + " " + tryout.composition[k]; }).join(" • ") +
            "</span>"
          : "") +
        "</div>" +
        '<button type="button" class="btn ' + (featured ? "btn-primary" : "btn-ghost") + '" data-start="' + UI.escapeHtml(tryout.id) + '">' +
        UI.icon("play") + "<span>Mulai</span></button>" +
        "</article>";
    });
    html += "</div>";

    /* Latihan per topik (hanya topik dengan minimal 4 soal) */
    var topics = {};
    data.soal.forEach(function (q) {
      if (!q.topic) return;
      var key = q.category + "|" + q.topic;
      if (!topics[key]) topics[key] = { category: q.category, topic: q.topic, count: 0 };
      topics[key].count += 1;
    });
    var topicList = Object.keys(topics)
      .map(function (k) { return topics[k]; })
      .filter(function (t) { return t.count >= 4; })
      .sort(function (a, b) {
        return a.category.localeCompare(b.category) || b.count - a.count || a.topic.localeCompare(b.topic);
      });
    if (topicList.length) {
      html +=
        '<section class="topic-section" aria-labelledby="topic-heading">' +
        '<div class="section-head"><div>' +
        '<span class="eyebrow">Fokus satu topik</span>' +
        '<h2 id="topic-heading">Latihan per topik</h2>' +
        "<p>Pilih topik yang ingin kamu perdalam. 10 soal acak dengan timer 10 menit dan pembahasan langkah demi langkah.</p>" +
        "</div></div>" +
        '<div class="topic-grid">' +
        topicList
          .map(function (t) {
            var url = "tryout.html?topik=" + encodeURIComponent(t.topic) + "&kategori=" + encodeURIComponent(t.category);
            return (
              '<a class="topic-card card" href="' + url + '">' +
              '<span class="chip cat-' + t.category.toLowerCase() + '">' + UI.escapeHtml(t.category) + "</span>" +
              '<strong>' + UI.escapeHtml(t.topic) + "</strong>" +
              '<span class="topic-meta">' + UI.icon("list") + t.count + " soal tersedia" + UI.icon("arrowRight") + "</span>" +
              "</a>"
            );
          })
          .join("") +
        "</div></section>";
    }

    els.menu.innerHTML = html;
    UI.hydrateIcons(els.menu);
  }

  function showStart(tryout) {
    setView("start");
    var active = Store.getActive();
    var html = "";

    if (active) {
      var remaining = active.deadlineAt - Date.now();
      var expired = remaining <= 0;
      html =
        '<div class="start-card card">' +
        '<span class="eyebrow">Sesi aktif</span>' +
        "<h1>" + (expired ? "Waktu sesi sudah habis" : "Sesi masih berjalan") + "</h1>" +
        '<p class="start-desc"><strong>' + UI.escapeHtml(active.title) + "</strong> belum selesai. " +
        (expired
          ? "Buka sesi untuk mengumpulkan jawaban dan melihat pembahasan."
          : "Sisa waktu " + UI.formatDuration(remaining / 1000) + ". Kamu bisa melanjutkannya atau memulai ulang dari awal.") +
        "</p>" +
        '<div class="resume-actions">' +
        '<a class="btn btn-primary btn-lg" href="tryout.html?lanjut=1">' + UI.icon(expired ? "timer" : "play") + "<span>" + (expired ? "Lihat hasil" : "Lanjutkan sesi") + "</span></a>" +
        '<button type="button" class="btn btn-ghost btn-lg" data-start="' + UI.escapeHtml(tryout.id) + '">' + UI.icon("refresh") + "<span>Mulai ulang " + UI.escapeHtml(tryout.title) + "</span></button>" +
        "</div>" +
        '<div class="start-actions"><a class="btn btn-ghost btn-block" href="tryout.html">Kembali ke daftar tryout</a></div>' +
        "</div>";
    } else {
      var count = questionCountFor(tryout);
      var isTryout = tryout.mode === "tryout";
      var thresholdsHtml = "";

      if (isTryout && tryout.thresholds) {
        var items = Object.keys(tryout.thresholds)
          .map(function (code) {
            return (
              '<div class="threshold-item"><span>' + UI.escapeHtml(code) + "</span><strong>" +
              UI.escapeHtml(tryout.thresholds[code]) + "</strong><small>dari 100</small></div>"
            );
          })
          .join("");
        thresholdsHtml =
          '<h3>Ambang batas referensi (skala 0–100)</h3>' +
          '<div class="threshold-grid">' + items + "</div>" +
          '<p class="threshold-note">Skor simulasi 0–100. TWK dan TIU dari persentase benar; TKP dari bobot opsi 1–5. Acuan resmi: TWK 65, TIU 80, TKP 166/225 (±74).</p>';
      }

      html =
        '<div class="start-card card">' +
        '<span class="eyebrow">' + (isTryout ? "Tryout" : "Latihan") + " • " + UI.escapeHtml((tryout.categories || []).join(" • ")) + "</span>" +
        "<h1>" + UI.escapeHtml(tryout.title) + "</h1>" +
        '<p class="start-desc">' + UI.escapeHtml(tryout.description) + "</p>" +
        '<div class="rules-box">' +
        "<h2>Aturan pengerjaan</h2>" +
        '<ul class="rules-list">' +
        "<li>" + UI.icon("list") + "<span>" + count + " soal pilihan ganda (A–E) dengan waktu " + UI.escapeHtml(tryout.durationMinutes) + " menit.</span></li>" +
        (tryout.composition
          ? "<li>" + UI.icon("layers") + "<span>Komposisi soal: " +
            Object.keys(tryout.composition).map(function (k) { return k + " " + tryout.composition[k] + " soal"; }).join(", ") +
            ".</span></li>"
          : "") +
        (tryout.topic
          ? "<li>" + UI.icon("target") + "<span>Soal diambil dari topik " + UI.escapeHtml(tryout.topic) + " (" + UI.escapeHtml(tryout.category) + ").</span></li>"
          : "") +
        "<li>" + UI.icon("flag") + "<span>Jawaban dapat diubah dan soal dapat ditandai ragu-ragu sebelum dikumpulkan.</span></li>" +
        "<li>" + UI.icon("clock") + "<span>Waktu terus berjalan meskipun kamu keluar dari halaman. Sesi dapat dilanjutkan selama waktu masih ada.</span></li>" +
        "<li>" + UI.icon("lightbulb") + "<span>Skor dan pembahasan setiap soal langsung tampil setelah jawaban dikumpulkan.</span></li>" +
        "</ul>" +
        thresholdsHtml +
        "</div>" +
        '<div class="start-actions">' +
        '<button type="button" class="btn btn-primary btn-lg" data-start="' + UI.escapeHtml(tryout.id) + '">' + UI.icon("play") + "<span>Mulai sekarang</span></button>" +
        '<a class="btn btn-ghost btn-lg" href="tryout.html">Kembali</a>' +
        "</div>" +
        "</div>";
    }

    els.start.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function handleStart(tryoutId) {
    var tryout = resolveTryout(tryoutId);
    if (!tryout) {
      UI.toast("Paket latihan tidak ditemukan.", "error");
      return;
    }

    var selected = pickQuestions(tryout);
    if (!selected.length) {
      UI.toast("Belum ada soal untuk paket ini.", "error");
      return;
    }

    var active = Store.getActive();
    var proceed = active
      ? UI.confirmDialog({
          title: "Ganti sesi aktif?",
          message: "Masih ada sesi \"" + active.title + "\" yang belum selesai. Memulai latihan baru akan menghapus sesi tersebut.",
          confirmText: "Mulai baru",
          cancelText: "Batal",
          danger: true,
        })
      : Promise.resolve(true);

    proceed.then(function (ok) {
      if (!ok) return;
      var durationSec = Math.max(1, Number(tryout.durationMinutes) || 15) * 60;
      var startedAt = Date.now();
      var newSession = {
        id: "att-" + startedAt + "-" + Math.random().toString(36).slice(2, 7),
        tryoutId: tryout.id,
        title: tryout.title,
        mode: tryout.mode,
        category: tryout.category || null,
        startedAt: startedAt,
        deadlineAt: startedAt + durationSec * 1000,
        durationSec: durationSec,
        questionIds: selected.map(function (q) { return q.id; }),
        answers: {},
        flagged: [],
        current: 0,
      };
      Store.setActive(newSession);
      window.history.replaceState(null, "", tryoutUrl(tryout));
      startExam(newSession);
    });
  }

  /* ---------- Sesi ujian ---------- */

  function resumeActive(active) {
    var allQuestionsExist = active.questionIds.every(function (id) { return Boolean(bank[id]); });
    if (!allQuestionsExist) {
      Store.setActive(null);
      UI.toast("Sesi tidak dapat dilanjutkan karena bank soal telah berubah.", "error");
      window.history.replaceState(null, "", "tryout.html");
      showMenu();
      return;
    }
    startExam(active);
  }

  function startExam(active) {
    session = Store.clone(active);
    currentTryout = resolveTryout(session.tryoutId) || {
      id: session.tryoutId,
      title: session.title,
      mode: session.mode,
      category: session.category,
      categories: session.category ? [session.category] : [],
      thresholds: null,
      durationMinutes: Math.round(session.durationSec / 60),
    };
    setView("exam");
    els.examTitle.textContent = currentTryout.title;
    renderQuestion();
    renderNavigator();
    updateQuestionProgress();
    startTimer();
    window.scrollTo(0, 0);
  }

  function startTimer() {
    stopTimer();
    tickTimer();
    timerId = window.setInterval(tickTimer, 250);
  }

  function stopTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function tickTimer() {
    if (!session) return;
    var remainingMs = session.deadlineAt - Date.now();
    updateTimerUI(remainingMs);
    if (remainingMs <= 0) {
      stopTimer();
      finalizeAttempt(true);
    }
  }

  function updateTimerUI(remainingMs) {
    var seconds = Math.max(0, Math.ceil(remainingMs / 1000));
    els.timerText.textContent = UI.formatDuration(seconds);
    els.timerPill.classList.toggle("is-warning", seconds <= 120 && seconds > 30);
    els.timerPill.classList.toggle("is-danger", seconds <= 30);
  }

  function updateQuestionProgress() {
    els.examProgress.textContent = "Soal " + (session.current + 1) + " dari " + session.questionIds.length;
  }

  function renderQuestion() {
    var qid = session.questionIds[session.current];
    var q = bank[qid];
    if (!q) return;

    var selected = session.answers[qid];
    var isFlagged = session.flagged.indexOf(qid) !== -1;
    var total = session.questionIds.length;
    var isLast = session.current === total - 1;
    var catClass = q.category.toLowerCase();

    var optionsHtml = q.options
      .map(function (option, index) {
        return (
          '<label class="option">' +
          '<input type="radio" name="answer" value="' + index + '"' + (selected === index ? " checked" : "") + ">" +
          '<span class="option-letter">' + letterAt(index) + "</span>" +
          '<span class="option-text">' + UI.escapeHtml(option) + "</span>" +
          "</label>"
        );
      })
      .join("");

    els.questionCard.innerHTML =
      '<div class="q-meta">' +
      '<span class="chip ' + (catClass ? "cat-" + catClass : "") + '">' + UI.escapeHtml(q.category) + "</span>" +
      '<span class="q-topic">' + UI.escapeHtml(q.topic) + "</span>" +
      (isFlagged ? '<span class="q-flag-badge">' + UI.icon("flag") + "Ragu-ragu</span>" : "") +
      "</div>" +
      '<h1 class="q-text" id="question-text">' + UI.escapeWithBreaks(q.question) + "</h1>" +
      '<div class="options" role="radiogroup" aria-labelledby="question-text">' + optionsHtml + "</div>" +
      '<div class="q-actions">' +
      '<button type="button" class="btn btn-ghost flag-btn" id="flag-btn" aria-pressed="' + (isFlagged ? "true" : "false") + '">' +
      UI.icon("flag") + "<span>" + (isFlagged ? "Batalkan ragu-ragu" : "Tandai ragu-ragu") + "</span></button>" +
      '<div class="q-nav-buttons">' +
      '<button type="button" class="btn btn-ghost" id="prev-btn"' + (session.current === 0 ? " disabled" : "") + ">" +
      UI.icon("arrowLeft") + "<span>Sebelumnya</span></button>" +
      '<button type="button" class="btn btn-primary" id="next-btn">' +
      UI.icon(isLast ? "checkCircle" : "arrowRight") + "<span>" + (isLast ? "Selesai" : "Berikutnya") + "</span></button>" +
      "</div></div>";
  }

  function renderNavigator() {
    if (!session) return;
    var current = session.current;

    els.qGrid.innerHTML = session.questionIds
      .map(function (qid, index) {
        var answered = session.answers[qid] !== undefined;
        var flagged = session.flagged.indexOf(qid) !== -1;
        var classes = [];
        if (answered) classes.push("is-answered");
        if (flagged) classes.push("is-flagged");
        if (index === current) classes.push("is-current");
        var label = "Soal " + (index + 1) + (answered ? ", sudah dijawab" : ", belum dijawab") + (flagged ? ", ragu-ragu" : "");
        return (
          '<button type="button" data-jump="' + index + '" class="' + classes.join(" ") + '"' +
          (index === current ? ' aria-current="true"' : "") +
          ' aria-label="' + label + '">' + (index + 1) + "</button>"
        );
      })
      .join("");

    var answeredCount = countAnswered(session);
    els.sumAnswered.textContent = String(answeredCount);
    els.sumFlagged.textContent = String(session.flagged.length);
    els.sumEmpty.textContent = String(session.questionIds.length - answeredCount);
    updateQuestionProgress();
  }

  function goTo(index) {
    if (!session) return;
    if (index < 0 || index >= session.questionIds.length) return;
    session.current = index;
    Store.setActive(session);
    renderQuestion();
    renderNavigator();
    window.scrollTo(0, 0);
  }

  function selectAnswer(value) {
    if (!session) return;
    session.answers[session.questionIds[session.current]] = value;
    Store.setActive(session);
    renderNavigator();
  }

  function toggleFlag() {
    if (!session) return;
    var qid = session.questionIds[session.current];
    var index = session.flagged.indexOf(qid);
    if (index === -1) {
      session.flagged.push(qid);
    } else {
      session.flagged.splice(index, 1);
    }
    Store.setActive(session);
    renderQuestion();
    renderNavigator();
    var flagButton = UI.qs("#flag-btn");
    if (flagButton) flagButton.focus();
  }

  function confirmExit() {
    if (!session) return;
    UI.confirmDialog({
      title: "Simpan dan keluar?",
      message: "Jawabanmu sudah tersimpan otomatis. Waktu tetap berjalan sampai kamu kembali, jadi lanjutkan sebelum timer habis.",
      confirmText: "Simpan & keluar",
      cancelText: "Tetap mengerjakan",
      icon: "clock",
    }).then(function (ok) {
      if (!ok || !session) return;
      Store.setActive(session);
      stopTimer();
      session = null;
      window.location.href = "tryout.html";
    });
  }

  function confirmSubmit() {
    if (!session) return;
    var total = session.questionIds.length;
    var unanswered = total - countAnswered(session);
    var flagged = session.flagged.length;
    var message;

    if (unanswered > 0) {
      message =
        "Masih ada " + unanswered + " soal yang belum dijawab" +
        (flagged ? " dan " + flagged + " soal ditandai ragu-ragu" : "") +
        ". Jawaban yang sudah dipilih akan dinilai sekarang.";
    } else {
      message =
        "Semua soal sudah dijawab" +
        (flagged ? ", dengan " + flagged + " soal ditandai ragu-ragu" : "") +
        ". Kamu masih bisa kembali memeriksa sebelum mengumpulkan.";
    }

    UI.confirmDialog({
      title: "Kumpulkan jawaban?",
      message: message,
      confirmText: "Kumpulkan",
      cancelText: "Periksa lagi",
      icon: "clipboard",
    }).then(function (ok) {
      if (ok) finalizeAttempt(false);
    });
  }

  function earnedPoints(q, selected) {
    if (selected === undefined || selected === null || !q) return 0;
    if (q.category === "TKP" && Array.isArray(q.weights)) {
      var weight = Number(q.weights[selected]);
      return Number.isFinite(weight) ? weight : 0;
    }
    return selected === q.answer ? 5 : 0;
  }

  function finalizeAttempt(autoSubmitted) {
    if (!session) return;
    stopTimer();

    var active = session;
    session = null;
    var now = Date.now();
    var total = active.questionIds.length;
    var answeredCount = countAnswered(active);
    var correctCount = 0;
    var totalPoints = 0;
    active.questionIds.forEach(function (qid) {
      var q = bank[qid];
      if (!q) return;
      if (active.answers[qid] === q.answer) correctCount += 1;
      totalPoints += earnedPoints(q, active.answers[qid]);
    });

    var categories = (currentTryout && Array.isArray(currentTryout.categories) && currentTryout.categories.length
      ? currentTryout.categories
      : Array.from(new Set(active.questionIds.map(function (qid) { return bank[qid].category; })))
    ).slice();

    var breakdown = categories
      .map(function (category) {
        var ids = active.questionIds.filter(function (qid) { return bank[qid] && bank[qid].category === category; });
        var categoryTotal = ids.length;
        if (!categoryTotal) return null;
        var categoryCorrect = ids.filter(function (qid) { return active.answers[qid] === bank[qid].answer; }).length;
        var categoryPoints = ids.reduce(function (sum, qid) {
          return sum + earnedPoints(bank[qid], active.answers[qid]);
        }, 0);
        var categoryMax = categoryTotal * 5;
        var categoryScore = Math.round((categoryPoints / categoryMax) * 1000) / 10;
        var thresholdValue =
          active.mode === "tryout" && currentTryout && currentTryout.thresholds &&
          Number.isFinite(Number(currentTryout.thresholds[category]))
            ? Number(currentTryout.thresholds[category])
            : null;
        var passed = thresholdValue === null ? null : categoryScore >= thresholdValue;
        return {
          category: category,
          correct: categoryCorrect,
          total: categoryTotal,
          points: categoryPoints,
          maxPoints: categoryMax,
          score: categoryScore,
          threshold: thresholdValue,
          passed: passed,
        };
      })
      .filter(Boolean);

    var maxPoints = total * 5;
    var score = maxPoints ? Math.round((totalPoints / maxPoints) * 100) : 0;
    var hasThreshold = breakdown.some(function (item) { return item.passed !== null; });
    var passed = active.mode === "tryout" && hasThreshold ? breakdown.every(function (item) { return item.passed !== false; }) : null;
    var timeUsedSec = Math.min(active.durationSec, Math.max(0, Math.round((now - active.startedAt) / 1000)));

    var result = {
      id: active.id,
      tryoutId: active.tryoutId,
      title: active.title,
      mode: active.mode,
      category: active.category,
      submittedAt: new Date(now).toISOString(),
      startedAt: active.startedAt,
      deadlineAt: active.deadlineAt,
      durationSec: active.durationSec,
      timeUsedSec: timeUsedSec,
      autoSubmitted: Boolean(autoSubmitted),
      questionIds: active.questionIds.slice(),
      answers: Object.assign({}, active.answers),
      flagged: active.flagged.slice(),
      breakdown: breakdown,
      correct: correctCount,
      total: total,
      points: totalPoints,
      maxPoints: maxPoints,
      score: score,
      passed: passed,
      answeredCount: answeredCount,
    };

    currentTryout = null;
    Store.recordAttempt(result);
    document.body.classList.remove("exam-mode");
    window.history.replaceState(null, "", "tryout.html?hasil=last");
    showResult(result);
    if (autoSubmitted) {
      UI.toast("Waktu habis. Jawabanmu otomatis dikumpulkan.", "info");
    }
  }

  /* ---------- Hasil dan pembahasan ---------- */

  function showResult(result) {
    lastResult = result;
    reviewFilter = "all";
    setView("result");
    renderResult(result);
    window.scrollTo(0, 0);
  }

  function ringHtml(score, label) {
    var radius = 52;
    var circumference = 2 * Math.PI * radius;
    var safeScore = Math.max(0, Math.min(100, Number(score) || 0));
    var offset = circumference * (1 - safeScore / 100);
    return (
      '<div class="score-ring" role="img" aria-label="' + UI.escapeHtml(label) + '">' +
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="scoreGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#82aaff"/><stop offset=".55" stop-color="#6fd6c0"/><stop offset="1" stop-color="#e6bc6a"/>' +
      "</linearGradient></defs>" +
      '<circle class="ring-track" cx="60" cy="60" r="' + radius + '"/>' +
      '<circle class="ring-value" cx="60" cy="60" r="' + radius + '" style="stroke-dasharray: ' + circumference.toFixed(2) + "; stroke-dashoffset: " + offset.toFixed(2) + '"/>' +
      "</svg>" +
      '<div class="score-center"><strong>' + Math.round(safeScore) + "</strong><span>Skor / 100</span></div>" +
      "</div>"
    );
  }

  function renderResult(result) {
    var isTryout = result.mode === "tryout";
    var total = result.total;
    var correct = result.correct;
    var answeredCount = typeof result.answeredCount === "number"
      ? result.answeredCount
      : result.questionIds.filter(function (id) { return result.answers[id] !== undefined; }).length;
    var wrongCount = Math.max(0, answeredCount - correct);
    var blankCount = Math.max(0, total - answeredCount);
    var headline;
    var description;
    var badgeHtml;

    if (isTryout) {
      if (result.passed) {
        headline = result.autoSubmitted ? "Waktu habis, ambang batas tetap terpenuhi!" : "Ambang batas terpenuhi!";
        description = "Ketiga kategori lolos ambang referensi. Ulangi simulasi untuk menjaga konsistensi.";
        badgeHtml = '<span class="badge badge-success">' + UI.icon("checkCircle") + "Lulus simulasi</span>";
      } else {
        headline = result.autoSubmitted ? "Waktu habis. Yuk, perkuat lagi!" : "Terus latih, kamu makin dekat!";
        description = "Lihat kategori yang belum lolos, lalu pelajari pembahasannya.";
        badgeHtml = '<span class="badge badge-warn">' + UI.icon("alert") + "Belum lulus ambang batas</span>";
      }
    } else {
      headline = result.autoSubmitted ? "Waktu habis, latihan tetap selesai!" : "Latihan selesai!";
      description = "Baca pembahasan singkat untuk menguatkan konsep yang belum tepat.";
      badgeHtml = '<span class="badge badge-info">' + UI.icon("checkCircle") + "Latihan selesai</span>";
    }

    var readiness = Store.readiness({
      materials: Array.isArray(data.materi) ? data.materi.length : 0,
      videos: Array.isArray(data.video) ? data.video.length : 0,
    });

    var breakdownHtml = result.breakdown
      .map(function (item) {
        var meta = UI.categoryMeta(item.category);
        var threshold = item.threshold;
        var rightText =
          threshold !== null && threshold !== undefined
            ? (item.passed ? UI.icon("checkCircle") + " Lulus" : UI.icon("alert") + " Belum lulus") + " • ambang " + threshold
            : "Latihan mandiri";
        var barClass = ["twk", "tiu", "tkp"].indexOf(String(item.category).toLowerCase()) !== -1
          ? " bar-" + String(item.category).toLowerCase()
          : "";
        var isTkp = item.category === "TKP";
        var countText = isTkp && typeof item.points === "number"
          ? item.points + " dari " + item.maxPoints + " poin"
          : item.correct + " dari " + item.total + " benar";
        return (
          '<div class="breakdown-row">' +
          '<div class="breakdown-top">' +
          '<span class="breakdown-name">' + UI.icon(meta.icon) + UI.escapeHtml(item.category + " · " + meta.short) + "</span>" +
          '<span class="breakdown-score">' + UI.escapeHtml(formatScore(item.score)) + "</span>" +
          "</div>" +
          '<div class="breakdown-sub"><span>' + countText + "</span><span>" + rightText + "</span></div>" +
          '<div class="breakdown-track">' +
          '<div class="progress-bar' + barClass + '" style="width: ' + Math.max(0, Math.min(100, item.score)) + '%"></div>' +
          (threshold !== null && threshold !== undefined
            ? '<span class="threshold-marker" style="left: ' + Math.max(0, Math.min(100, threshold)) + '%" title="Ambang batas ' + threshold + '"></span>'
            : "") +
          "</div></div>"
        );
      })
      .join("");

    els.result.innerHTML =
      '<header class="result-hero card">' +
      '<div class="result-head"><span class="eyebrow">' + (isTryout ? "Hasil tryout" : "Hasil latihan") + '</span><time datetime="' + UI.escapeHtml(result.submittedAt) + '">' + UI.formatDateTime(result.submittedAt) + "</time></div>" +
      '<div class="result-main">' +
      ringHtml(result.score, "Skor " + result.score + " dari 100") +
      '<div class="result-copy">' +
      '<span class="chip ' + (result.category ? "cat-" + result.category.toLowerCase() : "cat-tiu") + '">' + UI.escapeHtml(result.title) + "</span>" +
      "<h1>" + UI.escapeHtml(headline) + "</h1>" +
      "<p>" + UI.escapeHtml(description) + "</p>" +
      badgeHtml +
      "</div></div></header>" +
      (result.autoSubmitted
        ? '<div class="auto-note">' + UI.icon("clock") + "<span>Waktu habis sebelum tombol kumpulkan ditekan. Jawaban yang tersimpan otomatis dinilai.</span></div>"
        : "") +
      renderReadinessImpact(readiness) +
      '<div class="result-layout">' +
      '<section class="result-panel card" aria-labelledby="breakdown-heading"><h2 id="breakdown-heading">Rincian per kategori</h2><div class="breakdown-list">' + breakdownHtml + "</div></section>" +
      '<section class="result-panel card" aria-labelledby="summary-heading"><h2 id="summary-heading">Ringkasan</h2>' +
      '<div class="result-stats">' +
      (typeof result.points === "number"
        ? '<div class="result-stat"><span>Poin total</span><strong>' + result.points + " / " + result.maxPoints + "</strong></div>"
        : "") +
      '<div class="result-stat"><span>Jawaban benar</span><strong>' + correct + " / " + total + "</strong></div>" +
      '<div class="result-stat"><span>Skor simulasi</span><strong>' + Math.round(result.score) + " / 100</strong></div>" +
      '<div class="result-stat"><span>Salah</span><strong>' + wrongCount + "</strong></div>" +
      '<div class="result-stat"><span>Tidak dijawab</span><strong>' + blankCount + "</strong></div>" +
      '<div class="result-stat"><span>Waktu terpakai</span><strong>' + UI.formatDuration(result.timeUsedSec) + "</strong></div>" +
      '<div class="result-stat"><span>Status</span><strong>' + (isTryout ? (result.passed ? "Lulus simulasi" : "Perlu latihan") : "Selesai") + "</strong></div>" +
      "</div>" +
      '<div class="result-actions">' +
      '<a class="btn btn-primary btn-block" href="' + resultStartUrl(result) + '">' + UI.icon("refresh") + "<span>" + (isTryout ? "Ulangi tryout" : "Ulangi latihan") + "</span></a>" +
      '<a class="btn btn-ghost btn-block" href="tryout.html">' + UI.icon("clipboard") + "<span>Kembali ke Tryout</span></a>" +
      '<a class="btn btn-outline btn-block" href="progres.html">' + UI.icon("chart") + "<span>Lihat progres</span></a>" +
      "</div></section>" +
      "</div>" +
      renderRecommendations(result) +
      '<section class="review-section" aria-labelledby="review-heading">' +
      '<div class="review-head"><div><h2 id="review-heading">Pembahasan</h2><p>Pelajari alasan tiap jawaban.</p></div>' +
      '<div class="filter-chips" role="group" aria-label="Filter pembahasan">' +
      '<button type="button" class="filter-chip" data-review-filter="all" aria-pressed="true">Semua</button>' +
      '<button type="button" class="filter-chip" data-review-filter="wrong" aria-pressed="false">Salah / kosong</button>' +
      '<button type="button" class="filter-chip" data-review-filter="flagged" aria-pressed="false">Ragu-ragu</button>' +
      "</div></div>" +
      '<div class="review-list" id="review-list"></div>' +
      "</section>";

    renderReview(result);
  }

  function renderReadinessImpact(r) {
    var cats = r.categories
      .map(function (item) {
        return (
          '<div class="rr-cat' + (item.passed ? " is-pass" : "") + '">' +
          "<span>" + item.code + "</span>" +
          "<strong>" + item.displayScore + "<small>/" + item.threshold + "</small></strong>" +
          UI.icon(item.passed ? "checkCircle" : "alert") +
          "</div>"
        );
      })
      .join("");
    var rec = r.recommendation;
    return (
      '<section class="result-ready card" aria-label="Dampak ke kesiapan CPNS">' +
      '<div class="rr-head">' +
      '<div><span class="eyebrow">Dampak ke kesiapan</span><h2 class="rr-title">' + UI.escapeHtml(r.status) + "</h2></div>" +
      '<div class="rr-index"><strong>' + r.index + '</strong><span>/100</span></div>' +
      "</div>" +
      '<div class="rr-body">' +
      '<div class="rr-cats">' + cats + "</div>" +
      '<div class="rr-actions">' +
      '<a class="btn btn-primary btn-sm" href="' + rec.href + '">' + UI.icon(rec.icon) + "<span>" + UI.escapeHtml(rec.label) + "</span></a>" +
      '<a class="btn btn-ghost btn-sm" href="progres.html#kesiapan">' + UI.icon("chart") + "<span>Lihat kesiapan</span></a>" +
      "</div></div>" +
      '<p class="rr-note">' + UI.escapeHtml(rec.reason) + "</p>" +
      "</section>"
    );
  }

  function renderRecommendations(result) {
    var groups = {};
    result.questionIds.forEach(function (qid) {
      var q = bank[qid];
      if (!q) return;
      var key = q.category + "|" + q.topic;
      if (!groups[key]) {
        groups[key] = {
          category: q.category,
          topic: q.topic,
          points: 0,
          max: 0,
          total: 0,
          wrong: 0,
          materi: q.materi || null,
          video: q.video || null,
        };
      }
      var g = groups[key];
      g.points += earnedPoints(q, result.answers[qid]);
      g.max += 5;
      g.total += 1;
      if (result.answers[qid] !== q.answer) g.wrong += 1;
      if (!g.materi && q.materi) g.materi = q.materi;
      if (!g.video && q.video) g.video = q.video;
    });

    var all = Object.keys(groups).map(function (key) {
      var g = groups[key];
      g.score = g.max ? Math.round((g.points / g.max) * 100) : 0;
      return g;
    });
    var weak = all
      .filter(function (g) { return g.wrong > 0; })
      .sort(function (a, b) { return a.score - b.score || b.wrong - a.wrong || b.total - a.total; })
      .slice(0, 3);

    var videoIds = {};
    (data.video || []).forEach(function (v) { videoIds[v.id] = true; });
    var materiIds = {};
    (data.materi || []).forEach(function (m) { materiIds[m.id] = true; });

    var body;
    if (!weak.length) {
      body =
        '<div class="rec-empty card">' +
        '<span class="rec-empty-icon">' + UI.icon("sparkles") + "</span>" +
        "<div><strong>Semua jawaban tepat!</strong>" +
        "<p>Uji dirimu di Tryout SKD Lengkap 100 soal.</p>" +
        '<div class="rec-links">' +
        '<a class="btn btn-primary btn-sm" href="tryout.html?tryout=tryout-lengkap">' + UI.icon("clipboard") + "<span>Coba Tryout Lengkap</span></a>" +
        '<a class="btn btn-ghost btn-sm" href="video.html">' + UI.icon("video") + "<span>Tonton video</span></a>" +
        "</div></div></div>";
    } else {
      body =
        '<div class="rec-grid">' +
        weak
          .map(function (g) {
            var topikUrl = topicLink(g.category, g.topic);
            var links = "";
            if (topikUrl) {
              links += '<a class="btn btn-primary btn-sm" href="' + topikUrl + '">' + UI.icon("target") + "<span>Latihan topik</span></a>";
            } else {
              links += '<a class="btn btn-primary btn-sm" href="tryout.html?mode=latihan&kategori=' + encodeURIComponent(g.category) + '">' + UI.icon("target") + "<span>Latihan " + UI.escapeHtml(g.category) + "</span></a>";
            }
            if (g.materi && materiIds[g.materi]) {
              links += '<a class="btn btn-ghost btn-sm" href="materi.html?slug=' + encodeURIComponent(g.materi) + '">' + UI.icon("book") + "<span>Baca materi</span></a>";
            }
            if (g.video && videoIds[g.video]) {
              links += '<a class="btn btn-ghost btn-sm" href="video.html?v=' + encodeURIComponent(g.video) + '">' + UI.icon("video") + "<span>Tonton video</span></a>";
            }
            var detail =
              g.total === 1
                ? "1 soal belum tepat"
                : g.wrong + " dari " + g.total + " soal belum tepat";
            return (
              '<article class="rec-card card">' +
              '<div class="rec-top">' +
              '<span class="chip cat-' + g.category.toLowerCase() + '">' + UI.escapeHtml(g.category) + "</span>" +
              '<span class="rec-score">Skor topik ' + g.score + "</span>" +
              "</div>" +
              "<h3>" + UI.escapeHtml(g.topic) + "</h3>" +
              '<p>' + detail + ". Perkuat konsepnya, lalu ulangi latihan topik ini.</p>" +
              '<div class="rec-links">' + links + "</div>" +
              "</article>"
            );
          })
          .join("") +
        "</div>";
    }

    return (
      '<section class="recommend-section" aria-labelledby="rec-heading">' +
      '<div class="section-head"><div>' +
      '<span class="eyebrow">Langkah berikutnya</span>' +
      '<h2 id="rec-heading">Rekomendasi untukmu</h2>' +
      "</div></div>" +
      body +
      "</section>"
    );
  }

  function formatScore(score) {
    var number = Number(score) || 0;
    return Number.isInteger(number) ? String(number) : number.toFixed(1);
  }

  function renderResultFilters() {
    UI.qsa("[data-review-filter]", els.result).forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.reviewFilter === reviewFilter ? "true" : "false");
    });
  }

  function renderReview(result) {
    var list = UI.qs("#review-list", els.result);
    if (!list) return;
    renderResultFilters();

    var ids = result.questionIds.filter(function (qid) {
      var q = bank[qid];
      if (!q) return false;
      if (reviewFilter === "flagged") return result.flagged.indexOf(qid) !== -1;
      if (reviewFilter === "wrong") return result.answers[qid] !== q.answer;
      return true;
    });

    if (!ids.length) {
      var emptyText =
        reviewFilter === "flagged"
          ? "Tidak ada soal yang ditandai ragu-ragu."
          : "Tidak ada soal yang salah atau kosong. Kerja bagus!";
      list.innerHTML = UI.emptyState({
        icon: reviewFilter === "flagged" ? "flag" : "sparkles",
        title: "Tidak ada soal di filter ini",
        message: emptyText,
        actionHtml: '<button type="button" class="btn btn-ghost btn-sm" data-review-filter="all">Tampilkan semua</button>',
      });
      UI.hydrateIcons(list);
      return;
    }

    list.innerHTML = ids
      .map(function (qid) {
        var q = bank[qid];
        var number = result.questionIds.indexOf(qid) + 1;
        var selected = result.answers[qid];
        var hasAnswer = selected !== undefined;
        var isCorrect = selected === q.answer;
        var flagged = result.flagged.indexOf(qid) !== -1;
        var catClass = q.category.toLowerCase();

        var isTkp = q.category === "TKP" && Array.isArray(q.weights);
        var optionsHtml = q.options
          .map(function (option, index) {
            var className = "review-option";
            var mark = "";
            if (index === q.answer) {
              className += " is-correct";
              mark = isTkp ? "Skor tertinggi" : "Jawaban benar";
            }
            if (hasAnswer && index === selected) {
              if (index === q.answer) {
                mark = "Jawabanmu";
              } else {
                className += " is-wrong";
                mark = "Jawabanmu";
              }
            }
            var weightHtml = isTkp
              ? '<span class="option-weight' + (index === selected ? " is-picked" : "") + '">' + UI.escapeHtml(q.weights[index]) + "</span>"
              : "";
            return (
              '<div class="' + className + '">' +
              '<span class="option-letter">' + letterAt(index) + "</span>" +
              "<span>" + UI.escapeHtml(option) + "</span>" +
              weightHtml +
              (mark ? '<span class="option-mark">' + mark + "</span>" : "") +
              "</div>"
            );
          })
          .join("");

        var statusBadge;
        if (isTkp) {
          if (!hasAnswer) {
            statusBadge = '<span class="badge">Tidak dijawab</span>';
          } else {
            var pickedWeight = Number(q.weights[selected]) || 0;
            statusBadge = isCorrect
              ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Skor 5</span>"
              : '<span class="badge badge-warn">' + UI.icon("alert") + " Skor " + pickedWeight + " dari 5</span>";
          }
        } else {
          statusBadge = isCorrect
            ? '<span class="badge badge-success">' + UI.icon("checkCircle") + " Benar</span>"
            : hasAnswer
              ? '<span class="badge badge-danger">' + UI.icon("x") + " Salah</span>"
              : '<span class="badge">Tidak dijawab</span>';
        }

        var stepsHtml = Array.isArray(q.steps) && q.steps.length
          ? '<div class="explanation-steps-wrap"><strong>Langkah penyelesaian</strong><ol class="explanation-steps">' +
            q.steps.map(function (step) { return "<li>" + UI.escapeHtml(step) + "</li>"; }).join("") +
            "</ol></div>"
          : "";
        var weightNote = isTkp
          ? '<p class="weight-note">Skor tiap opsi: ' +
            q.options.map(function (_, i) { return letterAt(i) + " = " + q.weights[i]; }).join(" • ") +
            ". Skor TKP tidak ada yang nol selama dijawab.</p>"
          : "";

        return (
          '<article class="review-card card" id="review-' + UI.escapeHtml(qid) + '">' +
          '<div class="review-top">' +
          '<span class="review-number">' + String(number).padStart(2, "0") + "</span>" +
          '<span class="chip cat-' + catClass + '">' + UI.escapeHtml(q.category) + "</span>" +
          '<span class="q-topic">' + UI.escapeHtml(q.topic) + "</span>" +
          '<div class="review-badges">' +
          (flagged ? '<span class="badge badge-warn">' + UI.icon("flag") + " Ragu-ragu</span>" : "") +
          statusBadge +
          "</div></div>" +
          '<h3 class="review-q">' + UI.escapeWithBreaks(q.question) + "</h3>" +
          '<div class="review-options">' + optionsHtml + "</div>" +
          '<div class="explanation">' + UI.icon("lightbulb") +
          "<div><strong>Pembahasan</strong><p>" + UI.escapeHtml(q.explanation) + "</p>" +
          stepsHtml + weightNote +
          "</div></div>" +
          "</article>"
        );
      })
      .join("");

    UI.hydrateIcons(list);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
