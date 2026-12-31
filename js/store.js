/*
 * Penyimpanan lokal (localStorage) untuk progres belajar.
 * Semua data tetap berada di perangkat pengguna; tidak ada akun atau server.
 */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var KEY = window.Auth ? window.Auth.storageKey(CFG.storageKey) : CFG.storageKey;
  var CATEGORIES = ["TWK", "TIU", "TKP"];
  var MAX_HISTORY = 100;
  var XP_PER_LEVEL_UNIT = 120;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function toCount(value) {
    var n = Number(value);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function defaults() {
    return {
      version: 1,
      settings: { theme: CFG.defaultTheme === "light" ? "light" : "dark" },
      progress: {
        answered: 0,
        correct: 0,
        byCategory: {
          TWK: { answered: 0, correct: 0 },
          TIU: { answered: 0, correct: 0 },
          TKP: { answered: 0, correct: 0 },
        },
        materials: {},
        videos: {},
        quizzes: {},
        days: [],
        activity: {},
        history: [],
        activityLog: [],
        results: [],
        active: null,
        lastResult: null,
      },
    };
  }

  function normalizeActive(raw) {
    if (!isObject(raw)) return null;
    if (typeof raw.id !== "string" || typeof raw.tryoutId !== "string") return null;
    if (!Array.isArray(raw.questionIds) || raw.questionIds.length === 0) return null;
    if (!Number.isFinite(raw.startedAt) || !Number.isFinite(raw.deadlineAt)) return null;

    var answers = {};
    if (isObject(raw.answers)) {
      Object.keys(raw.answers).forEach(function (key) {
        var value = Number(raw.answers[key]);
        if (Number.isInteger(value) && value >= 0 && value <= 9) answers[key] = value;
      });
    }

    var flagged = Array.isArray(raw.flagged)
      ? raw.flagged.filter(function (id, index, arr) {
          return typeof id === "string" && arr.indexOf(id) === index;
        })
      : [];

    var current = toCount(raw.current);
    if (current > raw.questionIds.length - 1) current = raw.questionIds.length - 1;

    return {
      id: raw.id,
      tryoutId: raw.tryoutId,
      title: typeof raw.title === "string" ? raw.title : "Latihan",
      mode: raw.mode === "practice" ? "practice" : "tryout",
      category: typeof raw.category === "string" ? raw.category : null,
      startedAt: raw.startedAt,
      deadlineAt: raw.deadlineAt,
      durationSec: toCount(raw.durationSec),
      questionIds: raw.questionIds.map(String),
      answers: answers,
      flagged: flagged,
      current: current,
    };
  }

  function normalizeEvent(raw) {
    if (!isObject(raw)) return null;
    var type = ["material", "video", "quiz", "tryout", "practice"].indexOf(raw.type) !== -1 ? raw.type : "practice";
    if (typeof raw.title !== "string" || !raw.title) return null;
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : "ev-" + Math.random().toString(36).slice(2, 9),
      type: type,
      title: raw.title,
      date: typeof raw.date === "string" ? raw.date : new Date().toISOString(),
      href: typeof raw.href === "string" ? raw.href : null,
      detail: typeof raw.detail === "string" ? raw.detail : "",
      score: Number.isFinite(Number(raw.score)) ? Number(raw.score) : null,
      category: typeof raw.category === "string" ? raw.category : null,
    };
  }

  function normalizeFullResult(raw) {
    if (!isObject(raw) || typeof raw.id !== "string" || !Array.isArray(raw.questionIds)) return null;
    return clone(raw);
  }

  function normalizeHistoryItem(raw) {
    if (!isObject(raw)) return null;
    if (typeof raw.id !== "string" || typeof raw.tryoutId !== "string") return null;
    return {
      id: raw.id,
      tryoutId: raw.tryoutId,
      title: typeof raw.title === "string" ? raw.title : "Latihan",
      mode: raw.mode === "practice" ? "practice" : "tryout",
      category: typeof raw.category === "string" ? raw.category : null,
      date: typeof raw.date === "string" ? raw.date : new Date().toISOString(),
      correct: toCount(raw.correct),
      total: toCount(raw.total),
      score: Number.isFinite(Number(raw.score)) ? Number(raw.score) : 0,
      passed: typeof raw.passed === "boolean" ? raw.passed : null,
      timeUsedSec: toCount(raw.timeUsedSec),
      autoSubmitted: Boolean(raw.autoSubmitted),
      breakdown: Array.isArray(raw.breakdown)
        ? raw.breakdown.map(function (b) {
            return {
              category: String(b.category || ""),
              correct: toCount(b.correct),
              total: toCount(b.total),
              points: Number.isFinite(Number(b.points)) ? Number(b.points) : null,
              maxPoints: Number.isFinite(Number(b.maxPoints)) ? Number(b.maxPoints) : null,
              score: Number.isFinite(Number(b.score)) ? Number(b.score) : 0,
              threshold: Number.isFinite(Number(b.threshold)) ? Number(b.threshold) : null,
              passed: typeof b.passed === "boolean" ? b.passed : null,
            };
          })
        : [],
    };
  }

  function normalize(raw) {
    var base = defaults();
    if (!isObject(raw)) return base;

    if (isObject(raw.settings) && (raw.settings.theme === "light" || raw.settings.theme === "dark")) {
      base.settings.theme = raw.settings.theme;
    }

    var p = isObject(raw.progress) ? raw.progress : {};
    var out = base.progress;

    out.answered = toCount(p.answered);
    out.correct = Math.min(toCount(p.correct), out.answered);

    if (isObject(p.byCategory)) {
      CATEGORIES.forEach(function (cat) {
        var entry = isObject(p.byCategory[cat]) ? p.byCategory[cat] : {};
        out.byCategory[cat].answered = toCount(entry.answered);
        out.byCategory[cat].correct = Math.min(toCount(entry.correct), out.byCategory[cat].answered);
      });
    }

    if (isObject(p.materials)) {
      Object.keys(p.materials).forEach(function (id) {
        if (id && isObject(p.materials[id])) {
          out.materials[id] = {
            completedAt:
              typeof p.materials[id].completedAt === "string"
                ? p.materials[id].completedAt
                : new Date().toISOString(),
          };
        }
      });
    }

    if (isObject(p.videos)) {
      Object.keys(p.videos).forEach(function (id) {
        if (id && isObject(p.videos[id])) {
          out.videos[id] = {
            watchedAt:
              typeof p.videos[id].watchedAt === "string"
                ? p.videos[id].watchedAt
                : new Date().toISOString(),
          };
        }
      });
    }

    if (isObject(p.quizzes)) {
      Object.keys(p.quizzes).forEach(function (id) {
        if (id && isObject(p.quizzes[id])) {
          var quiz = p.quizzes[id];
          out.quizzes[id] = {
            correct: toCount(quiz.correct),
            total: toCount(quiz.total),
            completedAt:
              typeof quiz.completedAt === "string" ? quiz.completedAt : new Date().toISOString(),
          };
        }
      });
    }

    if (Array.isArray(p.days)) {
      p.days.forEach(function (day) {
        if (typeof day === "string" && out.days.indexOf(day) === -1) out.days.push(day);
      });
      out.days = out.days.slice(-400);
    }

    if (isObject(p.activity)) {
      Object.keys(p.activity).forEach(function (key) {
        if (isObject(p.activity[key])) {
          var a = p.activity[key];
          out.activity[key] = {
            answered: toCount(a.answered),
            correct: Math.min(toCount(a.correct), toCount(a.answered)),
            attempts: toCount(a.attempts),
          };
        }
      });
    }

    if (Array.isArray(p.history)) {
      out.history = p.history
        .map(normalizeHistoryItem)
        .filter(Boolean)
        .slice(0, MAX_HISTORY);
    }

    if (Array.isArray(p.activityLog)) {
      out.activityLog = p.activityLog.map(normalizeEvent).filter(Boolean).slice(0, 200);
    }

    if (Array.isArray(p.results)) {
      out.results = p.results.map(normalizeFullResult).filter(Boolean).slice(0, 30);
    }

    out.active = normalizeActive(p.active);

    if (isObject(p.lastResult) && typeof p.lastResult.id === "string" && Array.isArray(p.lastResult.questionIds)) {
      out.lastResult = p.lastResult;
    }

    return base;
  }

  function todayKey(date) {
    var d = date || new Date();
    var month = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + month + "-" + day;
  }

  function read() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return defaults();
      return normalize(JSON.parse(raw));
    } catch (error) {
      return defaults();
    }
  }

  var state = read();

  function persist() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  function pushEvent(progress, event) {
    var item = normalizeEvent(event);
    if (!item) return;
    if (!Array.isArray(progress.activityLog)) progress.activityLog = [];
    progress.activityLog.unshift(item);
    if (progress.activityLog.length > 200) progress.activityLog.length = 200;
  }

  function addDay(progress, date) {
    var key = todayKey(date);
    if (progress.days.indexOf(key) === -1) progress.days.push(key);
  }

  function setTheme(theme) {
    state.settings.theme = theme === "light" ? "light" : "dark";
    persist();
    return state.settings.theme;
  }

  function getTheme() {
    return state.settings.theme;
  }

  function setMaterialCompleted(materialId, completed, meta) {
    var progress = state.progress;
    var info = meta || {};
    if (completed) {
      var wasDone = Boolean(progress.materials[materialId]);
      progress.materials[materialId] = { completedAt: new Date().toISOString() };
      addDay(progress);
      if (!wasDone) {
        pushEvent(progress, {
          id: "ev-mat-" + materialId + "-" + Date.now(),
          type: "material",
          title: info.title || materialId,
          category: info.category || null,
          href: "materi.html?slug=" + encodeURIComponent(materialId),
          detail: "Materi selesai",
        });
      }
    } else {
      delete progress.materials[materialId];
    }
    persist();
    return Boolean(completed);
  }

  function isMaterialCompleted(materialId) {
    return Boolean(state.progress.materials[materialId]);
  }

  function setVideoWatched(videoId, watched, meta) {
    var progress = state.progress;
    if (!videoId) return false;
    var info = meta || {};
    if (watched) {
      var wasWatched = Boolean(progress.videos[videoId]);
      progress.videos[videoId] = { watchedAt: new Date().toISOString() };
      addDay(progress);
      if (!wasWatched) {
        pushEvent(progress, {
          id: "ev-vid-" + videoId + "-" + Date.now(),
          type: "video",
          title: info.title || videoId,
          category: info.category || null,
          href: "video.html?v=" + encodeURIComponent(videoId),
          detail: "Video ditonton",
        });
      }
    } else {
      delete progress.videos[videoId];
    }
    persist();
    return Boolean(watched);
  }

  function isVideoWatched(videoId) {
    return Boolean(state.progress.videos[videoId]);
  }

  function setMaterialQuiz(materialId, result, meta) {
    var progress = state.progress;
    if (!materialId) return null;
    var info = meta || {};
    var entry = {
      correct: toCount(result && result.correct),
      total: toCount(result && result.total),
      completedAt: new Date().toISOString(),
    };
    progress.quizzes[materialId] = entry;
    addDay(progress);
    pushEvent(progress, {
      id: "ev-quiz-" + materialId + "-" + Date.now(),
      type: "quiz",
      title: info.title || materialId,
      category: info.category || null,
      href: "materi.html?slug=" + encodeURIComponent(materialId),
      detail: "Praktik " + entry.correct + "/" + entry.total + " benar",
      score: entry.total ? Math.round((entry.correct / entry.total) * 100) : null,
    });
    persist();
    return entry;
  }

  function getMaterialQuiz(materialId) {
    return state.progress.quizzes[materialId] || null;
  }

  /* ---------- Gamifikasi (diturunkan dari progres, tidak disimpan terpisah) ---------- */

  function dayNumber(key) {
    var parts = String(key).split("-").map(Number);
    if (parts.length !== 3) return NaN;
    return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  }

  function computeStreak(days) {
    var sorted = (days || [])
      .map(function (d) { return { key: d, n: dayNumber(d) }; })
      .filter(function (d) { return Number.isFinite(d.n); })
      .sort(function (a, b) { return a.n - b.n; });
    if (!sorted.length) return { current: 0, longest: 0 };

    var longest = 1;
    var run = 1;
    for (var i = 1; i < sorted.length; i++) {
      if (sorted[i].n === sorted[i - 1].n + 1) {
        run += 1;
      } else if (sorted[i].n !== sorted[i - 1].n) {
        run = 1;
      }
      if (run > longest) longest = run;
    }

    var byNumber = {};
    sorted.forEach(function (d) { byNumber[d.n] = true; });
    var now = new Date();
    var todayN = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    var cursor = byNumber[todayN] ? todayN : byNumber[todayN - 1] ? todayN - 1 : null;
    var current = 0;
    while (cursor !== null && byNumber[cursor]) {
      current += 1;
      cursor -= 1;
    }
    return { current: current, longest: longest };
  }

  var BADGES = [
    { id: "first-step", label: "Langkah Pertama", desc: "Selesaikan aktivitas belajar pertamamu.", icon: "sparkles", check: function (g) { return g.xp > 0; } },
    { id: "first-material", label: "Pembaca Materi", desc: "Tandai 1 materi selesai dipelajari.", icon: "book", check: function (g) { return g.materials >= 1; } },
    { id: "five-materials", label: "Rajin Membaca", desc: "Selesaikan 5 materi.", icon: "layers", check: function (g) { return g.materials >= 5; } },
    { id: "first-video", label: "Belajar Visual", desc: "Tonton 1 video pembelajaran singkat.", icon: "video", check: function (g) { return g.videos >= 1; } },
    { id: "five-videos", label: "Maraton Video", desc: "Tonton 5 video pembelajaran.", icon: "film", check: function (g) { return g.videos >= 5; } },
    { id: "quiz-master", label: "Praktik Langsung", desc: "Selesaikan latihan praktik di dalam materi.", icon: "target", check: function (g) { return g.quizzes >= 1; } },
    { id: "first-practice", label: "Latihan Pertama", desc: "Selesaikan 1 sesi latihan atau tryout.", icon: "checkCircle", check: function (g) { return g.attempts >= 1; } },
    { id: "tryout-full", label: "Simulasi Penuh", desc: "Kerjakan Tryout SKD Lengkap 100 soal.", icon: "clipboard", check: function (g) { return g.fullTryout >= 1; } },
    { id: "score-80", label: "Skor 80+", desc: "Dapatkan skor 80 atau lebih di satu sesi tryout.", icon: "medal", check: function (g) { return g.bestTryout >= 80; } },
    { id: "passed", label: "Lulus Simulasi", desc: "Penuhi ambang batas TWK, TIU, dan TKP dalam satu tryout.", icon: "shield", check: function (g) { return g.passed >= 1; } },
    { id: "streak-3", label: "Konsisten 3 Hari", desc: "Belajar 3 hari berturut-turut.", icon: "flame", check: function (g) { return g.streak.longest >= 3; } },
    { id: "accurate", label: "Teliti", desc: "Akurasi 80% setelah mengerjakan minimal 20 soal.", icon: "target", check: function (g) { return g.answered >= 20 && g.accuracy >= 80; } },
  ];

  function gamification() {
    var p = state.progress;
    var history = p.history || [];
    var materials = Object.keys(p.materials || {}).length;
    var videos = Object.keys(p.videos || {}).length;
    var quizzes = Object.keys(p.quizzes || {}).length;
    var attempts = history.length;
    var passed = history.filter(function (h) { return h.passed === true; }).length;
    var tryouts = history.filter(function (h) { return h.mode === "tryout"; });
    var bestTryout = tryouts.length
      ? Math.max.apply(null, tryouts.map(function (h) { return Number(h.score) || 0; }))
      : 0;
    var fullTryout = history.filter(function (h) { return h.tryoutId === "tryout-lengkap"; }).length;
    var accuracy = p.answered ? Math.round((p.correct / p.answered) * 100) : 0;

    var xp =
      p.answered * 10 +
      p.correct * 4 +
      materials * 25 +
      videos * 15 +
      quizzes * 20 +
      attempts * 20 +
      passed * 50;

    var level = 1 + Math.floor(Math.sqrt(xp / XP_PER_LEVEL_UNIT));
    var currentFloor = XP_PER_LEVEL_UNIT * (level - 1) * (level - 1);
    var nextAt = XP_PER_LEVEL_UNIT * level * level;
    var span = Math.max(1, nextAt - currentFloor);
    var levelPct = Math.max(0, Math.min(100, Math.round(((xp - currentFloor) / span) * 100)));

    var base = {
      xp: xp,
      level: level,
      levelPct: levelPct,
      xpToNext: Math.max(0, nextAt - xp),
      nextAt: nextAt,
      materials: materials,
      videos: videos,
      quizzes: quizzes,
      attempts: attempts,
      passed: passed,
      fullTryout: fullTryout,
      answered: p.answered,
      correct: p.correct,
      accuracy: accuracy,
      bestTryout: Math.round(bestTryout),
      streak: computeStreak(p.days),
    };

    var badges = BADGES.map(function (badge) {
      return {
        id: badge.id,
        label: badge.label,
        desc: badge.desc,
        icon: badge.icon,
        earned: Boolean(badge.check(base)),
      };
    });

    base.badges = badges;
    base.badgeCount = badges.filter(function (b) { return b.earned; }).length;
    base.badgeTotal = badges.length;
    return base;
  }

  /* ---------- Kesiapan menghadapi SKD (diturunkan dari skor & progres) ---------- */

  var THRESHOLDS = { TWK: 65, TIU: 80, TKP: 74 };
  var READINESS_LABELS = ["Belum diukur", "Mulai bangun", "Berkembang", "Hampir siap", "Siap tempur"];
  var READINESS_MESSAGES = [
    "Kerjakan latihan pertamamu untuk mulai mengukur kesiapan.",
    "Fondasi mulai terbentuk. Perbanyak latihan dan selesaikan materi inti.",
    "Skormu mulai naik. Fokus ke kategori dengan skor terendah.",
    "Sudah dekat dengan ambang batas. Jaga ritme dan uji lewat tryout lengkap.",
    "Semua ambang batas terpenuhi di tryout lengkap. Pertahankan konsistensi.",
  ];

  function readiness(totals) {
    var CATS = ["TWK", "TIU", "TKP"];
    var p = state.progress;
    var info = totals || {};
    var history = p.history || [];
    var todayN = dayNumber(todayKey(new Date()));

    var categories = CATS.map(function (code) {
      var recent = [];
      for (var i = 0; i < history.length && recent.length < 6; i++) {
        var h = history[i];
        if (!Array.isArray(h.breakdown)) continue;
        for (var j = 0; j < h.breakdown.length; j++) {
          var b = h.breakdown[j];
          if (b.category === code && toCount(b.total) > 0 && Number.isFinite(Number(b.score))) {
            recent.push({ score: Number(b.score), mode: h.mode, full: h.tryoutId === "tryout-lengkap" });
            break;
          }
        }
      }

      var score = 0;
      var source = "none";
      if (recent.length) {
        var weightSum = 0;
        var valueSum = 0;
        recent.forEach(function (item, index) {
          var weight = 1 / (index + 1);
          weightSum += weight;
          valueSum += weight * item.score;
        });
        score = weightSum ? Math.round((valueSum / weightSum) * 10) / 10 : 0;
        source = "latihan";
      } else {
        var entry = p.byCategory[code];
        if (entry && entry.answered) {
          score = Math.round((entry.correct / entry.answered) * 1000) / 10;
          source = "akurasi";
        }
      }

      var threshold = THRESHOLDS[code];
      return {
        code: code,
        score: score,
        displayScore: Math.round(score),
        threshold: threshold,
        passed: score >= threshold,
        gap: Math.max(0, Math.round((threshold - score) * 10) / 10),
        source: source,
        sessions: recent.length,
      };
    });

    var categoryMap = {};
    categories.forEach(function (item) { categoryMap[item.code] = item; });

    var materialsDone = Object.keys(p.materials || {}).length;
    var videosWatched = Object.keys(p.videos || {}).length;
    var quizzes = Object.keys(p.quizzes || {}).length;
    var materialsTotal = toCount(info.materials);
    var videosTotal = toCount(info.videos);

    var materialPct = materialsTotal ? Math.min(100, Math.round((materialsDone / materialsTotal) * 100)) : 0;
    var videoPct = videosTotal ? Math.min(100, Math.round((videosWatched / videosTotal) * 100)) : 0;
    var quizPct = Math.min(100, quizzes * 20);
    var practiceSessions = history.filter(function (h) { return h.mode === "practice"; }).length;
    var practicePct = Math.min(100, practiceSessions * 20);
    var coverage = Math.round(materialPct * 0.5 + videoPct * 0.2 + quizPct * 0.15 + practicePct * 0.15);

    var activeDays14 = 0;
    (p.days || []).forEach(function (day) {
      var n = dayNumber(day);
      if (Number.isFinite(n) && todayN - n >= 0 && todayN - n < 14) activeDays14 += 1;
    });
    var streak = computeStreak(p.days);
    var consistency = Math.min(100, Math.round((activeDays14 / 7) * 80 + (Math.min(streak.current, 7) / 7) * 20));

    var categoryFactor = 0;
    categories.forEach(function (item) {
      categoryFactor += Math.min(100, item.threshold ? (item.score / item.threshold) * 100 : 0);
    });
    categoryFactor = categoryFactor / categories.length;

    var index = Math.max(0, Math.min(100, Math.round(categoryFactor * 0.6 + coverage * 0.2 + consistency * 0.2)));
    var thresholdsMet = categories.filter(function (item) { return item.passed; }).length;

    var fullResults = history.filter(function (h) { return h.mode === "tryout" && h.tryoutId === "tryout-lengkap"; });
    var examBest = fullResults.length
      ? Math.round(Math.max.apply(null, fullResults.map(function (h) { return Number(h.score) || 0; })))
      : 0;
    var examPassed = fullResults.some(function (h) { return h.passed === true; });

    var hasData = history.length > 0 || p.answered > 0 || materialsDone > 0 || videosWatched > 0 || quizzes > 0;
    var ready = hasData && index >= 75 && thresholdsMet === 3 && fullResults.length > 0 && examPassed;
    var level = !hasData ? 0 : ready ? 4 : index >= 60 ? 3 : index >= 35 ? 2 : 1;

    var recommendation;
    if (!hasData) {
      recommendation = {
        icon: "book",
        label: "Mulai dari materi inti",
        href: "materi.html",
        reason: "Kenali konsep dasar, lalu kerjakan latihan singkat.",
      };
    } else if (materialsTotal && materialPct < 50) {
      recommendation = {
        icon: "book",
        label: "Selesaikan materi inti",
        href: "materi.html",
        reason: "Materi selesai " + materialsDone + "/" + materialsTotal + ". Cakupan konsep masih bisa ditingkatkan.",
      };
    } else if (thresholdsMet < 3) {
      var weakest = categories
        .filter(function (item) { return !item.passed; })
        .sort(function (a, b) {
          return b.gap / b.threshold - a.gap / a.threshold;
        })[0];
      var catMeta = window.UI ? window.UI.categoryMeta(weakest.code) : null;
      recommendation = {
        icon: catMeta ? catMeta.icon : "target",
        label: "Latihan " + weakest.code,
        href: "tryout.html?mode=latihan&kategori=" + weakest.code,
        reason: "Estimasi skor " + weakest.displayScore + ", masih kurang " + Math.ceil(weakest.gap) + " poin dari ambang " + weakest.threshold + ".",
      };
    } else if (!fullResults.length) {
      recommendation = {
        icon: "clipboard",
        label: "Ambil Tryout SKD Lengkap",
        href: "tryout.html?tryout=tryout-lengkap",
        reason: "Estimasi skormu sudah melewati ambang. Uji dalam simulasi penuh 100 soal.",
      };
    } else if (!ready) {
      recommendation = {
        icon: "target",
        label: "Perkuat topik terlemah",
        href: "tryout.html?tryout=mini-skd",
        reason: examPassed
          ? "Konsistensi dan cakupan materi perlu dinaikkan agar indeks mencapai 75."
          : "Ulangi Tryout Lengkap sampai ketiga kategori melewati ambang batas sekaligus.",
      };
    } else {
      recommendation = {
        icon: "shield",
        label: "Pertahankan ritme",
        href: "tryout.html?tryout=tryout-lengkap",
        reason: "Skor dan ambang batas sudah aman. Ulangi simulasi agar konsisten.",
      };
    }

    return {
      index: index,
      level: level,
      status: READINESS_LABELS[level],
      message: READINESS_MESSAGES[level],
      ready: ready,
      hasData: hasData,
      thresholdsMet: thresholdsMet,
      categories: categories,
      categoryMap: categoryMap,
      examBest: examBest,
      examCount: fullResults.length,
      examPassed: examPassed,
      coverage: coverage,
      materialPct: materialPct,
      videoPct: videoPct,
      materialsDone: materialsDone,
      materialsTotal: materialsTotal,
      videosWatched: videosWatched,
      videosTotal: videosTotal,
      quizzes: quizzes,
      activeDays14: activeDays14,
      streak: streak,
      consistency: consistency,
      answered: p.answered,
      accuracy: p.answered ? Math.round((p.correct / p.answered) * 100) : 0,
      recommendation: recommendation,
    };
  }

  function getResult(id) {
    if (!id) return null;
    var p = state.progress;
    if (p.lastResult && p.lastResult.id === id) return p.lastResult;
    var results = p.results || [];
    for (var i = 0; i < results.length; i++) {
      if (results[i].id === id) return results[i];
    }
    return null;
  }

  function setActive(session) {
    state.progress.active = session ? normalizeActive(session) : null;
    persist();
  }

  function getActive() {
    return state.progress.active;
  }

  function recordAttempt(result) {
    var progress = state.progress;
    var breakdown = Array.isArray(result.breakdown) ? result.breakdown : [];
    var total = toCount(result.total);
    var correct = Math.min(toCount(result.correct), total);
    var date = new Date();

    progress.answered += total;
    progress.correct += correct;

    breakdown.forEach(function (item) {
      if (!progress.byCategory[item.category]) return;
      progress.byCategory[item.category].answered += toCount(item.total);
      progress.byCategory[item.category].correct += Math.min(toCount(item.correct), toCount(item.total));
    });

    addDay(progress, date);

    var dayKey = todayKey(date);
    var act = progress.activity[dayKey] || { answered: 0, correct: 0, attempts: 0 };
    act.answered += total;
    act.correct += correct;
    act.attempts += 1;
    progress.activity[dayKey] = act;

    var summary = normalizeHistoryItem({
      id: result.id,
      tryoutId: result.tryoutId,
      title: result.title,
      mode: result.mode,
      category: result.category,
      date: result.submittedAt || date.toISOString(),
      correct: correct,
      total: total,
      score: result.score,
      passed: result.passed,
      timeUsedSec: result.timeUsedSec,
      autoSubmitted: result.autoSubmitted,
      breakdown: breakdown,
    });

    if (summary) {
      progress.history.unshift(summary);
      if (progress.history.length > MAX_HISTORY) progress.history.length = MAX_HISTORY;
      pushEvent(progress, {
        id: "ev-res-" + result.id,
        type: result.mode === "tryout" ? "tryout" : "practice",
        title: result.title,
        category: result.category || null,
        date: summary.date,
        href: "tryout.html?hasil=" + encodeURIComponent(result.id),
        detail:
          (result.mode === "tryout" ? "Skor " : "Latihan ") +
          Math.round(Number(result.score) || 0) +
          (result.mode === "practice" ? " • " + correct + "/" + total + " benar" : ""),
        score: Number(result.score) || 0,
      });
    }

    var fullResult = normalizeFullResult(result);
    if (fullResult) {
      progress.results = (progress.results || []).filter(function (item) {
        return item.id !== fullResult.id;
      });
      progress.results.unshift(fullResult);
      if (progress.results.length > 30) progress.results.length = 30;
    }

    progress.lastResult = result;
    progress.active = null;
    persist();
    return summary;
  }

  function resetProgress() {
    var theme = getTheme();
    state = defaults();
    state.settings.theme = theme;
    persist();
  }

  window.Store = {
    KEY: KEY,
    CATEGORIES: CATEGORIES,
    get: function () {
      return state;
    },
    getTheme: getTheme,
    setTheme: setTheme,
    setActive: setActive,
    getActive: getActive,
    setMaterialCompleted: setMaterialCompleted,
    isMaterialCompleted: isMaterialCompleted,
    setVideoWatched: setVideoWatched,
    isVideoWatched: isVideoWatched,
    setMaterialQuiz: setMaterialQuiz,
    getMaterialQuiz: getMaterialQuiz,
    recordAttempt: recordAttempt,
    getResult: getResult,
    readiness: readiness,
    resetProgress: resetProgress,
    gamification: gamification,
    todayKey: todayKey,
    clone: clone,
  };
})();
