const Studio = (() => {
  const $ = s => document.querySelector(s);
  const icon = labIcon;
  const {groups, faults, scenarios, align, run} = LabCatalog;
  const screenNames = {home:'桌面', gallery:'相册', notification:'通知面板', settings:'设置', recents:'最近任务',
    detail:'照片详情', off:'等待启动', boot:'正在开机', folder:'工具文件夹'};
  const symbols = {boot:'launch', stack:'task', package:'service', memory:'cpu', permission:'check', handler:'list',
    binderPro:'braces', oneway:'arrow', death:'close', anr:'time', binderWait:'time', input:'phone',
    draw:'photo', surface:'layers', launcher:'home', systemui:'phone', pending:'bell', recents:'task',
    gesture:'swap', audio:'sound'};
  function library() {
    $('#total').textContent = groups.flatMap(([,items]) => items).length;
    $('#experiments').innerHTML = groups.map(([title,items]) =>
      '<section><h3>' + title + '</h3>' + items.map(id =>
        '<a href="#' + id + '">' + icon(symbols[id] || id) + '<span>' + scenarios[id].title + '</span></a>').join('') + '</section>').join('') +
        '<p hidden>没有匹配的实验</p>';
    const filter = $('#filter');
    filter.oninput = () => {
      const word = filter.value.trim().toLowerCase();
      const aliases = {launch:'ams atms', window:'wms', package:'pms', notification:'nms systemui', systemui:'qs wifi', memory:'lmkd', draw:'vsync', handler:'looper', death:'remoteexception'};
      for (const link of document.querySelectorAll('#experiments a')) {
        const id = link.hash.slice(1);
        link.hidden = ![id, link.textContent, scenarios[id].summary, aliases[id]].join(' ').toLowerCase().includes(word);
      }
      for (const group of document.querySelectorAll('#experiments section')) group.hidden = !group.querySelector('a:not([hidden])');
      $('#experiments p').hidden = !!$('#experiments a:not([hidden])');
    };
    function toggle(active) {
      document.body.classList.toggle('drawer', active);
      $('#menu').setAttribute('aria-expanded', active);
      $('#scrim').hidden = !active;
      if (active) filter.focus();
    }
    $('#menu').onclick = () => toggle(true);
    $('#dismiss').onclick = $('#scrim').onclick = () => toggle(false);
    $('#experiments').onclick = e => {
      if (e.target.closest('a')) {
        toggle(false);
        filter.value = '';
        filter.oninput();
        scrollTo(0,0);
      }
    };
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  }

  function faultLinks() {
    return '<p>选择一种故障，逐步查看异常发生的位置。选择“并排对照”可检查修复后的同一次操作。</p><div class="fault-list">' +
      Object.entries(faults).map(([key,[name]]) => '<a href="#' + key + '/' + scenarios[key].variant + '">' +
        icon(symbols[key] || key) + '<span>' + name + '</span>' + icon('arrow') + '</a>').join('') + '</div>';
  }

  function nativeLinks() {
    const root = '../AndroidExamples/app/src/main/java/com/example/frameworklab/';
    const demos = {BinderDemo:'跨进程 Binder', AIDLDemo:'AIDL 调用', HandlerDemo:'消息队列', ActivityStackDemo:'任务栈',
      WindowDemo:'窗口', NotificationDemo:'通知', ANRDemo:'阻塞与分流'};
    return '<p>在 Android Studio 打开 AndroidExamples 目录，选择设备运行 app。进入示例后，可对照界面记录与 Logcat。</p>' +
      '<div class="native-list">' + Object.entries(demos).map(([file,title]) => '<a href="' + root + file + '.java" target="_blank" rel="noopener">' +
        title + '<code>' + file + '.java</code>' + icon('arrow') + '</a>').join('') +
      '</div><a class="text-link" href="../AndroidExamples/README.md" target="_blank" rel="noopener">' + icon('book') + '构建与运行说明</a>';
  }

  const show = v => v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  function comparison(id) {
    const scene = scenarios[id];
    const traces = [run(id),run(id,scene.variant)];
    const last = [null,null];
    const rows = align(...traces).map(([a,b]) => {
      if (a) last[0] = a;
      if (b) last[1] = b;
      const diff = !a ? '对照新增' : !b ? '对照跳过' :
        a.time !== b.time || a.title !== b.title || show(a.state) !== show(b.state) ? '发生变化' : '相同';
      return {sides:[a,b], display:[...last], diff};
    });
    return {rows,traces};
  }
  function showPair(id,pair,index) {
    const scene = scenarios[id];
    const {sides,display,diff} = pair.rows[index];
    $('#pair').innerHTML = display.map((step,i) => {
      const total = pair.traces[i].at(-1).time;
      const inactive = !sides[i];
      return '<div class="half ' + (inactive ? 'absent' : step.error ? 'failed' : '') + '">' +
        '<header><b>' + (i ? 'B · ' + scene.alternate : 'A · ' + scene.normal) + '</b><small>共 ' + total + ' ms</small></header>' +
        '<div class="half-content"><div class="half-phone"></div><div><h3>' + (inactive ? '跳过此步' : step.title) + '</h3>' +
        (step ? '<code>' + (inactive ? '停在 ' : '') + step.method + '</code><p>' +
          (step.error || (step.state.metrics || [['页面',screenNames[step.state.screen]],['Activity',step.state.activity],['窗口',step.state.window]]).map(([k,v]) =>
            '<span>' + k + ' <b>' + v + '</b></span>').join('')) + '</p><small>累计 ' + step.time + ' ms</small>' : '尚未开始') +
        '</div></div></div>';
    }).join('');
    $('#pair').querySelectorAll('.half-phone').forEach((el,i) => {
      el.inert = true;
      if (display[i]) renderDevice(el,id,display[i]);
    });
    $('#pair').dataset.change = diff;
  }
  function explainDiff(row) {
    const [a,b] = row.display.map(s => s?.state || {});
    const labels = {pid:'进程 ID',tasks:'任务顺序',activity:'Activity',screen:'画面',window:'窗口',token:'令牌',volume:'音量',
      notifications:'通知',queue:'等待队列',stack:'页面栈',layers:'图层',frames:'缓冲帧',services:'服务',reply:'回复',childEvents:'子项事件'};
    const delta = Object.entries(labels).filter(([k]) => show(a[k]) !== show(b[k])).map(([k,name]) =>
      '<li><b>' + name + '</b>　' + show(a[k]) + ' → ' + show(b[k]) + '</li>');
    return '<p><strong>' + row.diff + '</strong>　' + (row.sides[1] || row.sides[0]).detail + '</p>' +
      (delta.length ? '<ul>' + delta.join('') + '</ul>' : '');
  }

  function consolePanel(current) {
    const presets = ['dumpsys activity activities','dumpsys window','dumpsys package','dumpsys meminfo','service list','ps -A','logcat','help'];
    const input = $('#command-input'), out = $('#output'), history = [];
    let cursor = 0;
    function clear() {
      out.textContent = '模拟 ADB · 仅查询本地实验快照 · 输入 help 查看命令\n';
    }
    function execute(cmd) {
      cmd = cmd.trim();
      if (!cmd) return;
      const {steps,index,id,pair} = current();
      if (cmd === 'clear') return clear();
      history.push(cmd);
      cursor = history.length;
      const response = pair ? pair.rows[index].display.map((step,i) =>
        (i ? 'B' : 'A') + ' · ' + LabMonitor.execute(cmd,pair.traces[i],pair.traces[i].indexOf(step))).join('\n\n') :
        LabMonitor.execute(cmd,steps,index);
      out.textContent += '\n[' + scenarios[id].title + ' / 第 ' + (index+1) + ' 步] $ ' + cmd + '\n' + response + '\n';
      out.scrollTop = out.scrollHeight;
    }
    clear();
    $('#presets').innerHTML = presets.map(cmd => '<button>' + cmd + '</button>').join('');
    $('#presets').onclick = e => {
      if (e.target.matches('button')) execute(e.target.textContent);
    };
    $('#clear-output').onclick = clear;
    $('#shell').onsubmit = e => {
      e.preventDefault();
      execute(input.value);
      input.value = '';
      input.focus();
    };
    input.onkeydown = e => {
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      cursor = Math.max(0,Math.min(history.length,cursor + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[cursor] || '';
    };
  }

  const goals = [
    [['打开相册',s => s.state.screen === 'gallery'],
      ['按主屏键',s => s.method === 'startHome()'],
      ['点击“回收后台”',s => s.method === 'processDied()'],
      ['从最近任务返回相册',s => s.state.screen === 'gallery' && s.state.pid !== s.state.lastPid]],
    [['发送通知',s => s.method === 'onNotificationPosted()'],
      ['下拉状态栏',s => s.method === 'setExpansion()'],
      ['点击备份通知',s => s.method === 'send()'],
      ['确认显示照片详情',s => s.state.screen === 'detail']],
    [['在相册中打开照片',s => s.state.screen === 'detail'],
      ['以 singleTop 再开详情',s => s.method === 'onNewIntent()' && s.detail.includes('singleTop')],
      ['旋转屏幕，检查新实例',s => s.method === 'relaunchActivity()'],
      ['按返回键移除详情',s => s.method === 'finishActivity()']]
  ];
  function updateChallenge(steps,index) {
    const items = goals[$('#challenge-choice').selectedIndex];
    let done = 0;
    for (const step of steps.slice(0,index+1)) {
      if (items[done]?.[1](step)) done++;
    }
    $('#goals').innerHTML = items.map(([text],i) => '<div class="' +
      (i < done ? 'met' : i === done ? 'goal' : '') + '">' + (i < done ? icon('check') : '<span>' + (i+1) + '</span>') + text + '</div>').join('') +
      (done === items.length ? '<b>实验完成 · 可回放检查每步状态</b>' : '');
  }
  return {library,screenNames,comparison,showPair,explainDiff,consolePanel,nativeLinks,faultLinks,updateChallenge};
})();
