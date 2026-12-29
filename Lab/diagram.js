// 图中节点是进程、进程内服务或驱动。每条可点击的线都对应引擎生成的实际步骤。
const labDiagram = (() => {
  const nodes = {
    launcher: ['Launcher', '桌面进程', 'app', 'home', '桌面也是一个应用。点击图标时，Launcher 用 Intent 描述要打开的页面，向系统请求启动。'],
    app: ['Gallery', '相册进程', 'app', 'photo', '应用主线程运行 GalleryActivity 的生命周期，创建视图并绘制。应用端的 Binder 接口负责接收系统发来的事务。'],
    atms: ['ATMS', '任务管理服务', 'system', 'task', 'ActivityTaskManagerService 负责 Activity 和任务调度。它在系统进程中保存页面记录，页面实例由应用进程创建。'],
    ams: ['AMS', '进程管理服务', 'system', 'cpu', 'ActivityManagerService 管理应用进程等资源。在本次冷启动中，它协调进程创建并接收新进程注册的回调端。'],
    wms: ['WMS', '窗口管理服务', 'system', 'window', 'WindowManagerService 检查窗口令牌，管理窗口记录、布局和可见性。窗口内部各个控件的绘制由应用负责。'],
    zygote: ['Zygote', '进程孵化器', 'native', 'fork', 'Zygote 预加载框架类与资源，通过本地套接字接收创建请求。子进程从它派生，随后完成应用初始化。'],
    surface: ['SurfaceFlinger', '图层合成服务', 'native', 'layers', 'SurfaceFlinger 组织图层合成和显示。应用把缓冲区提交到队列之后，画面仍需等待合成与显示。'],
    manager: ['ServiceManager', '服务管理器', 'native', 'search', 'ServiceManager 保存名称到 Binder 引用的映射。查到服务后，客户端直接通过驱动向目标服务提交事务。'],
    audio: ['AudioService', '音频服务', 'system', 'sound', '这里用一个精简的教学接口模拟音频服务。查询读取当前值，设置则需要通过服务端的权限检查。'],
    binder: ['Binder 驱动', '内核空间', 'kernel', 'swap', '驱动根据调用进程持有的句柄定位目标，转交请求与回复。实验以 JSON 编解码模拟普通数据的按值传递。'],
    nms: ['NMS', '通知管理服务', 'system', 'bell', 'NotificationManagerService 校验发布条件，维护系统中的通知记录，并向监听端分发变更。'],
    systemui: ['SystemUI', '系统界面进程', 'app', 'phone', 'SystemUI 接收来自系统服务的通知回调，构建列表并绑定视图。服务端保存记录与界面展示发生在不同阶段。']
  };
  Object.assign(nodes, window.ExtraLab?.nodes, window.RuntimeLab?.nodes);
  const categories = {app: '应用进程', system: '系统服务', native: '独立系统进程', kernel: '内核驱动'};

  // 坐标使用 600 × 430 画布。水平并排的节点共享基线，中心列给调用名称留出空间。
  const launch = {
    launcher: [26, 40], atms: [372, 40],
    zygote: [26, 149], ams: [372, 149],
    app: [26, 258], wms: [372, 258],
    surface: [26, 366, 548, 56]
  };
  const routes = {
    'launcher-atms': ['M228 74H372', 300, 55],
    'atms-ams': ['M473 108V149', 387, 128],
    'ams-zygote': ['M372 183H228', 300, 164],
    'zygote-app': ['M127 217V258', 173, 237],
    'app-ams': ['M228 279H257Q272 279 272 264V218Q272 203 287 203H372', 276, 235],
    'atms-app': ['M372 90H344Q330 90 330 104V254Q330 269 315 269H228', 303, 239],
    'app-wms': ['M228 292H372', 300, 273],
    'app-surface': ['M127 326V366', 197, 346]
  };
  const layouts = {
    service: ['audio', 'manager', 'app'],
    binder: ['app', 'audio', 'binder'],
    window: ['wms', 'surface', 'app'],
    notification: ['app', 'systemui', 'nms']
  };

  // 同一实验两条路径共用坐标，跳过的节点保留在原位，便于对照。
  const maps = {
    boot: ['bootloader', 'kernel', 'zygote', 'init', 'launcher', 'server'],
    stack: ['atms', 'wms', 'app'],
    handler: ['worker', 'looper', 'queue'],
    binderPro: ['proxy', 'binder', 'stub', 'pool'],
    anr: ['worker', 'app', 'ams', 'dispatcher'],
    draw: ['choreographer', 'app', 'surface', 'render'],
    input: ['dispatcher', 'child', 'group'],
    package: ['installer', 'permission', 'pms'],
    memory: ['app', 'lmkd', 'ams'],
    surface: ['app', 'surface', 'buffer'],
    launcher: ['database', 'launcher', 'model'],
    permission: ['app', 'camera', 'ops', 'permission'],
    audio: ['app', 'policy', 'audio'],
    systemui: ['wms', 'wifi', 'systemui'],
    gesture: ['app', 'dispatcher', 'atms', 'launcher'],
    death: ['manager', 'app', 'backup', 'binder'],
    oneway: ['app', 'backup', 'binder'],
    binderWait: ['dispatcher', 'ams', 'app', 'binder', 'backup']
  };

  function positions(keys) {
    const ys = keys.length > 4 ? [6, 119, 232] : [42, 212];
    return Object.fromEntries(keys.map((key, i) => {
      const single = i % 2 === 0 && i === keys.length - 1;
      return [key, [single ? 184 : i % 2 ? 356 : 12, ys[Math.floor(i / 2)], 232, 74]];
    }));
  }

  // 由节点边缘计算曲线，沿反向调用时箭头也反向。标签避开节点，留在行间。
  function route(a, b, method, dense) {
    const [x, y, w, h] = a;
    const margin = Math.max(92, method.length * 5.7 + 14);
    if (a === b) {
      const center = Math.min(600 - margin, Math.max(margin, x + w/2));
      return ['', center, y + h + (dense ? 19 : 22)];
    }
    if (y === b[1]) {
      const right = x < b[0];
      const d = 'M' + (right ? x + w : x) + ' ' + (y + h / 2) + 'H' + (right ? b[0] : b[0] + w);
      return [d, 300, dense ? y + h + 19 : y - 22];
    }
    const down = y < b[1];
    const mid = (y + b[1] + h) / 2;
    const top = down ? y + h : y, end = down ? b[1] : b[1] + h;
    const cx = x + w / 2;
    if (x === b[0]) {
      const offset = Math.min(172, method.length * 4.9 + 24);
      return ['M' + cx + ' ' + top + 'V' + end, cx + (x < 184 ? offset : -offset), mid];
    }
    const right = x < b[0];
    if (Math.abs(x - b[0]) > w) {
      const startX = right ? x + w : x, endX = right ? b[0] : b[0] + w;
      const startY = y + h / 2, endY = b[1] + h / 2;
      return ['M' + startX + ' ' + startY + 'C300 ' + startY + ' 300 ' + endY + ' ' + endX + ' ' + endY, 300, mid];
    }
    const tx = cx + (down ? 0 : right ? 52 : -52);
    const bx = b[0] + w / 2 + (down ? right ? -52 : 52 : 0);
    return ['M' + tx + ' ' + top + 'C' + tx + ' ' + mid + ' ' + bx + ' ' + mid + ' ' + bx + ' ' + end,
      (tx + bx) / 2, mid - (dense ? 0 : 19)];
  }

  // 自由操作、最近任务、通知跳转的参与者随操作变化。上方跟踪本次调用，下方保留最近两个任务。
  function taskPanel(state) {
    const tasks = (state.stacks || []).slice(-2).reverse();
    const rows = tasks.map(task => {
      const pages = task.pages.slice(-2).map(p => p.name + (p.instance == null ? ' (历史)' : ' #' + p.instance));
      return '<div class="task-row' + (task.id === state.taskId ? ' selected' : '') + '">' +
        '<span>Task ' + task.id + '</span><code>' + (task.pages.length > 2 ? '… → ' : '') +
        pages.join(' → ') + '</code></div>';
    }).join('');
    return '<div class="task-preview"><div class="task-heading">最近任务<span>' + (state.focus || 'Launcher') +
      ' · 当前焦点</span></div>' + (rows || '<div class="task-row"><span>Home</span><code>Launcher</code></div>') + '</div>';
  }

  function graph(id, steps, index, icon) {
    const step = steps[index];
    const extended = id !== 'launch' && !Object.hasOwn(layouts, id);
    const local = extended && !maps[id];
    const keys = local ? [...new Set([step.from, step.to])] : maps[id];
    const groups = extended ? positions(keys) : id === 'launch' ? launch :
      Object.fromEntries(layouts[id].map((key, i) => [key, [[28, 47], [370, 47], [199, 248]][i]]));
    const dense = extended && keys.length > 4;
    const types = new Set(Object.keys(groups).map(key => nodes[key][2]));
    const legendText = id === 'boot' ? { ...categories, native: '系统底层', kernel: 'Linux 内核' } : categories;
    const legend = [...types].map(type =>
      '<span class="' + type + '">' + legendText[type] + '</span>').join('');
    const active = step.from + '-' + step.to;
    const participants = new Set((local ? [step] : steps).flatMap(s => [s.from, s.to]));
    const failed = step.error ? ' failed' : '';
    let html = '';
    if (id === 'launch') {
      html += '<div class="server-group">' + icon('server') + 'system_server</div>';
    }
    for (const [key, [x, y, w = 202, h = 68]] of Object.entries(groups)) {
      const [name, description, type, glyph] = nodes[key];
      const role = key === step.to ? 'target' : key === step.from ? 'origin' : participants.has(key) ? '' : 'skipped';
      const subtitle = key === 'app' && id === 'launch' && step.state.pid ?
        '相册 · PID ' + step.state.pid : description;
      const cls = 'actor ' + type + ' ' + role + (role === 'target' ? failed : '') + (w > 300 ? ' wide' : '') +
        (extended && name.length >= 13 ? ' long-name' : '');
      const style = 'left:' + x/6 + '%;top:' + y/4.3 + '%;width:' + w/6 + '%;height:' + h/4.3 + '%';
      html += '<button data-node="' + key + '" class="' + cls + '" style="' + style + '" title="查看 ' + name + ' 的职责">' +
        '<span class="glyph">' + icon(glyph) + '</span><span class="actor-text"><strong>' + name +
        '</strong><span>' + subtitle + '</span></span></button>';
    }

    const edges = new Map();
    if (local && step.from !== step.to) edges.set('current', index);
    if (!local) steps.forEach((s, i) => {
      if (s.from === s.to) return;
      const key = s.from + '-' + s.to;
      const pair = [s.from, s.to].sort().join('-');
      // 往返同一条线时，以当前方向为准。跨越中间列的回调只在该步绘制。
      if (id === 'launch' && ['app-ams', 'atms-app'].includes(key) && i !== index) return;
      if (!edges.has(pair) || index >= i) edges.set(pair, i);
    });
    let arrows = '';
    let label = '';
    for (const i of edges.values()) {
      const {from, to, method} = steps[i];
      const key = from + '-' + to;
      const current = key === active;
      const [d, x, y] = extended ? route(groups[from], groups[to], method, dense) :
        id === 'launch' ? routes[key] : connect(groups[from], groups[to]);
      const style = current ? 'active' + failed : i < index ? 'passed' : 'future';
      const dim = id === 'launch' && ['atms-app', 'app-ams'].includes(active) && !current;
      arrows += '<g class="edge ' + style + (dim ? ' dim' : '') + '" data-jump="' + i + '"><title>' + method +
        '</title><path class="hit" d="' + d + '"/><path class="flow" d="' + d + '" marker-end="url(#' +
        (current ? (failed ? 'danger' : 'now') : i < index ? 'done' : 'later') + ')"/>' +
        (current ? '<circle r="5"><animateMotion dur="1.8s" repeatCount="indefinite" path="' + d + '"/></circle>' : '') + '</g>';
      if (current) label = callout(method, x, y, failed);
    }
    if (extended && step.from === step.to) {
      const [, x, y] = route(groups[step.from], groups[step.to], step.method, dense);
      label = callout(step.method, x, y, failed);
    } else if (step.from === step.to) {
      const [x, y, w = 202] = groups[step.from];
      label = callout(step.method, x + w/2, y + (step.from === 'surface' && id === 'launch' ? -20 : 86), failed);
    }
    const markers = ['later','done','now','danger'].map(name => '<marker id="' + name +
      '" markerUnits="userSpaceOnUse" viewBox="0 0 10 10" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto"><path d="M0 0L10 5 0 10Z"/></marker>').join('');
    const svg = '<svg class="links" viewBox="0 0 600 430" preserveAspectRatio="none" aria-hidden="true"><defs>' + markers + '</defs>' + arrows + '</svg>';
    if (local) html += taskPanel(step.state);
    return {legend, html: '<div class="paper ' + id + (extended ? ' extended-map' : '') + '">' +
      svg + html + label + (id === 'launch' ? '' : values(id, step.state)) + '</div>'};
  }

  function callout(method, x, y, failed) {
    return '<code class="callout' + failed + '" style="left:' + x/6 + '%;top:' + y/4.3 + '%">' + method + '</code>';
  }

  function connect(a, b) {
    if (a[1] === b[1]) return [a[0] < b[0] ? 'M230 81H370' : 'M370 81H230', 300, 60];
    const top = a[1] < b[1] ? a : b;
    const right = top[0] > 300;
    const x = top[0] + 101, end = right ? 364 : 236;
    const d = a === top ? 'M' + x + ' 115C' + x + ' 206 ' + end + ' 155 ' + end + ' 248'
      : 'M' + end + ' 248C' + end + ' 155 ' + x + ' 206 ' + x + ' 115';
    return [d, (x+end)/2, 181];
  }

  function values(id, state) {
    const reply = state.reply;
    const fields = {
      binder: [['请求音量', state.parcel?.value], ['服务端音量', state.volume], ['调用结果', reply?.error || reply?.volume]],
      service: [['服务名', 'audio'], ['服务表', state.services.includes('audio') ? '已注册' : '未注册'],
        ['客户端', reply?.handle ? 'handle ' + reply.handle : reply?.volume ? '音量 ' + reply.volume : reply ? 'null' : '等待查询']],
      window: [['窗口令牌', state.token ? '有效' : '无效'], ['窗口状态', state.window], ['首帧', state.screen === 'gallery' ? '已显示' : '未显示']],
      notification: [['通知渠道', 'backup'], ['NMS 记录', state.notifications.length], ['面板通知', Number(state.screen === 'notification')]]
    };
    const metrics = fields[id] || state.metrics;
    return '<div class="values">' + metrics.map(([label, v]) =>
      '<div>' + label + '<strong>' + (v ?? '—') + '</strong></div>').join('') + '</div>';
  }
  return {graph, nodes};
})();
