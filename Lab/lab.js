(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const icon = labIcon;
  const {run, scenarios, faults} = LabCatalog;
  const {graph, nodes} = labDiagram;
  const descriptions = {
    launch: ['Activity 启动流程', '从点击桌面图标到首帧显示，追踪 ATMS、AMS 和 WMS 如何协作。', 14, 'Activity 启动与返回栈'],
    binder: ['Binder 跨进程通信', '通过一次音量设置请求，观察参数封装、驱动派发和同步回复。', 12, '一次 AIDL 调用到底经过谁'],
    service: ['系统服务注册与发现', '跟随音频服务的发布和查找，观察相册如何获得 Binder 引用。', 13, '系统启动与系统服务'],
    window: ['WMS 窗口管理', '从添加根视图到提交画面，观察窗口令牌、窗口状态和首帧。', 15, '窗口与视图树'],
    notification: ['SystemUI 通知流程', '相册发出备份通知后，观察系统保存通知记录和面板显示卡片的时机。', 29, 'SystemUI 源码图解']
  };
  const {screenNames} = Studio;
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
  let pair, device, monitor = 'tasks', operations = [];
  const tasksTab = {binder:'binder',binderPro:'binder',oneway:'binder',death:'binder',binderWait:'binder',
    window:'windows',service:'services',handler:'queue',anr:'queue',boot:'processes',draw:'layers',surface:'layers',memory:'processes'};
  Studio.library();
  Studio.consolePanel(() => ({id,steps,index,pair}));
  function loadScene() {
    if (playing) pause();
    if (document.querySelector('dialog[open]')) document.querySelector('dialog[open]').close();
    const [key, option, view] = location.hash.slice(1).split('/');
    id = Object.hasOwn(scenarios, key) ? key : 'launch';
    const scene = scenarios[id];
    variant = scene.variant && option === scene.variant ? option : 'normal';
    const free = id === 'workshop';
    pair = !free && view === 'compare' ? Studio.comparison(id) : null;
    device = free ? RuntimeLab.session() : null;
    operations = [];
    if (free) device.operate('init');
    steps = free ? device.steps : pair ? pair.rows.map(row => row.sides[1] || row.sides[0]) : run(id,variant);
    index = 0;
    const [title, summary, chapter, topic] = descriptions[id] || [scene.title, scene.summary, scene.chapter,scene.title];
    document.title = title + ' · Android Framework 实验室';
    $('#title').textContent = title;
    $('#summary').textContent = pair ? '按调用方法与端点对齐。缺少步骤时，该侧保持上一步的状态。' : summary;
    $('#lesson').href = '../index.html#l' + chapter;
    $('#lesson').innerHTML = icon('book') + '第 ' + chapter + ' 课 · ' + topic + icon('arrow');
    $('#experiments').querySelectorAll('a').forEach(link => {
      if (link.hash === '#' + id) {
        link.setAttribute('aria-current', 'page');
        const nav = $('#experiments');
        const r = link.getBoundingClientRect(), box = nav.getBoundingClientRect();
        if (r.top < box.top || r.bottom > box.bottom) nav.scrollTop += r.top - box.top - 80;
      } else link.removeAttribute('aria-current');
    });
    $('#workshop').classList.toggle('selected',free);
    $('#choices').hidden = free || !!pair;
    $('#choices').innerHTML = free ? '' : [['normal', scene.normal], [scene.variant, scene.alternate]].map(([key, label]) =>
      '<button data-condition="' + key + '" aria-pressed="' + (key === variant) + '">' + label + '</button>').join('');
    $('#compare').hidden = free;
    $('#compare').setAttribute('aria-pressed',!!pair);
    $('#compare span').textContent = pair ? '退出对照' : '并排对照';
    $('#simulation').classList.toggle('comparing',!!pair);
    $('#simulation').classList.toggle('free',free);
    $('#simulation .panel-head h2').innerHTML = icon(pair ? 'binder' : 'workflow') + (pair ? '同步对照' : '进程交互图');
    $('#actions').hidden = !free;
    $('#pair').hidden = !pair;
    if (!pair) $('#pair').innerHTML = '';
    const diagnosis = faults[id];
    $('#diagnosis').hidden = !diagnosis || (!pair && variant === 'normal');
    if (diagnosis && !$('#diagnosis').hidden) {
      $('#diagnosis').innerHTML = '<strong>' + diagnosis[0] + '</strong><p>' + diagnosis[1] +
        '</p><p>修复建议　' + diagnosis[2] + '</p><a href="#' + id + (pair ? '' : '/normal/compare') + '">' +
        (pair ? '运行正常分支' : '对比修复前后') + ' →</a>';
    }
    if (free || pair) inspect = free ? 'monitor' : 'explain';
    monitor = tasksTab[id] || 'tasks';
    if (free) mobileView('phone');
    if (!free && !pair) mobileView('diagram');
    $('#experiment-tip').hidden = free || !!pair || steps.length > 6 || !$('#diagnosis').hidden;
    $('#experiment-tip').innerHTML = '<h3>' + icon('bulb') + '观察重点</h3><p>' + (tips[id] || scene.tip || '') + '</p>';
    stepList();
    render();
  }
  function stepList() {
    $('#seek').max = steps.length;
    $('#step-total').textContent = '共 ' + steps.length + ' 步';
    $('#steps').innerHTML = steps.map((s, i) =>
      '<li><button data-jump="' + i + '"><span class="ordinal"></span><span class="step-copy"><b>' +
      (pair ? pair.rows[i].diff + ' · ' : '') + s.title + '</b><code>' + s.method + '</code></span></button></li>').join('');
  }
  function render() {
    const step = steps[index];
    $('#challenge').hidden = !device;
    if (device) Studio.updateChallenge(steps,index);
    $('#steps').querySelectorAll('button').forEach((button, i) => {
      button.className = (i === index ? 'current' : i < index ? 'done' : '') + (steps[i].error && i <= index ? ' failed' : '');
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.querySelector('.ordinal').innerHTML = i < index ? (steps[i].error ? '!' : icon('check')) : i + 1;
    });
    const list = $('#steps'), current = list.querySelector('.current');
    const top = current.parentElement.offsetTop;
    if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - (list.clientHeight - current.offsetHeight) / 2;
    }
    if (pair) {
      Studio.showPair(id,pair,index);
      $('#legend').textContent = pair.rows[index].diff;
    } else {
      const drawing = graph(id, steps, index, icon);
      $('#legend').innerHTML = drawing.legend;
      $('#diagram').innerHTML = drawing.html;
      renderDevice($('#phone'), id, step);
      $('#screen-name').textContent = '模拟设备 · ' + screenNames[step.state.screen];
    }
    $('#play').disabled = $('#seek').disabled = steps.length < 2;
    $('#previous').disabled = index === 0;
    $('#next').disabled = index === steps.length - 1;
    $('#counter').innerHTML = '<b>' + two(index + 1) + '</b> / ' + two(steps.length);
    $('#seek').value = index + 1;
    $('#seek').setAttribute('aria-valuetext', '第 ' + (index + 1) + ' 步，' + step.title);
    $('#seek').style.setProperty('--progress', index * 100 / Math.max(1, steps.length - 1) + '%');
    $('#elapsed').innerHTML = icon('time') + '模拟耗时 ' + step.time + ' ms';
    if (pair) $('#elapsed').textContent = 'A / B · ' + pair.rows[index].display.map(s => s?.time ?? '—').join(' / ') + ' ms';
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
    out.hidden = inspect === 'adb';
    $('#console').hidden = inspect !== 'adb';
    if (inspect === 'adb') return;
    if (inspect === 'monitor') {
      const tabs = Object.entries(LabMonitor.tabs).map(([key,title]) => '<button data-monitor="' + key + '" aria-pressed="' + (key===monitor) + '">' + title + '</button>').join('');
      const show = (trace, n) => LabMonitor.render(monitor,trace,n);
      out.innerHTML = '<div id="mon-tabs">' + tabs + '</div>' + (pair ?
        pair.rows[index].display.map((s,i) => '<strong>' + (i ? 'B' : 'A') + '</strong>' + show(pair.traces[i],pair.traces[i].indexOf(s))).join('') : show(steps,index));
    } else if (inspect === 'aosp') {
      out.innerHTML = AospLab.render(id,step,index,steps.length);
    } else if (inspect === 'log') {
      out.innerHTML = steps.slice(0, index + 1).map((s, i) =>
        '<button data-jump="' + i + '" class="' + (s.error ? 'failed' : '') + '"><time>+' +
        (pair ? pair.rows[i].sides.map(item => item?.time ?? '—').join('/') : s.time) + ' ms</time><span>' + route(s) + '</span><code>' + s.method + '</code><span>' +
        (s.error || s.title) + '</span></button>').join('');
      out.scrollTop = out.scrollHeight;
    } else if (inspect === 'state') {
      const labels = { pid: '相册 PID', tasks: '任务顺序', activity: 'Activity', token: '窗口令牌',
        window: '窗口状态', screen: '设备画面', volume: '媒体音量', notifications: '通知记录',
        services: '已注册服务', parcel: '请求 Parcel', reply: '调用结果' };
      const additional = {queue:'等待队列',frames:'帧',layers:'图层',processes:'进程',stack:'栈底 → 栈顶',orientation:'方向',focus:'焦点',
        wifi:'Wi-Fi',bluetooth:'蓝牙',transaction:'事务',childEvents:'子控件事件',installed:'安装包',item:'桌面项目'};
      for (const key of Object.keys(additional)) if (key in step.state) labels[key] = additional[key];
      function display(key, v) {
        if (key === 'wifi' || key === 'bluetooth') return v ? '已开启' : '已关闭';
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
    } else if (pair) {
      out.innerHTML = Studio.explainDiff(pair.rows[index]);
    } else {
      out.innerHTML = '<div class="action-title' + (step.error ? ' failed' : '') + '"><strong>' +
        two(index + 1) + '　' + step.title + '</strong><code>' + (step.error || step.method) +
        '</code><span>' + route(step) + '</span></div><p>' + step.detail + '</p>';
    }
  }

  $('#readout').addEventListener('click', e => {
    if (e.target.dataset.monitor) { monitor = e.target.dataset.monitor; renderInspector(); }
  });
  function updatePlay() {
    const again = index === steps.length - 1;
    $('#play').innerHTML = steps.length === 1 ? icon('play') + '等待操作' : playing ? icon('pause') + '暂停演示' :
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
    if (steps.length < 2) return;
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
  $('#compare').onclick = () => {
    location.hash = id + '/' + variant + (pair ? '' : '/compare');
  };

  // 从任一状态进入连续操作时，重建相应的初始页面。保留用户可回看的操作历史。
  function perform(action, option) {
    pause();
    if (!device) {
      const before = steps[index].state;
      if ((id === 'pending' && action === 'tap') || (id === 'systemui' && action === 'wifi')) {
        jump(steps.length - 1);
        return;
      }
      const screen = before.screen;
      window.addEventListener('hashchange', () => {
        if (['gallery','detail','notification'].includes(screen)) perform('gallery');
        if (screen === 'settings') perform('settings');
        if (screen === 'detail') perform('detail');
        if (screen === 'recents') {
          perform('gallery'); perform('settings'); perform('recent');
        }
        if (before.notifications.length || screen === 'notification' && action === 'tap') perform('notify');
        if (screen === 'notification') perform('shade');
        perform(action,option);
      }, {once:true});
      location.hash = 'workshop';
      return;
    }
    if (index < steps.length - 1) {
      // 只在一个完整动作之后分支，避免从未完成的事务中继续。
      operations = operations.filter(op => op.end <= index);
      device = RuntimeLab.session();
      device.operate('init');
      for (const op of operations) device.operate(...op.args);
    }
    if (action === 'switch' && !device.state.stacks.some(t => t.id === option)) return;
    const args = [action,$('#launch-mode').value,option];
    device.operate(...args);
    steps = device.steps;
    index = steps.length - 1;
    operations.push({args,end:index});
    stepList();
    render();
  }
  $('#clear-device').onclick = loadScene;
  $('#challenge-choice').onchange = () => Studio.updateChallenge(steps,index);
  $('#simulation').addEventListener('click',e => {
    const button = e.target.closest('[data-action]');
    if (button && !pair) perform(button.dataset.action, button.dataset.task ? Number(button.dataset.task) : undefined);
  });
  $('#phone').addEventListener('device-action',e => perform(e.detail));
  $('#phone').addEventListener('open-gallery', () => {
    if (device) return perform('gallery');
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
    for (const el of document.querySelectorAll('.mast,.intro,#path,#inspector,footer,#library')) el.inert = expanded;
  }
  $('#expand').onclick = zoom;
  function mobileView(view) {
    $('#simulation').classList.toggle('show-phone',view==='phone');
    document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed',button.dataset.view===view));
  }
  $('.mobile-views').onclick = e => {
    const selected = e.target.closest('button');
    if (selected) mobileView(selected.dataset.view);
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
  $('#faults').onclick = () => info('故障注入',Studio.faultLinks());
  $('#native').onclick = () => info('原生 Android 示例',Studio.nativeLinks());
  $('#info').addEventListener('click',e => {
    if (e.target.closest('.fault-list a')) { $('#info').close(); scrollTo(0,0); }
  });
  $('#help').onclick = () => info('使用指南',
    '<h3>自由操作</h3><p>点相册或设置图标，点击照片，再试试返回、主屏、最近任务和旋转。下拉打开面板，上滑进入概览。可将相册图标拖到设置上创建文件夹。回放中执行新动作会从最近一个已完成的操作分支。</p>' +
    '<h3>排查问题</h3><p>“故障注入”可以设置超时、服务退出等条件。用“系统监视”查看七类状态，在模拟 ADB 终端输入 help 查看命令。并排对照时，系统监视和终端分别展示两侧的结果。查看源码时优先显示 B 侧的调用，B 跳过时显示 A 侧。</p>' +
    '<h3>做一次对照实验</h3><p>先点击模拟手机上的相册图标，或按播放键。等到页面进入前台，看看手机上是否出现了相册。再切换到热启动，对比哪些步骤消失了。</p>' +
    '<h3>读懂调用图</h3><p>绿色标出当前调用，虚线表示待执行的连接。点击节点查看职责，点击连线或步骤可直接跳转。状态快照用绿色标出相邻步骤之间的变化。</p>' +
    '<h3>快捷键</h3><p><kbd>空格</kbd> 播放或暂停　<kbd>←</kbd> <kbd>→</kbd> 单步　<kbd>R</kbd> 重置　<kbd>Esc</kbd> 关闭或退出放大</p>' +
    '<h3>运行源码</h3><p>选择“查看源码”可读当前步骤调用的函数。复制底部命令，在仓库根目录用 Node.js 18+ 运行同一实验。所有进程、耗时和设备状态均为教学模拟。</p>');

  // 直接读取引擎函数的源码，离线打开时也能定位，无需另存一份代码字符串。
  let listing;
  function showCode(mode) {
    const key = steps[index].source;
    const engine = LabCatalog.engine(id);
    const [factory,file] = engine === RuntimeLab ? [createRuntime,'runtime.js'] :
      engine === ExtraLab ? [createExperiments,'experiments.js'] : [createFrameworkLab,'engine.js'];
    const full = factory.toString().replaceAll('\r\n','\n');
    const match = full.match(new RegExp('^( +)function ' + key + '\\(', 'm'));
    const start = match.index, indent = match[1];
    const end = full.indexOf('\n' + indent + '}', start) + indent.length + 2;
    const headerLines = engine === FrameworkLab ? 0 : 1;
    const first = headerLines + (mode === 'current' ? full.slice(0, start).split('\n').length : 1);
    const args = JSON.stringify(operations.map(op => op.args));
    const condition = activeCondition();
    const example = device ?
      "const phone = createRuntime().session();\nphone.operate('init');\nfor (const args of " + args + ") phone.operate(...args);\nconsole.table(phone.steps, ['time','from','to','method','title']);" :
      "console.table(" + factory.name + "().run('" + id + "', '" + condition +
      "'), ['time', 'from', 'to', 'method', 'title', 'error']);";
    listing = mode === 'current' ? full.slice(start, end).replace(new RegExp('^' + indent,'gm'),'') :
      full + "\n\n// 可直接粘贴到浏览器控制台或用 Node.js 执行。\n" + example;
    $('.filebar span').textContent = file;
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
  function activeCondition() {
    return pair ? pair.rows[index].sides[1] ? scenarios[id].variant : 'normal' : variant;
  }
  $('#source').onclick = () => {
    pause();
    const condition = activeCondition();
    $('#command').textContent = device ? '完整示例包含本次操作序列' : 'node Lab/cli.cjs ' + id + (condition === 'normal' ? '' : ' ' + condition);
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
