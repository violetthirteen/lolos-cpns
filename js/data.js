/*
 * Lapisan data. Saat ini membaca JSON statis di folder data/.
 * Jika APP_CONFIG.apiBase diisi, lapisan ini memanggil endpoint PHP
 * (materi.php, soal.php, tryout.php) dengan bentuk respons yang sama.
 */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG;
  var cache = {};

  function url(name) {
    if (CFG.apiBase) {
      return CFG.apiBase.replace(/\/+$/, "") + "/" + name + ".php";
    }
    return "data/" + name + ".json";
  }

  function load(name) {
    if (!cache[name]) {
      cache[name] = fetch(url(name), {
        headers: { Accept: "application/json" },
      })
        .then(function (response) {
          if (!response.ok) throw new Error("Gagal memuat " + name + " (" + response.status + ")");
          return response.json();
        })
        .catch(function (error) {
          delete cache[name];
          throw error;
        });
    }
    return cache[name];
  }

  function getAll() {
    var video = load("video").catch(function () {
      return [];
    });
    return Promise.all([load("materi"), load("soal"), load("tryout"), video]).then(function (results) {
      return { materi: results[0], soal: results[1], tryout: results[2], video: results[3] };
    });
  }

  function clearCache() {
    cache = {};
  }

  window.Data = {
    load: load,
    getAll: getAll,
    clearCache: clearCache,
    url: url,
  };
})();
