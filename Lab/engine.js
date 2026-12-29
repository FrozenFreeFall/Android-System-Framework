function createFrameworkLab() {
  // 可用 <script> 加载或在 Node 中 require。时间、PID、句柄均为教学示例。
  const scenarios = {
    launch: { title: 'Activity 启动', normal: '冷启动', variant: 'hot', alternate: '热启动' },
    binder: { title: 'Binder IPC', normal: '允许调用', variant: 'denied', alternate: '权限不足' },
    service: { title: '系统服务', normal: '正常注册', variant: 'missing', alternate: '未注册' },
    window: { title: '窗口管理', normal: '有效令牌', variant: 'invalid', alternate: '无效令牌' },
    notification: { title: 'SystemUI 通知', normal: '渠道开启', variant: 'blocked', alternate: '渠道关闭' }
  };

  function run(id, variant = 'normal') {
    if (!Object.hasOwn(scenarios, id) || (variant !== 'normal' && variant !== scenarios[id].variant)) {
      throw new RangeError('未知的实验或对照条件');
    }

    // 每次实验都有独立的系统服务表。这里只模拟相册客户端所在的一个 Binder 句柄空间。
    const services = new Map([
      ['activity_task', startActivity], ['activity', startProcess],
      ['window', addWindow], ['notification', enqueueNotification]
    ]);
    if (id !== 'service') services.set('audio', onTransact);
    const handles = new Map();
    const cold = id === 'launch' && variant === 'normal';
    const hot = variant === 'hot';
    let applicationThread = cold ? null : scheduleTransaction;
    const visible = id !== 'launch' && id !== 'window';
    const gallery = 'GalleryActivity';
    const state = {
      pid: cold ? null : 8421,
      // 每项只写一个任务的代表页面，末项为当前选中的任务。
      tasks: cold ? ['Launcher'] : hot ? [gallery, 'Launcher'] : ['Launcher', gallery],
      activity: cold ? '未创建' : hot ? 'STOPPED' : 'RESUMED',
      token: !cold && variant !== 'invalid',
      window: visible ? 'HAS_DRAWN' : hot ? '已隐藏' : '未添加',
      screen: visible ? 'gallery' : 'home',
      volume: 3, notifications: [], parcel: null, reply: null
    };

    const steps = [];
    let time = 0;
    function record(fn, from, to, method, elapsed, title, detail, error) {
      time += elapsed;
      const snapshot = structuredClone({ ...state, services: [...services.keys()] });
      const step = { title, detail, from, to, method, time, state: snapshot, source: fn.name };
      if (error) step.error = error;
      steps.push(step);
    }

    // Activity 与任务由 ATMS 调度，进程由 AMS 管理。这里省略桌面的暂停回调。
    function startActivity() {
      record(startActivity, 'launcher', 'atms', 'startActivity()', 1, '点击相册图标',
        'Launcher 把目标页面写入 Intent，经 Binder 请求 ATMS 启动相册。此时屏幕上仍是桌面。');
      const reuse = state.tasks.includes(gallery);
      state.tasks = state.tasks.filter(name => name !== gallery);
      state.tasks.push(gallery);
      if (reuse) {
        record(startActivity, 'atms', 'atms', 'moveTaskToFront()', 4, '复用已有任务',
          '本次命中后台任务，相册进程、页面实例和窗口都还在。ATMS 把任务移到前台，跳过进程创建。');
      } else {
        state.activity = 'INITIALIZING';
        state.token = true;
        record(startActivity, 'atms', 'ams', 'startProcessAsync()', 5, '建立页面记录',
          'ATMS 建立 ActivityRecord 并准备窗口令牌。相册进程尚未运行，系统把创建进程的工作交给 AMS。');
        services.get('activity')();
      }
      applicationThread(reuse);
    }

    function startProcess() {
      record(startProcess, 'ams', 'zygote', 'startProcess()', 8, '请求创建进程',
        'AMS 通过本地套接字把进程名、应用身份等参数发给 Zygote。这一段通信使用 socket。');
      state.pid = 8421;
      record(startProcess, 'zygote', 'app', 'fork()', 39, '派生相册进程',
        'Zygote 派生子进程，完成身份设置。新进程进入 ActivityThread.main，准备主线程的消息循环。');
      attachApplication();
    }

    function attachApplication() {
      applicationThread = scheduleTransaction;
      record(attachApplication, 'app', 'ams', 'attachApplication()', 11, '连接系统服务',
        '相册向 AMS 注册 ApplicationThread 这个 Binder 回调端。系统有了向新进程派发任务的入口。');
    }

    function scheduleTransaction(reuse) {
      record(scheduleTransaction, 'atms', 'app', 'scheduleTransaction()', reuse ? 4 : 23, '派发生命周期事务',
        reuse ? 'ATMS 通知应用恢复已有页面。应用端的 Binder 回调把恢复工作交给主线程的消息队列。'
          : '系统安排应用初始化，ATMS 再发出启动页面的事务。应用端的 Binder 回调把工作交给主线程。');
      state.activity = 'RESUMED';
      record(scheduleTransaction, 'app', 'app', 'onResume()', reuse ? 6 : 47, '页面进入前台',
        reuse ? '主线程依次执行 onRestart、onStart 和 onResume。原有窗口可以继续使用，还要等待画面显示。'
          : '主线程创建 GalleryActivity，依次执行 onCreate、onStart 和 onResume。首帧还未显示。');
      if (!reuse) services.get('window')();
      else submitFrame();
    }

    // 窗口实验把冷启动中的登记和协商拆开，单独观察令牌不合法的分支。
    function addView() {
      record(addView, 'app', 'app', 'addView()', 1, '连接根视图',
        '应用为 DecorView 创建 ViewRootImpl，预约首次遍历，再通过窗口会话向 WMS 申请登记。');
      services.get('window')();
    }

    function addWindow() {
      if (!state.token) {
        record(addWindow, 'app', 'wms', 'addWindow()', 2, '窗口申请被拒绝',
          'WMS 找不到匹配的 Activity 令牌，拒绝登记。应用收到失败结果后抛出 BadTokenException。',
          'BadTokenException');
        return;
      }
      state.window = 'NO_SURFACE';
      record(addWindow, 'app', 'wms', 'addWindow()', 6, '登记应用窗口',
        'WMS 核对 Activity 令牌，创建 WindowState。此时已有窗口记录，应用还要协商绘制区域。');
      relayoutWindow();
    }

    function relayoutWindow() {
      state.window = 'DRAW_PENDING';
      if (id === 'window') {
        record(relayoutWindow, 'wms', 'app', 'relayoutWindow()', 7, '确定窗口边界',
          '首次遍历时，WMS 响应布局请求，返回窗口边界、系统栏边距和绘制目标。应用据此布局并绘制。');
        record(relayoutWindow, 'app', 'app', 'performDraw()', 8, '绘制视图树',
          '应用在自己的进程里绘制相册内容。WMS 负责窗口层级和可见性，无须逐个管理窗口里的控件。');
      }
      submitFrame();
    }

    function submitFrame() {
      state.window = '已提交';
      record(submitFrame, 'app', 'surface', 'queueBuffer()', 14, '提交画面',
        '应用通过 Surface 提交绘制好的缓冲区。这里合并了绘制完成报告和显示同步，提交时用户还没看到新画面。');
      state.window = 'HAS_DRAWN';
      state.screen = 'gallery';
      record(submitFrame, 'surface', 'surface', 'presentDisplay()', 12, '相册画面上屏',
        '窗口满足显示条件，SurfaceFlinger 组织图层合成并交给显示设备。刷新后，用户才看到相册内容。');
    }

    // 服务发布与查找。名称是约定，句柄由驱动在调用进程内分配。
    function publishAudio() {
      record(publishAudio, 'audio', 'audio', 'onStart()', 1, '初始化音频服务',
        'system_server 在进程内创建音频服务。客户端要按名称发现它，还需要向 ServiceManager 发布接口。');
      if (variant !== 'missing') {
        services.set('audio', onTransact);
        record(publishAudio, 'audio', 'manager', 'addService()', 4, '发布服务接口',
          '系统以 audio 为名称发布 Binder 引用。ServiceManager 在服务表中建立名称到引用的映射。');
      }
      record(publishAudio, 'app', 'manager', 'checkService()', 3, '按名称查询',
        '相册通过约定的句柄 0 找到 ServiceManager，查询 audio。checkService 在服务缺席时直接返回空。');
      const handle = checkService('audio');
      state.reply = { handle };
      if (handle === null) {
        record(publishAudio, 'manager', 'app', 'readStrongBinder()', 2, '未找到服务',
          '本次跳过了发布，服务表中没有 audio。客户端拿不到 Binder 引用，无法继续发起业务调用。', 'SERVICE_NOT_FOUND');
        return;
      }
      record(publishAudio, 'manager', 'app', 'readStrongBinder()', 2, '取得服务引用',
        '服务管理器返回 Binder 引用。驱动在相册进程中为它分配句柄，客户端可以据此构造代理。');
      state.reply = handles.get(handle)({ code: 'getVolume' });
      record(publishAudio, 'app', 'audio', 'getVolume()', 4, '直接调用音频服务',
        '相册利用已有句柄，经 Binder 驱动直接查询音量。后续业务请求可以跳过 ServiceManager。');
    }

    function checkService(name) {
      const endpoint = services.get(name);
      if (!endpoint) return null;
      const handle = handles.size + 1;
      handles.set(handle, endpoint);
      return handle;
    }

    // 教学接口 IAudioLab 使用自定义权限。JSON 仅用来演示普通参数按值传递。
    function setVolume() {
      const handle = checkService('audio');
      const args = { descriptor: 'IAudioLab', code: 'setVolume', value: 7 };
      const bytes = JSON.stringify(args);
      state.parcel = args;
      record(setVolume, 'app', 'app', 'writeInt()', 1, '代理封装请求',
        '相册已取得音频服务代理。教学接口 IAudioLab 把接口标识和目标音量写入请求，并指定事务码。');
      const reply = transact(handle, bytes);
      state.reply = JSON.parse(reply);
      const error = state.reply.error;
      record(setVolume, 'binder', 'app', 'BR_REPLY', 1, error ? '客户端读取异常' : '客户端读取结果',
        error ? '代理读取回复并发现权限异常。同步等待结束，服务端音量仍为原值，客户端可以提示用户调用失败。'
          : '驱动把回复送回相册。代理解包返回值，同步调用结束。单独收到事务提交确认时，调用方仍需等待结果。', error);
    }

    function transact(handle, bytes) {
      const endpoint = handles.get(handle);
      record(transact, 'app', 'binder', 'BC_TRANSACTION', 1, '提交同步事务',
        '调用线程向 Binder 驱动提交目标句柄和请求数据。驱动按进程内的句柄表找到目标，调用线程等待回复。');
      const request = JSON.parse(bytes);
      record(transact, 'binder', 'audio', 'BR_TRANSACTION', 2, '派发到远端线程',
        '驱动把事务送到服务端 Binder 线程。Stub 按接口约定解包，服务端拿到独立的参数副本。');
      const result = endpoint(request);
      const reply = JSON.stringify(result);
      record(transact, 'audio', 'binder', 'BC_REPLY', 1, '服务端提交回复',
        '服务端把处理结果或异常写入回复 Parcel，再向驱动提交回复。此时客户端还没有读取结果。');
      return reply;
    }

    function onTransact(request) {
      if (request.code === 'getVolume') return { volume: state.volume };
      // 权限依据来自服务端的实验配置，客户端的请求体不能决定自己是否有权写入。
      const allowed = request.descriptor === 'IAudioLab' && variant !== 'denied';
      if (allowed) state.volume = request.value;
      record(onTransact, 'audio', 'audio', 'onTransact()', 3, allowed ? '执行音量设置' : '拒绝修改音量',
        allowed ? '教学服务校验接口标识和调用权限，允许本次写入。服务端音量从 3 变为 7，调用线程仍在等待。'
          : '教学服务检查调用身份，发现相册没有写入权限。服务端保留原音量，准备把权限异常送回调用方。');
      return allowed ? { volume: state.volume } : { error: 'SecurityException' };
    }

    // 通知活动记录属于 NMS。SystemUI 收到回调后还要独立构建列表。
    function notify() {
      const notification = { channel: 'backup', title: '照片已备份' };
      record(notify, 'app', 'nms', 'notify()', 1, '提交备份通知',
        '相册为备份渠道创建通知，经 NotificationManager 提交给 NMS。此时通知面板还没有新增内容。');
      services.get('notification')(notification);
    }

    function enqueueNotification(notification) {
      if (variant === 'blocked') {
        record(enqueueNotification, 'nms', 'nms', 'checkChannel()', 2, '通知渠道已关闭',
          '用户已关闭备份渠道，NMS 过滤这次请求。没有新增活动记录，SystemUI 也不会收到发布回调。', 'CHANNEL_BLOCKED');
        return;
      }
      record(enqueueNotification, 'nms', 'nms', 'enqueueNotification()', 2, '检查发布条件',
        'NMS 校验应用身份、通知权限与渠道设置，检查通过后将发布工作排入队列，等待后续处理。');
      state.notifications.push(notification.title);
      record(enqueueNotification, 'nms', 'nms', 'postNotification()', 6, '保存通知记录',
        'NMS 为这次发布保存活动通知记录。服务端已有记录，SystemUI 的通知列表还没有更新。');
      onNotificationPosted();
    }

    function onNotificationPosted() {
      record(onNotificationPosted, 'nms', 'systemui', 'onNotificationPosted()', 3, '回调 SystemUI',
        'NMS 经 Binder 回调 SystemUI 的通知监听器。监听器把新记录交给通知管线，准备过滤、分组和排序。');
      state.screen = 'notification';
      record(onNotificationPosted, 'systemui', 'systemui', 'renderList()', 15, '显示通知卡片',
        'SystemUI 把整理后的通知列表绑定到视图。这里展示展开面板的效果，便于查看相册发出的备份通知。');
    }

    const experiments = { launch: services.get('activity_task'), binder: setVolume,
      service: publishAudio, window: addView, notification: notify };
    experiments[id]();
    return steps;
  }

  return { run, scenarios };
}

if (typeof window !== 'undefined') window.FrameworkLab = createFrameworkLab();
if (typeof module !== 'undefined') module.exports = createFrameworkLab();
