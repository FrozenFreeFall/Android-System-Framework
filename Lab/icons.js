const labIcon = (() => {
  const shapes = {
    launch: '<path d="M9 15l-3-3C10 5 14 2.5 21 3c.4 7-2 11-9 15l-3-3ZM7.5 10H3l3-4 6-1m2 11.5V21l4-3 1-6M7 17q-3 0-4 4 4-1 4-4Z"/><circle cx="15.5" cy="8.5" r="1.6"/>',
    binder: '<path d="M3 7h17l-4-4M21 17H4l4 4M16 11l4-4M8 13l-4 4"/>',
    service: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
    window: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18m-11 0v12"/>',
    bell: '<path d="M18 9a6 6 0 1 0-12 0c-.3 7-3.8 7-2 9h16c1.8-2-1.7-2-2-9Zm-8 12q2 2 4 0M12 2v1"/>',
    book: '<path d="M12 5Q7 2.6 2 4.5v15Q7 17.6 12 20q5-2.4 10-.5v-15Q17 2.6 12 5zM12 5v15"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    moon: '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4.2 2.2Q12 12 12 13.5m0 3h.01"/>',
    code: '<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 4l-4 16"/>',
    workflow: '<rect x="8" y="2" width="8" height="6" rx="1.4"/><rect x="2" y="16" width="7" height="6" rx="1.3"/><rect x="15" y="16" width="7" height="6" rx="1.3"/><path d="M12 8v4m-6.5 4v-4h13v4"/>',
    expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    shrink: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
    play: '<path fill="currentColor" d="M6 5q0-1.8 1.8-1l12 7q1.5 1 0 2l-12 7Q6 21 6 19Z" stroke="none"/>',
    pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
    previous: '<path d="M6 5v14m13-14L9 12l10 7Z" fill="currentColor"/>',
    next: '<path d="M18 5v14M5 5l10 7-10 7Z" fill="currentColor"/>',
    reset: '<path d="M3.5 4v6h6M4 9a8.4 8.4 0 1 1 .6 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    list: '<path d="M9 5h12M9 12h12M9 19h12M3 5h.7M3 12h.7M3 19h.7"/>',
    bulb: '<path d="M9 17q0-1-2-3a7 7 0 1 1 10 0q-2 2-2 3Zm1 4h4"/>',
    terminal: '<path d="m4 6 6 6-6 6m8 0h8"/>',
    braces: '<path d="M9 3Q5 3 6 8q0 4-4 4 4 0 4 4-1 5 3 5M15 3q4 0 3 5 0 4 4 4-4 0-4 4 1 5-3 5"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    check: '<path d="m4 12 5.5 5.5L20 7"/>',
    close: '<path d="m5 5 14 14M5 19 19 5"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12.5" rx="2"/><path d="M16 5V4a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 4v10A1.5 1.5 0 0 0 5 15.5h.5"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h1M7 17.5h1"/>',
    home: '<path d="m2 11 8.5-7.5a2.2 2.2 0 0 1 3 0L22 11M5 9v10a2 2 0 0 0 2 2h3v-7h4v7h3a2 2 0 0 0 2-2V9"/>',
    photo: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-4 3 3 5-6 5 6"/>',
    task: '<rect x="7" y="3" width="14" height="14" rx="2.5"/><path d="M3 8v10a3 3 0 0 0 3 3h10m-5-14h6m-6 4h4"/>',
    cpu: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M10 10h4v4h-4ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
    fork: '<circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="5" r="2.4"/><path d="M6 7.5v9m12-9q0 5-6 5t-6 4"/>',
    layers: '<path d="m2 7 10-5 10 5-10 5zM2.5 12l9.5 5 9.5-5m-19 5 9.5 5 9.5-5"/>',
    sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5 5"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M10 18h4"/>'
  };
  shapes.notification = shapes.bell;
  shapes.back = '<path d="M16 5 8 12l8 7"/>';
  shapes.rotate = '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/><path d="m10 13 3-4 4 3-3 4z"/>';
  shapes.swap = shapes.binder;
  return name => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' + shapes[name] + '</svg>';
})();
