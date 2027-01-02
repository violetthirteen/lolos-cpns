/*
 * Konfigurasi global Lolos CPNS.
 * Ubah nilai di sini untuk menyesuaikan brand, penyimpanan, atau backend.
 */
(function () {
  var existing = window.APP_CONFIG || {};

  window.APP_CONFIG = Object.assign(
    {
      brandName: "Lolos CPNS",
      brandTagline: "Belajar SKD lebih terarah",
      storageKey: "lolos-cpns:v1",
      defaultTheme: "light",

      /*
       * Kosongkan untuk memakai file statis di folder data/.
       * Isi dengan URL folder API PHP (tanpa garis miring di akhir),
       * misalnya "https://contoh.go.id/api", untuk mengambil
       * materi.php, soal.php, dan tryout.php dengan format JSON yang sama.
       */
      apiBase: "",
    },
    existing
  );
})();
