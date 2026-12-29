// 面板与模拟 adb 读取同一份步骤快照。命令只查本地数据，不调用设备或系统 shell。
function createLabMonitor() {
  const tabs = {
    tasks: '任务栈', processes: '进程', windows: '窗口', binder: 'Binder',
    queue: '消息队列', services: '系统服务', layers: '图层'
  };
  const screenFocus = {
    home: 'Launcher', folder: 'Launcher', gallery: 'GalleryActivity', detail: 'PhotoActivity',
    recents: 'Overview', notification: 'NotificationShade', settings: 'SettingsActivity',
    boot: '启动画面', off: '无'
  };
  const serviceNames = {
    activity: ['ActivityManagerService', 'IActivityManager'],
    activity_task: ['ActivityTaskManagerService', 'IActivityTaskManager'],
    window: ['WindowManagerService', 'IWindowManager'],
    package: ['PackageManagerService', 'IPackageManager'],
    audio: ['AudioService', 'IAudioService'],
    notification: ['NotificationManagerService', 'INotificationManager'],
    wifi: ['WiFi Service', 'IWifiManager'],
    backup: ['Backup Service', 'IBackupLab']
  };
  const display = value => value == null ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  const escape = value => display(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const pageName = p => typeof p === 'string' ? p : p.name + (p.instance == null ? '' : ' #' + p.instance);

  function taskList(s) {
    if (s.stacks) {
      const tasks = s.stacks.map(t => ({
        id: t.id, pages: t.pages.map(pageName), selected: t.id === s.taskId
      }));
      tasks.push({ id: 'Home', pages: ['Launcher'], selected: s.taskId == null });
      return tasks;
    }
    return (s.tasks || []).map((name, i) => ({
      id: name === 'Launcher' ? 'Home' : 'App',
      pages: name !== 'Launcher' && s.stack?.length ? s.stack : [name],
      selected: i === s.tasks.length - 1
    }));
  }

  function processList(s, tasks, focus) {
    const names = s.processes ? [...s.processes] : ['system_server', 'Launcher', 'SystemUI'];
    if (s.pid && !names.includes('相册')) names.push('相册');
    if (tasks.some(t => t.pages.some(p => p.startsWith('SettingsActivity')))) names.push('Settings');
    if (s.services?.includes('backup')) names.push('Backup');
    // 示例值依次为 PID、UID、PSS。应用重启更换 PID，UID 与权限实验使用的身份保持一致。
    const example = {
      init: [1, 0, 2], Zygote: [320, 0, 23], system_server: [702, 1000, 124],
      Launcher: [1312, 10042, 42], SystemUI: [1010, 10053, 58], Settings: [9010, 1000, 35],
      Backup: [9040, 10124, 18], 相册: [s.pid, 10123, s.activity === 'RESUMED' ? 86 : s.activity === 'STOPPED' ? 48 : 23]
    };
    const priority = {
      Launcher: ['Launcher', 'Overview'].includes(focus) ? '前台' : '桌面',
      SystemUI: focus === 'NotificationShade' ? '前台' : '可见',
      Settings: focus === 'SettingsActivity' ? '前台' : s.layers?.includes('SettingsActivity') ? '可见' : '缓存',
      Backup: '服务',
      相册: Object.fromEntries(s.metrics || [])['进程级别'] ||
        (s.activity === 'STOPPED' ? '缓存' : s.activity === 'INITIALIZING' ? '启动中' :
          s.activity === 'RESUMED' && !['notification', 'recents'].includes(s.screen) ? '前台' : '可见')
    };
    return [...new Set(names)].map(name => {
      const [pid, uid, pss] = example[name] || [];
      const status = name === '相册' ? s.activity : '运行中';
      return { name, pid, uid, pss, status, priority: priority[name] || '系统常驻' };
    });
  }

  function geometry(s, focus) {
    // 模拟全屏、状态栏和导航栏的边界。坐标为左上角、右下角，单位 px。
    const rotation = s.orientation || 'portrait';
    const [w, h] = rotation === 'landscape' ? [2400, 1080] : [1080, 2400];
    const full = '[0,0][' + w + ',' + h + ']';
    const content = '[0,72][' + w + ',' + (h - 96) + ']';
    const bars = '[0,0][' + w + ',72] + [0,' + (h - 96) + '][' + w + ',' + h + ']';
    const overlay = ['notification', 'recents'].includes(s.screen);
    const names = s.layers || (overlay ? ['GalleryActivity', '系统栏', focus] : [focus, '系统栏']);
    const layers = names.map((name, i) => {
      const covered = overlay && i !== names.length - 1;
      const waiting = ['GalleryActivity', 'PhotoActivity'].includes(name) && s.window !== 'HAS_DRAWN';
      const visible = waiting ? '未显示' : !covered ? '可见' : s.screen === 'notification' ? '部分可见' : '已遮挡';
      const bounds = name === '系统栏' ? bars : overlay && !covered ? full : content;
      return [i, name, visible, bounds];
    }).reverse();
    // 令牌跟随任务中的页面记录。旋转只替换页面实例时，令牌保持不变。
    const task = s.stacks?.findLast(t => t.pages.some(p => p.name !== 'SettingsActivity'));
    const page = task?.pages.at(-1)?.name || (s.screen === 'detail' ? 'PhotoActivity' : 'GalleryActivity');
    const record = (task?.id ?? 'App') + '/' + (task?.pages.length || s.stack?.length || 1);
    const token = s.token ? 'ActivityToken{' + page + '@' + record + '}' : '无有效令牌';
    const galleryFocus = ['GalleryActivity', 'PhotoActivity'].includes(focus);
    const noWindow = ['off', 'boot'].includes(s.screen);
    const focusToken = noWindow ? '—' : galleryFocus ? token : 'WindowToken{' + focus + '}';
    const bounds = noWindow ? '无' : overlay ? full : content;
    const galleryBounds = s.window === 'HAS_DRAWN' && (galleryFocus || s.screen === 'notification') ? content : '无';
    return { rotation, token, layers, focusToken, bounds, galleryBounds };
  }

  function queueList(steps, index) {
    const s = steps[index].state;
    return (s.queue || []).map(item => {
      const message = /^(.+) @ (\d+) ms$/.exec(item);
      if (message) return ['Handler', message[1], 'T+' + message[2] + ' ms', message[1] + '.run()'];
      if (s.transaction || s.parcel) return ['Binder', item, '无定时', 'Stub.onTransact()'];
      if (item.startsWith('输入 ')) {
        const start = steps.slice(0, index + 1).findLast(t => t.method === 'dispatchInputEvent()');
        return ['输入回执', item, start ? 'T+' + (start.time + 5000) + ' ms' : '—', 'finishInputEvent()'];
      }
      if (s.screen === 'boot') return ['包扫描', item, '无定时', 'scanPackage()'];
      return ['BufferQueue', item, '无定时', 'onFrameAvailable()'];
    });
  }

  function snapshot(steps, index) {
    const step = steps[index];
    const s = step.state;
    const tasks = taskList(s);
    const focus = s.focus || screenFocus[s.screen] || '无';
    const services = (s.services || []).map(name => {
      const [implementation, descriptor] = serviceNames[name] || [name, '—'];
      if (name === 'audio' && (step.source === 'publishAudio' || s.parcel?.descriptor === 'IAudioLab')) {
        const ref = steps.slice(0, index + 1).findLast(t => t.state.reply?.handle)?.state.reply.handle;
        return [name, implementation, ref ? 'IAudioLab · handle ' + ref : 'IAudioLab'];
      }
      return [name, implementation, descriptor];
    });
    const transaction = s.transaction || (s.parcel ? {
      caller: 'Gallery', target: s.parcel.descriptor || step.to,
      code: s.parcel.code, status: s.reply?.error || (s.reply ? '收到回复' : '等待回复')
    } : null);
    return {
      tasks, processes: processList(s, tasks, focus), focus, transaction, services,
      ...geometry(s, focus), queue: queueList(steps, index), frames: s.frames || [], s
    };
  }

  function grid(headers, rows, empty) {
    if (!rows.length) return '<div class="mon-empty">' + escape(empty) + '</div>';
    const header = headers.map(h => '<th scope="col">' + escape(h) + '</th>').join('');
    const body = rows.map(row => '<tr>' + row.map((cell, i) =>
      '<td data-label="' + headers[i] + '">' + escape(cell) + '</td>').join('') + '</tr>').join('');
    return '<table class="mon-grid mon-cols-' + headers.length + '"><thead><tr>' + header +
      '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  function entries(rows) {
    return '<dl class="mon-entries">' + rows.map(([k, v]) =>
      '<div><dt>' + escape(k) + '</dt><dd>' + escape(v) + '</dd></div>').join('') + '</dl>';
  }

  function render(tab, steps, index) {
    if (!Object.hasOwn(tabs, tab) || !steps[index]) return '<div class="mon-empty">暂无快照</div>';
    const step = steps[index];
    const { tasks, processes, focus, layers, transaction, rotation, token, services, queue,
      frames, focusToken, bounds, galleryBounds, s } = snapshot(steps, index);
    let info, content;
    if (tab === 'tasks') {
      info = '左侧为栈底，右侧为栈顶';
      content = '<div class="mon-tasks">' + tasks.map(task =>
        '<div class="mon-task' + (task.selected ? ' mon-selected' : '') + '"><strong>' +
        (task.id === 'Home' ? 'Home' : 'Task ' + escape(task.id)) + (task.selected ? ' · 当前' : '') +
        '</strong><div class="mon-path">' + task.pages.map(p => '<span>' + escape(p) + '</span>').join('') +
        '</div></div>').join('') + '</div>';
      if (!tasks.length) content = '<div class="mon-empty">尚未建立任务</div>';
    } else if (tab === 'processes') {
      info = processes.length + ' 个进程 · PSS 为模拟估值';
      content = grid(['进程', 'PID', 'UID', '优先级', '状态', 'PSS'],
        processes.map(p => [p.name, p.pid, p.uid, p.priority, p.status, p.pss == null ? '—' : p.pss + ' MB']), '尚无用户空间进程');
    } else if (tab === 'windows') {
      info = '模拟窗口坐标 · px';
      content = entries([['焦点窗口', focus], ['焦点令牌', focusToken], ['可见区域', bounds], ['屏幕方向', rotation],
        ['相册窗口', s.window], ['相册令牌', token], ['相册可见区', galleryBounds], ['通知记录', s.notifications?.length || 0]]);
    } else if (tab === 'binder') {
      info = transaction?.status || '当前未记录业务事务';
      content = entries([
        ['调用路径', transaction ? transaction.caller + ' → ' + transaction.target : '—'],
        ['事务码', transaction?.code], ['状态', transaction?.status], ['请求 Parcel', s.parcel], ['回复', s.reply]
      ]);
    } else if (tab === 'queue') {
      info = queue.length + ' 项待处理 · 首行为队首';
      content = grid(['类别', '等待项', '到期或期限', '回调'], queue, '当前快照没有待处理项');
      if (s.metrics?.some(([label]) => label === '主线程')) content += entries(s.metrics);
    } else if (tab === 'services') {
      info = services.length + ' 个已注册服务';
      content = grid(['服务名', '实现', 'Binder 接口'], services, '尚未发布系统服务');
    } else {
      info = '从上到下 · 模拟边界单位为 px';
      content = grid(['层序', '图层', '可见性', '边界'], layers, '还没有可显示的图层');
      if (frames.length) content += entries([['缓冲帧', frames.join(' · ')]]);
    }
    return '<div class="mon-panel"><div class="mon-head"><span>' + escape(info) +
      '</span><time>T+' + escape(step.time) + ' ms</time></div>' + content + '</div>';
  }

  const help = [
    '仅查询当前模拟快照，可省略 adb shell 或 dumpsys 前缀。',
    'adb shell dumpsys activity activities    任务与页面实例',
    'adb shell dumpsys window                 窗口和焦点',
    'adb shell dumpsys package                模拟应用包',
    'adb shell dumpsys meminfo                进程内存估值',
    'adb shell dumpsys SurfaceFlinger --list  图层',
    'adb shell service list                   系统服务表',
    'adb shell ps -A                          PID、UID 与优先级',
    'queue                                    实验室队列快照',
    'adb logcat                               截至当前步骤的日志'
  ].join('\n');

  function execute(command, steps, index) {
    const input = String(command).trim().replace(/[ \t]+/g, ' ');
    if (!input || ['help', '--help', '?'].includes(input)) return help;
    if (!steps[index]) return '暂无可查询的模拟快照。';
    const { tasks, processes, focus, layers, rotation, token, services, queue,
      focusToken, bounds, galleryBounds, s } = snapshot(steps, index);
    const cmd = input.replace(/^adb /, '').replace(/^shell /, '').replace(/^dumpsys /, '');
    switch (cmd) {
      case 'activity':
      case 'activity activities':
      case 'activities': {
        const lines = tasks.map(task => 'Task #' + task.id + (task.selected ? ' [当前]' : '') +
          '  ' + task.pages.join(' → '));
        return ['ACTIVITY MANAGER ACTIVITIES', ...lines, 'GalleryActivity=' + s.activity].join('\n');
      }
      case 'window':
      case 'window windows':
      case 'windows':
        return ['WINDOW MANAGER WINDOWS', 'mCurrentFocus=' + focus, 'orientation=' + rotation,
          'mFocusToken=' + focusToken, 'visibleFrame=' + bounds,
          'GalleryWindow=' + s.window, 'GalleryToken=' + token, 'GalleryFrame=' + galleryBounds].join('\n');
      case 'package':
      case 'pm list packages': {
        const packages = [];
        if (s.services?.includes('package') || s.screen !== 'boot' && s.screen !== 'off') {
          packages.push('package:lab.launcher', 'package:lab.gallery');
          if (s.stacks) packages.push('package:lab.settings');
        }
        if (s.installed) packages.push('package:' + s.installed.name + ' versionCode=' + s.installed.version);
        return ['Packages (模拟)', ...packages].join('\n');
      }
      case 'meminfo':
        return ['Total PSS by process (模拟估值)', ...processes.map(p =>
          p.pss + ' MB  ' + p.name + ' (pid ' + p.pid + ')')].join('\n');
      case 'SurfaceFlinger':
      case 'SurfaceFlinger --list':
      case 'layers':
        return ['Layers (从上到下，模拟边界 px)', ...layers.map(row => row.join('  '))].join('\n');
      case 'service list':
      case 'services':
        return ['Found ' + services.length + ' services', ...services.map(([name, type, ref], i) =>
          i + '  ' + name + '  [' + ref + ']  ' + type)].join('\n');
      case 'ps':
      case 'ps -A':
        return ['PID\tUID\tNAME\tPRIORITY\tSTATE',
          ...processes.map(p => [p.pid, p.uid, p.name, p.priority, p.status].join('\t'))].join('\n');
      case 'queue':
        return ['类别\t等待项\t到期或期限\t回调', ...queue.map(row => row.join('\t'))].join('\n');
      case 'logcat':
      case 'logcat -d':
        return steps.slice(0, index + 1).map(step =>
          'T+' + step.time + 'ms ' + (step.error ? 'E' : 'I') + ' ' + step.from + ' → ' + step.to +
          '  ' + step.method + '  ' + step.title + (step.error ? '  ' + step.error : '')).join('\n');
      default:
        return '不支持这条模拟命令。输入 help 查看可用命令。';
    }
  }
  return { tabs, render, execute };
}

if (typeof window !== 'undefined') window.LabMonitor = createLabMonitor();
if (typeof module !== 'undefined') module.exports = createLabMonitor();
