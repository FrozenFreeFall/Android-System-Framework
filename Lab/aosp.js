// 方法与行号固定到同一份公开源码。教学事件用 aliases 关联最贴近的真实实现。
function createAospLab() {
  'use strict';
  const tag = 'android-14.0.0_r1';
  function tree(repo, directory = '') {
    return (file, line, name, params, role, principle, upstream, downstream, aliases = '') => {
      const path = directory + file;
      const owner = file.split('/').at(-1).split('.')[0];
      const method = name.includes('.') ? name : owner + '.' + name;
      const url = 'https://android.googlesource.com/platform/' + repo + '/+/' + tag + '/' + path + '#' + line;
      return { method, path: repo + '/' + path, url, line, role, params, principle, upstream, downstream,
        aliases: aliases ? aliases.split(' ') : [] };
    };
  }
  const base = tree('frameworks/base');
  const core = tree('frameworks/base', 'core/java/android/');
  const server = tree('frameworks/base', 'services/core/java/com/android/server/');
  const ui = tree('frameworks/base', 'packages/SystemUI/src/com/android/systemui/');
  const native = tree('frameworks/native');
  const binder = tree('frameworks/native', 'libs/binder/');
  const gui = tree('frameworks/native', 'libs/gui/');
  const input = tree('frameworks/native', 'services/inputflinger/dispatcher/');
  const av = tree('frameworks/av');
  const launcher = tree('packages/apps/Launcher3', 'src/com/android/launcher3/');
  const quick = tree('packages/apps/Launcher3', 'quickstep/src/com/android/quickstep/');
  const memory = tree('system/memory/lmkd');

  // Activity、任务、进程与窗口
  const start = server('wm/ActivityTaskManagerService.java', 1210, 'startActivity',
    'caller、callingPackage、intent、resultTo', '接收应用的页面启动请求。',
    '服务端结合调用身份和目标用户处理请求，随后由 ActivityStarter 决定任务归属及是否复用。', 'Instrumentation', 'ActivityStarter', 'moveTaskToFront');
  const fork = server('am/ProcessList.java', 1725, 'startProcessLocked',
    'app、hostingRecord、zygotePolicyFlags', '准备应用进程的身份、入口和派生参数。',
    '没有可用进程时，AMS 通过进程管理代码请求 Zygote 派生。请求发出与进程完成注册分属两个阶段。', 'AMS', 'ZygoteProcess', 'startProcessAsync startProcess fork');
  const attach = server('am/ActivityManagerService.java', 4789, 'attachApplication',
    'thread、startSeq', '接收应用进程提交的 ApplicationThread 回调端。',
    '系统核对进程身份和启动序号，随后通过回调端安排应用初始化及待启动页面。', 'ActivityThread.attach', 'attachApplicationLocked');
  const launch = core('app/ActivityThread.java', 3653, 'performLaunchActivity',
    'r、customIntent', '在应用主线程创建新的 Activity 实例。',
    'ActivityClientRecord 描述待创建的页面。Instrumentation 负责实例化并驱动 onCreate，恢复时可带上保存的状态。', 'handleLaunchActivity', 'Instrumentation.callActivityOnCreate', 'onCreate addChild');
  const resume = core('app/ActivityThread.java', 4986, 'handleResumeActivity',
    'r、finalStateRequest、isForward、reason', '处理页面恢复，按需把根视图加入窗口。',
    '生命周期恢复与首帧显示之间还隔着窗口登记、布局、绘制及合成。复用已有窗口时可跳过首次添加。', 'ResumeActivityItem', 'WindowManager.addView', 'onResume onRestart');
  const home = server('wm/RootWindowContainer.java', 1426, 'startHomeOnTaskDisplayArea',
    'userId、reason、taskDisplayArea', '为目标用户和显示区域选择桌面入口。',
    '系统解析 Home 意图并检查显示区域能否启动该桌面。已有任务和进程可被复用。', 'RootWindowContainer', 'ActivityStartController.startHomeActivity', 'startHomeActivity startHome');
  const wmAdd = server('wm/WindowManagerService.java', 1431, 'addWindow',
    'session、client、attrs.token、displayId', '核对窗口类型、权限、显示区域与令牌。',
    '普通 Activity 窗口需要可用的应用令牌。失败时服务端返回错误码，应用侧可据此抛出 BadTokenException。', 'Session.addToDisplayAsUser', 'WindowState');
  const relayout = server('wm/WindowManagerService.java', 2175, 'relayoutWindow',
    'client、requestedWidth、requestedHeight、viewVisibility', '协商窗口边界、可见性和绘制目标。',
    '窗口需要与系统栏、输入法等共同布局。具体子控件的测量和放置仍在应用内完成。', 'ViewRootImpl.relayoutWindow', '窗口布局与 SurfaceControl');
  const traverse = core('view/ViewRootImpl.java', 2907, 'performTraversals',
    '无显式参数，关注 mView 和 mLayoutRequested', '按本次状态安排测量、布局和绘制。',
    '一次遍历可能多次测量，也可能跳过某些阶段。帧回调开始时，像素尚未必准备好。', 'doTraversal', 'performMeasure / performLayout / performDraw', 'measure layout performDraw');
  const queue = gui('BufferQueueProducer.cpp', 831, 'queueBuffer',
    'slot、input、output', '提交指定槽位的缓冲区与同步信息。',
    '入队后消费端可收到通知。生产者交出的同步信号约束何时能读取新像素。', 'Surface', 'BufferQueue 消费端');
  const compose = native('services/surfaceflinger/SurfaceFlinger.cpp', 2566, 'composite',
    'frameTime、vsyncId', '驱动可见图层的合成与显示提交。',
    'SurfaceFlinger 与硬件合成器协调处理图层。应用提交缓冲区的时刻可能早于实际刷新。', 'SurfaceFlinger.commit', 'CompositionEngine / HWC', 'presentDisplay VSync');

  // 同步 Binder、线程池、死亡通知与系统服务
  const parcel = core('os/Parcel.java', 1069, 'writeInt',
    'val', '按接口约定写入一个整型参数。',
    '接收方按约定的类型和顺序读取。本实验用 JSON 模拟普通数据的按值传递，真实 Parcel 使用二进制编码。', 'AIDL Proxy', 'nativeWriteInt', 'writeToParcel');
  const proxy = core('os/BinderProxy.java', 526, 'transact',
    'code、data、reply、flags', '把 Java 代理的一笔事务转交本地 Binder 库。',
    '事务码标识操作，flags 可指定 FLAG_ONEWAY。跨进程调用与直接调用本地实现的调度方式不同。', 'AIDL Proxy', 'transactNative');
  const transact = binder('IPCThreadState.cpp', 807, 'transact',
    'handle、code、data、reply、flags', '向驱动提交目标句柄、请求数据和事务标志。',
    '同步路径等待业务回复。跨进程 oneway 不等服务端完成业务，相同 Binder 节点上的异步事务依次派发。', 'BpBinder.transact', 'writeTransactionData / waitForResponse', 'BC_TRANSACTION');
  const pool = binder('IPCThreadState.cpp', 727, 'joinThreadPool',
    'isMain', '让线程加入 Binder 线程池并循环处理驱动命令。',
    '空闲线程不足时请求可能排队。实验固定两个线程，真实服务还受池配置和嵌套调用影响。', 'Binder 工作线程', 'getAndExecuteCommand', 'waitForThread');
  const receive = binder('IPCThreadState.cpp', 1274, 'executeCommand',
    'cmd', '解释驱动交付的命令，包括 BR_TRANSACTION。',
    '服务线程从事务数据定位目标 Binder 对象，再调用它的事务处理入口。业务逻辑由服务实现决定。', 'Binder 驱动', 'BBinder.transact', 'BR_TRANSACTION');
  const stub = core('os/Binder.java', 1256, 'execTransact',
    'code、dataObj、replyObj、flags', '把本地事务交给 Java Binder 实现。',
    '框架还原 Parcel 后分派给 onTransact。生成的 Stub 按事务码解包，具体服务再校验权限、处理业务。', 'JavaBBinder', 'Stub.onTransact', 'onTransact');
  const reply = binder('IPCThreadState.cpp', 994, 'sendReply',
    'reply、flags', '服务线程向驱动提交同步事务回复。',
    'BC_REPLY 表示服务端正在发回结果。客户端读到对应的 BR_REPLY 后才能解包。', 'executeCommand', 'Binder 驱动', 'BC_REPLY');
  const wait = binder('IPCThreadState.cpp', 1004, 'waitForResponse',
    'reply、acquireResult', '处理驱动发来的提交确认、回复或错误。',
    'BR_TRANSACTION_COMPLETE 确认提交。需要回复的同步调用继续等待 BR_REPLY 或错误。主线程在此等待会推迟输入处理。', 'IPCThreadState.transact', '调用端 Proxy', 'BR_TRANSACTION_COMPLETE BR_REPLY');
  const check = core('os/ServiceManager.java', 225, 'checkService',
    'name', '按名字查询当前已发布的服务。',
    '查询不等待服务启动。查不到时返回空引用，拿到新代理后才有条件重新发起调用。', '服务客户端', 'IServiceManager.checkService', 'readStrongBinder');

  // 通知与快捷设置
  const post = core('app/NotificationManager.java', 686, 'notifyAsUser',
    'tag、id、notification、user', '把通知内容和目标用户交给系统服务。',
    '相同应用与用户下，tag 和 id 可用来更新既有通知。点击动作还要独立检查 PendingIntent。', 'NotificationManager.notify', 'INotificationManager', 'notify');
  const listen = ui('statusbar/NotificationListener.java', 140, 'onNotificationPosted',
    'sbn、rankingMap', '接收新通知和排序信息。',
    '监听端转交给 SystemUI 的通知管线。记录存在、通知通过过滤与视图显示是不同阶段。', 'NMS 通知监听分发', 'NotificationHandler');
  const expansion = ui('shade/QuickSettingsController.java', 782, 'setExpansionHeight',
    'height', '更新快捷设置的展开高度和展开状态。',
    '下拉面板与快捷设置有各自的进度。普通单栏布局里，通知面板展开时快捷设置仍可能处于紧凑状态。', '下拉触摸或动画', 'updateExpansion', 'expandNotificationsPanel setExpansion');
  const tile = ui('qs/tileimpl/QSTileImpl.java', 439, 'handleRefreshState',
    'arg', '请求磁贴重新计算状态并通知所绑定的视图。',
    '子类根据控制器的实际反馈计算新状态。一次点击发出后，受策略限制的设备仍可能保持原状态。', '磁贴监听回调', 'handleUpdateState / QSTileView', 'handleUpdateState');

  // 输入事件会在等待回执时触发超时检查
  const dispatch = input('InputDispatcher.cpp', 3551, 'startDispatchCycleLocked',
    'currentTime、connection', '向已选中窗口的输入通道发送事件。',
    '待发送项成功发出后进入等待队列，派发器按事件序号追踪完成反馈。', 'InputDispatcher', 'InputChannel', 'dispatchInputEvent');
  const timeout = input('InputDispatcher.cpp', 847, 'processAnrsLocked',
    '无显式参数，关注当前时钟与等待期限', '检查焦点窗口等待和已派发事件的超时。',
    '存在超期等待才进入对应的 ANR 分支。主线程的锁等待或同步远程调用都可能是根因。', 'dispatchOnceInnerLocked', 'onAnrLocked', 'checkTimeout');
  const anr = input('InputDispatcher.cpp', 6161, 'onAnrLocked',
    'connection', '定位长时间没有输入回执的连接并上报。',
    '从超时窗口追踪应用主线程，再继续查看持锁线程或远程调用端。该分支与一直没有焦点窗口的情形不同。', 'processAnrsLocked', '窗口策略回调', 'notifyANR inputDispatchingTimedOut');
  const finish = input('InputDispatcher.cpp', 3731, 'finishDispatchCycleLocked',
    'currentTime、connection、seq、handled', '按回执序号清理等待中的事件。',
    'handled 表明事件是否被消费。即使取值为 false，派发器也已收到该事件的完成反馈。', '应用 finishInputEvent', '等待队列更新', 'finishInputEvent');
  const touch = core('view/ViewGroup.java', 2623, 'dispatchTouchEvent',
    'ev', '跟踪子控件的触摸目标并决定后续事件的去向。',
    '子项消费 DOWN 后，父容器通常继续向它分发。中途拦截或窗口失去触摸流时，原目标需要处理 CANCEL。', '窗口内事件分发', 'dispatchTransformedTouchEvent', 'ACTION_DOWN ACTION_MOVE ACTION_UP ACTION_CANCEL');

  const entries = {
    launch: [start, fork, attach, resume, wmAdd, compose],
    binder: [parcel, transact, receive, stub, reply, wait],
    service: [
      server('SystemService.java', 565, 'publishBinderService',
        'name、service、allowIsolated、dumpPriority', '向服务目录发布一个 Binder 接口。',
        '系统服务构造完成后仍要显式发布，其他进程才能用约定的名字查找接口。', '系统服务 onStart', 'ServiceManager.addService', 'onStart'),
      native('cmds/servicemanager/ServiceManager.cpp', 336, 'addService',
        'name、binder、allowIsolated', '服务管理进程校验请求并维护服务名到接口的映射。',
        '服务目录保存 Binder 引用。客户端取得引用后，业务事务由驱动直接交付目标进程。', 'IServiceManager', '服务表'),
      check, proxy,
      server('audio/AudioService.java', 4984, 'getStreamVolume',
        'streamType', '通过音频服务读取指定流的音量。',
        '教学接口将读音量简化为 getVolume。真实服务还要根据流类型、静音状态和输出设备计算返回值。', 'AudioManager', '音量索引与设备状态', 'getVolume')
    ],
    window: [
      core('view/WindowManagerGlobal.java', 315, 'addView',
        'view、params、display、parentWindow', '跟踪一组根视图及其 ViewRootImpl。',
        '一个窗口可以拥有整棵视图树。应用维护树中的控件，系统管理对应的窗口。', 'WindowManagerImpl', 'ViewRootImpl.setView'),
      wmAdd, relayout, traverse, queue, compose
    ],
    notification: [
      post,
      server('notification/NotificationManagerService.java', 6599, 'enqueueNotificationInternal',
        'pkg、callingUid、tag、id、notification', '核对发布者、通知渠道和发布条件。',
        '被禁用的渠道可能在系统服务内就拦下通知。通过检查的请求仍要排队处理。', 'INotificationManager', 'EnqueueNotificationRunnable', 'checkChannel enqueueNotification'),
      server('notification/NotificationManagerService.java', 11322, 'NotificationListeners.notifyPostedLocked',
        'r、old', '把已发布或更新的通知分发给合适的监听者。',
        '监听端的可见范围可能不同。服务端已有通知记录时，SystemUI 的列表还可能没更新。', 'PostNotificationRunnable', 'NotificationListenerService', 'postNotification'),
      listen,
      ui('statusbar/notification/collection/render/ShadeViewManager.kt', 69, 'onRenderList',
        'notifList', '把管线产生的通知列表交给视图渲染。',
        '过滤、分组和排序会改变可见列表，一条服务端记录不一定直接对应面板中的一张独立卡片。', '通知列表构建器', '通知视图树更新', 'renderList')
    ],
    boot: [
      base('core/java/com/android/internal/os/ZygoteInit.java', 856, 'main',
        'argv', '准备 Zygote 环境，按启动参数预加载资源并启动系统进程。',
        '从 init 的启动配置可追到 app_process，再进入这个 Java 入口。内核和引导加载器位于这段源码之前。', 'init / app_process', 'forkSystemServer', 'init.rc app_process boot kernel_init'),
      base('core/java/com/android/internal/os/ZygoteInit.java', 717, 'forkSystemServer',
        'abiList、socketName、zygoteServer', '配置身份和运行参数，派生 system_server。',
        '子进程继续初始化系统服务。父进程保留为 Zygote，接收后续进程创建请求。', 'ZygoteInit.main', 'SystemServer.main'),
      base('services/java/com/android/server/SystemServer.java', 1056, 'startBootstrapServices',
        't，用于启动耗时跟踪', '按依赖顺序启动基础系统服务。',
        '多个服务同处 system_server。包管理启动所需的扫描时间会影响后续用户环境和桌面就绪时间。', 'SystemServer.run', 'SystemServiceManager / PMS'),
      server('pm/InitAppsHelper.java', 170, 'initSystemApps',
        'packageParser、packageSettings、userIds', '扫描系统分区内的应用。',
        '继续对照同文件的 initNonSystemApps 查看数据分区扫描。候选桌面需先进入已知包和组件集合。', 'PMS 初始化', '包解析与扫描结果', 'scanPackage'),
      home,
      core('app/ActivityThread.java', 8128, 'main',
        'args', '进入应用进程的主线程入口。',
        '应用准备主线程 Looper 并连接系统服务。显示桌面还需要创建 Home 页面、登记窗口并提交首帧。', 'Zygote 派生的应用进程', 'ActivityThread.attach / Looper.loop')
    ],
    stack: [
      start,
      server('wm/ActivityStarter.java', 2846, 'getReusableTask',
        '无显式参数，关注启动模式和 Intent 标志', '查找本次请求可以复用的任务。',
        '能命中已有任务不代表一定复用某个页面实例，还要检查启动标志和栈上已有记录。', 'startActivityInner', '目标任务选择', 'findTask'),
      server('wm/Task.java', 1628, 'performClearTop',
        'newR、launchFlags、finishCount', '处理匹配记录上方的 Activity。',
        '命中可复用的 singleTask 实例时，上方记录会结束。已有记录能否保留还与标志和启动模式有关。', 'ActivityStarter', 'ActivityRecord.finishIfPossible', 'clearTop'),
      launch,
      core('app/Activity.java', 2275, 'onNewIntent',
        'intent', '向已有 Activity 实例交付新请求。',
        '已有实例可在此读取新参数。需要更新 getIntent 的返回值时，应用应显式调用 setIntent。', 'Instrumentation.callActivityOnNewIntent', '应用页面逻辑'),
      relayout
    ],
    handler: [
      core('os/Handler.java', 727, 'sendMessageAtTime',
        'msg、uptimeMillis', '按系统运行时间指定消息最早执行时刻。',
        '时间基准为 SystemClock.uptimeMillis。到期后还要等待目标线程再次从队列取消息。', '工作线程', 'Handler.enqueueMessage'),
      core('os/MessageQueue.java', 549, 'enqueueMessage',
        'msg、when', '把消息插到队列的相应位置。',
        '普通定时消息按目标时间排列。新消息若改变可执行时机，可能需要唤醒正在等待的线程。', 'Handler', 'nativeWake / MessageQueue.next'),
      core('os/MessageQueue.java', 319, 'next',
        '无显式参数，关注 mMessages 和当前时间', '查找可以执行的消息或继续等待。',
        '到期时间是下限。真实队列还处理同步屏障和异步消息，实验只比较普通定时消息。', 'Looper.loopOnce', 'nativePollOnce / 返回消息'),
      core('os/Looper.java', 160, 'loopOnce',
        'me、ident、thresholdOverride', '在当前线程完成一次取消息和分发。',
        '一次回调占用该线程期间，后续到期消息还留在队列里。这解释了长回调造成的额外延迟。', 'Looper.loop', 'Handler.dispatchMessage'),
      core('os/Handler.java', 97, 'dispatchMessage',
        'msg', '将消息交给指定回调或 handleMessage。',
        'Runnable 在该 Handler 所属的 Looper 线程运行，其执行时间会计入本轮分发。', 'Looper.loopOnce', 'Runnable.run / handleMessage', 'run')
    ],
    binderPro: [parcel, transact, pool, receive, stub, wait],
    anr: [
      dispatch,
      core('view/ViewRootImpl.java', 9220, 'finishInputEvent',
        'q，当前排队的输入事件', '在应用侧结束输入分发，并按需要回传结果。',
        '如果回调还在等待共享锁，这一步就无法及时执行。锁属于示例应用，框架从通道一侧观察回执。', '应用输入处理', 'InputEventReceiver', 'lock unlock'),
      timeout, anr, finish
    ],
    draw: [
      core('view/Choreographer.java', 784, 'doFrame',
        'frameTimeNanos、frame、vsyncEventData', '按显示时序驱动当前帧回调。',
        '输入、动画、遍历按阶段执行。回调收到帧时间后仍要给渲染与合成留出时间。', 'FrameDisplayEventReceiver', '遍历回调'),
      traverse,
      core('view/View.java', 23861, 'draw',
        'canvas', '组织视图背景、内容、子树和装饰的绘制。',
        '硬件加速路径可录制绘制指令，随后交给渲染线程和 GPU。主线程结束绘制时缓冲区仍可能未完成。', '父容器 dispatchDraw', 'onDraw / dispatchDraw'),
      queue, compose
    ],
    input: [
      input('InputDispatcher.cpp', 2232, 'findTouchedWindowTargetsLocked',
        '触摸事件、当前显示和窗口信息', '选出触摸事件应发往的窗口。',
        '派发器检查窗口层级和可触区域。按钮和照片等子控件的命中测试由应用继续完成。', 'dispatchMotionLocked', '目标窗口通道'),
      touch,
      core('view/ViewGroup.java', 3284, 'onInterceptTouchEvent',
        'ev', '提供父容器判断是否拦截手势的入口。',
        '滚动容器可重写该方法。中途接管时，可在 dispatchTouchEvent 中查看先前接收触摸的子控件如何收到取消。', 'ViewGroup.dispatchTouchEvent', '父容器或子控件'),
      core('view/View.java', 7650, 'performClick',
        '无显式参数，关注点击监听者', '执行控件的点击行为。',
        '满足可点击和有效抬起等条件后，控件才会执行点击。取消手势应清理按压状态。', 'View.onTouchEvent', 'OnClickListener')
    ],
    package: [
      core('content/pm/PackageInstaller.java', 1747, 'PackageInstaller.Session.commit',
        'statusReceiver', '提交安装会话并提供结果接收端。',
        '提交后仍可能需要确认或等待校验结果。安装器应根据最终状态判断是否成功。', '安装器', 'PackageInstallerSession'),
      server('pm/parsing/PackageParser2.java', 144, 'parsePackage',
        'packageFile、flags、useCaches', '解析候选软件包并构建结构化信息。',
        '解析可得到包名、组件和权限声明。声明本身不会让更新自动通过签名检查。', '包扫描或更新流程', 'ParsedPackage'),
      server('pm/PackageManagerServiceUtils.java', 562, 'verifySignatures',
        'pkgSetting、sharedUserSetting、SigningDetails', '判断候选包与原签名身份是否兼容。',
        '系统还会考虑受支持的签名轮换等情况。普通更新若不兼容，应停止替换并返回错误。', '安装协调检查', '提交或拒绝更新', 'abort'),
      server('pm/permission/PermissionManagerServiceImpl.java', 2563, 'restorePermissionState',
        'pkg、replace、changingPackageName', '结合安装或替换条件更新权限状态。',
        '声明新权限只是输入条件。授权结果取决于权限类型、用户、历史状态及平台策略。', '软件包变更', '用户权限状态'),
      server('pm/InstallPackageHelper.java', 942, 'installPackagesLI',
        'requests', '协调安装请求的准备、扫描、核对和提交。',
        '实验把不同阶段拆开显示。阅读此处可看清各个子步骤的实际调用位置和错误处理。', '安装请求', '提交结果与安装后处理', 'installPackage'),
      server('pm/PackageInstallerSession.java', 4547, 'dispatchSessionFinished',
        'returnCode、msg、extras', '把安装会话的完成状态发送给接收端。',
        '提交成功只表示系统接受了请求。安装器收到最终状态后才可区分版本替换成功和签名不兼容等结果。', '安装会话', '结果接收端', 'onFinished')
    ],
    memory: [
      core('app/Activity.java', 2363, 'onSaveInstanceState',
        'outState', '让页面保存用于恢复的少量临时状态。',
        '进程可能在后台被回收，不能依赖事后再保存。重要数据应及时持久化。', 'ActivityThread', 'Bundle / 后续 onCreate'),
      server('am/OomAdjuster.java', 607, 'updateOomAdjLocked',
        'app、oomAdjReason', '重新评估目标进程和相关进程的重要性。',
        '可见页面、活跃服务及绑定关系都可能影响回收优先级。应用切到后台后仍可能继续存活。', 'AMS', 'applyOomAdjLSP', 'updateOomAdj setOomAdj'),
      memory('lmkd.cpp', 2421, 'find_and_kill_process',
        'min_score_adj、内存状态和压力信息', '按内存压力与候选优先级选择待回收进程。',
        '实际回收受设备策略影响。进程退出后历史任务仍可能保留，原有内存对象随进程消失。', 'lmkd 内存压力处理', 'kill_one_process', 'kill processDied'),
      fork, launch, resume
    ],
    surface: [
      gui('BufferQueueProducer.cpp', 389, 'dequeueBuffer',
        'outSlot、outFence、width、height', '申请可复用的缓冲槽位和同步信号。',
        '取得槽位后还要服从上次消费留下的同步约束，避免在旧帧仍被使用时覆盖其像素。', '图像生产者', '绘制目标'),
      queue,
      gui('BufferQueueConsumer.cpp', 79, 'acquireBuffer',
        'outBuffer、expectedPresent、maxFrameNumber', '消费端按条件取出可用的缓冲项。',
        '取得缓冲项与像素写完是两件事。消费路径还需遵守 acquire fence 标记的同步依赖。', 'BufferQueue 消费端', 'BufferItem', 'waitFence'),
      gui('BLASTBufferQueue.cpp', 696, 'onFrameAvailable',
        'item', '衔接缓冲区到达与图层事务。',
        '常见窗口路径通过 BLAST 获取新缓冲区并协调提交，尺寸与图层变更可和帧内容一起生效。', '帧可用回调', 'SurfaceControl 事务', 'apply'),
      compose,
      gui('BufferQueueConsumer.cpp', 443, 'releaseBuffer',
        'slot、frameNumber、releaseFence', '归还旧槽位并交出释放同步信号。',
        '归还之后，生产端后续申请可复用该槽位。写入时机仍受释放信号约束。', '消费端完成使用', '下一次 dequeueBuffer')
    ],
    launcher: [
      launcher('model/LoaderTask.java', 338, 'loadWorkspace',
        'allDeepShortcuts、selection、memoryLogger', '读取并核对桌面项目，填充内存模型。',
        '模型以项目编号、容器、屏幕和格子描述布局。图标在内存中的位置需要与后续保存结果一致。', 'LauncherModel', '桌面数据模型'),
      launcher('Launcher.java', 2422, 'bindItems',
        'items、forceAnimateIcons、focusFirstItemForAccessibility', '在界面线程把一批桌面项目绑定到视图。',
        '数据读取与界面绑定可分批完成。图标暂时可见时，数据库记录未必已改变。', 'Launcher 绑定回调', 'Workspace'),
      launcher('dragndrop/DragController.java', 174, 'startDrag',
        'view、originalView、dragLayerX、dragLayerY、source', '为拖放手势创建拖动预览。',
        '手指下的预览使用拖动层坐标，放下时仍要转换到目标容器的位置。', 'Launcher 长按', 'DragView / DropTarget'),
      launcher('folder/Folder.java', 880, 'acceptDrop',
        'd，当前拖动对象', '判断展开的文件夹能否接收该项目。',
        '目标根据项目类型等条件决定是否接收。实验额外设置容量上限，拒绝时应还原拖动前状态。', 'DragController', 'onDrop 或原拖动源', 'onDropCompleted'),
      launcher('folder/Folder.java', 1250, 'onDrop',
        'd、options', '把拖入项目放到文件夹中的目标位置。',
        '同一个项目移入文件夹后，归属和排序发生变化。继续沿数据模型的写入路径检查最终记录。', 'DropTarget', 'FolderInfo / ModelWriter'),
      launcher('model/ModelWriter.java', 172, 'moveItemInDatabase',
        'item、container、screenId、cellX、cellY', '更新已有桌面项目的容器和坐标。',
        '重载时从保存的记录恢复位置。若只移动视图，重载后图标仍会出现在旧位置。', 'Launcher 拖放逻辑', 'Favorites 数据记录')
    ],
    permission: [
      core('hardware/camera2/CameraManager.java', 895, 'openCamera',
        'cameraId、callback、handler', '请求打开指定相机并注册状态回调。',
        '获得运行时授权后，请求仍需通过服务端检查，也可能受设备可用性和资源占用影响。', '相机应用', 'CameraService.connectDevice'),
      binder('IPCThreadState.cpp', 381, 'getCallingUid',
        '无显式参数，取当前 Binder 事务身份', '在原生服务端读取调用 UID。',
        '调用身份由 Binder 上下文确定。相机服务根据实际调用者核对客户端身份，不能盲信调用方自报的 UID。', 'Binder 事务', '调用身份校验'),
      av('services/camera/libcameraservice/CameraService.cpp', 1314, 'validateClientPermissionsLocked',
        'cameraId、clientName8、clientUid、clientPid', '检查访问相机的客户端身份与权限。',
        '资源服务要同时考虑调用进程、代理关系和目标设备。普通应用的 CAMERA 授权只是其中一个条件。', 'CameraService 连接请求', '权限与访问策略', 'checkPermission'),
      av('services/camera/libcameraservice/CameraService.cpp', 3675, 'CameraService.BasicClient.startCameraOps',
        '无显式参数，读取客户端和操作状态', '沿相机客户端检查和跟踪 AppOps。',
        '实验把操作策略简化为一次 noteOp。持续使用相机还涉及开始、结束和模式变化监听。', '相机客户端初始化', 'AppOps 操作记录', 'noteOp'),
      av('services/camera/libcameraservice/CameraService.cpp', 1781, 'connectDevice',
        'cameraCb、cameraId、clientPackageName', '在相机服务端处理 Camera2 连接请求。',
        '这是连接流程的服务端入口。检查和客户端初始化位于这条调用路径内，失败状态会返回调用端。', 'CameraManager', 'connectHelper', 'connect')
    ],
    audio: [
      server('audio/MediaFocusControl.java', 952, 'requestAudioFocus',
        'aa、focusChangeHint、fd、clientId', '请求音频焦点并协调原有持有者。',
        '临时失焦、永久失焦和可降低音量的请求有不同处理方式。应用还需要记录暂停原因。', 'AudioService', '焦点栈 / FocusRequester'),
      av('services/audiopolicy/managerdefault/AudioPolicyManager.cpp', 1350, 'getOutputForAttr',
        'attr、output', '依据音频用途等条件选择播放输出。',
        '焦点处理播放竞争，设备和输出选择由音频策略决定。获得焦点并不保证原耳机仍在使用。', 'AudioPolicyService', '输出描述与设备选择'),
      server('audio/FocusRequester.java', 487, 'dispatchFocusChange',
        'focusChange', '将焦点变化发送给对应的客户端。',
        '应用端监听者依据焦点变化和实际播放意图决定暂停、降低音量或恢复。', '焦点策略', 'IAudioFocusDispatcher', 'onAudioFocusChange'),
      av('services/audiopolicy/managerdefault/AudioPolicyManager.cpp', 96, 'setDeviceConnectionState',
        'state、port、encodedFormat', '处理音频设备连接状态变化。',
        '设备移除可触发输出重选。实验中拔出耳机后播放器保持暂停，避免意外外放。', 'AudioPolicyService', '路由重新评估'),
      server('audio/MediaFocusControl.java', 1136, 'abandonAudioFocus',
        'fl、clientId、aa、callingPackageName', '处理焦点持有者主动放弃焦点。',
        '焦点释放后可重新通知其他持有者。恢复播放前还应检查用户是否主动暂停。', 'AudioService', '焦点栈更新')
    ],
    systemui: [
      ui('statusbar/CommandQueue.java', 645, 'animateExpandNotificationsPanel',
        '无显式参数，关注主线程消息', '接收展开通知面板的命令。',
        '命令经 SystemUI 内部队列转发给回调。用户直接下拉还会经过触摸处理路径。', '状态栏控制接口', 'CommandQueue.Callbacks', 'expandNotificationsPanel'),
      expansion,
      ui('qs/tiles/InternetTile.java', 134, 'handleClick',
        'view', '处理互联网磁贴的点击。',
        'Android 14 原生互联网磁贴通常先打开网络对话框。实验把点击和对话框中的 Wi-Fi 开关合为一次操作。', 'QSTileImpl.click', 'InternetDialog'),
      ui('statusbar/connectivity/NetworkControllerImpl.java', 756, 'setWifiEnabled',
        'enabled', '把目标开关值交给 Wi-Fi 管理接口。',
        '请求目标值和设备实际状态应分别观察。最终视图要结合服务端回调更新。', 'SystemUI 网络控制', 'WifiManager'),
      tile
    ],
    recents: [
      ui('recents/OverviewProxyRecentsImpl.java', 89, 'toggleRecentApps',
        '无显式参数，关注概览代理', '从 SystemUI 向概览提供方请求切换最近任务。',
        '这里展示三键入口。Quickstep 通过概览代理接收命令，底部上滑还有独立的手势路径。', 'SystemUI Recents', 'TouchInteractionService.onOverviewToggle', 'startRecentsActivity'),
      server('wm/ActivityTaskManagerService.java', 2471, 'getRecentTasks',
        'maxNum、flags、userId', '获取调用者可见的最近任务。',
        '任务记录由系统维护。即使应用进程已退出，历史任务和缩略图仍可能留在最近任务界面。', 'WM Shell 最近任务查询', 'RecentTasks'),
      quick('views/RecentsView.java', 1597, 'applyLoadPlan',
        'taskGroups', '把查询结果绑定成任务卡片。',
        '单任务与分屏任务可使用不同卡片。显示卡片轮廓、加载缩略图和恢复真实应用窗口各有时机。', 'RecentTasksList', 'TaskView'),
      server('wm/ActivityTaskSupervisor.java', 2807, 'startActivityFromRecents',
        'taskId、启动选项', '从最近任务入口定位并切换到目标任务。',
        '系统按任务编号查找历史记录。必要时重建进程和页面，卡片对应的任务编号仍可保持不变。', 'TaskView.launchTaskAnimated', '任务前移或重新启动'),
      fork, resume
    ],
    gesture: [
      quick('inputconsumers/OtherActivityInputConsumer.java', 182, 'onMotionEvent',
        'ev', '观察前台应用上方的底部导航手势。',
        'Quickstep 会检查方向、距离与当前交互状态。应用也可能先收到 DOWN，随后才决定手势归属。', 'TouchInteractionService', '手势消费者'),
      core('view/InputMonitor.java', 57, 'pilferPointers',
        '无显式参数，使用当前输入监视器', '请求接管监视中的触摸流。',
        '系统手势达到接管条件后，输入派发器会取消原窗口的触摸流。接管与最终是否回桌面是两个决定。', '系统手势处理端', 'InputDispatcher'),
      touch,
      quick('AbsSwipeUpHandler.java', 1193, 'calculateEndTarget',
        'velocityPxPerMs、endVelocityPxPerMs、isFlingY、isCancel', '综合速度、位移和状态决定手势落点。',
        '底部上滑可回到桌面、进入概览或返回原任务。用户取消时还需执行相应的收尾动画。', 'Quickstep 手势结束', '目标状态动画', 'startHome')
    ],
    pending: [
      core('app/PendingIntent.java', 492, 'getActivity',
        'context、requestCode、intent、flags', '创建或取得稍后启动页面的操作凭据。',
        '只改变 extras 可能命中同一凭据。需要区分点击目标时，可使用不同请求码或数据 URI。', '通知创建方', '系统 PendingIntent 记录', 'notify onNotificationPosted'),
      ui('statusbar/phone/StatusBarNotificationActivityStarter.java', 207, 'onNotificationClicked',
        'entry、row', '处理通知行的点击并确定待执行动作。',
        'SystemUI 读取通知携带的点击意图，还要协调锁屏和面板状态。可见通知不保证点击凭据仍有效。', '通知行点击', 'PendingIntent 发送路径'),
      core('app/PendingIntent.java', 840, 'cancel',
        '无显式参数，作用于当前目标', '由创建者撤销已发出的操作凭据。',
        '撤销后再发送可能得到 CanceledException。面板中的通知是否还在由另一套记录决定。', '凭据创建者', '系统 PendingIntent 管理'),
      server('am/PendingIntentRecord.java', 415, 'sendInner',
        'caller、code、intent、resolvedType', '检查有效性后按记录的操作类型分发。',
        '系统使用创建时保存的操作与身份，并执行相应策略检查。已取消的记录会提前返回失败。', 'PendingIntent.send', 'ActivityTaskManagerInternal 等', 'send'),
      start, resume
    ],
    death: [
      binder('BpBinder.cpp', 386, 'linkToDeath',
        'recipient、cookie、flags', '向远程 Binder 注册死亡监听。',
        '死亡通知说明远端引用失效。它与正在执行的同步调用返回错误之间没有可依赖的先后顺序。', 'BinderProxy.linkToDeath', '驱动死亡通知请求'),
      transact, stub, wait,
      binder('BpBinder.cpp', 489, 'sendObituary',
        '无显式参数，使用已登记的接收者', '处理失效引用并通知死亡监听者。',
        '清理代理要允许重复执行。遇到调用中断应先核实业务结果，避免重复提交已经生效的操作。', 'BR_DEAD_BINDER', 'DeathRecipient.binderDied', 'binderDied processDied'),
      check
    ],
    oneway: [proxy, transact, wait, receive, stub, reply],
    binderWait: [dispatch, transact, wait, anr, stub, finish],
    workshop: [
      start, resume,
      core('app/ActivityThread.java', 5762, 'handleRelaunchActivity',
        'tmp、pendingActions', '处理配置改变引发的 Activity 重建。',
        '应用没有自行处理相应配置变化时，系统可在保留任务和进程的情况下销毁并重新创建页面实例。', 'ActivityRelaunchItem', '页面销毁与重新启动', 'updateConfiguration relaunchActivity'),
      server('wm/ActivityClientController.java', 1608, 'onBackPressed',
        'token、callback', '在系统侧处理页面返回请求。',
        '根启动页面返回时可以把任务移到后台。普通详情页通常结束当前记录，覆盖层也可能先自行消费返回。', '应用返回处理', '任务后移或结束页面', 'moveTaskToBack finishActivity'),
      listen, tile
    ]
  };

  // 一个场景还可能跨到其他实验的步骤，例如点击通知后拉起新进程。
  // 优先保留本场景的代码入口，再复用其他场景中精确匹配的实现。
  const related = [
    server('wm/ClientLifecycleManager.java', 45, 'scheduleTransaction',
      'transaction', '向应用发送待执行的客户端事务。',
      '进程连接后，系统仍需发送具体回调及目标生命周期状态。应用收到事务后再转入主线程处理。', 'ATMS', 'ClientTransaction.schedule'),
    core('app/ActivityThread.java', 5152, 'handlePauseActivity',
      'r、finished、userLeaving、configChanges', '在应用进程执行暂停请求。',
      '页面离开前台时，任务和实例通常仍可保留。之后是否停止或回收取决于可见性与系统资源。', 'PauseActivityItem', 'Activity.onPause', 'onPause'),
    core('app/ApplicationPackageManager.java', 214, 'getPackageInfo',
      'packageName、flags', '按包名和返回字段要求读取包信息。',
      '可通过 GET_PERMISSIONS 查看声明权限及授予标志。这里展示应用侧查询入口，安装服务内部可直接读取已有包状态。', 'PackageManager 客户端', 'IPackageManager'),
    launcher('folder/Folder.java', 637, 'animateOpen',
      '无显式参数，读取绑定的文件夹数据', '在桌面内展开文件夹。',
      '打开文件夹时，桌面按已有记录绑定图标并播放展开动画，不需要为文件夹单独启动一个 Activity。', 'FolderIcon', '文件夹项目视图', 'openFolder'),
    ui('statusbar/policy/BluetoothControllerImpl.java', 227, 'setBluetoothEnabled',
      'enabled', '请求蓝牙适配器改变开关状态。',
      '请求与实际状态变化可能异步完成。磁贴需要根据适配器回调更新界面。', '蓝牙磁贴', '蓝牙适配器', 'setEnabled'),
    server('am/ActivityManagerService.java', 7495, 'getUidProcessState',
      'uid、callingPackage', '按 UID 查询系统维护的进程状态。',
      '一个 UID 可能对应多个进程。判断某个缓存进程是否仍存活，还要结合具体 PID 和进程记录。', '进程状态查询', 'AMS 进程记录', 'getProcessState')
  ];
  const shared = related.concat(Object.values(entries).flat());
  function findMethod(items, key) {
    return items.find(item => item.method === key) || items.find(item => item.method.endsWith('.' + key))
      || items.find(item => item.aliases.includes(key));
  }

  function escape(text) {
    return text.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  }

  function render(id, step, index = 0, count = 1) {
    if (!Object.hasOwn(entries, id)) return '';
    let items = entries[id];
    const method = String(step?.method || '');
    const key = method.split('(')[0];
    let selected = findMethod(items, key);
    if (!selected) {
      selected = findMethod(shared, key);
      if (selected) items = [selected, ...items.slice(0, 5)];
    }
    if (!selected) {
      const ratio = count > 1 ? index / (count - 1) : 0;
      selected = items[Math.round(Math.max(0, Math.min(ratio, 1)) * (items.length - 1))];
    }
    // 让窄屏也能直接看见当前入口，其余方法保持教学顺序。
    const rows = [selected, ...items.filter(item => item !== selected)].map(item => {
      const active = item === selected ? 'class="aosp-item current" aria-current="step"' : 'class="aosp-item"';
      const fields = [['关键参数', item.params], ['原理', item.principle], ['上游', item.upstream], ['下游', item.downstream]];
      return `<li ${active}>
        <a class="aosp-method" href="${escape(item.url)}" target="_blank" rel="noopener noreferrer">
          <strong>${escape(item.method)}</strong><span>查看源码 ↗</span>
        </a>
        <code class="aosp-file">${escape(item.path)}#${item.line}</code>
        <p>${escape(item.role)}</p>
        <dl>${fields.map(([label, value]) => '<dt>' + label + '</dt><dd>' + escape(value) + '</dd>').join('')}</dl>
      </li>`;
    });
    return '<div class="aosp-nav"><p class="aosp-version">Android 14 · ' + tag +
      '　首项对应当前步骤。部分模拟步骤合并了多次调用，查看原文件需要联网。</p><ol>' + rows.join('') + '</ol></div>';
  }
  return { entries, render };
}

if (typeof window !== 'undefined') window.AospLab = createAospLab();
if (typeof module !== 'undefined') module.exports = createAospLab();
