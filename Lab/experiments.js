// 每次 run 都使用独立状态和虚拟时钟，普通脚本、Node 可共用同一份实验代码。
function createExperiments() {
  const scenarios = {
    boot: {
      title: '开机与桌面', normal: '正常启动', variant: 'slow', alternate: '扫描变慢', chapter: 13,
      summary: '从 Bootloader 到 Launcher，跟踪进程派生、系统服务和 Home 解析。',
      tip: '比较两条时间线。包扫描变慢时，哪些进程已经存在，桌面还在等待什么？'
    },
    stack: {
      title: 'Activity 任务栈', normal: 'standard', variant: 'singleTask', alternate: 'singleTask', chapter: 14,
      summary: '从 A → B → C 再次打开 B，观察任务栈和页面实例的变化。',
      tip: '比较两个 B 的实例编号。新请求到达后，哪个分支保留了 C？'
    },
    handler: {
      title: 'Handler 消息队列', normal: '短回调', variant: 'blocked', alternate: '主线程阻塞', chapter: 10,
      summary: '按计划时间排列两条消息，观察长回调如何推迟后续任务。',
      tip: 'B 计划在 100 ms 执行。如果 A 从 80 ms 执行到 180 ms，B 会迟到多久？'
    },
    binderPro: {
      title: 'Binder 线程池', normal: '线程空闲', variant: 'busy', alternate: '线程池忙', chapter: 12,
      summary: '跟随 Proxy 封装的 Parcel，观察排队、Stub 解包和同步回复。',
      tip: '尝试占满两个服务端线程。排队时间增加了，真正执行查询的时间变了吗？'
    },
    anr: {
      title: 'ANR 与锁等待', normal: '及时释放', variant: 'timeout', alternate: '持锁超时', chapter: 22,
      summary: '沿着未完成的输入事件，找到主线程正在等待的持锁线程。',
      tip: '比较事件进入等待队列的时刻与锁释放的时刻。哪一方有能力解除阻塞？'
    },
    draw: {
      title: 'View 绘制与掉帧', normal: '按时绘制', variant: 'slow', alternate: '渲染超时', chapter: 25,
      summary: '在 60 Hz 的简化时序里跟踪测量、布局、绘制和合成。',
      tip: '主线程用时相同，为什么其中一次刷新只能继续显示旧帧？'
    },
    input: {
      title: '触摸分发', normal: '轻触照片', variant: 'intercept', alternate: '父容器拦截', chapter: 21,
      summary: '追踪一次触摸手势，比较子控件收到 UP 和 CANCEL 的条件。',
      tip: '观察父容器决定滚动的那一次 MOVE。图片收到的是哪种事件？'
    },
    package: {
      title: 'APK 安装更新', normal: '签名匹配', variant: 'mismatch', alternate: '签名不符', chapter: 34,
      summary: '提交一次应用更新，模拟包解析、签名兼容检查和权限处理。',
      tip: '签名不匹配时，已安装版本是否改变？声明新增权限后能否立即使用？'
    },
    memory: {
      title: '内存回收与恢复', normal: '保留进程', variant: 'pressure', alternate: '内存紧张', chapter: 8,
      summary: '相册退到后台后，比较缓存进程存活和回收两种返回路径。',
      tip: '两次返回都停在同一张照片。根据 PID 和恢复来源判断原进程是否还在。'
    },
    surface: {
      title: 'BufferQueue 合成', normal: '写入完成', variant: 'busy', alternate: '等待写入', chapter: 24,
      summary: '跟踪一个缓冲槽位从申请到归还的过程，观察同步信号与合成时机。',
      tip: '槽位已经入队时，像素一定写完了吗？比较可用信号和槽位所有权。'
    },
    launcher: {
      title: 'Launcher 桌面', normal: '允许移入', variant: 'full', alternate: '文件夹已满', chapter: 50,
      summary: '加载桌面，再把邮件拖入工具文件夹，对照临时位置和保存记录。',
      tip: '拖动前后比较图标 ID、容器与排序。重新加载桌面后，图标会出现在哪里？'
    },
    permission: {
      title: '权限与 AppOps', normal: '允许操作', variant: 'ignored', alternate: '操作受限', chapter: 44,
      summary: '以相机访问为例，区分调用 UID、运行时授权和本次操作策略。',
      tip: '保持权限授予状态不变，让 AppOps 忽略本次操作，观察相机服务如何响应。'
    },
    audio: {
      title: '音频焦点与路由', normal: '耳机连接', variant: 'unplug', alternate: '拔出耳机', chapter: 27,
      summary: '播放相册视频时插入导航播报，对照焦点、输出设备与播放状态。',
      tip: '导航结束后，焦点回到相册。为什么拔掉耳机时视频仍保持暂停？'
    }
  };

  // 复用基础实验图中的应用、服务和驱动。这里仅补充新参与者。
  const nodes = {
    bootloader: ['Bootloader', '引导程序', 'native', 'launch', '设备上电后运行引导程序，选择可启动的系统并把执行权交给内核。'],
    kernel: ['Linux Kernel', '内核初始化', 'kernel', 'cpu', '初始化内存、调度器和基础驱动，接着启动第一个用户空间进程。'],
    init: ['init', '首个用户进程', 'native', 'terminal', '内核启动 init 后，它按照启动配置运行服务，其中包括 Zygote。'],
    server: ['system_server', '核心服务进程', 'system', 'server', '负责启动和协调包管理、活动管理和窗口管理等系统服务。'],
    worker: ['Worker', '应用工作线程', 'app', 'cpu', '工作线程可以向主线程投递消息，也可能持有主线程需要的共享锁。'],
    queue: ['MessageQueue', '主线程消息队列', 'app', 'list', '保存未执行的消息。这里按计划时间排序，省略同步屏障。'],
    looper: ['Looper', '主线程循环', 'app', 'time', '取出到期消息，交给对应的 Handler。一个回调执行完才能继续取下一条。'],
    proxy: ['Proxy', '客户端代理', 'app', 'braces', '按接口定义写入参数并提交事务。同步调用等待回复后再读取结果。'],
    pool: ['Binder Pool', '服务端线程池', 'system', 'cpu', '能够接收事务的服务端线程集合。本例固定两个工作线程并省略嵌套调用。'],
    stub: ['Stub', '服务端接口', 'system', 'code', '服务端线程执行 Stub 的事务分发，检查接口、解包并调用对应实现。'],
    dispatcher: ['InputDispatcher', '输入派发器', 'system', 'swap', '根据输入窗口等信息派发事件，跟踪尚未收到回执的输入。'],
    choreographer: ['Choreographer', '应用帧调度器', 'app', 'time', '在应用侧按显示节奏调度输入、动画和遍历等回调。'],
    render: ['RenderThread', '应用渲染线程', 'app', 'layers', '接收绘制指令并调度图形工作。本例合并渲染线程与 GPU 耗时。'],
    group: ['ViewGroup', '照片列表', 'app', 'list', '维护子控件的触摸目标，在满足滚动条件时可以拦截后续触摸。'],
    child: ['ImageView', '可点击的照片', 'app', 'photo', '消费按下事件，抬起时可触发点击。收到取消后清理按压状态。'],
    installer: ['Installer', '安装器', 'app', 'service', '将候选安装包提交给系统并接收最终结果。'],
    pms: ['PMS', '包管理服务', 'system', 'service', '解析包信息，协调更新兼容性检查并维护已安装包状态。'],
    permission: ['Permission', '权限管理', 'system', 'check', '维护应用权限授予状态。敏感服务还可能结合当次操作策略作决定。'],
    lmkd: ['lmkd', '内存压力监测', 'native', 'cpu', '按内存压力和进程重要性等条件选择回收对象。具体策略依设备而异。'],
    buffer: ['BufferQueue', '应用缓冲队列', 'app', 'layers', '管理槽位、所有权以及同步信号。本例把窗口队列和应用侧的提交逻辑合并展示。'],
    database: ['Favorites', '桌面记录表', 'app', 'server', '记录桌面项目的 ID、所在容器和排列位置。'],
    model: ['LauncherModel', '桌面数据模型', 'app', 'task', '负责加载布局并协调界面绑定，提交时通过 ModelWriter 更新原有记录。'],
    camera: ['相机服务', '资源访问入口', 'native', 'photo', '教学模型中的资源入口，按调用身份检查授权和操作策略。'],
    ops: ['AppOps', '操作策略服务', 'system', 'list', '记录和限制指定调用身份对某类操作的使用，本例演示允许与忽略两种结果。'],
    policy: ['AudioPolicy', '音频路由策略', 'native', 'sound', '结合设备连接情况与音频用途选择合适的输出路径。']
  };

  function run(id, variant = 'normal') {
    if (!Object.hasOwn(scenarios, id) || !['normal', scenarios[id].variant].includes(variant)) {
      throw new RangeError('未知的实验或对照条件');
    }
    const steps = [];
    let time = 0;
    const state = {
      pid: 8421, tasks: ['Launcher', 'GalleryActivity'], activity: 'RESUMED', token: true,
      window: 'HAS_DRAWN', screen: 'gallery', volume: 3, notifications: [],
      services: ['activity', 'activity_task', 'window', 'package', 'audio'], parcel: null, reply: null,
      queue: [], layers: ['相册', '系统栏'], processes: ['system_server', 'Launcher', '相册'], frames: []
    };
    let metrics;
    function record(from, to, method, elapsed, title, detail, error) {
      time += elapsed;
      const snapshot = structuredClone({ ...state, metrics: metrics() });
      const step = { title, detail, from, to, method, time, state: snapshot, source: experiments[id].name };
      if (error) step.error = error;
      steps.push(step);
    }

    function boot() {
      Object.assign(state, { pid: null, tasks: [], activity: '未创建', token: false, window: '未添加',
        screen: 'off', services: [], layers: [], processes: [] });
      metrics = () => [['进程', state.processes.length], ['核心服务', state.services.length],
        ['Home', state.tasks[0] || '未解析']];
      record('bootloader', 'kernel', 'boot', 84, '加载系统内核',
        '设备上电后，引导程序选择可启动的系统，准备内核、初始内存盘等启动数据，把控制权交给 Linux 内核。');
      state.processes.push('init');
      record('kernel', 'init', 'kernel_init()', 175, '进入用户空间',
        '内核建立基本的内存管理、调度和驱动环境，启动 PID 为 1 的 init。这时 Android 框架还没有运行。');
      record('init', 'init', 'init.rc', 110, '读取启动配置',
        '内核启动第一个用户空间进程 init。启动规则定义了需要运行的服务和触发时机。');
      state.screen = 'boot';
      state.processes.push('Zygote');
      record('init', 'zygote', 'app_process', 230, '预加载框架资源',
        'init 启动 Zygote。它准备运行环境并预加载常用类与资源，让后续派生的进程可以复用。');
      state.processes.push('system_server');
      record('zygote', 'server', 'forkSystemServer()', 130, '创建系统服务进程',
        'Zygote 派生 system_server。新的进程负责启动多个核心服务，这些服务共享同一个 PID。');
      state.services.push('activity_task', 'activity');
      state.queue.push('系统包', '用户包');
      record('server', 'server', 'startBootstrapServices()', 150, '开始扫描应用',
        '活动和任务管理服务陆续启动。包管理服务扫描可用应用，系统要从中找到能响应 Home 的组件。');
      const scanCost = variant === 'slow' ? 810 : 160;
      while (state.queue.length) {
        const batch = state.queue.shift();
        record('server', 'server', 'scanPackage()', scanCost, '完成' + batch + '扫描',
          '本轮完成' + batch + '信息收集。模型按批次模拟扫描耗时，两个分支最终得到相同的候选应用。');
      }
      state.services.push('package', 'window', 'audio');
      state.tasks.push('Launcher');
      record('server', 'server', 'startHomeActivity()', 120, '解析桌面入口',
        '核心服务准备完成。系统以 MAIN 和 HOME 查找当前用户的默认桌面，本次选中 Launcher。');
      state.processes.push(state.tasks[0]);
      record('server', 'zygote', 'startProcess()', 62, '派生桌面进程',
        'AMS 请求 Zygote 派生桌面进程。系统决定启动谁，实际创建应用进程的工作由 Zygote 完成。');
      state.layers = ['桌面', '系统栏'];
      state.screen = 'home';
      record('zygote', 'launcher', 'ActivityThread.main()', 135, '显示桌面',
        '桌面进程准备主线程、注册应用回调并创建 Home 页面。这里合并了窗口登记与首帧显示。');
    }

    function activityStack() {
      const stack = state.stack = ['A', 'B', 'C'];
      state.screen = 'detail';
      state.layers = ['照片详情', '系统栏'];
      const mode = variant === 'singleTask' ? 'singleTask' : 'standard';
      metrics = () => [['启动模式', mode], ['页面栈', stack.join(' ')], ['栈顶', stack.at(-1)]];
      record('app', 'atms', 'startActivity()', 1, '从详情页请求 B',
        '当前任务含入口 A、相册 B 和详情 C。C 再次请求打开 B，本例只讨论同一个已选中的任务。');
      const existing = mode === 'singleTask' ? stack.indexOf('B') : -1;
      record('atms', 'atms', 'findTask()', 2, '判断实例复用',
        existing < 0 ? '目标使用 standard，且请求没有特殊标志。即便下面已有同名页面，系统仍准备创建新实例。'
          : '目标使用 singleTask，本例命中任务中已有的 B。系统要把该实例重新置顶并交付新的 Intent。');
      if (existing < 0) stack.push('B′');
      else stack.splice(existing + 1);
      record('atms', 'atms', existing < 0 ? 'addChild()' : 'clearTop()', 2,
        existing < 0 ? '压入新记录' : '移除上方记录',
        existing < 0 ? 'B′ 表示新实例。此时 C 仍留在它下方，按返回键可以回到这张照片的详情。'
          : '从目标 B 上方开始移除记录，C 离开栈。再次返回时，B 下面的 A 成为下一页。');
      state.activity = 'RESUMED';
      record('atms', 'app', existing < 0 ? 'onCreate()' : 'onNewIntent()', 12, '交付启动请求',
        existing < 0 ? '应用为 B′ 新建页面实例，完成初始化并恢复到前台。原先的 B 仍保留在任务里。'
          : '应用把新 Intent 交给已有的 B，随后恢复该页面。这里假设原有实例一直存活。');
      state.screen = 'gallery';
      state.layers = ['相册', '系统栏'];
      record('app', 'wms', 'relayoutWindow()', 17, '显示相册窗口',
        '两个分支都显示相册。页面外观相同，返回路径和对象身份仍有区别，比较任务栈中的记录即可判断。');
    }

    function handler() {
      const jobs = [{ name: 'B', when: 100, cost: 3 }, { name: 'A', when: 80, cost: variant === 'blocked' ? 100 : 6 }];
      const pending = [];
      let active = '空闲', late = null;
      metrics = () => [['待处理', state.queue.length], ['主线程', active], ['B 延迟', late === null ? '—' : late + ' ms']];
      for (const job of jobs) {
        pending.push(job);
        pending.sort((a, b) => a.when - b.when);
        state.queue = pending.map(item => item.name + ' @ ' + item.when + ' ms');
        record('worker', 'queue', 'sendMessageAtTime()', 1, '投递消息 ' + job.name,
          '工作线程指定绝对到期时间 ' + job.when + ' ms。队列按计划时间排序，排在前面的消息会先获得执行机会。');
      }
      let busyUntil = 0;
      while (pending.length) {
        const job = pending.shift();
        state.queue.shift();
        const wait = Math.max(busyUntil, job.when) - time;
        if (job.name === 'B') late = time + wait - job.when;
        active = job.name;
        record('queue', 'looper', 'dispatchMessage()', wait, '分发消息 ' + active,
          late ? '前一个回调一直执行到 ' + (time + wait) + ' ms，B 已迟到 ' + late + ' ms。消息到期无法抢占正在运行的回调。'
            : 'Looper 取出到期消息，交给目标 Handler。本次回调占用主线程 ' + job.cost + ' ms，执行期间其他消息需要等待。');
        busyUntil = time + job.cost;
        if (pending.length && pending[0].when <= busyUntil) continue;
        active = '空闲';
        record('looper', 'looper', 'run()', job.cost, '回调 ' + job.name + ' 结束',
          '这次回调占用主线程 ' + job.cost + ' ms。返回消息循环后，Looper 才能继续检查下一条消息是否到期。');
      }
    }

    function binderPool() {
      const workers = variant === 'busy' ? [45, 70] : [0, 0];
      const idle = () => workers.filter(until => until <= time).length;
      let wait = 0;
      metrics = () => [['空闲线程', idle() + '/2'], ['排队请求', state.queue.length], ['等待时间', wait + ' ms']];
      const args = { descriptor: 'IAlbum', code: 'count', ids: [4, 12, 35] };
      const bytes = JSON.stringify(args);
      state.parcel = args;
      record('proxy', 'proxy', 'writeToParcel()', 1, '编码查询参数',
        'Proxy 按教学接口 IAlbum 的约定封装三个照片编号。本例用 JSON 演示 Parcel 中普通数据的按值传递。');
      state.queue.push('count');
      record('proxy', 'binder', 'transact()', 1, '提交同步请求',
        '客户端向驱动提交同步事务，等待返回值。本例固定两个服务端线程，忽略线程扩容和嵌套调用。');
      const queuedAt = time;
      const next = Math.min(...workers);
      if (next > time) {
        record('binder', 'pool', 'waitForThread()', 1, '请求等待线程',
          '两个工作线程都在处理旧请求。驱动已收到这次事务，客户端仍然需要等待某个服务端线程空闲。');
      }
      wait = Math.max(0, next - queuedAt);
      const slot = workers.indexOf(next);
      const delay = Math.max(1, next - time);
      workers[slot] = time + delay + 6;
      state.queue.shift();
      record('binder', 'pool', 'BR_TRANSACTION', delay, '派发到线程 ' + (slot + 1),
        '空闲线程取走请求。线程池解决同时执行多少笔事务的问题，单笔事务的业务耗时仍由服务实现决定。');
      const request = JSON.parse(bytes);
      const count = request.ids.length;
      record('pool', 'stub', 'onTransact()', 5, '解包并统计照片',
        '服务线程进入 Stub，按事务码还原编号列表并计算长度。这里读取的是参数副本，客户端原数组仍由客户端持有。');
      const reply = JSON.stringify({ count });
      record('stub', 'binder', 'BC_REPLY', 1, '提交服务端回复',
        '服务端把计数写回回复包并交给驱动，工作线程可以继续服务下一笔事务。客户端尚未读取回复。');
      state.reply = JSON.parse(reply);
      record('binder', 'proxy', 'BR_REPLY', 1, '同步调用返回',
        'Proxy 解包读到 ' + state.reply.count + ' 个编号。两条路径执行相同的统计逻辑，耗时差异主要来自服务端排队。');
    }

    function inputTimeout() {
      const hold = variant === 'timeout' ? 6200 : 90;
      const limit = 5000;
      let lock = '工作线程', main = '空闲';
      metrics = () => [['持锁者', lock], ['主线程', main], ['等待回执', state.queue.length]];
      record('worker', 'worker', 'lock()', 1, '获取共享锁',
        '工作线程持有相册缓存锁。这里把锁内操作耗时设为 ' + hold + ' ms，以便与输入等待期限对照。');
      const release = time + hold;
      state.queue.push('输入 #7');
      record('dispatcher', 'app', 'dispatchInputEvent()', 2, '派发输入事件',
        '系统已找到目标窗口，送出编号 7 的输入事件并加入等待队列。本例使用 5000 ms 的模拟回执期限。');
      const deadline = time + limit;
      main = '等待锁';
      record('app', 'worker', 'lock()', 2, '主线程等待锁',
        '主线程处理输入时需要读取相册缓存。工作线程尚未释放锁，主线程不能完成这次事件的分发。');
      record('dispatcher', 'dispatcher', 'checkTimeout()', 30, '核对等待队列',
        '等待队列仍有事件 7。检查的是具体输入的等待时间，不能单凭主线程忙碌就判定发生输入超时。');
      if (release > deadline) {
        record('dispatcher', 'ams', 'notifyANR()', deadline - time, '输入回执超时',
          '达到本例的等待期限，系统上报 ANR。沿主线程的等待关系继续定位持锁线程，才能解释本次阻塞。', 'INPUT_ANR');
        return;
      }
      lock = '无';
      main = '处理输入';
      record('worker', 'app', 'unlock()', release - time, '恢复输入处理',
        '工作线程及时释放锁。主线程拿到所需数据后完成这段处理，可以向派发器发回执行结果。');
      main = '空闲';
      state.queue.shift();
      record('app', 'dispatcher', 'finishInputEvent()', 1, '清除等待记录',
        '派发器收到事件 7 的回执，移除该项等待记录。即使控件未消费事件，完成回执也可以结束等待。');
    }

    function draw() {
      const period = 1000 / 60;
      let phase = '调度', missed = 0;
      state.frames = ['F0 已显示'];
      metrics = () => [['阶段', phase], ['目标周期', period.toFixed(2) + ' ms'], ['错过刷新', missed + ' 次']];
      record('choreographer', 'app', 'doFrame()', 1, '接收 VSync',
        'Choreographer 按显示节奏执行帧回调。本例采用 60 Hz 串行时序，假设从现在起有一个完整周期可用。');
      const start = time;
      const width = Math.min(480, 360);
      phase = '测量';
      record('app', 'app', 'measure()', 2, '确定控件尺寸',
        '照片期望宽度为 480，父容器给出的上限是 360。这里按 AT_MOST 约束取较小值，得到宽度 ' + width + '。');
      phase = '布局';
      record('app', 'app', 'layout()', 1, '放置照片',
        '父容器按测量结果和边距决定子控件位置。示例从左侧 12 开始摆放，右边界为 ' + (12 + width) + '。');
      phase = '绘制';
      state.frames.push('F1 渲染中');
      record('app', 'render', 'draw()', 3, '提交绘制指令',
        '本例应用主线程累计用时 6 ms。接下来的渲染线程和 GPU 还需要处理绘制指令，才能交付新画面。');
      const readyAt = time + (variant === 'slow' ? 15 : 7);
      const refreshAt = n => start + Math.round(n * period);
      while (readyAt > refreshAt(missed + 1)) {
        missed++;
        phase = '复用旧帧';
        record('surface', 'surface', 'VSync', refreshAt(missed) - time, '错过刷新时机',
          '到达刷新时刻，F1 的图形工作还未完成。合成器继续使用 F0，因此用户多看了一个周期的旧画面。');
      }
      phase = '待合成';
      state.frames[1] = 'F1 就绪';
      record('render', 'surface', 'queueBuffer()', readyAt - time, '新画面就绪',
        '这里将提交和 GPU 完成都归到缓冲区可用时刻。实际系统允许提前提交，再用同步信号标记写入完成。');
      phase = '已显示';
      state.frames = ['F1 已显示'];
      record('surface', 'surface', 'presentDisplay()', refreshAt(missed + 1) - time, '显示新帧',
        '合成器在可用的刷新点显示 F1。本次错过 ' + missed + ' 次刷新，日志里的刷新时刻按毫秒取整。');
    }

    function touch() {
      const threshold = 8;
      const events = state.childEvents = [];
      let target = '待命中', distance = 0;
      metrics = () => [['手势目标', target], ['移动距离', distance + ' px'], ['子项事件', events.at(-1) || '—']];
      record('dispatcher', 'group', 'dispatchTouchEvent()', 1, '定位触摸窗口',
        'InputDispatcher 选中相册窗口。这里省略输入通道和根视图的中转，直接观察照片列表中的分发过程。');
      target = '照片';
      events.push('DOWN');
      record('group', 'child', 'ACTION_DOWN', 1, '照片接下手势',
        '列表暂不拦截，触点命中照片。照片消费按下事件，列表登记这个子控件为当前手势目标。');
      distance = 3;
      events.push('MOVE');
      record('group', 'child', 'ACTION_MOVE', 7, '手指轻微移动',
        '位移还没有达到本例的滚动阈值，列表继续把移动事件交给原来的目标，照片保持按压状态。');
      distance = variant === 'intercept' ? 24 : 4;
      const intercept = distance > threshold;
      record('group', 'group', 'onInterceptTouchEvent()', 7, '判断是否滚动',
        '这次手势的纵向位移为 ' + distance + ' px。本例用 ' + threshold + ' px 作为滚动阈值，由父容器决定是否接管手势。');
      if (intercept) {
        events.push('CANCEL');
        target = '列表';
        record('group', 'child', 'ACTION_CANCEL', 1, '取消照片点击',
          '列表发给照片一个取消事件，清掉旧触摸目标。照片退出按压状态，后续抬起也不会触发它的点击。');
        record('dispatcher', 'group', 'ACTION_UP', 12, '列表结束滚动',
          '后续手势由列表处理。抬起事件到达父容器，子项收到的最后一个事件仍然是 CANCEL。');
      } else {
        events.push('MOVE', 'UP');
        record('group', 'child', 'ACTION_UP', 12, '照片收到抬起',
          '列表保留原有手势目标，继续转交移动和抬起事件。照片确认本次按压仍符合点击条件。');
        state.screen = 'detail';
        state.layers = ['照片详情', '系统栏'];
        record('child', 'child', 'performClick()', 1, '显示照片详情',
          '控件执行点击回调并打开照片。对比滚动分支，观察同一次手势中子项最后收到的是哪种事件。');
      }
    }

    function updatePackage() {
      // 以签名身份标签模拟兼容性判断，省略密钥轮换等规则。
      const installed = state.installed = { name: 'lab.paint', version: 4, signer: '甲' };
      const candidate = { name: 'lab.paint', version: 5, signer: variant === 'mismatch' ? '乙' : '甲', permissions: ['CAMERA'] };
      let signature = '待核对', permission = '未声明';
      metrics = () => [['已装版本', 'v' + installed.version], ['更新签名', signature], ['相机权限', permission]];
      record('installer', 'pms', 'commit()', 2, '提交更新会话',
        '用户已确认更新，安装器提交候选包。系统仍需检查包内容和更新条件，现有安装版本保持不变。');
      const updating = installed.name === candidate.name && candidate.version > installed.version;
      record('pms', 'pms', 'parsePackage()', 9, '解析应用清单',
        '候选包与已装应用同名，版本从 4 提高到 5，并新增相机权限声明。这里演示同一用户的覆盖更新。');
      record('pms', 'permission', 'getPackageInfo()', 2, '核对原有权限',
        '对照原应用的权限记录，旧版本没有声明相机权限。本步只读原有状态，更新提交前不改变授权。');
      const compatible = updating && candidate.signer === installed.signer;
      signature = compatible ? '匹配' : '不匹配';
      record('pms', 'pms', 'verifySignatures()', 6, '核对签名身份',
        '本例以甲、乙代表不同签名身份，忽略证书轮换。原应用由甲签名，新版本的身份是' + candidate.signer + '。');
      if (compatible) {
        if (candidate.permissions.includes('CAMERA')) permission = '未授予';
        record('pms', 'permission', 'restorePermissionState()', 3, '处理新增权限',
          '本例应用使用运行时权限模型。相机权限首次出现在清单里，用户尚未授权，安装后仍需按需申请。');
        Object.assign(installed, candidate);
        record('pms', 'pms', 'installPackage()', 8, '写入新版本',
          '更新检查通过，系统提交新的包状态。实验保留应用身份，把安装版本更新为候选包的版本。');
      } else {
        record('pms', 'pms', 'abort()', 1, '保留原有应用',
          '新旧签名身份不兼容，系统中止更新。原应用版本和权限状态原样保留，新增的权限声明没有生效。');
      }
      state.reply = { version: installed.version, success: compatible };
      record('pms', 'installer', 'onFinished()', 2, '返回安装结果',
        '安装器收到最终结果，当前可用版本为 v' + installed.version + '。应在收到提交结果后再更新界面上的安装状态。',
        compatible ? undefined : 'UPDATE_INCOMPATIBLE');
    }

    function memory() {
      const saved = { photo: 12 };
      let live = { ...saved };
      let priority = '前台', origin = '内存';
      metrics = () => [['相册 PID', state.pid ?? '无'], ['进程级别', priority], ['位置来源', origin]];
      record('app', 'app', 'onSaveInstanceState()', 2, '保存浏览位置',
        '示例假定系统已保存当前照片编号 12。只保存恢复页面所需的少量信息，图片内容可以重新加载。');
      state.activity = 'STOPPED';
      state.window = '已隐藏';
      state.tasks.reverse();
      state.screen = 'home';
      state.layers = ['桌面', '系统栏'];
      priority = '缓存';
      const candidates = [{ name: 'Launcher', adj: 0 }, { name: '相册', adj: 950 }];
      record('app', 'ams', 'updateOomAdj()', 8, '退到后台',
        '相册已经不可见，本例也没有其他活跃组件。系统把它归入缓存进程，当前桌面进程具有更高的保留优先级。');
      const victim = candidates.find(p => p.adj >= 900 && variant === 'pressure');
      record('ams', 'lmkd', 'setOomAdj()', 3, '评估内存压力',
        '模型只考虑前台和缓存两个候选，内存紧张时选取调整值较大的缓存进程。真实回收策略还会参考设备状态。');
      if (victim) {
        state.processes = state.processes.filter(name => name !== victim.name);
        live = null;
        state.pid = null;
        state.activity = '实例已销毁';
        state.window = '未添加';
        state.token = false;
        priority = '已回收';
        origin = '待恢复';
        record('lmkd', 'app', 'kill()', 350, '回收相册进程',
          '进程退出，原有的 Java 对象随之消失。系统侧仍保留任务和已保存的位置，不能依赖退出时再写数据。');
      }
      state.tasks.reverse();
      if (!live) {
        state.pid = 8532;
        state.processes.push('相册');
        state.token = true;
        priority = '启动中';
        record('ams', 'app', 'startProcess()', 62, '创建新进程',
          '用户返回相册。系统发现原进程已退出，安排创建新进程并重新启动页面，注意比较两次 PID。');
        live = { ...saved };
        origin = '保存状态';
        record('app', 'app', 'onCreate()', 25, '还原浏览位置',
          '新实例从保存状态中读到原先的照片编号。进程内临时对象需要重新创建，页面可以恢复到此前的位置。');
      } else {
        record('ams', 'app', 'onRestart()', 6, '复用存活实例',
          '后台相册进程和页面实例都还在。本例直接使用内存里的浏览位置，省去重新创建页面的步骤。');
      }
      priority = '前台';
      state.activity = 'RESUMED';
      state.window = 'HAS_DRAWN';
      state.screen = 'gallery';
      state.layers = ['相册', '系统栏'];
      record('app', 'app', 'onResume()', 18, '返回相册',
        '恢复前台并完成窗口显示后，当前照片编号为 ' + live.photo + '。两个分支的页面位置相同，进程身份和恢复来源不同。');
    }

    function bufferQueue() {
      let slot = 'FREE', fence = '无', frame = 'F0';
      metrics = () => [['槽位 S1', slot], ['写入信号', fence], ['当前画面', frame]];
      state.frames = ['F0 显示中'];
      slot = 'DEQUEUED';
      record('app', 'buffer', 'dequeueBuffer()', 1, '取得空闲槽位',
        '生产者从队列取出 S1。本例假设上次使用的释放信号已经到达，应用可以开始向对应缓冲区写入。');
      slot = 'QUEUED';
      state.queue.push('S1');
      fence = variant === 'busy' ? '待完成' : '已完成';
      record('app', 'buffer', 'queueBuffer()', 5, '提交缓冲区',
        '应用提交包含 F1 的槽位和写入完成信号。槽位进入队列后，GPU 仍有可能继续写入共享缓冲区。');
      slot = 'ACQUIRED';
      state.queue.shift();
      record('buffer', 'buffer', 'acquireBuffer()', 1, '消费端取得槽位',
        '本例把 BLAST 的取帧和移交过程简化为应用侧消费端。取得槽位后，还要检查是否可以读取像素。');
      if (fence !== '已完成') {
        record('buffer', 'buffer', 'waitFence()', 9, '延迟使用新帧',
          '写入完成信号还没有到达，本轮继续显示 F0。这里用等待表示依赖关系，实际系统可以异步处理。');
      }
      fence = '已完成';
      record('buffer', 'surface', 'apply()', 2, '提交图层事务',
        '新缓冲区已可读取，事务将内容和图层信息交给 SurfaceFlinger。整个过程传递句柄和同步信息。');
      frame = 'F1';
      state.frames = ['F1 显示中'];
      record('surface', 'surface', 'composite()', 7, '合成可见图层',
        '合成器组织相册和系统栏图层共同显示 F1。只要显示端还在使用 S1，生产者就不能覆盖这块内容。');
      frame = 'F2';
      state.frames = ['F2 显示中'];
      slot = 'FREE';
      record('surface', 'buffer', 'releaseBuffer()', 17, '归还旧缓冲区',
        '后续帧 F2 替换了 F1，S1 可以归还队列。再次写入前仍需满足上轮使用产生的释放信号约束。');
    }

    function workspace() {
      state.screen = 'home';
      state.tasks = ['Launcher'];
      state.layers = ['桌面', '系统栏'];
      state.activity = '未创建';
      state.pid = null;
      state.processes = ['system_server', 'Launcher'];
      state.token = false;
      state.window = '未添加';
      const row = state.item = { id: 42, container: -100, rank: 0 };
      const folder = { id: 90, items: variant === 'full' ? [7, 8, 9] : [7, 8] };
      const capacity = 3;
      metrics = () => [['图标 ID', row.id], ['容器', row.container], ['文件夹', folder.items.length + '/' + capacity]];
      let icon = { ...row };
      record('database', 'model', 'loadWorkspace()', 7, '读取桌面记录',
        '模型从 Favorites 读取邮件图标。原始记录的 ID 是 42，容器值 −100 表示它位于桌面。');
      record('model', 'launcher', 'bindItems()', 9, '绑定桌面项目',
        '桌面按照模型中的位置建立图标视图。这里用容量为三个图标的工具文件夹演示接收条件。');
      record('launcher', 'launcher', 'startDrag()', 31, '拖动邮件图标',
        '用户长按邮件并拖到工具文件夹上方。悬停只产生临时预览，数据库中的容器和位置仍然不变。');
      const accept = folder.items.length < capacity;
      record('launcher', 'launcher', 'acceptDrop()', 13, '判断可用位置',
        '工具文件夹当前有 ' + folder.items.length + ' 个图标。本例按剩余容量判断是否接收，不模拟其他机型的分页策略。');
      if (accept) {
        icon.container = folder.id;
        icon.rank = folder.items.length;
        folder.items.push(icon.id);
        record('launcher', 'model', 'onDrop()', 2, '移入工具文件夹',
          '模型把邮件放到已有两个项目之后，排序值从零开始，所以新位置是 2。保存完成前原始记录仍在桌面。');
        Object.assign(row, icon);
        record('model', 'database', 'moveItemInDatabase()', 5, '更新原有记录',
          'ModelWriter 更新 ID 为 42 的原行，容器改为文件夹 ID 90。本次移动没有新增第二个邮件图标。');
      } else {
        record('launcher', 'model', 'onDropCompleted()', 2, '恢复原始位置',
          '目标已满，列表拒绝放入。桌面撤销临时预览，保持原始记录，邮件图标仍在原来的格子里。');
      }
      icon = { ...row };
      record('database', 'model', 'loadWorkspace()', 8, '重新加载桌面',
        '重新绑定时再次读取 ID 42。根据保存的容器编号，邮件出现在' + (icon.container === -100 ? '桌面原位。' : '工具文件夹中。'));
    }

    function cameraAccess() {
      const uid = 10123;
      const grants = new Map([[uid, ['CAMERA']]]);
      const policies = new Map([[uid, variant === 'ignored' ? 'IGNORED' : 'ALLOWED']]);
      let caller = null, permission = '待检查', mode = '待检查';
      metrics = () => [['调用 UID', caller ?? '待识别'], ['相机权限', permission], ['AppOps', mode]];
      record('app', 'camera', 'openCamera()', 1, '申请使用相机',
        '相册申请访问相机。这里用精简的资源服务演示身份、权限与操作策略的分层判断，省略设备占用等条件。');
      caller = uid;
      record('camera', 'camera', 'getCallingUid()', 1, '读取调用身份',
        '服务在本次 Binder 事务中取得调用者 UID。本例只考虑一个用户下的单一应用，根据该身份查询授权。');
      const granted = grants.get(caller)?.includes('CAMERA');
      permission = granted ? '已授予' : '拒绝';
      record('camera', 'permission', 'checkPermission()', 2, '检查运行时权限',
        '两个分支中的相册都已获得 CAMERA 权限。资源服务还会结合操作策略判断这一次请求能否继续。');
      mode = policies.get(caller);
      record('camera', 'ops', 'noteOp()', 2, '检查操作模式',
        '教学模型按 UID 查询相机操作策略，当前结果为 ' + mode + '。这一步独立于前面的运行时授权状态。');
      const allowed = granted && mode === 'ALLOWED';
      state.reply = { allowed };
      record('camera', 'app', 'connect()', 2, allowed ? '允许访问相机' : '停止本次访问',
        allowed ? '运行时权限与操作策略都允许访问。在本例的其他条件都满足时，相册取得模拟相机连接。'
          : '运行时权限仍为已授予，但本次操作被忽略。模拟服务没有给应用交付相机数据，原有授权保持不变。',
        allowed ? undefined : 'OP_IGNORED');
    }

    function audioFocus() {
      const focus = ['相册'];
      let route = '待选择', playback = '待播放', resume = false;
      const connected = new Set(['扬声器', '耳机']);
      const select = () => connected.has('耳机') ? '耳机' : '扬声器';
      metrics = () => [['焦点', focus.at(-1)], ['输出设备', route], ['播放状态', playback]];
      record('app', 'audio', 'requestAudioFocus()', 1, '相册取得音频焦点',
        '相册准备播放视频，申请并获得媒体焦点。获得焦点后，还要根据用途和设备连接情况确定输出路径。');
      route = select();
      playback = '播放中';
      record('audio', 'policy', 'getOutputForAttr()', 4, '选择耳机输出',
        '当前连接着有线耳机，示例的媒体策略优先选择耳机。音量、输出位置与焦点分别由不同状态描述。');
      focus.push('导航');
      resume = playback === '播放中';
      playback = '暂停';
      record('audio', 'app', 'onAudioFocusChange()', 50, '导航临时取得焦点',
        '示例导航请求短暂独占播报，相册收到临时失焦后暂停。播放器记下暂停原因，准备在恢复焦点后继续。');
      if (variant === 'unplug') {
        connected.delete('耳机');
        resume = false;
      }
      route = select();
      record('policy', 'audio', 'setDeviceConnectionState()', 25, '核对输出设备',
        resume ? '耳机仍然连接，媒体输出路径维持不变。当前暂停来自临时失焦，播放器保留恢复资格。'
          : '耳机已拔出，媒体输出改为扬声器。为避免突然外放，示例播放器取消自动恢复，需要用户主动播放。');
      focus.pop();
      record('audio', 'audio', 'abandonAudioFocus()', 84, '导航释放焦点',
        '导航播报结束后释放焦点。系统重新选择焦点持有者，播放器还要根据自己的暂停原因决定是否继续。');
      if (resume) playback = '播放中';
      record('audio', 'app', 'onAudioFocusChange()', 2, resume ? '恢复视频播放' : '保持暂停',
        '相册收到焦点恢复回调，当前输出为' + route + '。本例播放器检查暂停原因后，最终状态为' + playback + '。');
    }

    const experiments = {
      boot, stack: activityStack, handler, binderPro: binderPool, anr: inputTimeout, draw, input: touch,
      package: updatePackage, memory, surface: bufferQueue, launcher: workspace,
      permission: cameraAccess, audio: audioFocus
    };
    experiments[id]();
    return steps;
  }

  return { scenarios, run, nodes };
}

if (typeof window !== 'undefined') window.ExtraLab = createExperiments();
if (typeof module !== 'undefined') module.exports = createExperiments();
