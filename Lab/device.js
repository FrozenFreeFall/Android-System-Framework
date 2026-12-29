// 手机只读取已执行步骤的快照。Activity 恢复、窗口登记、提交缓冲区时仍显示桌面。
window.renderDevice = (() => {
  const svg = body => `<svg viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;
  const circle = (body, color = '#fff') => svg(`<circle cx="20" cy="20" r="20" fill="${color}"/>${body}`);
  const flower = ['#eb505b', '#5186fa', '#1ab783', '#ffb613'].map((color, i) =>
    `<path transform="rotate(${90 * i} 20 20)" fill="${color}" d="M20 20V7a6.5 6.5 0 0 1 0 13"/>`
  ).join('');
  const apps = {
    mail: circle('<rect x="7" y="11" width="26" height="19" rx="4" fill="#2683e0"/><path d="M8 13l12 9 12-9" fill="none" stroke="white" stroke-width="3"/>'),
    album: circle(flower),
    calendar: circle(`<rect x="8" y="8" width="24" height="24" rx="4" fill="#4286ef"/>
      <path fill="white" d="M12 13H28V28H12Z"/><path fill="#ffb536" d="M28 20H32V28H28Z"/>
      <path fill="#2db458" d="M12 28H28V32H12Z"/><path fill="#eb5347" d="M28 28H32L28 32Z"/>
      <text x="20" y="25" font-family="Arial" font-size="12" text-anchor="middle" font-weight="bold" fill="#417ce6">24</text>`),
    clock: circle(`<circle cx="20" cy="20" r="12.5" fill="#2866cd"/>
      <path fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" d="M20 12V20L26 24"/>`, '#ddecff'),
    settings: circle(`<path fill="#607784" d="M17 6H23L24 10L27 12L31 11L34 16L31 19V22L34 25L31 30L27 29L24 31L23 35H17L16 31L13 29L9 30L6 25L9 22V19L6 16L9 11L13 12L16 10Z"/>
      <circle cx="20" cy="20" r="6" fill="#fff"/>`, '#ecf4f8'),
    phone: circle('<path fill="#206ae3" d="M12 8C5 10 8 20 15 26S31 35 32 28L31 24L24 22L21 25Q15 21 15 18L18 15L15 8Z"/>', '#deefff'),
    chat: circle(`<path fill="#3f99fa" d="M8 20Q8 9 20 9T32 20Q32 30 20 30L15 29L8 32L10 26Z"/>
      <path stroke="#fff" stroke-width="2" stroke-linecap="round" d="M14 17H26M14 22H23"/>`),
    browser: circle(`<circle cx="20" cy="20" r="15" fill="#26bcb8"/><path fill="#3c76e0" d="M7 13Q12 26 19 20Q29 13 34 24A15 15 0 0 1 7 13Z"/>
      <path fill="#fff" d="M11 29L16 16L29 11L24 24Z"/><circle cx="20" cy="20" r="2.6" fill="#477fea"/>`),
    camera: circle(`<rect x="7" y="11" width="26" height="19" rx="4" fill="#3e4653"/>
      <path fill="#323a49" d="M13 16L16 8H24L27 16Z"/><circle cx="20" cy="20" r="7" fill="#9eadbc"/>
      <circle cx="20" cy="20" r="5" fill="#242f41"/><circle cx="22" cy="18" r="1.7" fill="#71b4ff"/>`, '#f2f5f9')
  };
  const wifi = svg('<path fill="currentColor" d="M1 13Q20-3 39 13L20 35Z"/>');
  const statusBar = `<div class="px-status" data-action="shade" role="button" tabindex="0" aria-label="下拉状态栏"><span>9:41</span>${wifi}
    ${svg('<path fill="currentColor" d="M4 34L34 4V34Z"/>')}
    ${svg('<path fill="currentColor" d="M15 3H25V7H30V37H10V7H15Z"/>')}</div>`;
  const desktop = `<div class="px-home">
    <div class="px-clock">09:41</div>
    <div class="px-day">10月24日 周四<i></i>24°C</div>
    <div class="px-launcher">
      <button type="button" class="px-photo" aria-label="打开相册" title="打开相册">${apps.album}相册</button>
      <span class="calendar">${apps.calendar}日历</span><span class="clock-icon">${apps.clock}时钟</span><button class="px-settings" data-action="settings">${apps.settings}设置</button>
    </div>
    <div class="px-dock">${apps.phone}${apps.chat}${apps.browser}${apps.camera}</div>
    <div class="px-search">
      ${svg('<g fill="none" stroke="#264e50" stroke-width="3.5" stroke-linecap="round"><circle cx="17" cy="17" r="10"/><path d="M24 24L34 34"/></g>')}
      ${svg('<rect fill="#3885ea" x="15" y="5" width="10" height="19" rx="5"/><path stroke="#189666" d="M20 28V35" stroke-width="4"/><path fill="none" stroke="#ec554e" stroke-width="4" d="M10 18A10 10 0 0 0 30 18"/>')}
      ${svg('<rect x="7" y="7" width="26" height="26" rx="8" fill="none" stroke="#3885ea" stroke-width="4" stroke-dasharray="18 6"/><circle cx="20" cy="20" r="5" fill="#228f62"/><circle cx="32" cy="32" r="4" fill="#f15d55"/>')}
    </div>
  </div>`;

  const navIcon = path => svg(`<path d="${path}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`);
  const gallery = `<div class="px-gallery">
    <div class="px-heading">${svg(flower)}相册<span>林</span></div>
    <div class="px-date">今天</div><div class="px-grid" data-action="detail" role="button" aria-label="打开照片" tabindex="0"></div>
    <div class="px-date">昨天</div><div class="px-grid" data-action="detail" role="button" aria-label="打开照片" tabindex="0"></div>
    <div class="px-tabs">
      <span>${navIcon('M6 6H34V34H6ZM7 29L14 20L20 25L25 18L34 29M15 14H16')}照片</span>
      <span>${navIcon('M6 12H34V34H6ZM10 6H30M11 26L18 19L26 27')}相簿</span>
      <span>${navIcon('M26 26L34 34M29 18A11 11 0 1 1 7 18A11 11 0 1 1 29 18')}搜索</span>
    </div>
  </div>`;
  const shade = `<div class="px-shade">
    <div>10月24日周四</div>
    <div class="px-tiles">
      <span role="button" tabindex="0" data-action="wifi">${wifi}互联网</span>
      <span role="button" tabindex="0" data-action="bluetooth">${navIcon('M11 10L27 27L19 35V5L27 13L11 30')}蓝牙</span>
      <span>${navIcon('M6 18H34V32H6ZM11 18V13A9 9 0 0 1 29 13V18')}自动旋转</span>
      <span>${navIcon('M11 6H29V14L25 19V34H15V19L11 14ZM12 12H28')}手电筒</span>
    </div>
    <div class="px-empty">暂无通知</div><div class="px-card" data-action="tap" tabindex="0" role="button">${apps.album}<span>相册　·　现在</span><strong></strong></div>
  </div>`;
  const sound = `<div class="px-sound" role="meter" aria-label="媒体音量" aria-valuemin="0" aria-valuemax="10">
    <span></span><i></i>${navIcon('M6 15H12L21 7V33L12 25H6ZM28 12Q37 20 28 28')}
  </div>`;

  function gestures(container, device) {
    const send = detail => container.dispatchEvent(new CustomEvent('device-action',{detail}));
    const photo = device.querySelector('.px-photo');
    photo.addEventListener('click', () => container.dispatchEvent(new Event('open-gallery')));
    device.addEventListener('keydown', e => {
      if (e.target.matches('[role=button]') && ['Enter',' '].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        e.target.click();
      }
    });
    let start, suppress = false;
    device.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      suppress = false;
      start = {x:e.clientX,y:e.clientY,photo:photo.contains(e.target)};
    });
    device.addEventListener('pointermove',e => {
      if (!start?.photo || !e.buttons) return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if (Math.hypot(dx,dy)>5) photo.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    });
    function resetDrag() {start=null;photo.style.transform='';}
    device.addEventListener('pointercancel',resetDrag);
    device.addEventListener('pointerleave',e => { if (e.pointerType === 'mouse') resetDrag(); });
    device.addEventListener('pointerup',e => {
      if (!start) return;
      const dx = e.clientX-start.x, dy=e.clientY-start.y;
      const dragged = start.photo;
      resetDrag();
      if (Math.hypot(dx,dy)<18) return;
      suppress = true;
      const hit = document.elementFromPoint(e.clientX,e.clientY);
      if (dragged && hit?.closest('.px-settings')) send('group');
      else if (Math.abs(dy)>Math.abs(dx)) send(dy>0 ? 'shade' : device.dataset.screen === 'notification' ? 'back' : 'recent');
      else send('back');
    });
    device.addEventListener('click',e => {
      if (suppress && e.detail) { e.preventDefault(); e.stopPropagation(); suppress=false; }
    },true);
  }

  return function renderDevice(container, id, step) {
    let device = container.querySelector('.px-device');
    if (!device) {
      container.innerHTML = `<div class="px-device"><div class="px-screen">
        ${desktop}${gallery}<div class="px-extra"></div>${shade}${sound}${statusBar}
      </div></div>`;
      device = container.querySelector('.px-device');
      gestures(container, device);
    }
    const {screen, volume, notifications} = step.state;
    device.dataset.screen = screen;
    device.querySelector('.px-gallery').setAttribute('aria-hidden', screen !== 'gallery');
    const s = step.state;
    device.dataset.rotation = s.orientation || 'portrait';
    const extra = device.querySelector('.px-extra');
    extra.hidden = ['gallery','home','notification'].includes(screen);
    const tasks = [...(s.stacks || [])].reverse();
    const home = device.querySelector('.px-launcher');
    home.classList.toggle('grouped', !!s.folder);
    home.querySelector('.px-folder')?.remove();
    if (s.folder) home.insertAdjacentHTML('afterbegin','<button class="px-folder" data-action="folder"><i>' + apps.album + apps.settings + '</i>工具</button>');
    if (id === 'launcher') {
      home.dataset.drop = s.item.container;
      const stored = s.item.container === 90 || step.method === 'onDrop()';
      const moving = ['startDrag()', 'acceptDrop()'].includes(step.method);
      home.querySelector('.calendar').innerHTML = '<span class="mail ' + (stored ? 'stored' : moving ? 'moving' : '') + '">' + apps.mail + '邮件</span>';
      home.querySelector('.clock-icon').innerHTML = '<span class="tools-icon"><i>' + apps.clock + apps.calendar + (stored ? apps.mail : '') + '</i>工具</span>';
    } else if (home.hasAttribute('data-drop')) {
      delete home.dataset.drop;
      home.querySelector('.calendar').innerHTML = apps.calendar + '日历';
      home.querySelector('.clock-icon').innerHTML = apps.clock + '时钟';
    }
    device.classList.toggle('has-notice',!!notifications.length);
    device.classList.toggle('offline',s.wifi === false);
    for (const name of ['wifi','bluetooth']) {
      device.querySelector('[data-action="' + name + '"]').setAttribute('aria-pressed',s[name] !== false);
    }
    device.querySelector('.px-card strong').textContent = notifications.at(-1) || '';
    if (!extra.hidden) {
      const recent = tasks.map(t => '<button data-action="switch" data-task="' + t.id + '">' +
        (t.pages.at(-1).name === 'SettingsActivity' ? apps.settings + '设置' : apps.album + '相册') +
        '<small>Task ' + t.id + '</small></button>').join('');
      extra.innerHTML = ({
        off: '', boot:'<img alt="Android 启动" src="android.svg"><b>android</b>',
        recents:'<b>最近任务</b>' + (recent || '<p>暂无最近任务</p>'),
        detail:'<button data-action="back">‹　相册</button><div class="photo-detail"></div><p>照片详情</p>',
        folder:'<b>工具</b><button data-action="gallery">' + apps.album + '相册</button><button data-action="settings">' + apps.settings + '设置</button>',
        settings:'<b>设置</b><button data-action="wifi">无线网络　' + (s.wifi ? '开启' : '关闭') + '</button>' +
          '<button data-action="bluetooth">蓝牙　　　' + (s.bluetooth ? '开启' : '关闭') + '</button>' +
          '<button data-action="rotate">屏幕　　　' + (s.orientation === 'landscape' ? '横向' : '纵向') + '</button>'
      })[screen] || '';
    }
    const bar = device.querySelector('.px-sound');
    bar.hidden = id !== 'binder';
    if (!bar.hidden) {
      bar.style.setProperty('--volume', volume * 10 + '%');
      bar.setAttribute('aria-valuenow', volume);
      bar.querySelector('span').textContent = volume;
    }
  };
})();
