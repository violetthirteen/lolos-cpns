/* Halaman progres: kesiapan, aktivitas, riwayat tryout, dan riwayat belajar. */
(function () {
  "use strict";

  var UI = window.UI;
  var Store = window.Store;
  var CATS = ["TWK", "TIU", "TKP"];
  var LEVEL_TITLES = ["Pemula", "Penjelajah", "Terlatih", "Tangguh", "Siap Ujian"];

  var content;
  var info = { materials: 0, videos: 0 };
  var historyFilter = "all";
  var logFilter = "all";

  function init() {
    UI.initShell();
    content = UI.qs("#progress-content");
    content.addEventListener("click", function (event) {
      if (event.target.closest('[data-action="reset-progress"]')) {
        resetProgress();
        return;
      }
      var hFilter = event.target.closest("[data-history-filter]");
      if (hFilter) {
        historyFilter = hFilter.dataset.historyFilter;
        render();
        return;
      }
      var lFilter = event.target.closest("[data-log-filter]");
      if (lFilter) {
        logFilter = lFilter.dataset.logFilter;
        render();
      }
    });

    var loadMaterials = window.Data ? window.Data.load("materi").catch(function () { return []; }) : Promise.resolve([]);
    var loadVideos = window.Data ? window.Data.load("video").catch(function () { return []; }) : Promise.resolve([]);
    Promise.all([loadMaterials, loadVideos]).then(function (results) {
      info.materials = Array.isArray(results[0]) ? results[0].length : 0;
      info.videos = Array.isArray(results[1]) ? results[1].length : 0;
      render();
    });
  }

  function accuracyOf(entry) {
    if (!entry || !entry.answered) return 0;
    return Math.round((entry.correct / entry.answered) * 100);
  }

  function render() {
    var progress = Store.get().progress;
    var readiness = Store.readiness(info);
    var history = progress.history || [];
    var log = Array.isArray(progress.activityLog) ? progress.activityLog : [];
    var isBlank = !history.length && !log.length && !progress.answered;

    content.innerHTML =
      renderReadiness(readiness) +
      renderOverview(progress) +
      (isBlank
        ? '<div class="progress-blank card">' +
          UI.icon("rocket") +
          "<strong>Belum ada aktivitas</strong>" +
          "<p>Kerjakan satu latihan atau buka satu materi untuk mulai mengisi progres.</p>" +
          '<a class="btn btn-primary btn-sm" href="tryout.html">Mulai latihan</a>' +
          "</div>"
        : renderPanels(progress) + renderTryoutHistory(progress) + renderLearningHistory(progress)) +
      renderGamification() +
      renderDangerZone();
    UI.hydrateIcons(content);
  }

  /* ---------- Kesiapan ---------- */

  function ringSvg(score, id) {
    var radius = 52;
    var circumference = 2 * Math.PI * radius;
    var safe = Math.max(0, Math.min(100, Number(score) || 0));
    var offset = circumference * (1 - safe / 100);
    return (
      '<div class="ready-ring" role="img" aria-label="Indeks kesiapan ' + Math.round(safe) + ' dari 100">' +
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#82aaff"/><stop offset=".55" stop-color="#6fd6c0"/><stop offset="1" stop-color="#e6bc6a"/>' +
      "</linearGradient></defs>" +
      '<circle class="ready-ring-track" cx="60" cy="60" r="' + radius + '"/>' +
      '<circle class="ready-ring-value" cx="60" cy="60" r="' + radius + '" style="stroke-dasharray: ' + circumference.toFixed(2) + "; stroke-dashoffset: " + offset.toFixed(2) + '"/>' +
      "</svg>" +
      '<div class="ready-ring-center"><strong>' + Math.round(safe) + "</strong><span>/100</span></div>" +
      "</div>"
    );
  }

  function renderReadiness(r) {
    var catRows = r.categories
      .map(function (item) {
        var width = Math.max(0, Math.min(100, item.score));
        var thresholdLeft = Math.max(0, Math.min(100, item.threshold));
        var status = item.passed
          ? '<span class="ready-cat-gap is-pass">' + UI.icon("checkCircle") + "Aman</span>"
          : '<span class="ready-cat-gap">Kurang ' + Math.ceil(item.gap) + " poin</span>";
        return (
          '<div class="ready-cat">' +
          '<div class="ready-cat-top">' +
          '<span class="ready-cat-name"><i class="cat-dot cat-dot-' + item.code.toLowerCase() + '"></i>' + item.code +
          " <small>ambang " + item.threshold + "</small></span>" +
          '<span class="ready-cat-score' + (item.passed ? " is-pass" : "") + '">' + item.displayScore + "</span>" +
          "</div>" +
          '<div class="ready-track">' +
          '<div class="ready-fill bar-' + item.code.toLowerCase() + '" style="width: ' + width + '%"></div>' +
          '<span class="ready-marker" style="left: ' + thresholdLeft + '%" title="Ambang ' + item.threshold + '"></span>' +
          "</div>" +
          '<div class="ready-cat-foot">' +
          '<span>' + (item.source === "none" ? "Belum ada data" : item.sessions + " sesi terakhir") + "</span>" +
          status +
          "</div></div>"
        );
      })
      .join("");

    var checks = [
      { label: "Ambang", value: r.thresholdsMet + "/3", ok: r.thresholdsMet === 3, icon: "target" },
      { label: "Tryout", value: r.examPassed ? "Lulus" : "Belum", ok: r.examPassed, icon: "clipboard" },
      { label: "Cakupan", value: r.coverage + "%", ok: r.coverage >= 50, icon: "layers" },
      { label: "Konsistensi", value: r.consistency + "%", ok: r.consistency >= 50, icon: "flame" },
    ];

    var checksHtml = checks
      .map(function (check) {
        return (
          '<span class="ready-check' + (check.ok ? " is-ok" : "") + '">' + UI.icon(check.icon) +
          "<span>" + UI.escapeHtml(check.label) + "</span><strong>" + UI.escapeHtml(check.value) + "</strong></span>"
        );
      })
      .join("");

    var components = [
      { label: "Skor kategori", pct: Math.round(Math.min(100, (r.categories.reduce(function (sum, item) {
        return sum + Math.min(100, (item.score / item.threshold) * 100);
      }, 0) / 3))), weight: "60%" },
      { label: "Cakupan belajar", pct: r.coverage, weight: "20%" },
      { label: "Konsistensi", pct: r.consistency, weight: "20%" },
    ];

    var compHtml = components
      .map(function (c) {
        return (
          '<div class="ready-comp">' +
          '<div class="ready-comp-top"><span>' + UI.escapeHtml(c.label) + "</span><strong>" + c.pct + '% <small>bobot ' + c.weight + "</small></strong></div>" +
          '<div class="progress"><div class="progress-bar" style="width: ' + c.pct + '%"></div></div>' +
          "</div>"
        );
      })
      .join("");

    var rec = r.recommendation;

    return (
      '<section class="panel-card card ready-panel" id="kesiapan" aria-labelledby="ready-heading">' +
      '<div class="ready-hero">' +
      ringSvg(r.index, "readyGrad") +
      '<div class="ready-copy">' +
      '<span class="eyebrow">Kesiapan CPNS</span>' +
      '<h2 id="ready-heading">' + UI.escapeHtml(r.status) + "</h2>" +
      "<p>" + UI.escapeHtml(r.message) + "</p>" +
      '<div class="ready-checks">' + checksHtml + "</div>" +
      "</div></div>" +
      '<div class="ready-panel-grid">' +
      '<div class="ready-block"><h3>Skor tiap kategori</h3><div class="ready-cat-list">' + catRows + "</div></div>" +
      '<div class="ready-block"><h3>Komponen indeks</h3><div class="ready-comps">' + compHtml + "</div>" +
      '<p class="ready-foot">Skor simulasi, bukan skor resmi. Indeks 75 + 3 ambang + lulus Tryout Lengkap = siap tempur.</p></div>' +
      "</div>" +
      '<a class="ready-next" href="' + rec.href + '">' +
      '<span class="ready-next-icon">' + UI.icon(rec.icon) + "</span>" +
      '<span class="ready-next-body"><small>Langkah berikutnya</small><strong>' + UI.escapeHtml(rec.label) + "</strong><em>" + UI.escapeHtml(rec.reason) + "</em></span>" +
      UI.icon("arrowRight") +
      "</a>" +
      "</section>"
    );
  }

  /* ---------- Ringkasan ---------- */

  function renderOverview(progress) {
    var accuracy = progress.answered ? Math.round((progress.correct / progress.answered) * 100) + "%" : "—";
    var items = [
      { label: "Soal dikerjakan", value: UI.formatNumber(progress.answered), icon: "clipboard" },
      { label: "Akurasi total", value: accuracy, icon: "target" },
      { label: "Sesi selesai", value: UI.formatNumber(progress.history.length), icon: "checkCircle" },
      { label: "Hari belajar", value: UI.formatNumber(progress.days.length), icon: "clock" },
    ];
    return (
      '<div class="progress-overview">' +
      items
        .map(function (item) {
          return (
            '<article class="stat-card card">' +
            '<div class="stat-top"><span class="stat-icon" data-icon="' + item.icon + '"></span><span>' + item.label + "</span></div>" +
            '<div class="stat-value">' + item.value + "</div>" +
            "</article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderPanels(progress) {
    var days = [];
    for (var offset = 6; offset >= 0; offset--) {
      var date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      var key = Store.todayKey(date);
      var activity = progress.activity[key] || { answered: 0, attempts: 0 };
      days.push({ date: date, count: activity.answered, isToday: offset === 0 });
    }
    var maxCount = Math.max.apply(null, days.map(function (day) { return day.count; }).concat([1]));
    var totalWeek = days.reduce(function (sum, day) { return sum + day.count; }, 0);

    var weekHtml = days
      .map(function (day) {
        var height = day.count > 0 ? Math.max(12, Math.round((day.count / maxCount) * 100)) : 4;
        return (
          '<div class="week-col' + (day.isToday ? " is-today" : "") + '">' +
          '<span class="week-count">' + (day.count > 0 ? day.count : "·") + "</span>" +
          '<div class="week-bar-wrap"><div class="week-bar' + (day.count > 0 ? "" : " is-zero") + '" style="height: ' + height + '%"></div></div>' +
          '<span class="week-label">' + UI.escapeHtml(UI.formatShortDay(day.date)) + "</span>" +
          "</div>"
        );
      })
      .join("");

    var masteryHtml = CATS.map(function (code) {
      var meta = UI.categoryMeta(code);
      var entry = progress.byCategory[code] || { answered: 0, correct: 0 };
      var accuracy = accuracyOf(entry);
      return (
        '<div class="mastery-row">' +
        '<div class="mastery-top">' +
        '<span class="mastery-name">' + UI.icon(meta.icon) + UI.escapeHtml(code + " · " + meta.short) + "</span>" +
        '<span class="mastery-score">' + (entry.answered ? accuracy + "%" : "—") + "</span>" +
        "</div>" +
        '<div class="mastery-sub">' +
        (entry.answered ? entry.correct + "/" + entry.answered + " benar" : "Belum ada latihan") +
        "</div>" +
        '<div class="progress"><div class="progress-bar bar-' + code.toLowerCase() + '" style="width: ' + accuracy + '%"></div></div>' +
        "</div>"
      );
    }).join("");

    return (
      '<div class="panel-grid">' +
      '<section class="panel-card card" aria-labelledby="week-heading">' +
      '<div class="panel-head"><h2 id="week-heading">Aktivitas 7 hari</h2><span>' + totalWeek + " soal</span></div>" +
      '<div class="week-chart">' + weekHtml + "</div>" +
      "</section>" +
      '<section class="panel-card card" aria-labelledby="mastery-heading">' +
      '<div class="panel-head"><h2 id="mastery-heading">Penguasaan kategori</h2><span>Akurasi</span></div>' +
      '<div class="mastery-list">' + masteryHtml + "</div>" +
      "</section>" +
      "</div>"
    );
  }

  /* ---------- Riwayat tryout & latihan ---------- */

  function renderTryoutHistory(progress) {
    var all = progress.history || [];
    var filters = [
      { key: "all", label: "Semua" },
      { key: "tryout", label: "Tryout" },
      { key: "practice", label: "Latihan" },
    ];
    var list = all.filter(function (item) {
      if (historyFilter === "all") return true;
      return item.mode === historyFilter;
    });
    var latestId = progress.lastResult && progress.lastResult.id;

    var filterHtml = filters
      .map(function (f) {
        var count = f.key === "all" ? all.length : all.filter(function (item) { return item.mode === f.key; }).length;
        return (
          '<button type="button" class="filter-chip" data-history-filter="' + f.key + '" aria-pressed="' +
          (historyFilter === f.key ? "true" : "false") + '">' + f.label + " " + count + "</button>"
        );
      })
      .join("");

    var body;
    if (!list.length) {
      body = UI.emptyState({
        icon: "clipboard",
        title: historyFilter === "all" ? "Belum ada riwayat" : "Belum ada sesi di filter ini",
        message: "Selesaikan tryout atau latihan untuk mengisi riwayat.",
        actionHtml: '<a class="btn btn-primary btn-sm" href="tryout.html">Mulai tryout</a>',
      });
    } else {
      body =
        '<div class="history-list">' +
        list
          .map(function (item) {
            var meta = item.category ? UI.categoryMeta(item.category) : null;
            var iconName = item.mode === "tryout" ? "clipboard" : meta ? meta.icon : "book";
            var badge;
            if (item.mode === "practice") {
              badge = '<span class="badge badge-info">Latihan</span>';
            } else if (item.passed === true) {
              badge = '<span class="badge badge-success">Lulus</span>';
            } else if (item.passed === false) {
              badge = '<span class="badge badge-warn">Belum lulus</span>';
            } else {
              badge = '<span class="badge">Selesai</span>';
            }

            var detail = "";
            if (Array.isArray(item.breakdown) && item.breakdown.length) {
              detail =
                '<details class="history-details"><summary>Rincian skor</summary><div class="history-breakdown">' +
                item.breakdown
                  .map(function (b) {
                    var threshold = b.threshold !== null && b.threshold !== undefined
                      ? '<span class="hb-threshold">/' + b.threshold + "</span>"
                      : "";
                    return (
                      '<div class="hb-row">' +
                      '<span class="hb-label">' + UI.escapeHtml(b.category) + "</span>" +
                      '<div class="hb-track"><div class="hb-fill bar-' + String(b.category).toLowerCase() + '" style="width: ' + Math.max(0, Math.min(100, Number(b.score) || 0)) + '%"></div></div>' +
                      '<strong>' + Math.round(Number(b.score) || 0) + threshold + "</strong>" +
                      "</div>"
                    );
                  })
                  .join("") +
                "</div></details>";
            }

            var stored = Store.getResult(item.id);
            var reviewLink = stored
              ? '<a class="history-link" href="tryout.html?hasil=' + encodeURIComponent(item.id) + '">Pembahasan</a>'
              : item.id === latestId
                ? '<a class="history-link" href="tryout.html?hasil=last">Pembahasan</a>'
                : "";

            return (
              '<article class="history-item history-v2">' +
              '<span class="history-icon">' + UI.icon(iconName) + "</span>" +
              '<div class="history-body">' +
              '<div class="history-title">' + UI.escapeHtml(item.title) + badge + "</div>" +
              '<div class="history-meta">' + UI.formatDateTime(item.date) + " • Benar " + item.correct + "/" + item.total + " • " + UI.formatDuration(item.timeUsedSec) + "</div>" +
              detail +
              "</div>" +
              '<div class="history-side">' +
              '<span class="history-score">' + Math.round(item.score) + "</span>" +
              '<span class="history-score-label">/100</span>' +
              reviewLink +
              "</div>" +
              "</article>"
            );
          })
          .join("") +
        "</div>";
    }

    return (
      '<section class="panel-card card history-panel" aria-labelledby="history-heading">' +
      '<div class="panel-head panel-head-wrap"><h2 id="history-heading">Riwayat tryout</h2>' +
      '<div class="filter-chips">' + filterHtml + "</div></div>" +
      body +
      "</section>"
    );
  }

  /* ---------- Riwayat progres belajar ---------- */

  var EVENT_META = {
    material: { icon: "book", label: "Materi" },
    video: { icon: "video", label: "Video" },
    quiz: { icon: "target", label: "Praktik" },
    tryout: { icon: "clipboard", label: "Tryout" },
    practice: { icon: "play", label: "Latihan" },
  };

  function clockOf(date) {
    try {
      return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(date);
    } catch (error) {
      return "";
    }
  }

  function renderLearningHistory(progress) {
    var log = Array.isArray(progress.activityLog) ? progress.activityLog.slice() : [];
    if (!log.length && Array.isArray(progress.history)) {
      log = progress.history.map(function (item) {
        return {
          id: "ev-legacy-" + item.id,
          type: item.mode === "tryout" ? "tryout" : "practice",
          title: item.title,
          date: item.date,
          href: "tryout.html?hasil=" + encodeURIComponent(item.id),
          detail: "Skor " + Math.round(item.score),
          category: item.category,
        };
      });
    }

    var filters = [
      { key: "all", label: "Semua" },
      { key: "material", label: "Materi" },
      { key: "video", label: "Video" },
      { key: "quiz", label: "Praktik" },
      { key: "session", label: "Latihan" },
    ];

    var list = log.filter(function (item) {
      if (logFilter === "all") return true;
      if (logFilter === "session") return item.type === "tryout" || item.type === "practice";
      return item.type === logFilter;
    });

    var filterHtml = filters
      .map(function (f) {
        var count = f.key === "all"
          ? log.length
          : log.filter(function (item) {
              if (f.key === "session") return item.type === "tryout" || item.type === "practice";
              return item.type === f.key;
            }).length;
        return (
          '<button type="button" class="filter-chip" data-log-filter="' + f.key + '" aria-pressed="' +
          (logFilter === f.key ? "true" : "false") + '">' + f.label + " " + count + "</button>"
        );
      })
      .join("");

    var body;
    if (!list.length) {
      body = UI.emptyState({
        icon: "book",
        title: "Belum ada aktivitas",
        message: "Selesaikan materi, tonton video, atau kerjakan latihan agar riwayat belajarmu tercatat.",
        actionHtml: '<a class="btn btn-primary btn-sm" href="materi.html">Buka materi</a>',
      });
    } else {
      var groups = [];
      var byDay = {};
      list.forEach(function (item) {
        var date = new Date(item.date);
        if (isNaN(date.getTime())) date = new Date();
        var key = Store.todayKey(date);
        if (!byDay[key]) {
          byDay[key] = { key: key, date: date, items: [] };
          groups.push(byDay[key]);
        }
        byDay[key].items.push({ item: item, date: date });
      });

      var todayKey = Store.todayKey(new Date());
      var yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      var yesterdayKey = Store.todayKey(yesterday);

      body =
        '<div class="learn-log">' +
        groups
          .map(function (group) {
            var heading = group.key === todayKey ? "Hari ini" : group.key === yesterdayKey ? "Kemarin" : UI.formatDate(group.date);
            var rows = group.items
              .map(function (entry) {
                var item = entry.item;
                var meta = EVENT_META[item.type] || EVENT_META.practice;
                var tag = item.category ? '<span class="chip cat-' + item.category.toLowerCase() + '">' + UI.escapeHtml(item.category) + "</span>" : "";
                var inner =
                  '<span class="log-icon">' + UI.icon(meta.icon) + "</span>" +
                  '<span class="log-body"><strong>' + UI.escapeHtml(item.title) + "</strong>" +
                  "<span>" + UI.escapeHtml(meta.label) + (item.detail ? " • " + UI.escapeHtml(item.detail) : "") + "</span></span>" +
                  '<span class="log-side">' + tag + '<time>' + clockOf(entry.date) + "</time></span>";
                return item.href
                  ? '<a class="log-item" href="' + UI.escapeHtml(item.href) + '">' + inner + "</a>"
                  : '<div class="log-item">' + inner + "</div>";
              })
              .join("");
            return '<div class="log-group"><h3>' + UI.escapeHtml(heading) + '</h3><div class="log-list">' + rows + "</div></div>";
          })
          .join("") +
        "</div>";
    }

    return (
      '<section class="panel-card card" aria-labelledby="learn-log-heading">' +
      '<div class="panel-head panel-head-wrap"><h2 id="learn-log-heading">Riwayat belajar</h2>' +
      '<div class="filter-chips">' + filterHtml + "</div></div>" +
      body +
      "</section>"
    );
  }

  /* ---------- Gamifikasi ---------- */

  function renderGamification() {
    var g = Store.gamification();
    var title = LEVEL_TITLES[Math.min(g.level - 1, LEVEL_TITLES.length - 1)] || "Siap Ujian";
    var badgesHtml = g.badges
      .map(function (badge) {
        return (
          '<article class="badge-item' + (badge.earned ? " is-earned" : " is-locked") + '">' +
          '<span class="badge-item-icon">' + UI.icon(badge.earned ? badge.icon : "lock") + "</span>" +
          "<div><strong>" + UI.escapeHtml(badge.label) + "</strong>" +
          "<span>" + UI.escapeHtml(badge.desc) + "</span></div>" +
          (badge.earned
            ? '<span class="badge-item-status">' + UI.icon("checkCircle") + "Diraih</span>"
            : '<span class="badge-item-status">Belum</span>') +
          "</article>"
        );
      })
      .join("");

    return (
      '<section class="lms-progress" aria-label="Level, XP, dan lencana">' +
      '<div class="level-card card">' +
      '<div class="level-badge" aria-hidden="true"><span>Level</span><strong>' + g.level + "</strong></div>" +
      '<div class="level-body">' +
      '<div class="level-top">' +
      '<span class="eyebrow">' + UI.escapeHtml(title) + "</span>" +
      '<strong class="level-xp">' + UI.formatNumber(g.xp) + " XP</strong>" +
      "</div>" +
      '<div class="progress"><div class="progress-bar" style="width: ' + g.levelPct + '%"></div></div>' +
      '<p class="level-note">' +
      (g.xpToNext > 0 ? UI.formatNumber(g.xpToNext) + " XP menuju Level " + (g.level + 1) + "." : "Level maksimal tercapai.") +
      "</p>" +
      '<div class="level-stats">' +
      '<span class="level-stat">' + UI.icon("flame") + "<strong>" + g.streak.current + "</strong> hari beruntun</span>" +
      '<span class="level-stat">' + UI.icon("medal") + "Terpanjang <strong>" + g.streak.longest + "</strong> hari</span>" +
      '<span class="level-stat">' + UI.icon("video") + "<strong>" + g.videos + "</strong> video</span>" +
      '<span class="level-stat">' + UI.icon("target") + "<strong>" + g.quizzes + "</strong> praktik</span>" +
      "</div>" +
      "</div>" +
      "</div>" +
      '<details class="badge-details card">' +
      "<summary>" +
      '<span class="badge-summary-title">' + UI.icon("medal") + "Lencana</span>" +
      '<span class="badge-summary-count">' + g.badgeCount + "/" + g.badgeTotal + " diraih" + UI.icon("chevronDown") + "</span>" +
      "</summary>" +
      '<div class="badge-grid">' + badgesHtml + "</div>" +
      "</details>" +
      "</section>"
    );
  }

  function renderDangerZone() {
    return (
      '<details class="danger-details">' +
      "<summary>" + UI.icon("trash") + "Hapus semua progres" + UI.icon("chevronDown") + "</summary>" +
      '<div class="danger-body">' +
      "<p>Riwayat, statistik, dan tanda materi selesai di perangkat ini akan dihapus permanen.</p>" +
      '<button type="button" class="btn btn-danger btn-sm" data-action="reset-progress">' + UI.icon("trash") + "<span>Hapus progres</span></button>" +
      "</div></details>"
    );
  }

  function resetProgress() {
    UI.confirmDialog({
      title: "Hapus semua progres?",
      message: "Riwayat tryout, riwayat belajar, dan statistik akan dihapus permanen dari perangkat ini.",
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    }).then(function (ok) {
      if (!ok) return;
      Store.resetProgress();
      historyFilter = "all";
      logFilter = "all";
      render();
      UI.toast("Semua progres belajar telah dihapus.", "info");
      window.scrollTo(0, 0);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
