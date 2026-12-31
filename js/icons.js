/*
 * Ikon SVG kustom bergaya garis lembut (stroke 1.8) dengan aksen gradien
 * cyan–mint–lime, selaras dengan bahasa visual SYLA.
 */
(function () {
  var ATTRS =
    'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true" focusable="false"';

  var BRAND_DEFS =
    '<defs><linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#82AAFF"/><stop offset=".55" stop-color="#6FD6C0"/>' +
    '<stop offset="1" stop-color="#E6BC6A"/></linearGradient></defs>';

  var ICONS = {
    logo:
      BRAND_DEFS +
      '<path d="M4 6.2c2.8-.9 5.5-.4 8 1.3 2.5-1.7 5.2-2.2 8-1.3v12.2c-2.8-.8-5.5-.3-8 1.4-2.5-1.7-5.2-2.2-8-1.4V6.2Z" stroke="url(#brandGrad)" stroke-width="1.8"/>' +
      '<path d="m8 12.4 2.6 2.6 5.6-5.8" stroke="url(#brandGrad)" stroke-width="2"/>' +
      '<path d="M18.7 3.2 19.3 5l1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6.6-1.8Z" fill="#E6BC6A" stroke="none"/>',

    home:
      '<path d="M3.5 10.8 12 3.8l8.5 7"/><path d="M5.7 9.5v9.2a1.3 1.3 0 0 0 1.3 1.3h3.2v-5.6h3.6V20H17a1.3 1.3 0 0 0 1.3-1.3V9.5"/>',

    book:
      '<path d="M4 5.2c2.7-.9 5.3-.5 8 1.1 2.7-1.6 5.3-2 8-1.1v13c-2.7-.9-5.3-.5-8 1.1-2.7-1.6-5.3-2-8-1.1v-13Z"/><path d="M12 6.3v13"/>',

    clipboard:
      '<rect x="5" y="4.5" width="14" height="16.5" rx="2.6"/><path d="M9 4.5v-.9a1.1 1.1 0 0 1 1.1-1.1h3.8A1.1 1.1 0 0 1 15 3.6v.9"/><path d="m8.6 12.4 2.2 2.2 4.6-4.7"/>',

    chart:
      '<path d="M4 4v16h16"/><path d="M8 16v-4"/><path d="M12 16V8"/><path d="M16 16v-6"/>',

    moon: '<path d="M20.2 14.2A8.6 8.6 0 0 1 9.8 3.8 8.7 8.7 0 1 0 20.2 14.2Z"/>',

    sun:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.2M12 19v2.2M4.5 4.5l1.6 1.6M17.9 17.9l1.6 1.6M2.8 12H5M19 12h2.2M4.5 19.5l1.6-1.6M17.9 6.1l1.6-1.6"/>',

    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',

    arrowRight: '<path d="M4.5 12h15"/><path d="m13.5 6 6 6-6 6"/>',

    arrowLeft: '<path d="M19.5 12h-15"/><path d="m10.5 6-6 6 6 6"/>',

    chevronRight: '<path d="m9 5 7 7-7 7"/>',

    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',

    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',

    checkCircle: '<circle cx="12" cy="12" r="8.7"/><path d="m8 12.3 2.7 2.7 5.4-5.7"/>',

    x: '<path d="M6 6l12 12M18 6 6 18"/>',

    flag:
      '<path d="M5.5 21V4"/><path d="M5.5 5c4-2.2 7 2.2 13 0v8.5c-6 2.2-9-2.2-13 0"/>',

    lightbulb:
      '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M8.2 14.6a6 6 0 1 1 7.6 0c-.6.5-.8 1-1 1.9h-5.6c-.2-.9-.4-1.4-1-1.9Z"/>',

    target:
      '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',

    sparkles:
      '<path d="m11 3 1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7L11 3Z"/><path d="m18.5 14 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',

    play: '<path d="M8 5.3v13.4L19 12 8 5.3Z"/>',

    refresh:
      '<path d="M20 11a8 8 0 0 0-14.5-4"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4"/><path d="M20 20v-4h-4"/>',

    trash:
      '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="m6.5 7 .8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7"/><path d="M10 11v5M14 11v5"/>',

    shield:
      '<path d="M12 3 5 5.8v5.3c0 4.3 2.8 7.8 7 9.9 4.2-2.1 7-5.6 7-9.9V5.8L12 3Z"/><path d="m9 12 2.2 2.2 4-4.2"/>',

    users:
      '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5"/><path d="M16 5.4a3 3 0 0 1 0 5.6"/><path d="M17.2 14.7c2 .5 3.1 2 3.3 4.8"/>',

    scale:
      '<path d="M12 6v15"/><path d="M7.5 21h9"/><path d="M5 7h14"/><path d="M5 7 2.5 13a3 3 0 0 0 5.6 0L5 7Z"/><path d="m19 7-2.5 6a3 3 0 0 0 5.6 0L19 7Z"/><circle cx="12" cy="4.8" r="1.4"/>',

    logic:
      '<path d="M9.2 3.5a3 3 0 0 0-3 3c0 .4.1.8.2 1.1a3.1 3.1 0 0 0-1.7 3c0 1 .5 1.9 1.2 2.4a3 3 0 0 0 3.3 3.5h.8V3.5H9.2Z"/><path d="M14.8 3.5a3 3 0 0 1 3 3c0 .4-.1.8-.2 1.1a3.1 3.1 0 0 1 1.7 3c0 1-.5 1.9-1.2 2.4a3 3 0 0 1-3.3 3.5h-.8V3.5h.8Z"/><path d="M12 3.5v17"/><path d="M9 20.5h6"/>',

    layers:
      '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',

    alert:
      '<path d="M12 3.8 2.8 19.5h18.4L12 3.8Z"/><path d="M12 9.5v4.3"/><circle cx="12" cy="16.6" r=".7" fill="currentColor" stroke="none"/>',

    info: '<circle cx="12" cy="12" r="8.7"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor" stroke="none"/>',

    list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11"/><circle cx="4.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r=".8" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r=".8" fill="currentColor" stroke="none"/>',

    download:
      '<path d="M12 3.5v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/>',

    timer:
      '<circle cx="12" cy="13.2" r="7.8"/><path d="M12 9.2v4l2.6 1.6"/><path d="M9.5 2.8h5"/><path d="M12 2.8v2.6"/>',

    lock:
      '<rect x="5" y="10.3" width="14" height="10.2" rx="2.4"/><path d="M8.3 10.3V7.8a3.7 3.7 0 0 1 7.4 0v2.5"/><circle cx="12" cy="15.4" r="1.1" fill="currentColor" stroke="none"/>',

    bookmark:
      '<path d="M6.2 3.8h11.6v17L12 16.9l-5.8 3.9v-17Z"/>',

    medal:
      '<circle cx="12" cy="9" r="5.8"/><path d="m8.6 13.8-1.7 6.5 5.1-2.6 5.1 2.6-1.7-6.5"/><path d="m10.2 9 1.3 1.3 2.5-2.7"/>',

    compass:
      '<circle cx="12" cy="12" r="8.7"/><path d="m15.2 8.8-1.9 4.5-4.5 1.9 1.9-4.5 4.5-1.9Z"/>',

    video:
      '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.2 5 2.8-5 2.8V9.2Z" fill="currentColor" stroke="none"/>',

    film:
      '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M8 4.5v15M16 4.5v15M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5"/>',

    star:
      '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z"/>',

    flame:
      '<path d="M12 3.2c.4 2.6-1.8 4.2-1.8 6.6a3.8 3.8 0 0 0 7.6 0c0-1.1-.4-2.1-1.2-3.1-.3 1.2-1 1.8-1.7 2.1.5-2-.1-4.1-2.9-5.6Z"/><path d="M8.7 13.5A5.2 5.2 0 0 0 7 17.4a5 5 0 0 0 10 0c0-2.2-1.4-4-2.6-5"/>',

    rocket:
      '<path d="M12 3.2c2.9 1.7 4.6 4.5 4.6 8.1 0 1.7-.5 3.3-1.3 4.6H8.7a10 10 0 0 1-1.3-4.6c0-3.6 1.7-6.4 4.6-8.1Z"/><circle cx="12" cy="9.3" r="1.6"/><path d="m8.7 16-1.6 3.2 3-.9M15.3 16l1.6 3.2-3-.9"/>',

    chevronDown: '<path d="m5 9 7 7 7-7"/>',

    eye:
      '<path d="M2.8 12s3.4-6 9.2-6 9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  };

  function get(name, extraClass) {
    var body = ICONS[name] || ICONS.info;
    var cls = "icon" + (extraClass ? " " + extraClass : "");
    return '<svg class="' + cls + '" ' + ATTRS + ">" + body + "</svg>";
  }

  window.Icons = { get: get, has: function (name) { return Boolean(ICONS[name]); } };
})();
