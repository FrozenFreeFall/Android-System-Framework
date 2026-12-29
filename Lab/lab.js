(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const icon = labIcon;
  const {run, scenarios} = window.FrameworkLab;
  const {graph, nodes} = labDiagram;
  const descriptions = {
    launch: ['Activity 启动流程', '从点击桌面图标到首帧显示，追踪 ATMS、AMS 和 WMS 如何协作。', 14, 'Activity 启动与返回栈'],
    binder: ['Binder 跨进程通信', '通过一次音量设置请求，观察参数封装、驱动派发和同步回复。', 12, '一次 AIDL 调用到底经过谁'],
    service: ['系统服务注册与发现', '跟随音频服务的发布和查找，观察相册如何获得 Binder 引用。', 13, '系统启动与系统服务'],
    window: ['WMS 窗口管理', '从添加根视图到提交画面，观察窗口令牌、窗口状态和首帧。', 15, '窗口与视图树'],
    notification: ['SystemUI 通知流程', '相册发出备份通知后，观察系统保存通知记录和面板显示卡片的时机。', 29, 'SystemUI 源码图解']
  };
  const screenNames = { home: '桌面', gallery: '相册', notification: '通知面板' };
  const tips = {
    launch: '热启动复用了后台的相册进程和页面实例。对比冷启动，哪些步骤被跳过了？',
    binder: '分别观察服务端音量和调用结果。服务端执行完设置时，客户端已经读到结果了吗？',
    service: '比较两次查询返回的句柄。客户端取得引用后，下一次业务调用还要经过 ServiceManager 吗？',
    window: '试试无效令牌。对照窗口状态，看看 WMS 拒绝登记后，应用还能走到哪一步。',
    notification: '比较 NMS 记录和面板通知的数量。系统保存通知后，为什么还要等 SystemUI 的回调？'
  };
  const two = n => String(n).padStart(2, '0');
  const escapeHTML = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const targetName = key => nodes[key][0];
  const route = s => targetName(s.from) + (s.from === s.to ? ' · 进程内' : ' → ' + targetName(s.to));
  let id, variant, steps, index, timer, playing = false, inspect = 'explain';

  document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
  $('#experiments').innerHTML = Object.entries(scenarios).map(([key, scene]) => {
    const [name, suffix] = scene.title.split(' ');
    return '<a href="#' + key + '" aria-label="' + scene.title + '">' + icon(key) +
      '<span>' + name + (suffix ? '<span class="suffix"> ' + suffix + '</span>' : '') + '</span></a>';
  }).join('');

  function loadScene() {
    if (playing) pause();
    const [key, option] = location.hash.slice(1).split('/');
    id = Object.hasOwn(scenarios, key) ? key : 'launch';
    const scene = scenarios[id];
    variant = option === scene.variant ? option : 'normal';
    steps = run(id, variant);
    index = 0;
    const [title, summary, chapter, topic] = descriptions[id];
    document.title = title + ' · Android Framework 实验室';
    $('#title').textContent = title;
    $('#summary').textContent = summary;
    $('#lesson').href = '../index.html#l' + chapter;
    $('#lesson').innerHTML = icon('book') + '第 ' + chapter + ' 课 · ' + topic + icon('arrow');
    $('#experiments').querySelectorAll('a').forEach(link => {
      if (link.hash === '#' + id) {
        link.setAttribute('aria-current', 'page');
      } else link.removeAttribute('aria-current');
    });
    $('#choices').innerHTML = [['normal', scene.normal], [scene.variant, scene.alternate]].map(([key, label]) =>
      '<button data-condition="' + key + '" aria-pressed="' + (key === variant) + '">' + label + '</button>').join('');
    $('#seek').max = steps.length;
    $('#step-total').textContent = '共 ' + steps.length + ' 步';
    $('#experiment-tip').hidden = steps.length > 6;
    $('#experiment-tip').innerHTML = '<h3>' + icon('bulb') + '观察重点</h3><p>' + tips[id] + '</p>';
    $('#steps').innerHTML = steps.map((s, i) =>
      '<li><button data-jump="' + i + '"><span class="ordinal"></span><span class="step-copy"><b>' +
      s.title + '</b><code>' + s.method + '</code></span></button></li>').join('');
    render();
  }

  function render() {
    const step = steps[index];
    $('#steps').querySelectorAll('button').forEach((button, i) => {
      button.className = (i === index ? 'current' : i < index ? 'done' : '') + (steps[i].error && i <= index ? ' failed' : '');
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.querySelector('.ordinal').innerHTML = i < index ? (steps[i].error ? '!' : icon('check')) : i + 1;
    });
    const list = $('#steps'), current = list.querySelector('.current');
    const top = current.offsetTop;
    if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - current.offsetHeight) / 2;
    }
    const drawing = graph(id, steps, index, icon);
    $('#legend').innerHTML = drawing.legend;
    $('#diagram').innerHTML = drawing.html;
    renderDevice($('#phone'), id, step);
    $('#screen-name').textContent = '模拟设备 · ' + screenNames[step.state.screen];
    $('#previous').disabled = index === 0;
    $('#next').disabled = index === steps.length - 1;
    $('#counter').innerHTML = '<b>' + two(index + 1) + '</b> / ' + two(steps.length);
    $('#seek').value = index + 1;
    $('#seek').setAttribute('aria-valuetext', '第 ' + (index + 1) + ' 步，' + step.title);
    $('#seek').style.setProperty('--progress', index * 100 / (steps.length - 1) + '%');
    $('#elapsed').innerHTML = icon('time') + '模拟耗时 ' + step.time + ' ms';
    $('#expanded-detail').textContent = step.title + '　' + step.detail;
    renderInspector();
    updatePlay();
  }

  function renderInspector() {
    $('#inspect-modes').querySelectorAll('button').forEach(el =>
      el.setAttribute('aria-pressed', el.dataset.inspect === inspect));
    const step = steps[index];
    const out = $('#readout');
    out.className = inspect;
    if (inspect === 'log') {
      out.innerHTML = steps.slice(0, index + 1).map((s, i) =>
        '<button data-jump="' + i + '" class="' + (s.error ? 'failed' : '') + '"><time>+' +
        s.time + ' ms</time><span>' + route(s) + '</span><code>' + s.method + '</code><span>' +
        (s.error || s.title) + '</span></button>').join('');
      out.scrollTop = out.scrollHeight;
    } else if (inspect === 'state') {
      const labels = { pid: '相册 PID', tasks: '任务顺序', activity: 'Activity', token: '窗口令牌',
        window: '窗口状态', screen: '设备画面', volume: '媒体音量', notifications: '通知记录',
        services: '已注册服务', parcel: '请求 Parcel', reply: '调用结果' };
      function display(key, v) {
        if (key === 'screen') return screenNames[v];
        if (key === 'token') return v ? '有效' : '无有效令牌';
        if (Array.isArray(v)) return v.join(key === 'tasks' ? ' → ' : ', ') || '无';
        if (v == null) return '—';
        return typeof v === 'object' ? JSON.stringify(v) : v;
      }
      out.innerHTML = Object.entries(labels).map(([key, label]) => {
        const v = step.state[key];
        const changed = index && JSON.stringify(v) !== JSON.stringify(steps[index-1].state[key]);
        return '<div class="' + (changed ? 'changed' : '') + '"><span>' + label + '</span><code>' +
          display(key, v) + '</code></div>';
      }).join('');
    } else {
      out.innerHTML = '<div class="action-title' + (step.error ? ' failed' : '') + '"><strong>' +
        two(index + 1) + '　' + step.title + '</strong><code>' + (step.error || step.method) +
        '</code><span>' + route(step) + '</span></div><p>' + step.detail + '</p>';
    }
  }

  function updatePlay() {
    const again = index === steps.length - 1;
    $('#play').innerHTML = playing ? icon('pause') + '暂停演示' :
      again ? icon('reset') + '重新演示' : icon('play') + (index ? '继续演示' : '播放演示');
  }
  function pause() {
    clearTimeout(timer);
    playing = false;
    updatePlay();
  }
  function jump(i) {
    if (i < 0 || i >= steps.length) return;
    pause();
    index = i;
    render();
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      index++;
      if (index === steps.length - 1) playing = false;
      render();
      if (playing) schedule();
    }, 3500 / Number($('#speed').value));
  }
  function togglePlay() {
    if (playing) return pause();
    if (index === steps.length - 1) jump(0);
    playing = true;
    updatePlay();
    schedule();
  }
  $('#play').onclick = togglePlay;
  $('#previous').onclick = () => jump(index - 1);
  $('#next').onclick = () => jump(index + 1);
  $('#reset').onclick = () => jump(0);
  $('#speed').onchange = () => { if (playing) schedule(); };
  $('#seek').oninput = e => jump(Number(e.target.value) - 1);
  $('#phone').addEventListener('open-gallery', () => {
    if (id !== 'launch') {
      window.addEventListener('hashchange', togglePlay, {once: true});
      location.hash = 'launch';
      return;
    }
    jump(0);
    togglePlay();
  });
  $('#choices').onclick = e => {
    const option = e.target.closest('button')?.dataset.condition;
    if (option && option !== variant) location.hash = id + (option === 'normal' ? '' : '/' + option);
  };
  window.addEventListener('hashchange', loadScene);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', e => {
    const target = e.target.closest('[data-jump]');
    if (!target) return;
    jump(Number(target.dataset.jump));
    if (target.closest('#steps') && $('#simulation').getBoundingClientRect().bottom < innerHeight / 2) {
      $('#simulation').scrollIntoView({block: 'start'});
    }
  });
  $('#inspect-modes').onclick = e => {
    const mode = e.target.closest('button')?.dataset.inspect;
    if (mode) { inspect = mode; renderInspector(); }
  };
  function zoom() {
    const expanded = document.body.classList.toggle('expanded');
    $('#expand').innerHTML = icon(expanded ? 'shrink' : 'expand');
    $('#expand').title = expanded ? '退出放大 (Esc)' : '放大演示';
    $('#expand').setAttribute('aria-label', $('#expand').title);
    for (const el of document.querySelectorAll('.mast,.intro,#path,#inspector,footer')) el.inert = expanded;
  }
  $('#expand').onclick = zoom;
  $('.mobile-views').onclick = e => {
    const selected = e.target.closest('button');
    if (!selected) return;
    $('#simulation').classList.toggle('show-phone', selected.dataset.view === 'phone');
    document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', button === selected));
  };
  document.addEventListener('keydown', e => {
    if ($('dialog[open]') || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape' && document.body.classList.contains('expanded')) return zoom();
    if (e.target.matches('input,select')) return;
    if (e.key === 'ArrowLeft') jump(index - 1);
    else if (e.key === 'ArrowRight') jump(index + 1);
    else if (e.key.toLowerCase() === 'r') jump(0);
    else if (e.key === ' ' && !e.target.matches('button, a')) togglePlay();
    else return;
    e.preventDefault();
  });

  function themeIcon() {
    $('#mode').innerHTML = icon(document.documentElement.dataset.mode === 'dark' ? 'sun' : 'moon');
  }
  $('#mode').onclick = () => {
    const root = document.documentElement;
    root.dataset.mode = root.dataset.mode === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('android-guide.mode', root.dataset.mode); } catch {}
    themeIcon();
  };

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onclick = e => {
      if (e.target === dialog) dialog.close();
    };
  }
  function info(title, html) {
    pause();
    $('#info-title').textContent = title;
    $('.info-body').innerHTML = html;
    $('#info').showModal();
  }
  $('#diagram').onclick = e => {
    const key = e.target.closest('[data-node]')?.dataset.node;
    if (!key) return;
    const [name, label, , , description] = nodes[key];
    const links = steps.map((step, i) => step.from === key || step.to === key ?
      '<button data-jump="' + i + '">' + two(i + 1) + '　' + step.title + icon('arrow') + '</button>' : '').join('');
    info(name + ' · ' + label, '<p>' + description + '</p><h3>参与步骤</h3>' + (links || '本次实验跳过该节点。'));
    $('.info-body').onclick = e => { if (e.target.closest('button')) $('#info').close(); };
  };
  $('#help').onclick = () => info('使用指南',
    '<h3>做一次对照实验</h3><p>先点击模拟手机上的相册图标，或按播放键。等到页面进入前台，看看手机上是否出现了相册。再切换到热启动，对比哪些步骤消失了。</p>' +
    '<h3>读懂调用图</h3><p>绿色标出当前调用，虚线表示待执行的连接。点击节点查看职责，点击连线或步骤可直接跳转。状态快照用绿色标出相邻步骤之间的变化。</p>' +
    '<h3>快捷键</h3><p><kbd>空格</kbd> 播放或暂停　<kbd>←</kbd> <kbd>→</kbd> 单步　<kbd>R</kbd> 重置　<kbd>Esc</kbd> 关闭或退出放大</p>' +
    '<h3>运行源码</h3><p>选择“查看源码”可读当前步骤调用的函数。复制底部命令，在仓库根目录用 Node.js 18+ 运行同一实验。所有进程、耗时和设备状态均为教学模拟。</p>');

  // 直接读取引擎函数的源码，离线打开时也能定位，无需另存一份代码字符串。
  const full = createFrameworkLab.toString().replaceAll('\r\n', '\n');
  let listing;
  function showCode(mode) {
    const key = steps[index].source;
    const start = full.indexOf('    function ' + key + '(');
    const end = full.indexOf('\n    }', start) + 6;
    const local = mode === 'current';
    const first = local ? full.slice(0, start).split('\n').length : 1;
    listing = local ? full.slice(start, end).replace(/^    /gm, '') :
      full + "\n\n// 可直接粘贴到浏览器控制台或用 Node.js 执行。\n" +
      "console.table(createFrameworkLab().run('" + id + "', '" + variant +
      "'), ['time', 'from', 'to', 'method', 'title', 'error']);";
    $('#copy span').textContent = '复制';
    $('[data-code="current"]').textContent = key + '()';
    document.querySelectorAll('[data-code]').forEach(el => el.setAttribute('aria-pressed', el.dataset.code === mode));
    $('#listing code').innerHTML = listing.split('\n').map((line, i) => {
      const colored = escapeHTML(line).replace(/\/\/.*|'[^']*'|\b(?:const|let|if|return|function|new|throw|else|true|false|null)\b/g,
        token => '<span class="' + (token.startsWith('/') ? 'comment' : token.startsWith("'") ? 'literal' : 'keyword') + '">' + token + '</span>');
      return '<span class="line" data-line="' + (first + i) + '">' + colored + '</span>';
    }).join('\n');
    $('#listing').scrollTo(0, 0);
  }
  $('#source').onclick = () => {
    pause();
    $('#command').textContent = 'node Lab/cli.cjs ' + id + (variant === 'normal' ? '' : ' ' + variant);
    showCode('current');
    $('#code-view').showModal();
  };
  $('.filebar').onclick = e => { if (e.target.dataset.code) showCode(e.target.dataset.code); };
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(listing);
      $('#copy span').textContent = '已复制';
    } catch {
      const selection = getSelection();
      selection.selectAllChildren($('#listing code'));
      $('#copy span').textContent = '已选中，请复制';
    }
  };

  themeIcon();
  loadScene();
})();
