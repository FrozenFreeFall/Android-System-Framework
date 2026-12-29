// 与预设场景共用的手机状态机。每次操作产出一个或多个可回放的快照。
function createRuntime() {
  const scenarios = {
    systemui: {title:'状态栏与快捷设置', normal:'切换成功', alternate:'策略限制', variant:'restricted', chapter:29,
      summary:'展开通知面板，跟踪快捷开关请求与服务回调，观察状态栏如何更新。', tip:'开关收到点击和系统确认状态是两个时刻。'},
    recents: {title:'最近任务', normal:'进程存活', alternate:'后台回收', variant:'reclaimed', chapter:30,
      summary:'打开概览，选择上一张任务卡片，比较进程存活与已回收时的恢复过程。', tip:'快照和历史任务可以在进程退出后继续存在。'},
    gesture: {title:'全局手势', normal:'应用内滑动', alternate:'系统接管', variant:'home', chapter:30,
      summary:'从屏幕底部滑动，观察系统手势接管时原来的触摸目标会收到什么。', tip:'系统拿到输入后，应用需要取消原先的触摸状态。'},
    pending: {title:'点击通知与跳转', normal:'有效凭据', alternate:'已取消', variant:'cancelled', chapter:29,
      summary:'点击照片备份通知，沿 PendingIntent 的发送路径回到相册。', tip:'通知仍在面板上，不代表它关联的 PendingIntent 仍然有效。'},
    death: {title:'Binder 服务死亡', normal:'服务在线', alternate:'进程退出', variant:'dead', chapter:12,
      summary:'监听独立备份服务的死亡通知，在请求过程中结束远端进程，再恢复连接。', tip:'收到死亡通知后丢弃旧代理，重新查找服务。非幂等请求不能盲目重试。'},
    oneway: {title:'同步与 oneway', normal:'同步调用', alternate:'oneway', variant:'async', chapter:12,
      summary:'比较客户端恢复时刻和服务端实际执行完毕的时刻。', tip:'远程 oneway 调用没有业务回复。观察同一对象上的第二个请求何时开始。'},
    binderWait: {title:'ANR 与远程等待', normal:'快速返回', alternate:'远端阻塞', variant:'timeout', chapter:22,
      summary:'主线程处理输入时发起同步调用，追踪回复延迟如何影响输入回执。', tip:'对照模拟输入期限、服务端执行时间和回执时间。'},
    workshop: {title:'自由操作', normal:'交互模式', chapter:14,
      summary:'操作手机，观察任务栈、窗口和进程。回放时继续操作会从最近完成的动作分支。'}
  };
  const nodes = {
    backup:['Backup','备份服务进程','app','server','独立的教学服务。它的进程可以退出并重新发布接口，客户端要重新取得代理。'],
    wifi:['Wi-Fi 服务','连接管理','system','swap','接收快捷设置请求并报告无线连接状态。这里将控制器和 Wi-Fi 服务合并展示。'],
    settings:['Settings','设置进程','app','window','独立于相册的设置应用，用作多任务切换示例。']
  };
  const modes = ['standard','singleTop','singleTask','singleInstance'];
  const screens = {GalleryActivity:'gallery', PhotoActivity:'detail', SettingsActivity:'settings'};
  const titles = {home:'Launcher', notification:'NotificationShade', recents:'Overview'};
  function session() {
    const steps = [];
    let time = 0, serial = 0, nextId = 20, pidSerial = 8420;
    const s = {
      pid:null, screen:'home', stacks:[], taskId:null, orientation:'portrait', wifi:true, bluetooth:true,
      volume:3, tasks:['Launcher'], activity:'未创建', token:false, window:'未添加',
      services:['activity','activity_task','window','notification','package','audio','wifi'],
      notifications:[], parcel:null, reply:null, queue:[], layers:[], pending:false, folder:false
    };
    const current = () => s.stacks.find(t => t.id === s.taskId);
    const top = () => current()?.pages.at(-1);
    function record(from,to,method,title,detail,delay=2,error) {
      time += delay;
      const page = top();
      s.tasks = s.stacks.map(t => t.pages.at(-1).name);
      if (s.taskId == null) s.tasks.push('Launcher');
      else s.tasks.unshift('Launcher');
      s.focus = titles[s.screen] || ({gallery:'GalleryActivity',detail:'PhotoActivity',settings:'SettingsActivity'})[s.screen] || 'Launcher';
      s.layers = [s.screen === 'notification' || s.screen === 'recents' ? page?.name || 'Launcher' : s.focus, '系统栏'];
      if (s.screen === 'notification' || s.screen === 'recents') s.layers.push(s.focus);
      s.stack = current()?.pages.map(p => p.name + ' #' + p.instance) || [];
      s.metrics = [['任务',s.taskId ?? 'Home'],['实例',page ? '#' + page.instance : '—'],['相册 PID',s.pid ?? '—']];
      const source = method === 'startActivity()' || (method === 'onPause()' && to === 'atms') ? 'open' :
        ['startProcess()', 'attachApplication()', 'onCreate()'].includes(method) ||
        (from === 'atms' && method !== 'onPause()') ? 'resume' : 'operate';
      steps.push({from,to,method,title,detail,time,source,state:structuredClone(s),...(error ? {error} : {})});
    }
    function task() {
      return {id:++nextId, pages:[]};
    }
    function foreground(t) {
      s.stacks = s.stacks.filter(other => other !== t);
      s.stacks.push(t);
      s.taskId = t.id;
    }
    function resume(method, title, detail) {
      const page = top();
      const settings = page?.name === 'SettingsActivity';
      if (!page || settings) {
        s.activity = s.pid ? 'STOPPED' : s.lastPid ? '进程已回收' : '未创建';
        s.window = s.pid ? '已隐藏' : '未添加';
        s.token = Boolean(s.pid);
      } else {
        if (!s.pid) {
          s.pid = ++pidSerial;
          s.activity = 'INITIALIZING';
          record('ams','zygote','startProcess()', '申请相册进程', 'AMS 请求派生应用，示例 PID 为 ' + s.pid + '。',32);
          record('app','ams','attachApplication()', '注册应用回调', '将应用的回调端交给系统，再由应用主线程准备页面。',12);
        }
        if (page.instance == null) {
          page.instance = ++serial;
          record('atms','app','onCreate()', '恢复已保存的页面', '旧实例已销毁。新实例从历史任务和保存状态恢复，原实例不会复活。',12);
        }
        s.activity = 'RESUMED';
        s.token = true;
        s.window = 'HAS_DRAWN';
      }
      s.screen = screens[page?.name] || 'home';
      record('atms', settings ? 'settings' : page ? 'app' : 'launcher',method,title,detail,9);
    }
    function open(name, mode, fromLauncher = false) {
      const old = top();
      const single = mode === 'singleTask' || mode === 'singleInstance';
      let target = s.stacks.findLast(t => (single || fromLauncher) &&
        (mode !== 'singleInstance' || t.exclusive) && t.pages.some(p => p.name === name));
      if (!target && name === 'SettingsActivity' && mode === 'singleTop' && old?.name === name) target = current();
      if (!target && name !== 'SettingsActivity' && mode !== 'singleInstance' && !current()?.exclusive && old?.name !== 'SettingsActivity') target = current();
      if (!target) target = task();
      const pos = target.pages.findIndex(p => p.name === name);
      const bring = fromLauncher && pos === 0 && !single;
      if (old && current() !== target) {
        record(old.name === 'SettingsActivity' ? 'settings' : 'app','atms','onPause()', '原页面暂停', '任务 ' + s.taskId + ' 留在历史中，准备切换到任务 ' + target.id + '。');
      }
      foreground(target);
      if (bring) {
        resume('onResume()', '恢复任务', '将已有任务移到前台，继续显示任务顶部的页面。');
        return;
      }
      const reuse = single ? pos >= 0 : mode === 'singleTop' && top()?.name === name;
      if (reuse) {
        const removed = single ? target.pages.splice(pos+1).length : 0;
        if (top().instance == null) resume('onResume()', '恢复历史记录','从保留的任务记录重建页面实例。');
        else resume('onNewIntent()', '复用页面实例', mode + ' 命中实例 #' + top().instance + '，清理其上方 ' + removed + ' 个页面。');
      } else {
        target.exclusive = mode === 'singleInstance';
        target.pages.push({name,instance:++serial});
        record(fromLauncher ? 'launcher' : 'app','atms','startActivity()', '页面记录入栈', name + ' 以 ' + mode + ' 进入任务 ' + target.id + '。');
        resume('onResume()', '显示新页面','执行 onCreate → onStart → onResume，窗口提交首帧。实例 #' + serial + '。');
      }
    }
    function operate(action, mode = 'standard', option) {
      if (!modes.includes(mode)) throw new RangeError('未知启动模式');
      const page = top();
      if (action === 'init') {
        record('launcher','launcher','onResume()', '桌面已就绪','点击相册、设置或下方的操作按钮。运行过程可以逐步回看。');
      } else if (action === 'gallery' || action === 'settings' || action === 'detail') {
        const name = action === 'settings' ? 'SettingsActivity' : action === 'gallery' ? 'GalleryActivity' : 'PhotoActivity';
        open(name, mode, action !== 'detail' && s.screen === 'home');
      } else if (action === 'home') {
        if (page) {
          if (page.name !== 'SettingsActivity') s.activity = 'PAUSED';
          record('atms',page.name === 'SettingsActivity' ? 'settings' : 'app','onPause()', '应用让出前台','Home 保留任务和页面，应用随后进入停止状态。');
        }
        s.taskId = null;
        resume('startHome()', '回到桌面','Launcher 恢复显示。任务仍可从最近任务页找回。');
      } else if (action === 'back') {
        if (['recents','notification','folder'].includes(s.screen)) {
          resume('onBackPressed()', '关闭覆盖层','恢复被面板遮挡的页面，不弹出 Activity。');
        } else if (!page) {
          record('launcher','launcher','onBackPressed()', '已在桌面','当前没有待返回的应用页面。');
        } else {
          const t = current();
          if (t.pages.length === 1 && page.name !== 'PhotoActivity') {
            s.taskId = null;
            resume('moveTaskToBack()', '根任务退到后台','本例按现代 Android 的桌面入口行为处理根页面返回。任务仍然存在。');
          } else {
            t.pages.pop();
            if (!t.pages.length) {
              s.stacks.pop();
              s.taskId = s.stacks.at(-1)?.id ?? null;
            }
            resume('finishActivity()', '返回上一页',page.name + ' 实例 #' + page.instance + ' 已出栈。');
          }
        }
      } else if (action === 'rotate') {
        s.orientation = s.orientation === 'portrait' ? 'landscape' : 'portrait';
        record('wms','atms','updateConfiguration()', '配置变化','WMS 计算新的显示边界。本例应用没有自行处理方向变化。');
        if (page) {
          const old = page.instance;
          page.instance = ++serial;
          resume('relaunchActivity()', '重建 Activity','保存页面状态，销毁 #' + old + ' 并创建 #' + serial + '。任务 ID 和进程保持不变。');
        }
      } else if (action === 'recent') {
        record('systemui','launcher','startRecentsActivity()', '请求最近任务','系统通过概览代理将操作交给桌面。');
        s.screen = 'recents';
        record('atms','launcher','getRecentTasks()', '展示任务卡片','按最近使用顺序列出 ' + s.stacks.length + ' 个任务，卡片可以来自历史快照。');
      } else if (action === 'switch') {
        const target = s.stacks.find(t => t.id === Number(option));
        if (!target) throw new RangeError('无此任务');
        foreground(target);
        record('launcher','atms','startActivityFromRecents()', '选择任务 ' + target.id,'使用任务 ID 找回 ActivityRecord，检查对应进程。');
        resume('onResume()', '恢复任务栈顶','显示 ' + top().name + '，保留已有的返回路径。');
      } else if (action === 'reclaim') {
        if (s.pid && (!page || page.name === 'SettingsActivity')) {
          s.lastPid = s.pid;
          s.pid = null;
          for (const t of s.stacks) for (const p of t.pages) {
            if (p.name !== 'SettingsActivity') p.instance = null;
          }
          s.token = false;
          s.window = '未添加';
          s.activity = '进程已回收';
          record('lmkd','ams','processDied()', '后台进程被回收','PID ' + s.lastPid + ' 消失，任务保留历史记录。选择任务卡片可恢复。');
        } else record('ams','ams','getProcessState()', '没有可回收的相册进程','先启动相册再按 Home。这里只模拟回收后台缓存进程。');
      } else if (action === 'notify') {
        s.pending = true;
        s.notifications = ['照片已备份'];
        record('app','nms','notify()', '提交备份通知','备份方创建指向照片详情的 PendingIntent，NMS 保存活动通知。');
        record('nms','systemui','onNotificationPosted()', '状态栏出现图标','点击状态栏或向下滑动，再点击通知卡片。');
      } else if (action === 'shade') {
        record('systemui','wms','expandNotificationsPanel()', '请求展开面板','SystemUI 处理下拉手势并调整面板窗口。');
        s.screen = 'notification';
        record('wms','systemui','setExpansion()', '通知面板已展开','面板取得输入焦点，原任务留在下方。点击快捷开关可查看状态回调。');
      } else if (action === 'wifi' || action === 'bluetooth') {
        const wifi = action === 'wifi';
        const target = wifi ? 'wifi' : 'bluetooth';
        const name = wifi ? '无线网络' : '蓝牙';
        record('systemui','systemui','handleClick()', '点击' + name + '开关','快捷磁贴发出状态变更请求。');
        record('systemui',target,wifi ? 'setWifiEnabled()' : 'setEnabled()', '服务校验请求','服务端依据模拟策略决定是否切换。');
        if (!option) s[action] = !s[action];
        record(target,'systemui','handleUpdateState()',option ? '策略拒绝切换' : '磁贴更新', option ? '策略禁止修改。回调仍携带原来的状态。' : name + (s[action] ? '已开启。' : '已关闭。') + '磁贴按回调结果更新。',10,option ? 'POLICY_REJECTED' : null);
      } else if (action === 'tap') {
        if (!s.notifications.length) return;
        record('systemui','nms','onNotificationClicked()', '点击备份通知','SystemUI 找到通知点击动作，并向系统报告点击。');
        if (!s.pending) {
          record('systemui','ams','send()', '凭据已取消','系统拒绝已失效的点击动作，本次未启动应用。',2,'CanceledException');
          return;
        }
        s.notifications = [];
        record('systemui','ams','send()', '发送 PendingIntent','系统按创建者提供的动作处理请求。本例通知启用了点击自动清除。');
        if (top()?.name !== 'GalleryActivity') open('GalleryActivity','singleTask');
        open('PhotoActivity','singleTop');
      } else if (action === 'group') {
        s.folder = !s.folder;
        record('launcher','database','moveItemInDatabase()',s.folder ? '建立工具文件夹' : '移出工具文件夹','更新桌面记录中的容器和排序，重新绑定图标。');
      } else if (action === 'folder') {
        s.screen = 'folder';
        record('launcher','launcher','openFolder()', '展开工具文件夹','点击图标打开应用，按返回关闭文件夹。');
      } else throw new RangeError('未知设备操作');
    }
    return {operate,steps,state:s,record};
  }

  function run(id, variant = 'normal') {
    if (!Object.hasOwn(scenarios,id) || (variant !== 'normal' && variant !== scenarios[id].variant)) throw new RangeError('未知实验或条件');
    const {operate,steps,state:s,record} = session();
    const alt = variant !== 'normal';
    function binderCalls() {
      const sync = id !== 'oneway' || !alt;
      const duration = id === 'binderWait' && alt ? 5400 : 38;
      const death = id === 'death';
      s.services.push('backup');
      s.transaction = {caller:'Gallery',target:'Backup',code:'syncPhotos',status:'准备'};
      s.parcel = {album:7,flags:sync ? 0 : 'FLAG_ONEWAY'};
      if (death) record('app','binder','linkToDeath()', '注册死亡监听','客户端取得备份服务代理，为它登记死亡通知。');
      if (id === 'binderWait') record('dispatcher','app','dispatchInputEvent()', '派发输入事件','本例为输入回执设置 5000 ms 的模拟期限。');
      s.queue.push('syncPhotos #1');
      s.transaction.status = sync ? '等待回复' : '已提交';
      record('app','binder','transact()',sync ? '同步提交' : '提交 oneway','相册发起远端调用。驱动按句柄定位独立的备份服务。');
      if (death && alt) {
        s.services.pop();
        s.transaction.status = '远端退出';
        s.queue = [];
        s.reply = {error:'DeadObjectException'};
        record('backup','binder','processDied()', '远端进程退出','事务尚未完成，代理已经失效，客户端必须处理调用异常。',5,'DeadObjectException');
        record('binder','app','binderDied()', '清除失效代理','死亡通知和调用异常都可能先到，清理要能重复执行。');
        s.services.push('backup');
        s.transaction.status = '已重新连接';
        record('app','manager','checkService()', '重新获取引用','服务重新注册后，客户端查询新接口。没有直接重试可能已生效的请求。',20);
        return;
      }
      record('binder','app','BR_TRANSACTION_COMPLETE',sync ? '确认已提交' : '调用线程继续执行',sync ? '提交确认与业务回复分开，调用线程仍在等待。' : '代理结束等待，远端还没处理完。');
      if (!sync) {
        s.queue.push('syncPhotos #2');
        record('app','binder','transact()', '发出第二个请求','本例两个 oneway 事务发送到同一个 Binder 节点，按顺序处理。');
      }
      if (duration > 5000) {
        s.transaction.status = '输入等待超时';
        record('dispatcher','ams','inputDispatchingTimedOut()', '输入超时','应用主线程仍等待服务端返回。对照未完成输入和 Binder 调用栈定位远端延迟。',5000,'Input ANR');
      }
      while (s.queue.length) {
        const request = s.queue.shift();
        s.transaction.status = '已处理 ' + request;
        record('binder','backup','onTransact()', '远端执行 ' + request.slice(-2),'服务端解包并处理 ' + request + '。' + (sync ? '准备写回结果。' : '无需发送业务回复。'),duration > 5000 ? duration-5000 : duration);
      }
      if (sync) {
        s.reply = {synced:true};
        s.transaction.status = '收到回复';
        record('backup','app','BR_REPLY', '调用线程恢复','经过 Binder 驱动收到回复，应用线程可以继续处理工作。');
      }
      if (id === 'binderWait') record('app','dispatcher','finishInputEvent()', '回执到达',alt ? '回复已经迟到。把同步等待移到工作线程并及时完成输入处理。' : '在输入期限内提交回执。');
    }
    function swipe() {
      record('dispatcher','app','onMotionEvent()', '按下屏幕底部','触摸先交给前台窗口，手势监视器同时观察。');
      if (!alt) {
        record('app','app','ACTION_MOVE', '应用消费滑动','未达到系统手势条件，相册列表处理滚动。');
        record('app','app','ACTION_UP', '手势结束','应用收到抬起事件，仍处于前台。');
      } else {
        record('launcher','dispatcher','pilferPointers()', '桌面手势接管','概览手势识别成功，请求把本次触摸流交给手势处理端。');
        record('dispatcher','app','ACTION_CANCEL', '应用收到取消','相册结束拖动并清理按压状态，不再等待本次 UP。');
        operate('home');
      }
    }
    if (id === 'workshop') operate('init');
    else if (id === 'systemui') { operate('shade'); operate('wifi','standard',alt); }
    else if (id === 'recents') {
      operate('gallery'); operate('settings');
      if (alt) operate('reclaim');
      operate('recent'); operate('switch','standard',s.stacks[0].id);
    } else if (id === 'pending') {
      operate('notify'); operate('shade');
      if (alt) {
        s.pending = false;
        record('app','ams','cancel()', '撤销凭据','创建者撤销 PendingIntent，通知卡片仍留在面板上。');
      }
      operate('tap');
    } else {
      s.pid = 8421;
      s.activity = 'RESUMED';
      s.window = 'HAS_DRAWN';
      s.token = true;
      s.screen = 'gallery';
      s.stacks.push({id:21,pages:[{name:'GalleryActivity',instance:1}]});
      s.taskId = 21;
      if (id === 'gesture') swipe();
      else binderCalls();
    }
    for (const step of steps) {
      if (['death','binderWait','oneway'].includes(id)) {
        step.source = 'binderCalls';
        const state = step.state;
        state.metrics = [['事务',state.parcel.flags || '同步'],['队列',state.queue.length],['回复',state.reply?.error || (state.reply ? '已收到' : '无')]];
      } else if (id === 'gesture') {
        if (step.method !== 'startHome()') step.source = 'swipe';
        step.state.metrics = [['目标',step.to === 'launcher' ? '桌面' : '应用'],['手势',alt ? '上滑回家' : '滚动'],['界面',step.state.screen === 'home' ? '桌面' : '相册']];
      } else if (id === 'systemui') {
        const state = step.state;
        state.metrics = [['面板',state.screen === 'notification' ? '已展开' : '收起'],['Wi-Fi',state.wifi ? '已开' : '已关'],['策略',alt ? '受限' : '允许']];
      } else if (id === 'pending') {
        const state = step.state;
        state.metrics = [['通知数',state.notifications.length],['凭据',state.pending ? '有效' : '已取消'],['前台任务',state.taskId || '桌面']];
        if (step.method === 'cancel()') step.source = 'run';
      }
    }
    return steps;
  }
  nodes.bluetooth = ['蓝牙服务','蓝牙状态','system','swap','处理打开和关闭蓝牙的模拟请求，状态回调驱动磁贴更新。'];
  return {scenarios, nodes, session, run, modes};
}
if (typeof window !== 'undefined') window.RuntimeLab = createRuntime();
if (typeof module !== 'undefined') module.exports = createRuntime();
