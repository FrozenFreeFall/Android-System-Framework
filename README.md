# Android 系统精读笔记

**11 个阶段 · 51 课 · 70 张图解**

**[Android Framework 实验室](./Lab/index.html)**　双击 `Lab/index.html` 离线运行 25 组对照实验，或进入[自由操作](./Lab/index.html#workshop)。试试故障注入，用模拟 ADB 核对进程与窗口，再从当前步骤跳到 Android 14 的 AOSP 源码。打开在线原文件需要联网。

**[AndroidExamples 原生工程](./AndroidExamples/)**　用 Android Studio 运行[七个原生示例](./AndroidExamples/README.md)，观察 Binder、AIDL、Handler、Activity 任务栈、窗口、通知和队列阻塞。

在仓库根目录用 `node Lab/cli.cjs launch` 运行启动模拟，用 `node Lab/cli.cjs --help` 查看其他实验和对照条件。[实验说明与测试方法](./Lab/README.md)

**源码专题直达**　[状态栏](#ui-status) · [QS 面板](#ui-qs) · [最近任务](#ui-recents) · [全局手势](#ui-gestures) · [Launcher3 桌面](#s11)

从桌面点开音乐播放器，先看见页面，再按下播放，耳机里才有声音。这个过程里，谁创建进程，谁接收触摸，谁把画面送上屏幕，谁决定声音从哪里出来？下面沿这些问题读 Android 系统。

<a id="route"></a>

## 学习路线

**第一遍**按阶段顺读。每课先看标题，尝试解释，再读例子。学完一阶段，合上笔记完成表中任务。**面试前**优先复习 [消息循环](#l10)、[Binder](#l12)、[冷启动与返回栈](#l14)、[首次显示](#l16)、[控件测量](#l18)、[触摸分发](#l21)、[输入 ANR](#l22) 和 [缓冲队列](#l24)，再做[综合面试与自测](#review)。

| 阶段 | 课次 | 学完后能独立完成 |
|---|---:|---|
| [01　系统与构建](#s1) | 01–04 | 区分层次、进程和线程，追踪一个 APK 的来历 |
| [02　应用基础](#s2) | 05–07 | 判断哪个组件、哪份资源会命中，算清字符串长度 |
| [03　进程与消息](#s3) | 08–10 | 解释条件等待、队列唤醒和主线程卡顿 |
| [04　Binder 与启动](#s4) | 11–14 | 画出跨进程调用和冷启动，独立推演返回栈 |
| [05　窗口与输入](#s5) | 15–22 | 从窗口登记追到输入回执，定位一次点击丢在哪里 |
| [06　绘制与合成](#s6) | 23–25 | 区分提交、取帧、合成和显示，解释为何掉帧 |
| [07　音频与媒体](#s7) | 26–28 | 区分音量、焦点与路由，计算缓冲时延 |
| [08　SystemUI](#s8) | 29–32 | 追踪[状态栏](#ui-status)、[QS](#ui-qs)、[最近任务](#ui-recents)和[全局手势](#ui-gestures)，解释通知、窗口遮挡与小部件 |
| [09　系统应用](#s9) | 33–42 | 读懂安装器、设置、通信应用、桌面和 NFC |
| [10　ROM 与升级](#s10) | 43–47 | 按启动与挂载顺序判断镜像、权限和升级问题 |
| [11　Launcher3 桌面](#s11) | 48–51 | 找到 Home 入口，读懂桌面加载、拖放保存、状态切换与应用启动 |

**怎样读源码。** 先复述屏幕上发生了什么，再找发起者、保存状态的地方和真正更新界面的代码。看到两者不一致，就沿这条路径找第一次偏离预期的位置。

**版本范围。** [SystemUI](#l29)、[最近任务与手势](#ui-recents)、[Launcher3](#s11) 以 AOSP Android 14.0.0_r1 的手机实现为例。涉及 Android 4.x、CyanogenMod（CM）和传统分区时会标明适用场景。示意图中的编号、时间和尺寸只用于推演。

<a id="s1"></a>

## 01　从一台手机到一个 APK

[01 分层与组件](#l1) · [02 构建与 Git](#l2) · [03 APK 和签名](#l3) · [04 ADB 排查](#l4)

<a id="l1"></a>

### 01　点下播放键，应用、框架和驱动各做什么

点播放时，应用知道用户选了哪首歌，系统知道哪些应用在争用扬声器，驱动知道怎样让硬件送出采样。把这些职责拆开，同一应用就能适配不同设备，多应用也能共享硬件。

![播放音乐时，焦点和音量控制与采样数据走不同路径](./Diagrams/01-playback.png)

*PCM 是一串按时间排列的声音采样。上排看谁做决定，下排看数据怎样流到设备。具体计算见[第 26 课](#l26)。*

| 层次 | 负责什么 | 用播放动作理解 |
|---|---|---|
| 应用 | 组织业务和交互 | 选曲、显示进度、响应按钮 |
| 应用框架 Framework | 提供 API，集中管理共享资源 | 应用调用 AudioManager，系统服务仲裁音频焦点 |
| 运行时与本地库 | 运行应用代码，处理专门的数据 | Java 与 C/C++ 经 JNI 互调，媒体组件解码和混音 |
| 硬件抽象层 HAL | 把系统约定的接口对接到设备实现 | 把输出流交给厂商实现 |
| Linux 内核 | 调度线程、隔离内存、管理设备 | 驱动搬运数据并报告设备事件 |

**读源码前先分清三个维度。** 层次说明职责，进程说明地址空间和身份，线程说明谁在执行。一次 Java 调用可能跨进程，一次 JNI 调用也可全在本进程。看到 `Manager` 先找它持有的服务接口，看到回调再找投递到哪个线程。

**四类应用组件**分别处理页面（Activity）、可被启动或绑定的工作（Service）、事件（BroadcastReceiver）与按 URI 访问的数据（ContentProvider）。应用的 Service 由组件生命周期管理。系统服务通常随系统启动，负责跨应用的资源仲裁。Binder 是 Android 常用的跨进程调用机制，[第 12 课](#l12)拆解一次完整调用。

**面试追问｜把解码逻辑写进 Service，就不会卡页面吗？** 应用的 [Service](https://developer.android.com/develop/background-work/services) 默认在所在进程的主线程执行生命周期回调。长时间解码需要另外安排工作线程。组件负责生命周期，线程决定代码在哪里执行。

<a id="l2"></a>

### 02　一份源码怎样变成指定产品

假设你只改了一个系统应用。要让用户看到改动，需要确认改的是哪份代码、编进了哪个模块、装进了哪个产品，最后设备又加载了哪一份。

1. **固定源码。** Git 管单仓库，Repo 按 manifest 协调多仓库的路径与版本。同一个分支名明天可能指向另一提交。复现一次系统构建，要留下各仓库的提交、目标产品、构建变体和工具链信息。
2. **认识快照。** 工作区改文件，`git add` 把当时的内容放入暂存区，`commit` 记录暂存快照。blob 存内容，tree 关联名称和对象，commit 指向根 tree 和父提交，附注标签可用 tag 对象记录发布信息。分支是可移动引用。Git 按内容标识对象。同一份文件内容即使出现在两个路径，也能复用相同的 blob。
3. **选产品。** 构建 AOSP 时先用 `source build/envsetup.sh` 初始化环境，再用 `lunch` 选目标。产品配置决定带哪些包，`BoardConfig.mk` 描述板级参数和 ABI，`Android.mk` 声明模块、源文件与依赖。内核与用户空间可能分开构建，要匹配设备配置。
4. **读依赖图。** Make 从目标递归找前置依赖，缺产物或依赖更新才需执行相应配方。以传统 Android Make 构建为例，`main.mk` 组织规则，整机目标 `droid` 关联 `droidcore` 和 `dist_files`，只编应用走另一分支。先看目标为什么依赖这个模块，再看模块由哪些文件生成。
5. **辨认产物。** 在传统分区布局中，`boot.img` 携带内核和启动所需的 ramdisk，`system.img` 装系统文件，OTA 包描述从一个系统状态升级到另一个的内容。稀疏镜像省略部分块，文件大小不能直接代表分区容量。ROM 与升级失败的判断见后文。

![版本 2 已在系统镜像内，用户数据区的版本 3 仍被加载](./Diagrams/02-product.png)

*在测试设备上用 `adb shell pm path 包名` 看生效路径，再用 `dumpsys package` 核实版本。*

**面试追问｜编译成功，为什么设备上还是旧功能？** 按顺序验证四件事。修改是否进了模块，产品是否选中该模块，新镜像是否包含产物，设备进程实际加载的是哪一份。若系统内置包已有用户区更新，还要核对生效的包路径。直接全量重编无法区分这些原因。

> **版本提示**　新版本 AOSP 中还会遇到 Soong、`Android.bp` 和 Ninja。读一个陌生模块，仍先找模块名、源文件、依赖与安装位置。见 [AOSP 构建概览](https://source.android.com/docs/setup/build)。

**动手验证 Git。** 同一文件改一次并暂存，再改一次。此时 `git diff --cached` 看第一次变化，`git diff` 看第二次。普通 `git commit` 只会记录第一次。这个实验解释了为什么“本机能编译”有时无法在另一台机器上复现。

<a id="l3"></a>

### 03　APK 里有什么，系统为什么信任一次更新

- **两条输入。** 代码编译后转换为 DEX 字节码。资源编译与链接生成资源表、二进制 XML 和供代码引用的资源 ID。二者与 assets、可选的各 ABI 本地库等一起封装进 APK。Manifest 记录组件和权限等声明，二进制格式本身不提供保密性。
![APK 文件内代码、资源、组件声明和本地库的对应关系](./Diagrams/03-apk.png)

- **从产物反查。** `classes.dex` 适合检查类是否打入，`resources.arsc` 用于追资源配置，`lib/<abi>/` 用于查库缺失。在 Dalvik 环境中，ODEX 是优化后的产物，smali 则用文本表达 DEX 指令。反编译结果会丢失注释与部分符号，优化也可能改变控制流，不能拿它替代匹配版本的源码。
- **区分三件事。** 摘要用于比较内容，签名用私钥把内容与签名身份关联，验签用对应公钥检查。加密才解决保密问题。早期 JAR/v1 签名路径经 `PackageParser.collectCertificates` 检查条目与证书。[APK v2 及以上签名](https://source.android.com/docs/security/features/apksigning)使用 APK 签名块，单看 `META-INF` 无法判断验签结果。
- **为什么要对齐？** 让未压缩条目处在合适边界，利于内存映射，减少额外复制。用 `apksigner` 时先对齐再签名，签完后修改 APK 可能破坏签名。见 [Android 的 zipalign 说明](https://developer.android.com/tools/zipalign)。

**面试追问｜同包名、高版本号为什么还可能更新失败？** 包名标识要替换谁，版本号表达版本关系，系统还要确认更新者有权承接原应用的身份与数据。例如调试包和正式包用不同证书，即使版本号增加也可能被拒绝。先核对安装错误码、签名是否兼容，再查版本、ABI 和设备条件。

<a id="l4"></a>

### 04　用 ADB 确认设备、进程和窗口

虚拟设备配置（AVD）决定模拟器使用的硬件参数和系统镜像。测试旋转、传感器输入和不同屏幕大小时，可以控制变量，逐次复现。模拟器适合复现逻辑和配置差异，厂商音频路由、显示时序等问题要结合目标设备判断。

**ADB 由三方协作。** 命令行客户端请求电脑上的 server，server 选择设备连接，设备端 adbd 执行对应服务。例如运行 [adb shell](https://developer.android.com/tools/adb) 时，除了选中目标设备，还要在设备上启动相应的 shell 服务。查设备列表和进设备执行命令经过的环节不同，所以“列表可见”仍可能遇到执行权限问题。

![ADB 客户端、电脑端服务器和设备端守护进程的请求与回执](./Diagrams/04-adb.png)

| 想证明什么 | 在已授权的测试设备上观察 | 输出能说明什么 |
|---|---|---|
| 目标是否正确 | `adb devices -l` | 设备标识和连接状态，多台时用 `-s` 指定 |
| 设备安装了哪个版本 | `adb shell dumpsys package 包名` | 版本、路径、组件与授权信息 |
| 页面和窗口是否一致 | `adb shell dumpsys activity activities` 与 `adb shell dumpsys window` | 对照任务、前台页面、窗口与焦点 |
| 先发生了什么 | `adb logcat -v threadtime` | 按时间、PID、TID 关联多进程事件 |

**面试追问｜断点不命中先查什么？** 断点需要同时命中正确的进程和正确的构建版本。Java 侧先确认附加的进程和生成的 AIDL 类，本地侧再对齐 ABI、二进制及调试符号。应用里的代理、`system_server` 中的服务和 SystemUI 的界面可能落在三个进程里。

[返回学习路线](#route) · [综合自测](#review)

<a id="s2"></a>

## 02　应用的三条选择规则

[05 Intent 匹配](#l5) · [06 资源选择](#l6) · [07 编码与长度](#l7)

<a id="l5"></a>

### 05　Intent 如何选中一个页面

显式 Intent 指定组件。隐式 Intent 描述意图，由系统查找候选。先分开**找得到、允许启动、允许读数据**这三件事。组件已命中，仍可能受导出状态与权限限制。能打开查看器，也可能缺少读取目标 URI 的授权。

![图片查看请求先匹配过滤器，再核对启动权限和内容读取权限](./Diagrams/05-intent.png)

| 字段 | 筛选逻辑 | 典型误判 |
|---|---|---|
| Action | 给定动作应出现在候选过滤器中 | `VIEW` 和 `EDIT` 是不同请求 |
| Category | Intent 带的每个类别都应在同一个过滤器中，过滤器可多声明 | 普通隐式 `startActivity` 要求候选过滤器支持 `DEFAULT` |
| Data 与 Type | 按过滤器约束核对 URI 和 MIME，可细到 scheme、主机、路径 | 只接收图片的过滤器无法处理音频文件 |
| Extras、Flags | 前者传业务参数，后者可影响任务、授权等 | 给 extras 增加类型字符串无法代替 MIME |

**沿图走一次。** 查看器声明 `VIEW + DEFAULT + image/*`。调用方发出 `VIEW` 并给出 `content://…`，Provider 返回 `image/png`。类型可经 `resolveTypeIfNeeded` 解析，因此即使调用方没手填 MIME 也可能命中。只声明 MIME、未指定 scheme 时，可匹配无 URI、`content` 或 `file` 的情况。换成 `https` 就需相应的协议声明。加一个过滤器未声明的 `BROWSABLE` 类别，匹配就会失败。

**追问 · 两个 filter 各满足一半行吗？** 不能跨 filter 拼条件。一个 filter 内的多个 `<data>` 会共同形成约束，想精确表达两组独立组合，应分开声明。代码同时指定 URI 和类型时用 `setDataAndType`，分开调用 `setData` 和 `setType` 会互相清掉对方。见 [Intent 方法说明](https://developer.android.com/reference/android/content/Intent#setDataAndType(android.net.Uri,%20java.lang.String))。参见 [Intent 与过滤器](https://developer.android.com/guide/components/intents-filters)。

<a id="l6"></a>

### 06　同一资源 ID 如何选中不同文件

资源 ID 标识逻辑资源。系统根据运行配置选择具体值。布局定义层次，菜单声明操作，style 汇集属性，主题给一组控件提供默认值。状态颜色或 Drawable 的 selector 按顺序取首个匹配项，兜底项放最后。Nine-patch 标出可伸缩区域，避免边角跟着拉花。

![英文竖屏按语言再按方向选择 drawable-en-port 中的资源](./Diagrams/06-resources.png)

**难点 · 两套选择规则不要混用。** selector 看状态和声明顺序，资源目录按限定符优先级筛选。先去除不兼容项，再按优先级逐项比较。密度有缩放回退，不能遇到不同 dpi 就直接排除。保留默认资源，避免新配置下无值可取。

**推演。** 英文竖屏设备，从 `drawable/`、`drawable-en/`、`drawable-port/`、`drawable-en-port/` 中选最后一个。删掉最后一个，语言优先于方向，选 `drawable-en/`。同一逻辑下，带三个低优先级限定符的目录也可能输给只带一个高优先级限定符的目录。见 [资源匹配顺序](https://developer.android.com/guide/topics/resources/providing-resources)。

**面试追问｜1080 像素宽，能直接推导双栏布局吗？** 不能。布局要看可用宽度。按 `px = dp × densityDpi / 160`，480 dpi 下 1080 px 相当于 360 dp，且窗口可小于屏幕。按可用宽度决定栏数，按密度准备位图，字号用 sp 并验证大字体下是否截断。

<a id="l7"></a>

### 07　一段文字究竟多长

ASCII 能表达的字符有限，ISO-8859 各分册扩展了不同字符集，同一字节需要指定对应编码。Unicode 与 ISO/IEC 10646 统一字符编号。UTF-8、UTF-16 规定编号怎样表示。乱码多从字节和文本相互转换时产生。

| 字符串片段 | Unicode 码点数 | Java 的 UTF-16 代码单元数 | UTF-8 字节数 |
|---|---:|---:|---:|
| `A` | 1 | 1 | 1 |
| `中` | 1 | 1 | 3 |
| `😀` | 1 | 2 | 4 |
| 合起来 `A中😀` | 3 | 4 | 8 |

![三个码点占四个 UTF-16 代码单元、八个 UTF-8 字节](./Diagrams/07-unicode.png)

*每个色块是一份计量单位，格内数字为十六进制。看最后一列前，先自己数一遍。*

**面试追问｜限制 8 字节能否用 `substring(0, 8)`？** Java 的下标按 UTF-16 代码单元计算。示例的 `length()` 只有 4，取到 8 会越界，取到 3 又刚好切断代理对。按协议限制字节时，以 UTF-8 为例，逐个码点累计编码长度，在超限前停止。若界面限制的是用户看到的字符，还要按字素簇切分，例如字母加组合重音可显示成一个字形。

[返回学习路线](#route) · [综合自测](#review)

<a id="s3"></a>

## 03　进程、线程与消息循环

[08 进程与共享内存](#l8) · [09 线程同步](#l9) · [10 Handler 与 Looper](#l10)

<a id="l8"></a>

### 08　为什么同一个应用里的两个页面能共享数据

购物车页面改了商品数量，结算页为什么能从同一个单例读到新值？默认情况下，两个 Activity 运行在同一进程，能访问同一份内存。要解释跨页面的数据问题，先看进程边界，再看执行线程。

**从硬件到程序。** 冯·诺依曼结构统一存储指令和数据，哈佛结构将二者分开。操作系统内核管理 CPU 时间、内存和设备，用户态程序通过系统调用申请资源。

- **进程**有自己的虚拟地址空间。页表记录虚拟页到物理页框的映射和访问权限。合法页面尚未就绪时，缺页异常可触发按需分配或装入。两个进程访问同一虚拟地址，可能读到完全不同的数据。
- **线程**是调度单位。同进程线程共享堆和静态数据，各有调用栈和寄存器上下文。单核交替运行也会发生竞态。例如两个线程都读到计数值 5，各自加一再写回，结果可能只有 6。
- **组件**由框架调度。可在两个页面的 `onCreate` 中分别记录 `Process.myPid()` 和 `Thread.currentThread().name`，默认能看到相同 PID 和主线程名。同进程 Service 的常规生命周期回调也在主线程，耗时工作放进去仍会卡界面。给组件配置单独进程后，各进程各有自己的主线程和静态变量。

**面试追问｜进程隔离了，数据怎么传？**

| 场景 | 机制 | 关键代价 |
| --- | --- | --- |
| 父进程写入字符，子进程顺序读取 | 匿名管道，用 `fork` 继承读写端 | 字节流要约定边界。所有写端关闭且数据读尽，读端才见 EOF |
| 两个本机进程来回收发，或传文件描述符 | Unix 域套接字 | 需约定连接、消息格式和断开处理 |
| 两端频繁读写同一批大数据 | 用 `mmap` 共享映射同一对象 | 双方约定布局、读写时序和何时复用 |
| 希望像调用方法一样访问远端服务 | 远程过程调用（RPC），Android 常用 Binder 实现 | 需打包参数、调度对端并处理远端失败 |

![两个进程的私有页与共享音频缓冲区如何映射](./Diagrams/08-shared-pages.png)

图中地址仅为示意。播放器写 `0x3010`，音频服务读 `0x9010`，两者都指向共享页内偏移 16 字节的位置。两个进程的 `0x1000` 则分别落到不同的私有页。

**Binder 和共享内存如何配合？** 以 Android 4.x 的 AudioTrack 播放路径为例，AudioFlinger 为音轨分配一段匿名共享内存（ashmem），AudioTrack 经 Binder 取得 `IMemory` 引用，继而拿到共享区的文件描述符、偏移和长度。两端以各自的映射基址加偏移定位同一数据，进程间无需交换裸指针。Binder 适合建连接、传控制信息，共享区适合持续交付样本。

**追问｜后台进程消失能断定内存泄漏吗？** 先区分三个层次。GC 回收托管堆中不可达对象，分配无法满足可能抛出 OOM，整机内存紧张还可能触发进程回收。早期内核中的低内存回收机制（LMK）把内存阈值与进程重要性关联，较大的调整值通常更易被选中。Android 9 及以后，在缺少内核 LMK 驱动且满足内核配置要求的设备上，可由用户态 [lmkd](https://source.android.com/docs/core/perf/lmkd) 观察内存压力。排查时同时看进程退出原因、前后台状态和内存增长趋势。

<a id="l9"></a>

### 09　两个线程如何安全交接一块缓冲区

播放器不断写入样本，音频服务不断取走样本。若音频服务还没读完，新数据就覆盖了旧数据，声音可能出现断续。在简化的生产者、消费者模型中，设队列容量为 N。互斥锁保护索引和数据，计数信号量记录可用资源。队列起初有 N 个空位、0 份成品。

![生产者等待空位、消费者归还许可的时序](./Diagrams/09-buffer-handoff.png)

沿时间轴向下读。生产者先等空位，再加锁写入，解锁后增加成品数。消费者先等成品，再加锁取走，解锁后归还空位。**若生产者持锁等空位，满队列时消费者拿不到锁，双方都无法前进。**

**如何等到初始化完成？** 把共享状态、互斥操作和条件等待封装在一起就是管程。下面的 `Barrier` 用一个只从未就绪变为就绪的开关控制多个等待者。

```text
等待方    加锁 → while (尚未就绪) {条件等待} → 使用已就绪的数据 → 解锁
初始化方  加锁 → 写入结果 → 标记就绪 → 唤醒所有等待者 → 解锁
```

条件等待把“释放互斥锁”和“进入等待”作为不可分割的操作，返回前重新获得锁。否则 A 刚判断未就绪，B 已完成并发出通知，A 随后才睡下，就会错过通知。用 `while` 重查是因为唤醒可能没有对应的状态变化，或资源已被别人拿走。C++ 的 `Mutex::Autolock` 用作用域控制解锁，能覆盖提前返回的分支。

**面试追问｜`sleep`、`wait` 和向 Handler 投递有什么区别？** `sleep` 暂停当前线程，仍持有已取得的监视器锁。`Object.wait` 释放指定对象的监视器，重新取得后返回。`post` 把任务交给目标队列，调用方通常继续运行。Android 4.3 的窗口管理服务（WMS）初始化曾用框架内部的 [`runWithScissors`](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/os/Handler.java) 跨线程投递并等待完成。同一 Looper 会直接执行，避免自己等自己。

<a id="l10"></a>

### 10　Handler 如何切换线程，主线程为什么能一直循环

**谁取消息，谁执行。** `Thread.start()` 启动新线程，直接调用 `run()` 仍在当前线程。普通线程可以没有 Looper，调用 `Looper.prepare()` 后，当前线程通过 ThreadLocal 关联一个 Looper，它管理一条 MessageQueue。多个 Handler 可共用它。应用主线程由 `ActivityThread.main()` 准备主 Looper，`ActivityThread` 是调度对象，内部的 `H` 是 Handler。

1. **入队。** 工作线程调用 `Handler(Looper.getMainLooper()).post(r)`。Runnable 被装入 Message 的 `callback`，`target` 指向该 Handler。在经典链表实现中，`MessageQueue.enqueueMessage` 根据预定时间 `when` 插入消息。
2. **等待。** `Looper.loop → MessageQueue.next → nativePollOnce`。没有可处理的任务时，Native Looper 通过 `epoll_wait` 等待文件描述符就绪或超时。若插入的消息使下次执行时间提前，就需要唤醒等待中的线程。早期实现写管道，[AOSP 的 Looper.cpp](https://android.googlesource.com/platform/system/core/+/refs/heads/main/libutils/Looper.cpp) 使用 `eventfd`。两种做法都只传递唤醒信号，Java 消息留在队列里。
3. **分发。** Native 层还能处理本地定时消息和输入通道等文件描述符事件。返回 Java 后重新检查队列，取出可执行消息并调用 `target.dispatchMessage`。先执行消息自带的 Runnable，否则尝试 Handler 的 Callback，未被消费再进 `handleMessage`。

![主线程长回调将已到期的任务从第 100 毫秒推迟至第 180 毫秒](./Diagrams/10-handler-timing.png)

**推演｜延迟 100 ms 的任务会准时执行吗？** 若主线程从第 80 ms 忙到第 180 ms，任务最早也要等到第 180 ms 才有机会执行。[Handler](https://developer.android.com/reference/android/os/Handler) 使用的时间基准是 `uptimeMillis`，深度睡眠不计入延迟。同步屏障生效时，队列可以跳过其后的同步消息，挑出到期的异步消息。异步消息仍在同一线程执行，无法抢占正在运行的回调。

**实战｜音效滑块越拖越慢。** 每秒产生 24 个目标值，单次设置耗时 500 ms，一条工作线程每秒只能完成约 2 次，照单全收每秒积压约 22 次。只关心最终值时，可在投递前移除同类待处理消息并保留最新值。已执行中的任务不会被撤销，若回调可能过期，再用版本号过滤结果。需要逐项生效的操作不能这样合并。

**屏障与绘制怎样衔接？** [`ViewRootImpl.scheduleTraversals`](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/view/ViewRootImpl.java) 插入同步屏障并预约帧回调。帧调度所需的异步消息可越过屏障，进入 `doTraversal` 后移除屏障，再做本轮遍历。这样减少帧任务被普通队列积压拖慢的机会。屏障若未及时移除，后续同步消息会一直等。

**面试追问｜主线程卡住时看见 `nativePollOnce`，就找到根因了吗？** 这个栈帧常见于正常空闲。要对齐超时发生时的时间线，找长回调、等锁、同步 IPC 或迟到的输入反馈。若问题是页面退出后仍占内存，沿 `队列 → Message → Handler 或 Runnable → 页面` 查引用，并在对应生命周期取消待执行任务。

[返回学习路线](#route) · [综合自测](#review)

<a id="s4"></a>

## 04　Binder 通信与应用启动

[11 JNI 与 Parcel](#l11) · [12 Binder 调用](#l12) · [13 开机启动](#l13) · [14 AMS、ATMS 与返回栈](#l14)

<a id="l11"></a>

### 11　从 Java 调到 Native，再跨进程

**JNI 解决同一进程内 Java 与 C/C++ 互调，Binder 解决进程之间的调用。** 两者可以连续出现。看到 `native` 时，先找本地实现和当前线程，再看后面有没有真正的跨进程事务。

- **Java → C++。** 例如 `native int add(int a, int b)` 的签名是 `(II)I`。运行时通过约定符号名或 `RegisterNatives` 找到实现。常规 JNI 函数先收到 `JNIEnv*` 和实例对象，静态方法收到的是类，再接收两个 `jint`。
- **C++ → Java。** 根据类、方法名和签名查到方法 ID，再调用匹配返回类型的 `Call…Method` 并检查异常。JNIEnv 只供所属线程使用。原生线程需先附着虚拟机，跨调用保留对象要正确创建和释放全局引用。见 [JNI 指南](https://developer.android.com/ndk/guides/jni-tips)。
- **C++ 对象寿命。** `RefBase` 支持强、弱引用。默认生命周期下，`sp` 保持对象存活，`wp` 使用前要 `promote()` 并判空。两个对象相互强持有可能都无法释放，可把反向观察关系改成弱引用。引用计数只管理寿命，多个线程改同一字段仍需同步。

![JNI 在进程内调用，Binder 传输 Parcel，以及字符串 AB 的字节布局](./Diagrams/11-jni-parcel.png)

跟踪 [`BinderProxy.transactNative`](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/os/BinderProxy.java) 时，先沿 JNI 进入本进程的 C++ 代理。驱动收到事务后，远端进程才需要参与。

**面试追问｜Parcel 为什么必须按顺序读？** 它按约定写入一串数据，读写位置会推进。以四字节对齐的 `writeString16` 为例，写入 `"AB"` 需要 4 字节长度、4 字节字符、2 字节结束符和 2 字节填充，下一字段从相对偏移 12 开始。若接收方把第一个整数当业务 ID，后续字段就可能全部错位。Binder 引用、文件描述符还有额外的对象位置信息，便于驱动在目标进程中转换。Parcel 适合作为一次事务的载体，长期保存数据需另定可演进的格式。

<a id="l12"></a>

### 12　一次 AIDL 调用到底经过谁

**先找到服务，再调用服务。** 系统服务通过 `addService` 发布名称和 Binder 引用。客户端可通过约定的句柄 0 找到该 Binder 域的 ServiceManager，再按名称查询。驱动维护服务对象对应的节点及各进程对它的引用。句柄只在持有它的进程中有意义，拿到引用后，后续业务调用通常直接经驱动到服务端。

另有两种常见入口。应用调用 `bindService`，经 ContextImpl 和活动管理服务（AMS）协调，在连接成功时从 `onServiceConnected` 收到服务提供的 Binder。又如 WMS 的 `openSession` 返回专用的 `IWindowSession`，这类匿名对象无需在 ServiceManager 中另起名字。客户端还可把自己的 Binder 当参数传给服务端，供反向回调。

**看懂源码里的两组名字。** Native 层的 Bp 表示代理侧，Bn 表示接收事务的一侧。Java 的 AIDL 会为具体业务生成 Proxy 与 Stub，底下还有通用的 BinderProxy 和 Binder。业务层负责参数约定，通用层负责传事务。接口标识能检查双方是否按同一协议通信，敏感操作还要在服务端检查调用身份与权限。

**跟踪一次跨进程的同步调用。** 假设用 Android 接口定义语言（AIDL）声明 `int foo(String text)`，服务返回字符串长度。客户端传入 `"abc"`，怎样拿到结果 3？

![同步 Binder 调用从事务提交到结果送回的时序](./Diagrams/12-binder-roundtrip.png)

从驱动的视角读图。`BC_` 是用户空间交给驱动的命令，`BR_` 是驱动返回用户空间的通知。虚线只表示提交确认，客户端还得等包含结果的 `BR_REPLY`。

| 步骤 | 执行位置 | 实际工作 |
| --- | --- | --- |
| 取得接口 | 客户端 | AIDL 生成接口、Stub 和 Proxy。`Stub.asInterface` 能取得匹配的本地实现时可直接返回，否则使用代理 |
| 编码请求 | 调用线程 | 业务 Proxy 将接口标识和字符串写进 Parcel，传入方法对应的事务码，调用 `BinderProxy.transact` |
| 进入驱动 | 客户端 Native 层 | JNI 转到 `BpBinder`。进程级 `ProcessState` 负责打开设备、映射接收区，线程级 `IPCThreadState` 通过 `ioctl` 提交 `BC_TRANSACTION` |
| 执行业务 | 远端 Binder 线程 | 驱动送达 `BR_TRANSACTION`。Java 服务经 `JavaBBinder → Binder.execTransact → Stub.onTransact` 校验接口、解包、调用实现 |
| 交付结果 | 远端 → 调用方 | 服务端写入返回值并提交 `BC_REPLY`，客户端收到 `BR_REPLY` 后读取结果。驱动的 `BR_TRANSACTION_COMPLETE` 只确认提交阶段完成 |

**难点｜“一次拷贝”怎么算？** 只计算一次单向跨进程传输的普通数据。驱动把发送方用户空间的数据复制到接收方已映射的 Binder 缓冲区，接收方可直接读取这些页。请求和回复分别计算，业务对象编解码仍有成本。进程内多笔在途事务还会共用有限的接收空间，大图和长列表宜改传文件描述符、资源标识或分页结果。见 [事务过大异常](https://developer.android.com/reference/android/os/TransactionTooLargeException)。

**面试追问｜声明 `void` 就不会卡吗？** 默认远程调用仍要等回复。远程 [`oneway`](https://developer.android.com/develop/background-work/services/aidl) 调用无须等业务执行完，本地直接调用仍同步。服务端可能并发处理请求，同一 Binder 节点上的异步事务则串行处理。慢任务依然会造成排队。

**服务突然消失怎么办？** 可用 [linkToDeath](https://developer.android.com/reference/android/os/IBinder#linkToDeath(android.os.IBinder.DeathRecipient,%20int)) 监听远端死亡，清理失效代理并重建连接。调用时仍需处理 RemoteException。若服务已执行写入却没来得及回复，直接重发可能写两次，需要请求 ID 去重或先查询状态。

**面试追问｜只有一个 Binder 线程就一定安全吗？** 同步调用支持嵌套，A 调 B，B 可在返回前回调 A，甚至复用 A 原来的调用线程。此时回调可能看到只更新了一半的数据，或再次申请不可重入锁而死锁。稳妥做法是锁内复制所需状态，释放锁后再调用，回来校验状态是否仍有效。详见 [Binder 线程模型](https://source.android.com/docs/core/architecture/ipc/binder-threading)。

<a id="l13"></a>

### 13　从按下电源键到桌面就绪

按下电源键，Bootloader 加载 Linux 内核。内核完成基础初始化后进入用户空间。理解后面的过程要区分两件事，哪个进程决定启动桌面，哪个进程真正创建它。

![init 启动服务、Zygote 派生 system_server 和桌面进程的关系](./Diagrams/13-zygote-tree.png)

1. **读启动规则。** 内核启动用户空间的 `init`，其 [PID 为 1](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html)。读 `init.rc` 时，先找 `on` 的触发条件与命令，再看 `service` 定义的程序及 `class`、`user`、`disabled`、`onrestart` 等选项。声明服务与实际启动可以发生在不同时间。
2. **准备运行环境。** `app_process` 启动运行时，[ZygoteInit.main](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/com/android/internal/os/ZygoteInit.java) 负责预加载常用类和资源。主 Zygote 派生 `system_server`，随后通过本地套接字接收创建应用进程的请求。
3. **让服务可用。** `SystemServer` 依次启动活动管理、包管理、窗口管理等服务，系统具备启动应用的条件后解析并启动 Home。Launcher 是 Home 应用，负责显示桌面。

**面试追问｜为什么用 Zygote 派生进程？** 多个应用可复用预加载成本。`fork` 后私有页可通过写时复制暂时共享物理内存，一方写入时再分离。频繁修改的预加载数据会削弱节省效果，子进程也仍须完成身份设置与应用初始化。

<a id="l14"></a>

### 14　点图标后，谁创建 Activity，谁决定返回到哪

**先分清记录和实例。** 系统侧 `ActivityRecord` 保存调度信息，应用侧 `Activity` 实例执行生命周期。Android 4.x 中，AMS（ActivityManagerService）负责进程、组件状态与任务调度，ActivityStack 管理页面记录的顺序与状态。在 Android 14 中，活动与任务调度已拆分，可从 [ActivityTaskManagerService](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/services/core/java/com/android/server/wm/ActivityTaskManagerService.java) 跟进 Activity 与任务调度，进程管理继续看 AMS。

![桌面、系统服务、Zygote 和新应用进程协作完成冷启动](./Diagrams/14-activity-cold-start.png)

**单窗口冷启动。** 假设目标进程还未运行。图中突出四个参与者的通信，省略了旧页面暂停和窗口管理细节。

1. Launcher 发出 `startActivity`。系统解析 Intent，检查权限，结合启动模式和标志选任务，建立或复用记录，并协调 WMS 管理窗口令牌。
2. 旧页面处于前台时，系统通知旧应用暂停页面，应用主线程执行 `onPause` 并回报。这里做大量工作会拖慢切换。
3. 若目标进程尚未运行，系统请求 Zygote 派生。新进程进入 `ActivityThread.main`，准备主循环，经 [`attachApplication`](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/core/java/android/app/ActivityThread.java) 把 `ApplicationThread` 这个 Binder 回调端交给系统。
4. 系统安排绑定应用、启动页面。应用端的 Binder 回调将任务交给主线程，完成 Application 初始化，再经 Instrumentation 创建目标 Activity、执行 `attach` 和生命周期回调。窗口添加、遍历、提交与合成还要继续，`onResume` 返回时首帧可能尚未显示。

**面试追问｜为什么要有 attachApplication？** 进程被创建后，系统知道它的 PID，却还需要一个能向应用派发工作的通信端点。应用注册 ApplicationThread 后，系统才能把绑定应用和启动页面等请求送回正确进程。名字里有 Thread 的 ApplicationThread 是 Binder 接口的实现，真正执行常规页面回调的是主线程。

**面试追问｜进程已存在，还要创建页面吗？** 进程存在可以跳过派生阶段。实例已销毁时仍需创建。命中复用规则时，既有实例可收到 `onNewIntent`。区分这两种情况，可记录 PID、任务 ID、实例标识与生命周期，再用 `adb shell dumpsys activity activities` 对照任务栈。

**栈题｜每行都从同一个任务 `A → B → C` 开始，C 在栈顶，实例存活，默认模式为 standard。** 撇号代表新实例。

| C 发出请求 | 结果 | 判断依据 |
| --- | --- | --- |
| 再开 C | `A B C C′` | 默认新建 |
| 用 SINGLE_TOP 开 C | `A B C` | C 已在栈顶，走 `onNewIntent` |
| 用 SINGLE_TOP 开 B | `A B C B′` | B 在栈内但不在顶 |
| 仅用 CLEAR_TOP 开 B | `A B′` | 移除 C，标准模式的 B 也重建 |
| 用 CLEAR_TOP 和 SINGLE_TOP 开 B | `A B` | 移除 C，复用 B |
| 用 REORDER_TO_FRONT 开 B | `A C B` | 将 B 移到顶端，保留 C |

**换成跨任务题，先选任务再判断复用。** Task 组织用户的返回路径，可以跨应用、跨进程。`NEW_TASK` 会考虑已有任务及亲和性，不能据此断言创建了进程或任务。配合 `CLEAR_TASK` 会先清空选中任务。`singleTask` 在复用已有目标时清掉其上页面，`singleInstance` 还要求独占任务。返回栈是否保留、是否出现在最近任务里也是两件事。参阅 [任务与返回栈](https://developer.android.com/guide/components/activities/tasks-and-back-stack)。

**常见误判。** 判断 `CLEAR_TOP` 会重建还是复用，先查目标启动模式，再看有无 `SINGLE_TOP`。`NO_HISTORY` 关乎离开后是否保留页面，`EXCLUDE_FROM_RECENTS` 关乎任务是否出现在最近任务列表。两者均不指定进程寿命。

[返回学习路线](#route) · [综合自测](#review)

<a id="s5"></a>

## 05　窗口、绘制与输入

[15 WMS](#l15) · [16 首帧](#l16) · [17 窗口布局](#l17) · [18 测量](#l18) · [19 重绘](#l19) · [20 输入系统](#l20) · [21 触摸拦截](#l21) · [22 输入 ANR](#l22)

先跟着播放器窗口从创建走到首帧，再沿一次触摸从屏幕回到播放按钮。这两条路径在应用里的 `ViewRootImpl` 交汇。下面用 Android 4.2–4.3 解释经典实现，源码链接统一定位到 Android 14（`android-14.0.0_r1`），便于对比版本间的实现差异。

<a id="l15"></a>

### 15　一个窗口如何容纳整棵 View 树

播放器里，换歌名只需更新控件，弹出普通 `Dialog` 却多了一个窗口。怎样判断操作落在哪一层？先看最小的 `SampleWindow` 示例。具备相应权限和有效令牌时，可以直接申请窗口、取画布、画移动方块，无须创建 Activity。也可以把一个 `Button` 作为根控件交给 `WindowManager.addView`，点击后移除。普通 Activity 则通过 `PhoneWindow` 把标题、内容等组装成一棵树。

![播放器窗口的控件树、WMS 窗口记录和 SurfaceFlinger 图层如何协作](./Diagrams/15-window-ownership.png)

| 问题 | 谁负责 | 需要分清的边界 |
|---|---|---|
| 按钮放哪、画什么 | 应用里的 View 树 | 普通子 View 共用窗口的绘制目标，不必各向系统申请窗口 |
| 谁和系统交涉 | `ViewRootImpl` | 它实现 `ViewParent`，负责调度遍历、收输入、与系统通信。树顶那个 View 通常是 `DecorView` |
| 窗口放哪、谁盖住谁 | `system_server` 中的 WindowManagerService（WMS） | 管理窗口位置、层次、可见性和焦点，无须知道按钮的文字 |
| 像素怎么上屏 | 应用通过 `Surface` 提交缓冲区，SurfaceFlinger 组织图层合成与显示 | 提交一帧与用户已看到这一帧是两个时刻 |

**WMS 如何识别和组织窗口？** 客户端通过 `IWindowSession` 发请求，用 `IWindow` 接收尺寸变化等回调。服务端用 `WindowState` 记录一个窗口，用 `WindowToken` 将同一组件的多个窗口分组并校验归属，用 `DisplayContent` 组织同一屏幕的窗口。如果把播放器主窗口、一个播放子窗口和两个对话框归到同一 Activity 令牌下，就有四个 `WindowState`。一个令牌能管多个窗口，一个窗口又能包含许多控件。

**跟进源码。** [WindowManagerGlobal.addView](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/WindowManagerGlobal.java#315) 在应用进程建立根对象。沿 [ViewRootImpl.setView](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#1221) 找到 `mWindowSession.addToDisplayAsUser`，再到服务端的 [WindowManagerService.addWindow](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/WindowManagerService.java#1431) 看权限、令牌检查和 `WindowState` 的创建。图中绿色箭头走的是画面提交路径，WMS 无须接收整屏像素。

**面试追问｜播放器里加了 100 个按钮，WMS 会多出 100 个窗口吗？** 不会。只要按钮都加在同一棵 View 树下，WMS 仍管理原来的窗口，应用测量和绘制控件的工作量可能增加。试着再弹出一个带独立窗口的 Dialog，对比弹出前后的 `dumpsys window` 输出，找出新增的窗口和焦点变化。

<a id="l16"></a>

### 16　从 setContentView 到真正可见

![首次显示的时序，从 onResume、窗口登记、尺寸协商到提交首帧并允许显示](./Diagrams/16-first-frame.png)

1. **建树。** `Activity.attach` 创建 `PhoneWindow`，把 Activity 注册为 `Window.Callback`，关联窗口令牌。首次 `setContentView` 安装 `DecorView` 和主题模板，将业务布局填入内容区。此时可以找到按钮，宽高仍可能为零。
2. **登记。** 普通首次显示时，[ActivityThread.handleResumeActivity](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/app/ActivityThread.java#4986) 在 `onResume` 返回后调用 `WindowManager.addView`。`WindowManagerGlobal` 记录根 View、布局参数和新建的 `ViewRootImpl`。后者在 `setView` 中先预约遍历，再经会话登记窗口。预约只把任务交给后续帧执行。WMS 此时可先建立窗口记录，并按需配好输入通道。
3. **协商。** 首次遍历时，应用预估大小，经 [relayoutWindow](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#8193) 向 [WMS](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/WindowManagerService.java#2175) 申请布局。系统结合窗口类型、屏幕范围、系统栏和输入法，返回实际边界、内容可参考的边距（Insets）和绘制目标所需的信息。应用据此完成子控件布局和绘制。
4. **显示。** 应用提交画面，按要求通过 `finishDrawing` 向 [finishDrawingWindow](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/WindowManagerService.java#2677) 报告绘制完成。系统还可能等同组窗口准备好，再安排图层显示。图中的提交与报告会受同步方式影响，两者不必固定先后。

**为什么 Binder 不会被整屏像素塞满？** `SurfaceControl` 用于控制图层，`Surface` 给生产者提交图像。Android 4.3 的典型路径把缓冲队列生产端接口传给应用。Android 14 的窗口路径可在应用端拿到图层控制对象后，[创建 BLASTBufferQueue](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#2295)，将缓冲区和图层变化用事务衔接起来。跨进程传递的是接口、句柄与同步信息。

**启动时先看见的是什么？** 以 Android 4.3 从 Launcher2 打开图库为例。应用窗口尚未就绪时，系统可先按应用主题添加临时启动窗口，待主窗口显示后再移除。若启动背景与首页相差很大，即使切换很快也会感到闪烁。让两者视觉一致可以减轻突兀感，启动耗时还得单独测量。

**面试追问｜`onResume` 打点能代表首帧吗？** 不能。以一次正常首次显示为例，服务端的 [WindowStateAnimator](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/WindowStateAnimator.java#122) 还要跟踪绘制状态。

```text
NO_SURFACE → DRAW_PENDING → COMMIT_DRAW_PENDING → READY_TO_SHOW → HAS_DRAWN
  尚无绘制面      等应用绘制         已报告，待提交          等待显示条件      已进入显示阶段
```

最后一个状态表明 WMS 已走到窗口显示阶段，屏幕实际呈现的时刻还取决于合成和刷新。若页面启动慢，分别核对生命周期回调、首次遍历、首个缓冲区提交和实际显示时间。用一个时间戳无法区分窗口创建慢、应用绘制慢和合成延迟。

**面试追问｜弹窗为什么有时抛 `BadTokenException`，有时提示 `WindowLeaked`？** 前者常见于申请时使用了无效或已过期的 Activity 令牌。后者常见于宿主已销毁，原先成功添加的弹窗仍挂着。异步任务返回时检查宿主是否仍能展示弹窗，退出时取消待显示的任务并关闭已显示的窗口。应用若直接用 `WindowManager` 添加根 View，可通过 `updateViewLayout` 更新参数，结束时配对调用 `removeView`。

<a id="l17"></a>

### 17　窗口布局、层次与动画为何互相影响

- **次序。** 窗口类型限制基本层级。应用窗口还要参考所属 Activity 次序，子窗口按正负子层排在父窗口前后。Android 4.2 的 WMS 为每块屏幕排窗口列表并分配层级。后台 Activity 晚加一个对话框，不会仅凭添加得晚就盖住前台 Activity。
- **边界。** Android 4.2 的 WMS 先处理顶层窗口，再处理依附它们的子窗口，策略类 `PhoneWindowManager` 提供规则。父框是宽高、偏移和对齐的参照，显示框限制最终位置，内容框与可见框帮助客户端安排内容和判断遮挡。系统栏显隐可能使可用区域变化，需要再算一轮。应用端的 `PhoneWindow` 负责组装单个窗口。
- **动画。** `Choreographer` 按垂直同步信号安排帧回调。`postFrameCallback` 每注册一次只回调一次，动画未结束时要请求下一帧。Android 4.2 中 `WindowAnimator` 推进全局动画，`WindowStateAnimator` 合并窗口和应用切换的变换，将矩阵、透明度、层次作用到图层。动画结束若需移除窗口或改变可见性，又会触发布局。

![软键盘显示时重新分配可用高度与整体平移的差别](./Diagrams/17-window-insets.png)

**同样露出了输入框，怎么看发生了什么？** 对比标题与行距。传统 `adjustResize` 让内容在更小的可用高度内布局。`adjustPan` 保持原排版，向上平移以露出焦点。看 Android 14 的 [WindowLayout.computeFrames](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/WindowLayout.java#65)，先追父框和显示框，再看应用如何消费 `WindowInsets`。内容延伸至系统栏下方时，检查输入法边距是否被遗漏，或在父子两处重复加上。

**难点推演｜窗口从左移到右，需要每帧重排所有按钮吗？** 若内部排版没变，可先算出窗口终点，再让图层的位移从“旧坐标减新坐标”逐渐回到零，复用原有内容。若窗口变窄导致文字换行，就需要重新测量和排版。判断依据是内容约束有没有变化。

<a id="l18"></a>

### 18　一次遍历为什么可能测量两次

[ViewRootImpl.performTraversals](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#2907) 把窗口空间变成每个 View 的实际位置。一次遍历可分为五步，具体执行哪些取决于当前状态。

| 阶段 | 解决的问题 | 可观察的结果 |
|---|---|---|
| 预测量 | 按当前可用空间，树希望占多大 | `getMeasuredWidth()`、`getMeasuredHeight()` |
| 窗口布局 | 首次显示、尺寸或属性变动时，WMS 能给多少 | 窗口边界、Insets、Surface |
| 最终测量 | 新约束与预估不同，如何重新分配 | 必要时再次 `measure` |
| 控件布局 | 每个子 View 在父坐标系的哪个矩形内 | 父容器通过 `child.layout(l,t,r,b)` 定位，实际宽度为 `r-l` |
| 绘制 | 各控件在分到的区域内展示什么 | 绘制到窗口，条件未满足时可推迟 |

![从 360 像素父容器算出 312 像素上限，再模拟可用宽度缩至 150 像素](./Diagrams/18-measure-spec.png)

**算一遍 MeasureSpec。** 宽、高各有一份规格，分别包含模式和像素数。普通父容器宽度固定 360 px，左右内边距各 16 px，子项左右外边距各 8 px，剩余宽度为 `360 − 32 − 16 = 312 px`。按 [ViewGroup.getChildMeasureSpec](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewGroup.java#7030) 的常见规则，`match_parent` 收到 `EXACTLY 312`，必须占 312。`wrap_content` 收到 `AT_MOST 312`，理想宽度若为 180，可取 180。若滚动方向收到 `UNSPECIFIED`，该维度没有父级给出的硬上限。只看 XML 不能确定测量模式，还得看父容器怎样生成规格。

**为什么要重测？** 若首次测得文字宽 180 px，窗口协商后可用宽度只剩 150 px，新规格就变成 `AT_MOST 150`。文字换行还可能增加高度，后面的按钮必须下移。即使窗口没变，父容器分配剩余空间时也可能再次测量带权重的子项。

**面试追问｜自定义 View 写了 `wrap_content`，怎么还是占满？** 基础 View 的默认测量在 `AT_MOST` 下可能直接取上限。应在 `onMeasure` 计算内容、内边距与最小尺寸所需的大小，再用 `resolveSizeAndState` 等遵守父约束，最后 `setMeasuredDimension`。测量可能重复，避免在这里请求网络或修改业务数据。

**何时发起遍历？** 改文字颜色等只影响外观的操作可用 `invalidate()`。内容尺寸可能改变时用 `requestLayout()`，绘制内容也变化时一并请求刷新。例如连续更新十个 TextView，同一根的 [scheduleTraversals](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#2436) 用预约标记合并尚未执行的遍历请求，并向 `Choreographer` 登记回调。一次预约内仍可能测量多次。操作应回到该 `ViewRootImpl` 所属的 UI 线程，普通 Activity 中就是主线程。

<a id="l19"></a>

### 19　从 Canvas 到图层，怎样判断绘制开销

沿 [View.draw](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/View.java#23861) 看，一棵树通常按背景、自身内容（`onDraw`）、子树（[dispatchDraw](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewGroup.java#4246)）、滚动条等装饰的顺序绘制。以按钮为例，按压态改变时背景 Drawable 可通过 `Drawable.Callback` 通知 View 重绘。父容器绘制子项前保存画布状态，应用位移、裁剪和变换，完成后恢复，避免影响兄弟控件。子项局部的脏区域向上汇总时也要换算坐标。

![歌名改变后，歌名指令重录，封面和按钮指令可继续复用](./Diagrams/19-display-list.png)

**看第二帧。** 假设封面、歌名、按钮各是一个独立控件，歌名从“清晨”变为“日出”，尺寸不变。在硬件加速下，[updateDisplayListIfDirty](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/View.java#22696) 检查渲染节点 `RenderNode`。歌名需要重新录制绘图指令，未失效的封面和按钮可沿用旧指令。渲染线程后续仍需处理这一帧。

| 路径 | 复用什么 | 代价和适用条件 |
|---|---|---|
| 软件绘制 | `lockCanvas` 取得画布，由 Skia 在缓冲区绘制后 `unlockCanvasAndPost` | 可借助脏区域减少重画，复杂路径会占用 CPU |
| 硬件加速 | 把绘图指令录入 DisplayList，未失效的指令可重放 | 减少重复录制，仍有 GPU 执行、混合和像素填充成本 |
| 绘图缓存或独立图层 | 位图或纹理保存已画好的像素 | 复杂静态内容反复平移时可能受益，内容每帧变化会频繁重建，也占内存 |

**面试追问｜为什么改了自定义 View 内部字段，滑动页面后才更新？** 改字段本身没有通知框架内容已失效，旧指令可能继续复用。更新状态时主动请求刷新。若每帧都卡，再区分是反复测量、`onDraw` 计算或分配过多，还是大面积半透明图层反复覆盖。

**动画易错点。** 旧式 `startAnimation` 主要改变绘制变换，`fillAfter` 保留末帧外观，原布局边界仍在原处。属性动画改变指定属性，`translationX` 改变变换并参与触摸坐标换算，也不会自动让兄弟重新排队。若要兄弟让位，需改变布局条件。容器增删子项的过渡可由 `LayoutTransition` 协调。若使用逐帧 Drawable，播放的是一系列图片，需注意解码后的内存占用。

**算一帧透明度。** 假设淡入从第 1 秒开始，时长 2 秒。第 2 秒的时间进度为 0.5。透明度从 0 变到 1 时，线性插值得到 0.5，平方加速插值只得到 0.25。插值器把时间进度映射为变化进度，再由动画按起止值计算当前属性。

<a id="l20"></a>

### 20　从触摸屏到目标窗口

![EventHub、InputReader、InputDispatcher 与窗口线程之间的输入和反馈通道](./Diagrams/20-input-channel.png)

输入管理服务 `InputManagerService`（下文简称 IMS）协调 Java 策略层与原生输入模块。应用侧常见的 `InputEvent` 分成 `KeyEvent` 与 `MotionEvent`。后者还包括鼠标、触控笔等来源，要结合 `source` 和动作判断。下面依次看三个线程。

1. **Reader 线程读设备、解释动作。** `EventHub` 通过 inotify 感知设备节点增删，通过 epoll 等待多个文件描述符就绪，读取时间、类型、代码和值。`InputReader` 根据设备选用输入映射器（Mapper）。键盘用 `.kl` 把扫描码映射为 Android 键码。触屏分别上报坐标、接触状态等，在 `SYN_REPORT` 汇总，再结合方向与屏幕尺寸换算坐标。多点协议可用槽位记录各触点变化，也可按组分隔触点数据。
2. **Dispatcher 线程选窗口。** `InputDispatcher` 从入站队列取事件，检查派发状态、策略和过滤结果。WMS 通过 [InputMonitor](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/InputMonitor.java#329) 等组件维护窗口次序、可触区域和焦点。普通按键找焦点窗口，触摸按下时从上往下检查可触性、区域和模态规则。例如设置了 `FLAG_NOT_TOUCHABLE` 的浮层不会成为普通触摸目标，能否送往下层还受遮挡策略限制。按键还可能在入队或发给应用前被系统策略处理，长按时派发器也可合成重复事件。
3. **应用窗口线程收事件。** 建窗时通过 Binder 交付输入通道，一对本地双向套接字的两端各封装为一个 `InputChannel`。系统侧写入事件，应用 Looper 监听文件描述符可读，`InputEventReceiver` 取出事件交给 `ViewRootImpl`。这解释了主线程为什么无需定时查询，也解释了高频触摸如何在建好通道后连续送达。

**沿一次 `DOWN` 读源码。** 从 [InputReader.loopOnce](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/reader/InputReader.cpp#112) 跟到 `InputDispatcher` 的 [dispatchMotionLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#1821)。第一次按下在 [findTouchedWindowTargetsLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#2232) 找到窗口，[startDispatchCycleLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#3551) 发给通道另一端。应用从 [onInputEvent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#9316) 继续分派。此时系统已选定窗口，按钮由窗口内部命中测试决定。

**面试追问｜模拟点击成功，能证明触摸驱动正常吗？** 不能。`getevent` 读取设备节点，`sendevent` 写入原始设备事件，而在派发器入口模拟的事件已跳过设备读取与坐标转换。测试通过只能证明从所选入口往后的路径可用。

<a id="l21"></a>

### 21　从窗口到按钮，事件为什么会突然取消

Android 4.3 起可沿 `ViewRootImpl` 的 `InputStage` 链追踪输入。每个阶段可消费、继续转交，或暂缓以等待异步结果。输入法与控件都可能成为处理终点，最后仍须向派发器反馈。

**按键先分两层焦点。** WMS 选中窗口，窗口里的 ViewGroup 再沿焦点子项链寻找控件。触摸模式会限制普通控件直接获取焦点，父容器也可配置优先自己、优先子项或阻止子项获焦。方向键导航由 `FocusFinder` 结合方向和位置寻找候选。按键可先经过 `dispatchKeyEventPreIme`，再交给适用的输入法，未被消费时才继续送到常规按键回调。

**触摸先找入口，再看谁接下手势。** 普通 Activity 的 `DecorView` 先把事件交给 `Activity.dispatchTouchEvent`。默认实现通过 `PhoneWindow.superDispatchTouchEvent` 回到 DecorView 的父类分发逻辑，因此不会递归调用同一入口。树中无人消费时才轮到 `Activity.onTouchEvent` 兜底。

![列表在第二次 MOVE 决定拦截，按钮收到 CANCEL，之后的移动和抬起由父容器处理](./Diagrams/21-touch-cancel.png)

| 列表里的按钮 | 父容器如何处理 | 按钮看到什么 |
|---|---|---|
| 手指按下 | 不拦截，通常逆绘制顺序命中测试，子项消费后登记 `TouchTarget` | 收到 `DOWN`，可进入按压态 |
| 轻微移动 | 保留原目标，即使触点移出边界也不会自动改投邻居 | 收到 `MOVE`，可自行取消按压态 |
| 纵向拖动达到滚动条件 | `onInterceptTouchEvent` 返回 true，向旧目标发取消并清除记录 | 收到 `CANCEL`，清理高亮、长按计时和拖动状态 |
| 手指抬起 | 后续事件由父容器处理 | 已取消的按钮不再收到这次 `UP`，不应触发点击 |

**面试追问｜`onTouch` 返回 false 就收不到后续事件吗？** 还要看 `onTouchEvent`。对已启用的控件，在 [View.dispatchTouchEvent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/View.java#15621) 中，监听器先试，返回 false 后默认处理仍有机会消费。父容器依据子项整个 `dispatchTouchEvent(DOWN)` 的返回值登记目标。若监听器自己吃掉整段事件，默认点击逻辑也可能不再执行。

**为什么刚开始拖动时，父容器的 `onTouchEvent` 可能没收到那次 `MOVE`？** 看 [ViewGroup.dispatchTouchEvent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewGroup.java#2623)。已有子目标时，触发拦截的这次事件用来给子项发 `CANCEL`。父容器在 `onInterceptTouchEvent` 已看到原始移动，随后的动作才由自己处理。子项若希望继续处理，可用 `requestDisallowInterceptTouchEvent(true)` 请求祖先暂不拦截。它不能恢复已取消的手势。

**多指难点。** 在允许拆分时，手指 A 按住左键，B 再按右键。父容器看到 `POINTER_DOWN`，右键收到的是自己这段手势的 `DOWN`。分发靠触点 ID 维持归属，当前事件中的数组下标可能随抬指变化。坐标也要转换，例如父容器已横向滚动 20，子项左边界为 100，父坐标 130 对应子坐标 `130 + 20 − 100 = 50`，若控件还有缩放等变换则再应用逆矩阵。

**在源码里验证。** 拆分开启时，`ACTION_POINTER_DOWN` 可经 [addTouchTarget](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewGroup.java#2959) 为新触点登记目标，`ACTION_POINTER_UP` 在分发后移除对应触点。[dispatchTransformedTouchEvent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewGroup.java#3078) 负责按目标筛选触点、转换坐标并分发。

<a id="l22"></a>

### 22　输入 ANR 该查谁在等谁

![输入派发超时的两条路径，一条等待焦点窗口，另一条等待应用回执](./Diagrams/22-anr-waits.png)

**事件处理完了吗？有控件消费吗？** 事件在连接的 `outboundQueue` 等发送，发出后转入 `waitQueue`。应用分发结束，通过 [finishInputEvent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/ViewRootImpl.java#9220) 带回序号和 `handled`。系统在 [finishDispatchCycleLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#3731) 按序号清理等待记录。即使结果为 false，也已经完成反馈，某些按键还可尝试备用处理。反馈本身也不代表新画面已经上屏。

**为什么不能一有按键就立即发送？** 连按两次返回，第一次可能关闭当前窗口，第二次就要重新判断接收者。再看刚从桌面打开应用便按返回的场景。新应用已成为焦点应用，但焦点窗口尚未建好。派发器可能先等窗口就绪，避免按键误发给桌面。此时应用可能根本没收到按键，`waitQueue` 里也不会有这次按键的待回复记录。

**面试追问｜主线程某个函数跑满 5 秒就会输入 ANR 吗？** 要看是否有具体输入超时。AOSP 的[输入派发超时默认值](https://developer.android.com/topic/performance/anrs/diagnose-and-fix-anrs)常为 5 秒，设备配置可能变化。Android 14 在 [processAnrsLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#847) 检查超时，沿 [processNoFocusedWindowAnrLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#821) 查等待焦点窗口，沿 [onAnrLocked](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/inputflinger/dispatcher/InputDispatcher.cpp#6161) 查连接迟迟无反馈。Android 4.2 中约 0.5 秒的触摸提前发送限制用于控制积压，不能当成输入 ANR 阈值。

| 排查顺序 | 要找的证据 | 下一步 |
|---|---|---|
| 设备有没有上报 | 在有权限的测试设备上观察 `getevent`，对比实体操作和模拟操作 | 无上报先查设备，有上报再看映射和策略 |
| 是否选对窗口 | 对照 `dumpsys window` 与 `dumpsys input` 的焦点、窗口层次和触摸区域 | 焦点应用已有而窗口未就绪，先查启动流程、窗口标志及添加失败原因 |
| 是否迟迟无反馈 | 对齐 ANR 原因、等待队列与当时的线程栈 | 主线程等锁就查持锁线程，阻塞在同步 Binder 就继续看服务端，耗时绘制就定位具体回调 |
| 已及时反馈但无点击 | 记录父子控件收到的动作及返回值 | 查 `DOWN` 是否被接下、是否出现 `CANCEL`、监听器是否吞掉默认点击 |

[返回学习路线](#route) · [综合自测](#review)

<a id="s6"></a>

## 06　从一帧画面到整块屏幕

[23 EGL 与绘制](#l23) · [24 BufferQueue](#l24) · [25 合成与上屏](#l25)

<a id="l23"></a>

### 23　用 OpenGL ES 画出第一个三角形

一棵 View 树画进窗口，视频可能单独占一层，导航栏又是另一层。先分别看每层如何产出图像，再看系统怎样合成它们。

- **OpenGL ES 决定画什么。** 将模型坐标变换到观察、投影空间，按顶点组成三角形，光栅化产生片段，再着色、测试和混合。ES 1.x 使用固定功能管线，ES 2.0 将其中两段交给程序定义。顶点着色器算位置，片段着色器算候选颜色，一个片段仍可能被深度测试丢弃。
- **EGL 把绘图环境接到窗口。** 初始化 display，选 config，创建 context 和窗口 surface，用 `eglMakeCurrent` 绑定当前线程，发出绘制命令，再 `eglSwapBuffers` 提交。Context 保存绘制状态，Surface 提供绘制目标。只创建前者还不能向窗口输出。
- **GLSurfaceView 管理线程和生命周期。** `Renderer.onSurfaceCreated` 初始化或重建 GL 资源，`onSurfaceChanged` 更新视口与投影，`onDrawFrame` 绘制。例如拖动一个三角形时，界面线程可通过 `queueEvent` 把坐标交给渲染线程，避免两个线程同时改同一批顶点。

![先将 EGL 上下文与绘制目标绑定到渲染线程，再处理顶点和片段并提交](./Diagrams/23-egl.png)

*先看上半图里哪两个对象与当前线程绑定，再跟下半图追踪三角形如何变成像素。*

**面试追问｜旋转屏幕后为什么只剩黑屏？** 先分辨是 Surface 换了、尺寸变了，还是 EGLContext 丢了。三者分别检查绘制目标是否重绑、视口是否重算、旧的纹理和程序对象是否重建。缓存了整数纹理 ID 也无法保证对应 GPU 资源仍存在。

<a id="l24"></a>

### 24　一块图形缓冲区怎样循环使用

`ANativeWindow` 提供生产端接口，Android 的 `Surface` 可作为这个入口。Gralloc 按宽高、像素格式和用途分配图形内存。BufferQueue 跟踪槽位、所有权和同步信息。Layer 是合成器处理的图层，具有位置、层序、裁剪等状态。传统帧缓冲（Framebuffer）承载最终输出。应用只操作分给自己的缓冲区，不直接改写整块屏幕。

![BufferQueue 缓冲区的四种槽位状态，取消与归还两种回路，以及硬件完成信号](./Diagrams/24-queue.png)

*看上方虚线，生产者拿到槽位后也可以取消。实线走完一圈时，同一块存储空间可以给下一帧复用。*

**难点推演｜拿到缓冲区就能立即写入吗？** 槽位状态表达所有权，fence 表达异步读写何时完成。生产者提交时可带上尚未触发的 `acquire fence`，消费者读取前需等写入完成。消费者归还时的 `release fence` 则约束下次写入。即使槽位已回到 `FREE`，写入前仍要满足这个条件。跨进程通常交换句柄、槽号与同步信息，整帧像素留在可共享的内存里。见 [BufferQueue 与 Gralloc](https://source.android.com/docs/core/graphics/arch-bq-gralloc) 和 [图形同步](https://source.android.com/docs/core/graphics/sync)。

**接回第 16 课的窗口。** 生产端在 [dequeueBuffer](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/libs/gui/BufferQueueProducer.cpp#389) 取槽，绘制后用 [queueBuffer](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/libs/gui/BufferQueueProducer.cpp#831) 入队。Android 14 的常见窗口路径中，[BLASTBufferQueue.onFrameAvailable](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/libs/gui/BLASTBufferQueue.cpp#696) 收到通知，适时获取缓冲区并通过事务交给 SurfaceFlinger。这样调整窗口尺寸时，可以让新内容与新的图层边界一起生效。

**面试追问｜三缓冲一定更流畅吗？** 双缓冲允许显示上一帧时绘制下一帧。若一块正显示、一块已排队，多一块可让生产者继续工作，缓解短时等待。代价是占用内存，积压时还会增加输入到显示的延迟。持续每帧算 25 ms 的生产者，增加槽位也无法稳定产出 60 帧/秒。

**算一次成本。** 1080 × 2400 的 RGBA8888 缓冲区按每像素 4 字节算约 9.89 MiB，三块约 29.66 MiB，实际还受步幅、对齐、压缩等影响。队列允许多少槽位，与当前已分配几块内存要分开看。

<a id="l25"></a>

### 25　为什么 draw 结束，屏幕却还没变

1. **定节奏。** VSync 提供与显示刷新对齐的时序。Android 4.3 可由硬件回调或软件定时源经 `EventThread` 分发。应用端的 [Choreographer.doFrame](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/Choreographer.java#784) 依次安排输入、动画、遍历等回调。SurfaceFlinger 另有自己的合成时机。
2. **取新内容。** SurfaceFlinger 处理位置、层序等事务，按时机选定本帧采用的缓冲区。Android 14 可从 [commit](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/surfaceflinger/SurfaceFlinger.cpp#2374) 找到 [latchBuffers](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/surfaceflinger/SurfaceFlinger.cpp#4077)。只有位置改变时，可复用旧像素。
3. **算出可见部分。** 更新图层栈，按前后顺序计算遮挡与脏区。完全不透明的前景可挡住后景，半透明前景仍需后景参与混合。
4. **选择合成方式并提交。** 沿 [composite](https://android.googlesource.com/platform/frameworks/native/+/android-14.0.0_r1/services/surfaceflinger/SurfaceFlinger.cpp#2566) 进入合成。SurfaceFlinger 与硬件合成器 HWC 协商，部分图层交给显示硬件叠加，其他图层可先由 GPU 合成客户端目标，再交给显示硬件。Android 4.3 框架的 `prepare/commit` 对应当时 HWC HAL 的 `prepare/set`。较新接口可从 `validateDisplay`、`presentDisplay` 理解方案验证与提交。

![应用线程用了 6 毫秒，渲染与 GPU 到第 18 毫秒才完成，赶不上第一个刷新点](./Diagrams/25-vsync.png)

*先找橙色虚线，再看哪段工作跨过了它。这里采用简化的串行时序，真实流水线里不同帧可以同时在不同阶段处理。*

**面试追问｜主线程只忙了 6 ms，为什么仍会丢帧？** 60 Hz 相邻刷新约 16.67 ms，120 Hz 约 8.33 ms。间隔描述显示节奏，应用拿到的可用时间还受启动时刻和后续阶段影响。沿同一帧依次看回调是否晚到、提交是否被缓冲区阻塞、GPU 是否完成、合成器是否赶上显示时机。若到截止点仍无可用新帧，屏幕可能继续显示旧帧。例如主线程耗时 6 ms，但离本次显示截止点只剩 1 ms，GPU 还需 3 ms，就可能错过这次刷新。

[返回学习路线](#route) · [综合自测](#review)

<a id="s7"></a>

## 07　从一段采样到扬声器

[26 PCM 与延迟](#l26) · [27 焦点、音量和路由](#l27) · [28 媒体索引](#l28)

<a id="l26"></a>

### 26　音频采样与播放，怎样算出缓冲延迟

音高主要受频率影响，响度与振幅、频率和听觉有关，音色与频谱及时间变化有关。数字化先按时间采样，再按位深量化幅度。为避免混叠，应先限带，采样率要高于目标最高频率的两倍。分贝用对数表达比例，音量滑块走一半，不能推断物理功率或主观响度恰好减半。

![48 千赫双声道 PCM 的一个音频帧有两个样本，10 毫秒合计 480 帧](./Diagrams/26-pcm.png)

**例题。** 48 kHz、16 位、双声道的紧密排列 PCM，每个采样时刻含左右两个样本，合成一帧 4 字节。每秒 `48,000 × 2 × 2 = 192,000` 字节，10 ms 是 480 帧、1,920 字节。若缓冲区已有 960 帧，单是排在前面的音频就约 20 ms，实际听到还要加混音、硬件等延迟。

| 角色 | 决定什么 | 看到什么问题去查它 |
|---|---|---|
| AudioManager / AudioService | 音量、焦点、模式与外设状态 | 按键调错音量、焦点回调异常 |
| AudioSystem / AudioPolicyService | 前者衔接本地服务，后者结合策略选择设备和输出 | 耳机已连接，仍从扬声器播放 |
| AudioTrack / AudioFlinger | 前者供给采样，后者管理轨道、播放线程与混音 | 写入等待、播放断续、单路无声 |
| 音频 HAL 与驱动 | 打开输出流，向硬件送数据 | 软件端持续消费，设备端仍没声 |

**顺着一条普通 PCM 流走。** 建立 `AudioTrack` 时，音频策略参与选择输出，AudioFlinger 在相应播放线程创建服务端 Track。流式 PCM 用共享缓冲区传采样，用控制块协调读写位置。客户端 [AudioTrack.write](https://android.googlesource.com/platform/frameworks/av/+/android-14.0.0_r1/media/libaudioclient/AudioTrack.cpp#2310) 写入并推进写位置，服务端 [PlaybackThread.threadLoop](https://android.googlesource.com/platform/frameworks/av/+/android-14.0.0_r1/services/audioflinger/Threads.cpp#3853) 检查就绪轨道，普通混音路径按需重采样、施加增益并[混音](https://android.googlesource.com/platform/frameworks/av/+/android-14.0.0_r1/services/audioflinger/Threads.cpp#5270)，再写入 HAL。某些设备通过 TinyALSA 对接 ALSA，直通输出可绕开常规混音。

**面试追问｜既然用了 Binder，为什么还要共享内存？** 建轨、启停和配置是离散请求，适合 Binder。连续音频对吞吐和抖动敏感，共享缓冲区能让两端按各自节奏读写。读方追上写方会欠载，写方追上未读区域就要等空间或短写。扩大缓冲可抵抗短时调度抖动，也会增加排队延迟。短促、反复播放的音效还可用 SoundPool 预装样本，避免每次解码。

<a id="l27"></a>

### 27　音量、焦点、路由为什么要分开查

![从播放焦点、当前音量和路由设备分别排查无声问题](./Diagrams/27-route.png)

**调多响。** 按音量键后，系统先根据场景选流，处理流别名、设备和响铃模式，再修改 `VolumeStreamState` 中的索引。Android 4.2 的内部索引放大十倍，便于不同档位范围之间换算。AudioHandler 异步下发并保存，音量面板接收更新。面板动了只说明部分路径成功。Android 4.3 的普通混音路径中，播放线程先保存音量，准备轨道时才综合主音量、流音量与轨道增益。在 Android 14 可从 [AudioService.adjustStreamVolume](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/audio/AudioService.java#3339) 核对实际流与目标设备。

**从哪里响。** 早期实现的 `WiredAccessoryObserver` 接收设备变化，AudioService 更新已连接列表，再通知音频策略重新选路。策略综合媒体或通话用途、可用设备与强制选择，之后匹配输出。插耳机后声音变小，既可能是设备增益不同，也可能切换到了另一份音量索引。

**谁应继续响。** 常见的焦点栈记录请求者，变化经 Binder 回到 AudioManager，再由 Handler 通知监听者。例如导航申请 `AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK` 时，音乐可降低音量继续播放，系统也可能自动压低音量。收到普通短暂失焦 `AUDIOFOCUS_LOSS_TRANSIENT` 时通常先暂停。恢复前要确认暂停确由焦点引起，用户主动暂停后不能擅自恢复。永久失焦应停止或暂停，结束使用时主动释放焦点。Android 14 从 [AudioService.requestAudioFocus](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/audio/AudioService.java#9826) 进入 [MediaFocusControl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/audio/MediaFocusControl.java#952)，可看到外部策略与焦点栈的处理分支。

**面试追问｜申请者崩溃怎么办？** Android 4.2 把 Binder 令牌和死亡通知用于静音及焦点记录。某个客户端消失时移除它自己的请求，再重新计算有效状态。若另一个客户端仍要求静音，不能因为第一个退出就直接解除全部静音。

**再看两种回调。** Android 4.2 的 `RemoteControlClient` 与 `IRemoteControlDisplay` 让播放应用把曲名、歌手等元数据交给其他界面显示。新实现可沿 `MediaSession` 追踪媒体状态和控制命令。耳机按键由系统协调分派给相应处理方。媒体控制、焦点仲裁与实际音频数据各有通路，锁屏能显示曲名并不能证明输出设备已有声音。

> **版本提示**　在 Android 15 及以上系统上，以 API 35 或更高为目标的应用申请焦点时须是顶部应用或运行前台服务，还要检查申请结果。见 [音频焦点管理](https://developer.android.com/media/optimize/audio-focus)。

<a id="l28"></a>

### 28　一首歌能播放，为什么在列表里搜不到

- **采集与回放。** AudioRecord 让应用读取采样，AudioTrack 接受采样。MediaRecorder 组织音视频源、编码、封装与输出，MediaPlayer 管数据源、准备、播放和释放。Android 4.3 可从 `MediaPlayerService` 追到 Stagefright。处理波形时需要采样，录制一个带音轨的视频则需要编码与封装。
- **格式与元数据。** MP4 是容器，AAC 是音频编码，ID3 可记录 MP3 的标题、作者与封面。改扩展名不会转换编码。排查媒体问题依次看网络或文件是否可读、容器能否解析、各轨编码是否支持、音视频输出是否就绪。图片解码也要区分压缩文件大小和展开后的像素内存。
- **索引与访问。** 经典实现中 `MediaScanner` 从文件提取元数据，`MediaProvider` 管理索引，应用按 `MediaStore` 定义的 URI 和列查询。成功播放只验证了给定数据源的读取和解码路径。列表查不到时，核对索引是否生成、当前应用可见范围、查询条件和元数据。标题乱码还要回查标签编码。

![直接打开媒体与查询媒体库的访问路径不同，后者还需要可见的索引记录](./Diagrams/28-media.png)

**面试追问｜用户选中的文件能播，为什么全库查询没有结果？** 单个 URI 的读取授权与媒体库查询权限不同。先用同一身份查对应条目，再核对存储位置、媒体类型、发布状态和标题过滤。若应用在 Android 10 及以上通过 `MediaStore` 写入共享媒体时设置了 `IS_PENDING=1`，写完应更新为 `0` 发布，其他应用才能按其权限看见。

[返回学习路线](#route) · [综合自测](#review)

<a id="s8"></a>

## 08　SystemUI 图解、壁纸与桌面小部件

[29 状态栏与通知](#l29) · [30 导航与最近任务](#l30) · [31 壁纸](#l31) · [32 桌面小部件](#l32)

<a id="l29"></a>

### 29　SystemUI 源码图解｜状态栏、通知和快捷设置

> **源码导读**　[屏幕分区](#ui-map) → [启动与恢复](#ui-start) → [状态栏](#ui-status) → [通知更新](#ui-notif) → [点击目标](#ui-click) → [下拉 QS](#ui-qs) → [磁贴排序与刷新](#ui-tiles) → [锁屏](#ui-lock) → [导航与遮挡](#l30) → [故障排查](#ui-debug) → [最近任务](#ui-recents) → [全局手势](#ui-gestures) → [Launcher3](#s11)

本课的状态栏和快捷设置跟读 [AOSP Android 14.0.0_r1](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/)。图 S1–S4、Q1–Q4 按源码绘制，以已解锁、竖屏、单栏手机为例。厂商定制、锁屏和大屏分栏可能改变布局或手势。涉及旧接口时单独标注 Android 版本。

<a id="ui-map"></a>

#### 29.1　先在屏幕上找边界

收到一封邮件后，收件箱多了一行，顶部多了一个信封，拉下面板又看见一张卡片。**收件箱由邮件应用绘制，通知图标与卡片由 SystemUI 绘制。** 同一封邮件的三个展示位置，可以在不同时间更新。

![图 1　收件箱与下拉面板对照，标注状态栏、快捷设置、应用窗口、通知面板和三键导航栏](./SystemUI/01-regions.png)

*图 1　按界面职责绘制的示意图。顶部的系统状态栏与应用自己的标题栏相邻，两者归不同窗口管理。*

| 先问什么 | 找谁 | 在邮件案例中负责什么 |
|---|---|---|
| 内容由谁提供 | 邮件应用 | 同步邮件，提交标题、图标和点击动作 |
| 通知是否仍然有效 | 系统进程 `system_server` 中的 NotificationManagerService（NMS） | 检查请求、维护通知记录与排序相关信息 |
| 栏和面板收到什么命令 | `system_server` 中的 StatusBarManagerService（SBMS） | 管理状态栏服务端接口，向已注册的 SystemUI 发送命令 |
| 最终展示什么 | `com.android.systemui` 进程 | 把数据和当前策略转换成图标、通知行和面板 |
| 窗口能占哪里、能接收什么输入 | WindowManagerService（WMS） | 根据窗口属性与策略安排边界、层级和焦点 |

**源码入口。** 在 AOSP 源码树里，先读 `frameworks/base/packages/SystemUI/AndroidManifest.xml`，再到同目录下的 `src/com/android/systemui/` 找实现。服务端从 `frameworks/base/services/` 搜索类名。查通知能不能发，先找服务端。查图标为什么没被画出来，先找 SystemUI 的视图和显示策略。

<a id="ui-start"></a>

#### 29.2　开机时谁先启动，重启时靠什么恢复

如果 SystemUI 刚重启，闹钟仍然设在明早，上一封邮件也没人撤销。系统怎样让这些内容重新出现？办法是**先拿到此刻的状态，再接收以后的变化**。状态栏命令和通知列表各有自己的入口。

**先启动各模块。** [SystemServer](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/java/com/android/server/SystemServer.java#3308) 启动配置指定的服务。[SystemUIService.onCreate](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/SystemUIService.java#70) 取得已经存在的 Application，调用 [SystemUIApplication.startServicesIfNeeded](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/SystemUIApplication.java#179)。各模块按 `CoreStartable.start()` 约定初始化，多个模块可以共享同一进程和服务入口。`onBootCompleted` 是另外的启动完成通知。

![图 2　Android 14 中 SystemServer 请求启动 SystemUI，状态栏注册回调、取得当前图标和禁用标志，后续再接收命令](./SystemUI/02-registration.png)

*图 2　从上往下读。第 2 步是 SystemUI 主动注册，第 3 步是本次调用的返回值，第 4 步才是以后发生的回调。*

- **登记回调。** [CentralSurfacesImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/CentralSurfacesImpl.java#1010) 经 `IStatusBarService` 调用 `registerStatusBar(mCommandQueue)`。服务端 [SBMS](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/statusbar/StatusBarManagerService.java#1418) 记住 `IStatusBar` 回调端，并返回图标、禁用标志、输入法等[当前状态](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/com/android/internal/statusbar/RegisterStatusBarResult.java#30)。
- **恢复界面。** SystemUI 调用 `createAndAddWindows()` 建立窗口，随后把[已有图标](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/CentralSurfacesImpl.java#1042)交给 `CommandQueue`。外部服务再发命令时，`CommandQueue` 通过 Handler 把相关的控件更新交给主线程。原理见[消息循环](#l10)和[跨进程回调](#l12)。
- **恢复通知。** [NotificationListener.onListenerConnected](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/NotificationListener.java#105) 单独获取活动通知。之后哪封邮件新增、更新或取消，沿[通知处理流程](#ui-notif)追踪。

**面试追问｜只注册回调，能恢复重启前的状态吗？** 09:40 邮件到达，09:41 界面重启。只等后续回调，就可能一直看不到这封旧邮件。只拿一次当前列表，又会漏掉 09:42 的撤销。两者配合才能持续保持一致。手指刚才把面板拉到一半的进度属于本地临时状态，不一定能恢复。

<a id="ui-status"></a>

#### 29.3　状态栏源码｜一行图标，四种更新方式

**先想一个场景。** 09:41 收到邮件，顶部多了一个信封。过一分钟，时间变成 09:42，信封还在。拔掉充电线，电池上的闪电又消失了。这三次变化各有自己的消息来源，谁收到新数据，谁更新对应的控件。读源码时先选中屏幕上的一个东西，追它从哪里拿数据。

![图 S1　放大状态栏的时钟、通知图标、系统图标和电池，并标出顶部窗口及下拉面板窗口](./SystemUI/s1-anatomy.png)

*图 S1　对照 [status_bar.xml](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/res/layout/status_bar.xml#88) 与 [system_icons.xml](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/res/layout/system_icons.xml#25) 看。中间的 `cutout_space_view` 可为屏幕开孔让位。右边的电池与 `statusIcons` 并排，电池有自己的控件。*

##### 第一步　找到窗口和控件

[CentralSurfacesImpl.createAndAddWindows](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/CentralSurfacesImpl.java#2260) 先准备界面，再分别挂上[下拉面板窗口](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/NotificationShadeWindowControllerImpl.java#244)和[顶部状态栏窗口](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/window/StatusBarWindowController.java#149)。这样可以分别控制顶部触摸区域、面板显隐和焦点。手指从顶部往下滑，面板盖到应用上方，原来的应用可以继续留在底下。

[CollapsedStatusBarFragment](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/fragment/CollapsedStatusBarFragment.java#270) 加载 `status_bar.xml`，根控件是 `PhoneStatusBarView`。在 `onViewCreated` 里找 `R.id.statusIcons`，能看到它被交给 `DarkIconManager`，再向图标控制器登记。[addIconGroup](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconControllerImpl.java#103) 会先遍历各个槽位，**把当前图标补到新容器里**。 因此视图重建时，即便蓝牙状态没变，也能重新显示已有图标。

| 屏幕上哪里变了 | 顺着源码找谁 | 看哪个值 |
|---|---|---|
| 时间跳到 09:42 | [Clock](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/policy/Clock.java#190) 接收分钟跳动、改时间、换时区等事件，再执行 `updateClock()` | 当前时间、时区、12/24 小时格式 |
| 左侧多了信封 | [StackCoordinator](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/notification/collection/coordinator/StackCoordinator.kt#41) 在通知列表渲染回调里把条目交给 `NotificationIconAreaController` | 列表里有谁、哪条能显示图标 |
| 右侧出现蓝牙标志 | `PhoneStatusBarPolicy` 根据连接情况通知 `StatusBarIconControllerImpl` | 对应槽位的图案和可见性 |
| 电量从 80% 降到 79% | [BatteryMeterViewController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/battery/BatteryMeterViewController.java#79) 接收 `BatteryController` 回调，交给 `BatteryMeterView` | 这里传给控件的是电量和是否接电 |

<a id="ui-bluetooth"></a>

##### 第二步　追一次蓝牙开关，看看谁决定显示

在快捷设置里打开蓝牙，按钮亮了，顶部可能什么也没发生。**按钮回答“蓝牙开了吗”，顶部图标回答“当前连接符合显示条件吗”。** 两处都能读到蓝牙控制器的状态，各自挑选需要的信息。

![图 S2　对照蓝牙关闭、已开未连接、仅音频连接未激活及已激活时的磁贴和状态栏](./SystemUI/s2-bluetooth.png)

*图 S2　只看开关稳定后的结果，假设图标区可见且空间充足。按钮文字用来解释状态。这里的“活动”指系统选中的蓝牙音频设备，不能用“耳机里此刻有没有声音”判断。*

1. **看按钮。** [BluetoothTile.handleUpdateState](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tiles/BluetoothTile.java#141) 主要看开关是否开启。连接情况还会影响名称、图案和副标题。开启过程中也可以先显示过渡状态。
2. **看顶部。** 蓝牙状态或设备变化触发 [PhoneStatusBarPolicy.updateBluetooth](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/PhoneStatusBarPolicy.java#453)。要显示，先得开启并连接，再满足“有活动蓝牙音频设备”或“连接并非仅限音频”之一。具体按[已连接的蓝牙协议](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/policy/BluetoothControllerImpl.java#318)判断。一台设备也可以同时支持多种协议。
3. **看图案怎样落到控件。** `setIcon` 设置画什么，`setIconVisibility` 设置要不要显示。[StatusBarIconControllerImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconControllerImpl.java#188) 找到对应图标，新建时通知各组添加，已有时通过 `handleSet → onSetIconHolder` 更新。这个例子由 SystemUI 内部直接驱动。外部服务发来的图标命令才走这里的 [CommandQueue 回调](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconControllerImpl.java#354)。

##### 第三步　分清槽位、下标和可见性

**槽位 `slot` 是图标类别的名字，`viewIndex` 是它在容器的第几个子控件。** 想改蓝牙图标，按名字找最稳妥。前面的图标被移除后，蓝牙的位置可能变化，名字仍然相同。

![图 S3　中间的空槽不占下标，隐藏闹钟时蓝牙下标仍为 1，移除闹钟后蓝牙下标变为 0](./SystemUI/s3-slots.png)

*图 S3　为了手算，只保留三个假设的槽位。顺序与具体机型无关。从 0 开始计数，屏幕上看见几个图标，和容器里保留几个子控件，是两个问题。*

读 [StatusBarIconList.getViewIndex](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconList.java#93) 时，把循环翻成一句话就够了。先加总前面各槽已有的图标数，再加上当前图标在本槽内的偏移。同一槽能放多个图标，用 `tag` 区分。[隐藏](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconControllerImpl.java#402)只改可见性，[移除](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusBarIconControllerImpl.java#430)才删掉图标对象。图里的空槽贡献 0，隐藏的闹钟仍贡献 1。

##### 第四步　顶部的小圆点能代表几条通知

![图 S4　左侧通知按代表条目和策略筛选后向右排，右侧系统图标从右往左排，两组独立处理溢出](./SystemUI/s4-overflow.png)

*图 S4　左右各有一套规则。左边从[每个条目的代表通知](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/NotificationIconAreaController.java#381)取图标，一组邮件可以共用摘要。右边的 [StatusIconContainer](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusIconContainer.java#151) 只排可见、未被屏蔽、槽位未被忽略的图标。*

图中右侧用字母代替系统图标。假定宽度充足且启用了[数量限制](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/StatusIconContainer.java#348)，7 个能全画出来，增加到 8 个时却只看到 6 个图案。因为要给溢出点留一位，A、B 被合并成一个提示点。**看到点只能知道还有图标，无法从点的数量推算通知数。**

##### 面试排查　同样是“图标不见了”，先看消失的范围

- **只有信封不见，卡片还在。** 先看 [shouldShowNotificationIcon](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/NotificationIconAreaController.java#273) 是否过滤了这条静默通知或禁止其在状态栏展示。若已入选，再看 [NotificationIconContainer](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/NotificationIconContainer.java#460) 的可用宽度和数量限制。放不下时可以用一个点表示还有更多通知。
- **一整排一起消失。** 从 [disable → updateStatusBarVisibilities](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/fragment/CollapsedStatusBarFragment.java#440) 查显示屏编号、禁用标记、面板展开和锁屏状态。即使单个图标允许显示，父容器也可能被隐藏。
- **换成白色背景才“消失”。** 查[浅色状态栏标志](https://developer.android.com/reference/android/view/WindowInsetsController#APPEARANCE_LIGHT_STATUS_BARS)和 [LightBarController.updateStatus](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/LightBarController.java#402)。这里的 `LIGHT` 指背景浅，图标通常需要变深。窗口外观还可按区域生效。图标颜色与应用是否给顶部留空分开处理，后者看[第 30 课](#l30)。

**自测｜能看到蓝牙按钮亮着，顶部却没有图标，第一处断点打在哪里？** 先打在 `updateBluetooth()`，看 `bluetoothVisible`。若是 `false`，核对连接和活动设备。若是 `true`，继续查图标组的屏蔽名单、父容器显隐和可用宽度。

<a id="ui-notif"></a>

#### 29.4　一封邮件怎样变成通知，又怎样更新和撤销

先分清三个东西。**邮件应用保存邮件，通知管理服务保存通知记录，SystemUI 把记录显示成卡片和图标。** 划掉通知，一般不会把邮箱里的邮件一起删掉。

| 这一步发生了什么 | 源码看哪里 | 用邮件举例 |
|---|---|---|
| 应用提交 | [NotificationManager.notifyAsUser](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/app/NotificationManager.java#686) 调用 `enqueueNotificationWithTag` | `notify("mail", 101, notification)` 发出一条通知，提供小图标、内容和点击动作 |
| 系统接收 | [NotificationManagerService](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/notification/NotificationManagerService.java#6599) 校验身份、渠道和发布条件，将工作交给后续处理 | 应用完成一次调用，只说明请求已经发出。是否有活动记录还要看系统处理结果 |
| 新增或更新 | [PostNotificationRunnable](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/notification/NotificationManagerService.java#7901) 根据通知 key 查旧记录，再[通知监听端](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/notification/NotificationManagerService.java#11322) | 同一应用、同一用户再次用 `"mail", 101` 发布会更新现有记录。把编号改成 102 通常就多一条 |
| 撤销 | 应用调用 [cancel("mail", 101)](https://developer.android.com/reference/android/app/NotificationManager#cancel(java.lang.String,int))，系统移除相应记录并通知监听端 | 主动取消不能指望 [deleteIntent](https://developer.android.com/reference/android/app/Notification#deleteIntent) 执行业务清理。这个动作针对用户明确划掉或清除通知等情况 |

**难点｜同一封邮件怎么能同时有图标和卡片？** SystemUI 可以从同一条通知产生两个不同的视图。顶部图标受空间和显示策略限制，下拉卡片还要经过分组、排序和布局。应用若提供自定义 `RemoteViews`，宿主在自己的进程应用布局与操作。可结合[桌面小部件](#l32)理解这个边界。

**面试追问｜有卡片却没有横幅，先排查哪里？** 横幅叫 heads-up，需要额外满足打断用户的条件。先检查渠道重要性、用户设置、勿扰模式和本次是否仅更新内容。进度通知可用 [setOnlyAlertOnce](https://developer.android.com/develop/ui/compose/notifications/create-notification) 减少重复提醒。高重要性也不能保证每次弹出。

**维护 Android 4.2 时怎么定位？** 旧的手机实现走 `NMS → SBMS.addNotification → CommandQueue.addNotification → PhoneStatusBar.addNotification`。`NotificationData.Entry` 用同一个内部 key 关联图标与通知行，分别交给 `mNotificationIcons` 和 `mPile`。顶部条和下拉内容放在同一个 `StatusBarWindowView` 下，展开时调整窗口高度与焦点。换到 Android 14，请看[两个窗口](#ui-status)和下图的两条路径。

#### 29.5　Android 14 的通知与面板命令分开走

![图 3　Android 14 的 NMS 通知监听和 SBMS 面板命令并行，Binder 回调下方展示 SystemUI 内的处理阶段](./SystemUI/03-pipeline.png)

*图 3　虚线以上的两个服务运行在 system_server，以下在 SystemUI。左边决定列表内容，右边以展开面板的系统命令为例。手指直接下拉时还要跟面板自身的触摸处理。*

**左路看数据。** Android 14 的 [NotificationListener](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/NotificationListener.java#140) 在连接时可取得当前活动通知，后续再收变动。`GroupCoalescer` 按需合并一组变动，`NotifCollection` 按 key 管条目，`ShadeListBuilder` 过滤、分组和排序，最后由 [ShadeViewManager](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/notification/collection/render/ShadeViewManager.kt#69) 等将结果落实到视图。三条子通知收进一个折叠组，列表里可只看到一行摘要。

**右路看命令。** [CommandQueue](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/CommandQueue.java#91) 仍接收设置图标、展开面板等命令。要查某条通知为什么被过滤，沿左路查。收到展开命令后界面纹丝不动，沿右路查回调、禁用标志和窗口状态。

**读源码的难点。** [NotifPipelineInitializer](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/notification/collection/init/NotifPipelineInitializer.java#102) 从渲染端往上游连接各段。实际通知从监听端往下游流动。[NotifPipeline](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/notification/collection/NotifPipeline.kt#78) 提供访问集合、注册规则等接口。断点应打在需要观察的处理阶段，避免把初始化顺序当成通知到达顺序。

<a id="ui-click"></a>

#### 29.6　两条通知点开了同一封邮件

**先看重复发生在哪里。** 第二条到达时把第一条覆盖了，先核对通知的 tag 和 id。两张卡片都在，点击却跳到同一个详情页，继续查 `contentIntent`。点卡片时，SystemUI 触发应用预先交给系统的操作。即使发送通知的进程已经退出，有效的 PendingIntent 仍可让系统重新启动目标组件。

![图 4　相同 requestCode 且只改变 extras 时复用 PendingIntent，改用不同 requestCode 后两条通知分别打开自己的邮件](./SystemUI/04-pending-intent.png)

*图 4　假设两次由同一应用创建同类操作，Intent 的匹配字段都相同。第二次用 FLAG_UPDATE_CURRENT 更新了已存在的操作参数。*

**面试追问｜为什么通知 id 已经不同，点击还会串？** 通知记录和点击操作各有匹配规则。[PendingIntent](https://developer.android.com/reference/android/app/PendingIntent) 匹配时会考虑操作类型、requestCode 以及 Intent 的目标、动作、数据 URI 等，单改 extras 无法区分两个操作。下面让每封邮件使用独立的请求码。

```kotlin
// 假设 mailId 是当前账户内唯一的 Int，且这里只处理一个账户
val detail = Intent(context, MailActivity::class.java).putExtra("mailId", mailId)
val openMail = PendingIntent.getActivity(
    context, mailId, detail,
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
)
builder.setContentIntent(openMail).setAutoCancel(true)
manager.notify("mail", mailId, builder.build())
```

代码片段假设通知渠道、小图标和发通知所需权限已就绪。`IMMUTABLE` 限制接收方修改操作，创建者仍可用 `UPDATE_CURRENT` 更新参数。多账户下要让账户和邮件共同区分身份，例如用唯一 data URI。若输入参数已正确而页面仍旧，检查[第 14 课](#l14)的 `onNewIntent` 是否刷新了内容。返回路径异常再查[通知启动的返回栈](https://developer.android.com/develop/ui/views/notifications/navigation)。

<a id="ui-qs"></a>

#### 29.7　QS 面板源码｜手指往下拖，面板怎样跟着走

从屏幕顶端慢慢往下拉，先停一次。邮件卡片上方有几块常用开关，这块紧凑区叫 **QQS**。再从它上面往下拉，能看见亮度条和更多开关，这就是完整的**快捷设置面板（Quick Settings，QS）**。每一块按钮叫**磁贴（Tile）**。下文把包含通知和快捷设置的整个下拉界面叫 **Shade**。

![图 Q1　收起、第一次下拉显示 QQS 和通知、第二次下拉显示完整 QS 与亮度条](./SystemUI/q1-pull.png)

*图 Q1　重点看中间。整张 Shade 可以已经拉到头，QS 仍只露出紧凑区。此时 `mShadeExpandedFraction = 1`，QS 自己的展开进度却是 `0`。*

**先找布局。** 打开 [qs_panel.xml](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/res/layout/qs_panel.xml#18)，能找到完整的 `QSPanel`、头部布局和编辑区。点进[头部布局](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/res/layout/quick_status_bar_expanded_header.xml#36)才会看到 `QuickQSPanel`。所以紧凑区和完整面板能用不同的高度、行数和文案。拖动时，两套控件配合做动画，看起来像同一排按钮在移动。

##### 从手指按下，到松手停稳

| 动作 | 大白话 | 源码里看什么 |
|---|---|---|
| 从顶部按下 | 先问这次能不能往下拉，再把触摸交给面板 | [PhoneStatusBarViewController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/phone/PhoneStatusBarViewController.kt#152) 检查面板是否允许操作，再调用 [handleExternalTouch](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/NotificationPanelViewController.java#4036) |
| 再拖紧凑区 | 系统要分清你想滚动通知，还是拉开开关区 | [NotificationPanelViewController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/NotificationPanelViewController.java#4640) 会询问 [QuickSettingsController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#655)。结合起点是否在头部、滑动方向、展开限制和当前状态决定谁接手 |
| 手指移动 | 记住起手高度，把上下移动的距离加上去，超过上下限就停在边界 | [onTouch](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#1712) 用起始高度加纵向位移，[setExpansionHeight](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#782) 限制高度范围，再调用 `updateExpansion()` |
| 手指松开 | 慢拖看拉了多远，快甩看往哪个方向 | [flingExpandsQs](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/NotificationPanelViewController.java#2061) 判断目标，[flingQsWithCurrentVelocity](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#1971) 再检查误触、取消等条件，最后用动画走完剩余距离 |

![图 Q2　QS 最小高度 200，当前 400，最大 700，展开进度 40%，慢放回收，快速下甩展开](./SystemUI/q2-fraction.png)

*图 Q2　只算可以多拉出来的那一段。起步时已经露出 200 px，最多再拉 500 px，现在多拉了 200 px，所以是 200 ÷ 500 = 40%。数字为算例。*

**进度怎么变成动画？** [computeExpansionFraction](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#1078) 算出比例，[updateExpansion](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#1003) 把 QS 进度和整张 Shade 的进度分别传给 [QSFragment.setQsExpansion](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSFragment.java#623)。接着同时做两件事。

- [QSContainerImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSContainerImpl.java#188) 调整容器底边。普通模式下，可见高度约等于头部高度加上剩余可展开高度乘以进度。进度为 0 时，头部依然占空间。
- [QSAnimator.setPosition](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSAnimator.java#651) 用同一进度更新磁贴位置、高度和透明度。第一页可以让对应的两份按钮对齐，翻到其他页时则有单独的动画处理。

**面试追问｜刚好拖到一半就松手呢？** 在这个版本的普通单栏路径中，低于甩动速度门槛时要**超过** 50% 才展开，恰好 50% 会收回。达到速度门槛就看纵向速度方向。被判为误触或收到 `ACTION_CANCEL` 时，原本要展开的结果还可能被取消。双指从顶部下拉也可触发[直接展开](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/shade/QuickSettingsController.java#1625)，无需刻意拉两次。

**亮度条为什么一拖就变亮？** [BrightnessController.onChanged](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/settings/brightness/BrightnessController.java#312) 先把滑条值换算成显示亮度。拖动时通过 `setTemporaryBrightness` 立即预览，结束跟踪后再异步调用 `DisplayManager.setBrightness`。如果手指拖动时有效，松手后却回去了，要分开查临时值、最终提交值和随后系统回报的值。

<a id="ui-tiles"></a>

#### 29.8　QS 磁贴源码｜按钮谁来排，点完谁来改颜色

**先做个实验。** 假设紧凑区只能放 4 项，手电筒原来在第 3 位。进入编辑，把它拖到第 5 位再退出。第一次下拉找不到它，第二次下拉还能用。开关功能一直都在，变化的是排序。

![图 Q3　六个磁贴的顺序变化，手电筒移到第五位后仅出现在完整 QS，紧凑区仍取前四位](./SystemUI/q3-order.png)

*图 Q3　用 6 个自选项演示。这个版本的[基础资源](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/res/values/config.xml#62)给紧凑区 4 个名额，完整面板默认 2 列、最多 4 行。实际容量还受资源覆盖、可用高度和布局影响。*

##### 从一串名字到两套按钮

1. **读顺序。** `bt`、`flashlight` 是磁贴的标识，源码里叫 `spec`。编辑器 [TileAdapter.saveSpecs](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/customize/TileAdapter.java#186) 提交新顺序，宿主写入当前用户的 [Settings.Secure.QS_TILES](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSHost.java#35)。[loadTileSpecs](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSTileHost.java#563) 在配置为空时读系统资源，遇到 `default` 就展开默认清单并去重。改了出厂顺序，已有用户可能仍沿用自己保存的顺序。
2. **找功能。** [QSTileHost.onTuningChanged](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSTileHost.java#272) 按顺序复用还能用的磁贴。缺少时由 [QSFactoryImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tileimpl/QSFactoryImpl.java#81) 按标识创建，移除的磁贴会清理。整理好新顺序后，`onTilesChanged()` 通知两个面板重新取列表。
3. **分两处画。** [QuickQSPanelController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QuickQSPanelController.java#115) 从头取前 N 项。完整面板通过 [QSPanelControllerBase](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSPanelControllerBase.java#214) 取全部，再由 [PagedTileLayout](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/PagedTileLayout.java#369) 按每页容量分配。两处可以共用一个 `QSTile`，但各自创建 `QSTileView`。一个按钮能写两行字，另一个只写一行，背后控制的仍是同一个功能。

##### 两个按钮会不会把监听也开两遍

![图 Q4　同一 BluetoothTile 通知两份视图，监听者数量从零变为一时开始监听，最后一处离开才停止](./SystemUI/q4-listening.png)

*图 Q4　上半看数据流，下半看监听人数。为方便推演，只算两处面板对这个磁贴的监听。*

- **谁来画。** [QSPanel.addTile](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSPanel.java#525) 给每份视图注册自己的回调。蓝牙状态改变时，`BluetoothTile` 算出新状态，两份视图分别刷新。
- **谁还需要数据。** [QSTileImpl.handleSetListeningInternal](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tileimpl/QSTileImpl.java#467) 用集合记录监听者。第一处加入时启动监听，最后一处退出时停止。蓝牙磁贴通过[自身生命周期](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tiles/BluetoothTile.java#91)订阅控制器。这里停掉的是这个磁贴的订阅，蓝牙功能本身照常运行。
- **翻页就停吗？** [PagedTileLayout](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/PagedTileLayout.java#221) 看页面是否仍挂在父容器上，以及面板是否需要监听。预加载的相邻页也可能满足条件。[QSPanelController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSPanelController.java#159) 还会提前监听亮度，让滑条出现时已有正确的值。

##### 点一下手电筒，为什么有时先亮又灭

![图 5　手电筒快捷磁贴发出开启请求，控制器回报硬件状态，磁贴再更新图标和文案](./SystemUI/05-quick-settings.png)

*图 5　上排从左往右读，下排从右往左读。图里画的是硬件成功后的结果。源码还允许按钮先按请求的目标状态刷新一次。*

- **按下。** [QSTileImpl.click](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tileimpl/QSTileImpl.java#297) 做误触检查，再发出点击消息。[FlashlightTile.handleClick](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tiles/FlashlightTile.java#102) 取反当前值，先调用 `refreshState(newState)` 请求更新按钮，再调用 `setFlashlight(newState)` 请求硬件动作。这里的“先”指发出请求的顺序，屏幕何时画出来还要看调度。
- **确认。** [FlashlightControllerImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/policy/FlashlightControllerImpl.java#124) 通过 `CameraManager.setTorchMode` 控灯。[相机回调](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/statusbar/policy/FlashlightControllerImpl.java#251)报告实际状态或可用性变化，磁贴据此刷新。相机占用导致闪光灯暂不可用时，按钮可能变灰。
- **重画。** [handleRefreshState](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tileimpl/QSTileImpl.java#439) 先让子类算出新状态，再和旧值比较。状态变化或首次准备就绪时通知各个视图。[QSTileViewImpl.onStateChanged](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/tileimpl/QSTileViewImpl.kt#312) 复制状态，把更新交给界面线程。QQS 正确、完整 QS 仍旧时，优先对照两份视图的绑定和回调。

**面试追问｜灰色就是关闭吗？** 看[状态值](https://developer.android.com/reference/android/service/quicksettings/Tile)。`INACTIVE` 常表示关着但可以操作，`UNAVAILABLE` 表示眼下不可操作，`ACTIVE` 表示已激活。设备没有闪光灯时，宿主可通过 [isAvailable()](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/qs/QSTileHost.java#330) 排除整块磁贴。设备有闪光灯但暂时被占用时，`STATE_UNAVAILABLE` 允许按钮留下来说明原因。

**第三方应用也能加磁贴吗？** 可以。应用实现 [TileService](https://developer.android.com/develop/ui/views/quicksettings-tiles)，SystemUI 通过 `CustomTile` 对接。`onTileAdded` 表示用户已经添加，`onStartListening` 可能多次进入，每轮读取真实状态并用 `updateTile()` 提交。`onStopListening` 时释放临时订阅。业务状态要能在服务重建后读回来。

**一分钟复盘。** 下拉没反应，先查手势有没有交到 `QuickSettingsController`。能拉开却少一个按钮，先查当前用户的顺序、可用性和分页。按钮能点但状态回退，顺着“点了什么 → 硬件回了什么 → 两处各画了什么”查。想把两个模块连起来，回到[蓝牙对照图](#ui-bluetooth)。

<a id="ui-lock"></a>

#### 29.9　锁屏盖住通知时，数据还在吗

从同一封邮件看三种情况。面板能看全文而锁屏只显示“新邮件”，先查[锁屏隐私设置](https://developer.android.com/develop/ui/compose/notifications)。来电页面盖住锁屏时，用户可能仍需验证。解锁后通知仍不存在，再沿通知记录与过滤路径排查。

| 想知道什么 | [KeyguardManager](https://developer.android.com/reference/android/app/KeyguardManager) 的判断 | 反例 |
|---|---|---|
| 锁屏界面是否仍处于显示状态 | `isKeyguardLocked()` | 被来电页遮挡时仍可能为 true |
| 当前用户是否仍需验证才能访问应用 | `isDeviceLocked()` | 只需滑动的锁屏可以显示，但用户无需凭据验证 |
| 用户是否配置了安全锁 | `isDeviceSecure()` | 输入 PIN 解锁后，安全锁配置仍然存在 |

**面试追问｜锁屏上的快捷操作怎样处理敏感内容？** 公开状态可用脱敏文案显示。需要用户解锁的应用磁贴可通过 [unlockAndRun](https://developer.android.com/reference/android/service/quicksettings/TileService#unlockAndRun(java.lang.Runnable)) 安排操作，用户取消时不执行。真正修改数据时，业务端还要核对当前账户和操作权限。

<a id="l30"></a>

### 30　系统栏、窗口遮挡、最近任务与全局手势

> **Android 14 源码专题**　[最近任务与卡片](#ui-recents) · [全局手势与返回](#ui-gestures) · [桌面状态切换](#l51)

#### 30.1　点返回键时，谁收到最初的触摸

**触摸和按键分两次派发。** 以 Android 4.2 三键导航的返回键为例，手指先点中导航栏窗口的 `KeyButtonView`。它将触摸转换成 KeyEvent 后交还输入系统，再由策略和目标窗口处理按键。两次派发的目标可以不同，应用的返回逻辑无需先收到导航栏上的原始触摸。

| 用户动作 | 三键导航的处理 | 为什么这样做 |
|---|---|---|
| 按下并正常抬起 | 发按键 DOWN、UP | 维持按下与释放的配对 |
| 按下后手势取消 | 补发带 `FLAG_CANCELED` 的 UP | 结束按下状态，同时告知接收方取消本次动作 |
| 长按 | 标记长按并设置重复信息 | 让策略能区分首次按下与长按 |
| 点击最近任务键 | 由点击监听处理，详见[最近任务](#ui-recents) | 同排按钮可以走不同分支 |

**手势如何交接？** Android 4.2 的 `SearchPanel` 是单独的窗口。导航栏检测到上滑达到阈值后，`DelegateViewHelper` 将事件坐标转换到目标面板再继续分发。与[第 21 课](#l21)对照，先检查谁取得手势，再看坐标属于哪个窗口。这是旧版上滑搜索的实现，手势导航设备需另查当前导航模式。

**面试追问｜键盘弹出后，返回图标朝下，谁真正收起键盘？** 输入法报告可见性和返回键处理方式，状态经输入法管理服务、SBMS 到达 SystemUI，导航栏根据 `NAVIGATION_HINT_BACK_ALT` 更新图标。按键是否被输入法消费，还取决于输入派发。图标正确但键盘不收，优先查焦点和输入法处理。键盘已收而箭头不变，查状态回传与图标刷新。

#### 30.2　隐藏、禁用、延伸布局，各改了什么

| 目的 | Android 4.2 接口 | 可观察的效果 |
|---|---|---|
| 减少视觉干扰 | `LOW_PROFILE` | 系统栏内容弱化，仍可占用空间 |
| 控制可见性 | `FULLSCREEN`、`HIDE_NAVIGATION` | 前者针对状态栏，后者针对导航栏 |
| 让内容延伸到栏下 | `LAYOUT_FULLSCREEN`、`LAYOUT_HIDE_NAVIGATION` | 改变本窗口的布局假设，系统栏可继续显示 |
| 降低栏切换时的布局跳动 | `LAYOUT_STABLE` | 约束内容区域，避免边距随临时显隐频繁改变 |
| 限制功能 | 特权接口 `StatusBarManager.disable` | 按请求禁用展开等能力，普通应用不能借此锁住系统栏 |

**Android 4.2 的一次显隐请求。** View 设置期望值，ViewRootImpl 汇总控件树属性，经 `relayout` 交给 WMS。窗口策略结合焦点窗口和系统约束决定有效标志，相关变化经 SBMS 转给 SystemUI，系统还会把可见性变化回报给应用。以隐藏导航栏为例，旧版可用不绘制内容的输入窗口捕获新的按下动作，清除临时隐藏请求。刚设置完就重新出现，可能是系统响应了交互。

**面试追问｜A 和 B 都要求禁用展开，A 退出后该恢复吗？** 状态栏服务端按用户与 Binder 令牌记录请求，再把有效标记按位或。假设 A 要求禁用展开和时钟，B 只禁用展开。A 的令牌失效后移除它的记录，重新计算只剩“禁用展开”，时钟恢复。这里能同时考到 Binder 死亡通知、共享状态和多调用者协作。

#### 30.3　全面屏下，为什么“发送”按钮被挡住

在 Android 15 及以上运行、以 API 35 或更高为目标的普通应用窗口默认采用[边到边布局](https://developer.android.com/develop/ui/views/layout/edge-to-edge)。背景可以铺到系统栏背后，按钮等交互内容需要按实际遮挡留边。若目标是临时隐藏栏，使用 [WindowInsetsControllerCompat](https://developer.android.com/develop/ui/views/layout/immersive) 请求显隐。若目标是让开遮挡，则读取 WindowInsets。

![图 6　同一窗口底部导航栏占用 48 像素，键盘弹出后遮挡 320 像素，取重叠区域并集高度 320](./SystemUI/06-insets.png)

*图 6　假设两个区域都贴着同一个窗口底边，且该层尚未避让。键盘覆盖底部 320 px，其中已包含导航栏占用的 48 px。*

**推演。** 按钮原本有 16 px 的设计间距。键盘收起时底部内边距为 `16 + 48 = 64 px`，弹出后为 `16 + max(48, 320) = 336 px`。若再加一次 48 px，按钮就会悬得过高。浮动键盘和分屏窗口要看实际返回的边距，不能从键盘外观推算固定高度。

```kotlin
// AndroidX View 示例。由贴底容器 composer 独自负责底部避让
val baseBottom = composer.paddingBottom
ViewCompat.setOnApplyWindowInsetsListener(composer) { view, insets ->
    val types = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
    val bottom = insets.getInsets(types).bottom
    view.setPadding(view.paddingLeft, view.paddingTop, view.paddingRight, baseBottom + bottom)
    insets
}
ViewCompat.requestApplyInsets(composer)  // 此时 composer 已附着到窗口
```

**面试追问｜每开关一次键盘，空白就多一截，错在哪里？** 如果在回调里写 `view.paddingBottom + bottom`，上次的结果就变成这次的基数。初始化时记住设计值，每次从同一基数重算。还要检查父容器或框架是否已处理同一边距。例子只展示底边，横屏有侧栏或挖孔时还要按边处理。参见[输入法可见性与高度](https://developer.android.com/develop/ui/views/layout/sw-keyboard)。

<a id="ui-debug"></a>

#### 30.4　排查题 · 通知没出来，第一步查哪里

先问具体少了什么。下面的[只读诊断命令](https://developer.android.com/tools/dumpsys)适用于已授权的测试设备。服务名、可见字段及访问权限随系统版本和厂商而异，先用 `adb shell dumpsys -l` 查看可用服务。

| 现象 | 先找证据 | 如何缩小范围 |
|---|---|---|
| 所有位置都没有通知 | `adb shell dumpsys notification`，按包名、用户、tag 和 id 查活动记录 | 查发布失败、权限、渠道、被替换或已取消。只有历史记录不能证明当前仍有效 |
| 有活动记录，面板找不到 | 对照当前用户、工作资料、分组摘要、锁屏状态 | 先展开分组，再对照图 3 检查监听、过滤和绑定 |
| 有卡片但没有横幅或声音 | 对照渠道实际重要性、勿扰模式、用户设置和更新行为 | 区分展示与打断，先验证是否首次发布 |
| 下拉没反应或系统栏消失 | `adb shell dumpsys window`、`adb shell dumpsys input` | 对照窗口、触摸区域、策略与输入反馈。若两栏反复一起消失，查 SystemUI 进程退出和重新注册 |
| 只有键盘遮挡异常 | `adb shell dumpsys input_method`，同时记录应用收到的 Insets | 键盘已显示却拿不到高度时查窗口配置，已拿到正确高度时查布局如何使用 |

**版本检查。** Android 8.0 及以上系统中，目标 API 26 及以上的应用需正确指定[通知渠道](https://developer.android.com/develop/ui/compose/notifications/channels)。Android 13 起，普通非豁免通知还要核对 [POST_NOTIFICATIONS 运行时权限](https://developer.android.com/develop/ui/compose/notifications/notification-permission)。

**动手自测。** 用测试应用先发 `("mail", 101)`，同标识再发一次改标题，再发 `("mail", 102)`，最后取消 101。在允许发布、无其他撤销的前提下，预期该应用这两条业务通知的活动记录数依次为 **1 → 1 → 2 → 1**。如果两条记录同时存在却只看到一行，先看分组。如果两行点开了同一详情页，回到[图 4](#ui-click)。

<a id="ui-recents"></a>

#### 30.5　最近任务源码｜谁把后台应用变成一张张卡片

你在文档应用里分别打开周报和预算，按最近任务键，看见同一个应用有两张卡片。**应用是工具，任务是一次工作的返回路径，卡片是这条路径的预览。** 应用可以把不同文档放进[不同任务](https://developer.android.com/guide/components/activities/recents)。分屏时，两项任务也可能合在一张卡片里。

![图 R1　三键导航点击进入 SystemUI，经跨进程接口交给 Launcher3 的 Quickstep，任务记录由系统进程维护](./SystemUI/r1-overview.png)

*图 R1　以 AOSP Android 14 的 Launcher3 + Quickstep 为例。Quickstep 是负责最近任务、手势和切换动画的一组代码。源码主要在 [Launcher3 的 quickstep 目录](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/)，只搜 SystemUI 会漏掉画卡片的部分。*

##### 先看谁打开界面，再看列表从哪里来

1. **接通两个进程。** SystemUI 的 [OverviewProxyService](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/recents/OverviewProxyService.java#582) 按配置找到提供概览的包，绑定其 [TouchInteractionService](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/AndroidManifest.xml#55)。连接时通过 [onInitialize](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/TouchInteractionService.java#178) 交接系统接口。平时就能建立连接，无需每点一次都重新绑定。
2. **发出切换指令。** 三键模式下，[NavigationBar.onRecentsClick](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/NavigationBar.java#1393) 经 `CommandQueue → Recents` 到 [OverviewProxyRecentsImpl](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/recents/OverviewProxyRecentsImpl.java#89)。跨进程调用 [onOverviewToggle](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/TouchInteractionService.java#230)，由 `OverviewCommandHelper` 结合当前界面决定动作。底部上滑的入口见[全局手势](#ui-gestures)。
3. **拿任务清单。** [RecentsView.reloadIfNeeded](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/views/RecentsView.java#2450) 先看手中的列表是否仍有效。需要刷新时，[RecentTasksList](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/RecentTasksList.java#252) 经 `SystemUiProxy` 向 WM Shell 的 [RecentTasksController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/libs/WindowManager/Shell/src/com/android/wm/shell/recents/RecentTasksController.java#309) 查询。它取回[系统维护的最近任务](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/ActivityTaskManagerService.java#2471)，再整理分屏配对等信息。
4. **把清单画出来。** [applyLoadPlan](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/views/RecentsView.java#1658) 把单项或成对任务交给 `TaskView` 或 `GroupedTaskView`。卡片进入可见范围时再按需[加载缩略图](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/views/TaskView.java#1006)。所以能看到卡片轮廓、却很晚才有内容时，要分开测列表返回和图片加载。

![图 R2　同一个文档应用的两个任务，即使进程已被回收，系统任务记录和缓存缩略图仍可存在](./SystemUI/r2-tasks.png)

*图 R2　41 和 52 是假设的任务编号。`taskId` 用于定位任务，`PID` 用于确认进程，缩略图只是过去某一刻的画面。三者不能相互替代。*

##### 点开、划掉、换桌面，各会怎样

| 动作 | 先跟哪一行 | 该怎样理解 |
|---|---|---|
| 点开周报 | [TaskView.launchTaskAnimated](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/views/TaskView.java#784) → [startActivityFromRecents](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/ActivityTaskSupervisor.java#2807) | 通常按任务编号回到原任务。进程已退出时可能需要重建页面，未保存的编辑内容未必能恢复 |
| 划掉周报 | [removeTaskInternal](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/views/RecentsView.java#3969) → [系统清理任务](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/ActivityTaskSupervisor.java#1870) | 普通单卡按对应编号移除。系统还会判断能否结束相关进程，其他任务中的页面、前台服务都会影响判断。不能把划卡当作“强行停止” |
| 更换默认桌面 | [OverviewComponentObserver](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/OverviewComponentObserver.java#130) | 集成方案能在桌面内显示概览。改用别的 Home 时，原提供方可以用独立的 `RecentsActivity` 承担概览。默认桌面与最近任务提供方可能不同 |

**面试排查｜卡片还在，点开却重新加载，先查什么？** 对照前后的 `taskId` 和 PID。任务没换、PID 换了，优先看进程重建和页面状态恢复。如果只是一张旧图，先查 [TaskThumbnailCache](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/TaskThumbnailCache.java#132)。如果整个任务没进列表，再查用户、文档启动方式、`EXCLUDE_FROM_RECENTS` 和[可见范围](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/RecentTasks.java#1352)。

<a id="ui-gestures"></a>

#### 30.6　全局手势源码｜同样往上滑，为什么结果不同

“全局”指在许多应用上都能用。先看手指从哪儿起步，再看谁接管了这一串触摸，最后看松手时决定去哪儿。下面以普通手机的触屏手势为例。

![图 G1　顶边下拉、侧边返回、底部上滑、沿底边切换任务、底角斜滑助手的区域与处理模块](./SystemUI/g1-map.png)

*图 G1　这是起点示意，色带宽度不代表固定尺寸。顶边下拉见[第 29.7 节](#ui-qs)。底角斜滑只有在助手可用、入口开启并满足角度等条件时才会触发 [AssistantInputConsumer](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/inputconsumers/AssistantInputConsumer.java#239)。*

##### 左右侧滑　先接管触摸，再决定是否返回

1. **按下先观察。** SystemUI 的 [EdgeBackGestureHandler](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/gestural/EdgeBackGestureHandler.java#615) 监听输入。手指刚按下时，应用也可能收到 `DOWN`。系统检查边缘宽度、底部保留区、禁用状态和[生效的手势排除区](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/gestural/EdgeBackGestureHandler.java#832)。
2. **移动再决定。** 在门槛内明显纵滑、超时或多指按下，系统可以放弃返回候选，应用继续滚动。若横向位移占优并超过门槛，系统调用 [pilferPointers()](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/gestural/EdgeBackGestureHandler.java#1045) 接管这串触摸。[原先接收它的应用窗口](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/view/InputMonitor.java#50)收到 `ACTION_CANCEL`，应清掉按压、长按和拖动状态。
3. **松手才知道结果。** [边缘反馈控件](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/gestural/BackPanelController.kt#320)根据位移、速度和回拉情况决定提交还是取消。有返回动画接口时，SystemUI 把进度与触发决定交给 [BackAnimationController](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/libs/WindowManager/Shell/src/com/android/wm/shell/back/BackAnimationController.java#385)，可以在提交前展示目标预览。缺少相关接口时可回退到[发送返回键](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/gestural/EdgeBackGestureHandler.java#293)。没看到动画，也可能走了返回回调。

![图 G2　应用先收到按下和移动，系统接管后应用收到取消，用户回拉又使本次返回取消](./SystemUI/g2-cancel.png)

*图 G2　两个“取消”发生在不同对象上。第一个结束应用里的触摸，第二个放弃离开页面。回拉以后，这串触摸也不会重新交还原按钮。*

**面试追问｜侧边有拖动控件，能把返回手势全屏关掉吗？** 应用可以用 [setSystemGestureExclusionRects](https://developer.android.com/develop/ui/views/touch-and-input/gestures/gesturenav) 申报局部冲突区域，系统决定实际生效范围。只给拖柄留出必要空间。底部回家、快速切换等强制系统手势无法靠这个接口排除。

##### 底部上滑　同一个起点，四种常见落点

从普通应用底部起手时，Quickstep 的 [TouchInteractionService](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/TouchInteractionService.java#511) 通过自己的输入通道监听上滑区域。SystemUI 负责建立连接，原始触摸无需由它逐帧转发。常见分支是 [OtherActivityInputConsumer](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/inputconsumers/OtherActivityInputConsumer.java#339)。它在移动足够远后才允许[检测停顿](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/util/MotionPauseDetector.java#131)，并会区分横向换页。**按在原地不动，与把应用拉起来再停住，结果不同。**

| 手指怎么动 | 常见落点 | 源码做的判断 |
|---|---|---|
| 主方向快速向上甩 | `HOME`，回桌面 | 向上速度达标，横向换页没有占优 |
| 拉起后停稳再松手 | `RECENTS`，留在概览 | 已允许检测停顿，松手时仍判定为停顿，且概览可用 |
| 沿底边横划到相邻页 | `NEW_TASK`，切换任务 | 目标页已经变化，或横向快速换页占优。这里的“新”指另一个任务，可以是已存在的任务 |
| 轻拉后撤回或取消 | `LAST_TASK`，回到刚才的应用 | 没有切到其他任务，也不满足回家或进入概览的条件 |

**为什么应用能跟着手指缩成卡片？** [TaskAnimationManager](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/TaskAnimationManager.java#106) 协调最近任务动画。系统通过[动画回调](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/RecentsAnimationCallbacks.java#102)交出可控制的窗口图层，Quickstep 根据滑动进度调整画面位置和大小。手势结束再由 [calculateEndTarget](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/AbsSwipeUpHandler.java#1193) 决定落点，继续动画到目标。若横滑途中没有切换成功，[收尾逻辑](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/quickstep/AbsSwipeUpHandler.java#1591)还能把目标修正回原任务。拖动窗口时看到的画面与列表里[缓存的缩略图](#ui-recents)有不同来源。

**再看一个入口。** 有虚拟 Home 键时，长按可由 [NavigationBar](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/navigationbar/NavigationBar.java#1358) 直接交给 [AssistManager](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/packages/SystemUI/src/com/android/systemui/assist/AssistManager.java#225)。与底角斜滑相比，两者可以唤起同一个助手，但要分别检查按钮长按设置和手势识别。

**动手排查。** 在已授权的测试机上，用 `adb shell dumpsys activity recents` 看任务编号，用 `adb shell dumpsys activity activities` 对照前台页面，再用 `adb shell pidof 包名` 查同名进程。侧滑失灵时先看应用有没有收到 `CANCEL`。已经接管却停在原页，继续查回拉、返回回调和目标判断。命令输出和可见字段因系统版本而异。

[回到 SystemUI 图解](#l29) · [返回学习路线](#route) · [继续学习壁纸](#l31) · [转到 Launcher3](#s11)

<a id="l31"></a>

### 31　壁纸为什么既是服务，又需要窗口

选动态壁纸时，预览页和真正的桌面可能同时存在。服务负责提供画面，窗口决定画面放在谁后面，绘制所用的 Surface 则有自己的生命周期。

**动态壁纸。** WallpaperManagerService 管选择与连接，绑定 WallpaperService，并向 WMS 登记壁纸窗口令牌。服务可创建多个 Engine，预览与正式显示需要各自的状态。Engine 通过 [updateSurface](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/service/wallpaper/WallpaperService.java#1132) 增加或重新布局窗口，取得绘制目标，按 Surface 创建、变化、销毁等回调管理资源。

![同一个壁纸服务可以有预览和桌面两个 Engine，每个 Engine 分别判断可见性与 Surface 是否有效](./Diagrams/31-wallpaper.png)

*上半图比较两份绘制目标，下半图是其中一份可能经历的状态。可见性变化和 Surface 销毁可以分别发生。*

**静态壁纸。** 在采用文件监听的实现里，设置方通过文件描述符写入位图，[WallpaperObserver](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wallpaper/WallpaperManagerService.java#203) 观察变化，系统按需重新绑定 `ImageWallpaper` 显示。大图经文件交付，服务负责权限、用户归属与通知。若文件已更新而画面没刷新，分别查写入完成、观察事件、重新加载与绘制。

**难点 · 谁决定壁纸在谁后面？** WMS 根据请求显示壁纸的目标窗口调整壁纸 Z 序、可见性和转场。桌面滑动可把偏移交给 Engine，触摸也可按壁纸规则额外派发。壁纸跟随滑动并不意味着桌面把位图放在自己的 View 树里。

**面试追问｜切到全屏应用后动态壁纸还耗电，查哪里？** 结合 [Engine 的生命周期](https://developer.android.com/reference/android/service/wallpaper/WallpaperService.Engine) 分开记录 Engine 是否存活、壁纸是否可见、Surface 是否有效。不可见时停止不必要的定时绘制，Surface 销毁时停止向旧目标提交，Engine 销毁时解除回调并释放资源。只等 Service 销毁才停会太晚。

<a id="l32"></a>

### 32　两个天气小部件怎样各自显示一座城市

**提供方 AppWidgetProvider** 接收更新等事件，按实例 ID 准备 RemoteViews。**系统 AppWidgetService** 维护提供方、实例与宿主的关系。**桌面 AppWidgetHost** 监听变化，通过 [updateAppWidgetView](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/core/java/android/appwidget/AppWidgetHost.java#552) 按 ID 找到 AppWidgetHostView，在桌面进程应用布局与更新动作。

![两个天气小部件分别按实例 7 和 9 保存城市，系统按实例分发 RemoteViews](./Diagrams/32-widgets.png)

**面试追问｜为什么不能直接传一个自定义 View？** View 关联本进程的上下文、线程与对象引用。RemoteViews 传输受支持的布局和操作，宿主本地创建或更新 View，交互可通过 PendingIntent 回到应用。受支持的控件集合有限，参见 [桌面小部件布局限制](https://developer.android.com/develop/ui/views/appwidgets)。

**推演。** 同一提供方有实例 7 和 9，一个看上海，一个看成都。按提供方类名保存城市会相互覆盖。按 `appWidgetId` 保存配置，更新时逐实例生成内容，删除时清理对应配置。宿主还要持久化实例 ID 和桌面坐标，才能在重建后把正确数据放回原位置。

[返回学习路线](#route) · [综合自测](#review)

<a id="s9"></a>

## 09　系统应用 · 从一次点击追到数据与回调

[33 计算器](#l33) · [34 安装与卸载](#l34) · [35 设置存储](#l35) · [36 网络与蓝牙](#l36) · [37 亮度](#l37) · [38 电话](#l38) · [39 短信](#l39) · [40 桌面加载](#l40) · [41 拖放](#l41) · [42 NFC](#l42)

本节以 **CyanogenMod 10.1（基于 Android 4.2）** 为例。追踪一次操作时，先从清单或布局定位入口，再找到实际修改状态的服务或数据表，最后沿着回调回到界面。每一步都问一句，**此刻能证明什么，还有什么要等下一步确认？** 系统应用可以使用受限接口，普通应用要单独核对目标版本和授权。

<a id="l33"></a>

### 33　计算器如何接收别的应用传来的算式

从 `packages/apps/Calculator` 入手。按键输入和外部请求都能复用求值逻辑。Activity 取得表达式，`Logic.evaluate` 求值，`CalculatorDisplay` 显示文本。接入新入口时，可以省去模拟按键的步骤。

![图 33　调用方发出隐式 Intent，系统匹配计算器，求值结果显示在计算器窗口。虚线代表可选的结果回传](./Diagrams/33-calculator-intent.png)

**动手推演**　给计算器增加一套自定义协议。调用方把动作设成 `android.intent.action.APP_CALCULATOR`，数据设成 `cal:4*(3+6*20)`。这两个值是示例约定，不能假定其他计算器支持。

1. 在接收 Activity 的清单过滤器里声明相同动作、`android.intent.category.DEFAULT` 和数据协议 `cal`。系统由此找到能处理请求的组件。
2. 入口从 `getIntent().getData()` 取 URI，核对协议后通过 `getSchemeSpecificPart()` 取算式。桌面启动可能没有数据，保留普通计算器页面。非法表达式则提示输入错误。
3. 求值器先算 `6 × 20 = 120`，再算 `4 × (3 + 120) = 492`。界面显示结果，调用方此时还没有收到数值。

**面试追问｜调用方怎样拿到 492？** 双方约定结果字段、错误码及取消行为。调用方按需启动并等待结果，计算器通过 `setResult` 设置返回值并结束页面。测试普通启动、参数缺失、语法错误、求值成功和用户取消。打包时还要分清模块产物名、清单包名与签名，重命名 APK 不会改变组件身份。

<a id="l34"></a>

### 34　安装器点了确认，谁真正修改包状态

Android 4.2 的 PackageInstaller 没有桌面入口，其他应用仍能通过安装与卸载 Intent 打开它。确认页收集选择，再显式启动内部进度页。**用户确认、服务受理、安装成功**依次发生，每个阶段都可能中止。

![图 34　文件安装的确认、提交、校验、写入与结果回调。校验失败也会向进度页返回结果](./Diagrams/34-install-result.png)

图中实线跟随请求向下读，虚线沿着结果回到用户。若用户已确认，却收到失败码，先查包管理服务的校验结果。

| 阶段 | 安装 | 卸载 |
| --- | --- | --- |
| 选择对象 | 从 APK 的 URI 解析待安装包，或用 `package:` 指向系统已有包 | 从 `package:` 解析包名，核对目标用户与应用信息 |
| 确认 | `PackageInstallerActivity` 检查来源与包信息，展示权限 | `UninstallerActivity` 展示对象与影响范围 |
| 提交 | `InstallAppProgress` 经包管理接口提交请求 | `UninstallAppProgress` 提交删除请求，区分当前用户与所有用户 |
| 收尾 | 文件安装观察者接收结果码，交给界面线程 | 删除观察者接收结果，经 Handler 展示或返回结果 |

**难点**　`installExistingPackage` 让目标用户使用系统中已存在的包，不会提供新 APK。升级应用代码需要提交新包并通过签名等校验。对照 API 21 引入的 [PackageInstaller.Session.commit](https://developer.android.com/reference/android/content/pm/PackageInstaller.Session#commit(android.content.IntentSender))，提交会话后仍要等待结果通知，期间还可能要求用户操作。

**面试追问｜去掉确认页就能静默安装吗？** 包管理服务仍检查调用身份和授权。自制界面只能省掉自己的交互。安装后找不到图标时，先核对最终结果和目标用户，再查是否声明且启用了可启动组件，最后查桌面的过滤与刷新。

<a id="l35"></a>

### 35　SettingsProvider 如何保存、迁移和恢复设置

Settings 提供交互页面。Android 4.2 的 `SettingsProvider` 管理 `settings.db`，客户端通过 `Settings.*` 或 `ContentResolver` 读写。例如 `content://settings/global` 中的 `settings` 定位提供者，`global` 指定数据类别。System 多为用户偏好，Secure 保存受限的用户设置，Global 处理设备范围配置。**一项设置影响哪些用户、哪些调用方能改它，是两个问题。**

- **首次创建**　`DatabaseHelper.onCreate` 建表、建索引、写默认值。仅改初始化资源，已有用户通常看不到变化。
- **版本升级**　`DatabaseHelper.onUpgrade` 按版本逐步迁移。以 93 升到 95 为例，先执行 93→94 并推进版本号，后续才能执行 94→95。迁移链断开可能触发重建并丢失旧值。升级测试要保留一份有用户改动的旧库。
- **备份恢复**　`SettingsBackupAgent` 选取可备份的键，按类别序列化并比较校验和，只写有变化的部分。恢复时再筛选允许恢复的键，处理已经迁入 Global 的设置。语言和 Wi-Fi 配置另有处理分支。

![图 35　亮度从 80 改为 180 后，新读事务能读到 WAL 中已提交的数据。旧读事务仍保留原来的快照](./Diagrams/35-wal-checkpoint.png)

**读图练习**　假设已启用 [SQLite 预写日志（WAL）](https://www.sqlite.org/wal.html)。读取方甲先读出亮度 80，保持该读事务。写入方把亮度改成 180 并提交。此时甲仍读到 80，新开启读事务的乙能从 WAL 读到 180。旧快照释放后，检查点可继续把修改写回主库。

**面试追问｜为什么单独复制的数据库文件里还是 80？** 提交决定了新读事务能否看到修改，检查点决定日志页何时写回主库。要核对当前设置，优先通过提供者读取。离线分析应取得一致的数据库快照，单拷主文件可能漏掉已提交的数据。

<a id="l36"></a>

### 36　Wi-Fi 开关、蓝牙发现与流量统计

从 `Settings.onBuildHeaders` 追到 `settings_headers.xml`，可定位列表入口。以新增开机动画开关为例，XML 决定放在哪里，页面处理点击，控制类负责提交请求并同步实际状态。Wi-Fi 开关展示了其中最容易出错的一步。

![图 36　Wi-Fi 请求受理后暂时禁用开关，等待状态广播。模块开启后还需关联、认证、获取地址并验证可达性](./Diagrams/36-wifi-state.png)

**沿 [WifiEnabler](https://raw.githubusercontent.com/CyanogenMod/android_packages_apps_Settings/cm-10.1/src/com/android/settings/wifi/WifiEnabler.java) 跟一次点击**

1. `onCheckedChanged` 检查飞行模式下能否单独开启 Wi-Fi。这个版本还会处理 Wi-Fi 与便携热点的互斥。
2. 调用 `WifiManager.setWifiEnabled`。返回失败时提示错误，请求被受理时暂时禁用开关，避免重复点击。
3. 收到 `WIFI_STATE_CHANGED_ACTION` 后，`handleWifiStateChanged` 在开启中或关闭中保持禁用，到达稳定状态后回填选中状态并恢复点击。
4. **回填也可能触发监听器。** `setSwitchChecked` 在调用 `setChecked` 前置位 `mStateMachineEvent`，让监听器直接返回，回填完成再清除标记。否则系统报告一次状态，页面就可能多发一次请求。

**面试追问｜开关已亮，列表中也有热点，为什么还上不了网？** `ScanResult` 反映扫描可见性，`WifiConfiguration` 表示网络配置，连接信息说明当前关联对象。`AccessPoint` 合并这些信息，展示信号、安全类型和连接阶段。已保存的网络可凭网络 ID 发起连接，新网络需要配置。先排除同名热点，再查认证、IP 地址与目标服务可达性。

**版本边界**　在 Android 10 及以上，面向 API 29 及以上的普通应用调用 [setWifiEnabled](https://developer.android.com/reference/android/net/wifi/WifiManager#setWifiEnabled(boolean)) 会返回 `false`。系统应用和部分设备管理角色有例外。

**迁移到蓝牙与流量页**　`LocalBluetoothAdapter` 缓存本机状态，扫描前检查是否正在搜索、距离上次搜索的时间和音频播放情况。`BluetoothEventManager` 收到发现事件后更新设备缓存，再回调页面添加列表项。主动搜寻附近设备与允许本机被发现方向相反。流量页按网络模板和时间范围查总量，再按 UID 区分前后台流量。跨网络、跨周期或共享 UID 时，包名与流量数值很难一一对应。

<a id="l37"></a>

### 37　亮度能预览却保存不住，应该查哪里

CM 10.1 的亮度条使用 0～10000 表示滑杆位置。拖动触发 `onProgressChanged`，进而调用 `setBrightness(progress, false)`，通过电源服务预览效果。确认保存时才把对应值写入 Settings。**同一位置在手动模式表示亮度值，在自动模式表示调节量。**

![图 37　滑杆位于四分之三时，手动模式把位置映射到设备亮度范围，自动模式得到相对调节量](./Diagrams/37-brightness-modes.png)

把滑杆拖到 7500，先得到比例 `7500 / 10000 = 0.75`。

- **手动模式**　假设设备可调范围为 20～220，亮度值为 `20 + (220 − 20) × 0.75 = 170`。确认后查 `Settings.System.SCREEN_BRIGHTNESS`。
- **自动模式**　调节量为 `2 × 0.75 − 1 = +0.5`，对应 `Settings.System.SCREEN_AUTO_BRIGHTNESS_ADJ`。中心位置 5000 对应零偏移，最终亮度还取决于环境光与自动策略。

**面试追问｜拖动时有效，重开页面又变回去，如何定位？** 预览生效说明输入和临时调用可达。继续查确认或取消分支，按当前用户和模式读回正确的键。若值未变，追写入路径。若值已经正确，再看页面是否按相同模式读取、电源策略是否覆盖输出。

| 设置项 | 从界面继续追到哪里 |
| --- | --- |
| 音量与铃声 | `SeekBarVolumizer` 按音频流取最大值和原值、试听并观察变化。响铃模式、铃声 URI、渐强策略各自独立，铃声选择器返回声音资源 |
| 壁纸与休眠 | 壁纸页可按 Intent 匹配外部选择器，休眠时长由设置值表达，屏幕何时真正熄灭还取决于电源管理 |
| 存储 | `StorageMeasurement` 后台统计，回调经 Handler 更新分类、占比和空项。页面离开后，迟到的结果不能再写旧视图 |
| 语言与输入法 | `LocalePicker` 更新系统 Configuration，资源重新匹配。输入法先看已安装和已启用集合，再由系统选择器选当前项 |
| 开发者选项与关于手机 | CM 把 Root 授权、USB 与网络调试分成不同选项。设备信息来自系统状态、构建信息及内核数据，OTA 入口把页面交给独立的 CMUpdater |

<a id="l38"></a>

### 38　从拨号盘追到电话服务和联系人列表

一次普通呼出有两条线。沿请求向下能知道谁决定拨哪条线路，沿通话状态向上才能知道对方有没有接听。以下流程适用于 Android 4.2 的 Contacts 与 Phone。

![图 38　普通外呼经过拨号盘、Phone 和电话层。发出拨号请求后，振铃可能转为接通，也可能直接结束](./Diagrams/38-outgoing-call.png)

1. **构造请求**　拨号盘处理插入、删除和按键提示音。号码为空时，可以先回填上次拨出的号码。输入有效后，`ContactsUtils.getCallIntent` 构造呼叫请求。
2. **选择线路**　Phone 侧的 `OutgoingCallBroadcaster` 对普通外呼发送有序广播，最终接收器继续处理有效号码。线路选择逻辑决定走普通电话还是 SIP 网络通话。紧急呼叫有独立处理分支。
3. **实际拨号**　从 [CallController.placeCall](https://android.googlesource.com/platform/packages/apps/Phone/+/c4a67874bd457bafe744adc596deeb62e70454ec/src/com/android/phone/CallController.java) 继续追到 `PhoneUtils.placeCall → CallManager.dial`，随后根据电话层报告的状态刷新界面。

**面试追问｜拨号页出现，能证明电话已经接通吗？** 先看号码校验、线路选择和拨号请求结果。即便状态已到 `ALERTING`，也只能说明呼叫进入振铃阶段。图中上支转入 `ACTIVE` 才表示接通，下支在接通前进入 `DISCONNECTED`。排查未接通要看状态顺序，已接通后正常挂断同样会结束呼叫。

**反向读列表**　`onCallsFetched` 把异步查询得到的 Cursor 交给 `CallLogAdapter`，分组逻辑决定一行显示哪些通话。联系人页分别查询收藏与常用联系人、完整联系人列表，后者按分组边界绘制字母索引。来电黑名单页把号码交给规则对象保存，再刷新列表。验证规则生效还要检查实际来电时是否匹配。

<a id="l39"></a>

### 39　短信如何从编辑框进入队列，再回到会话

在 Android 4.2 的 Mms 应用中，会话 ID 归并同一组收发对象的消息，消息 ID 定位表中的单条记录，异步查询标记告诉回调这次拿到的是会话列表、未读数还是锁定消息检查结果。

![图 39　会话 17 同时包含收到的短信 81 和待发的短信 82。消息 82 依次经历入队、服务取出、发送结果和可选的送达报告](./Diagrams/39-sms-queue.png)

**跟踪一条回复**　两条短信的 `thread_id` 都是 17。要查“上午十点。”有没有发出去，应定位 SMS 表中 `_id = 82` 的那一条。跨 SMS、MMS 两张表时还要带上消息类型。

1. **显示与删除**　`ConversationList` 异步查询后让适配器更换 Cursor，恢复滚动位置。删除前检查锁定消息并让用户确认，删除完成后再刷新。进入会话后，适配器按收发方向选布局，按 SMS 或 MMS 决定是否显示多媒体区域。
2. **发送**　`ComposeMessageActivity` 核对收件人并防止重复提交，交给 `WorkingMessage`。协议和附件变化通过监听器回到页面。短信分支按编码计算分段，按收件人入队。`SmsReceiverService.sendFirstQueuedMessage` 按时间取待发项，多段短信的结果还要汇总到对应消息。
3. **接收**　广播接收器快速把工作交给服务。服务拼接正文，按地址找到或建立会话，经提供者写入收件箱并通知相关界面。处理结束后还要释放唤醒锁。

**面试追问｜输入框已经清空，为什么对方没收到？** `onPreMessageSent` 就可能重置界面。先看 82 是否入队，再核对各分段发送结果。图中送达报告使用虚线，只有请求且网络支持时才可能收到。缺少报告不足以判定失败，报告送达也不能证明对方已读。

<a id="l40"></a>

### 40　Launcher2 如何还原用户桌面

CM 10.1 的 Trebuchet 沿用 Launcher2 的桌面模型。**Workspace** 保存用户摆放的快捷方式、文件夹与小部件，**All Apps** 列出可以启动的应用入口。一个应用能有多个入口，也可能没有桌面快捷方式。下面从一组记录还原屏幕上的布局。

**先看数据从哪来。** `LauncherProvider` 创建 `launcher.db` 的 `favorites` 表，尝试迁入旧数据。需要初始化时，再按设备是否支持通话选择默认桌面 XML。以后根据用户已保存的记录加载。`LauncherApplication` 持有共享模型，Launcher 装载布局并注册回调。

**练习｜四列网格能否放下这三项？** 假设表中三条记录都在桌面容器 `container = -100`、同一页 `screen = 0`，坐标从零开始。

| `_id` | 类型 | 起点 `(cellX, cellY)` | 占用 `spanX × spanY` | 需要的格子 |
| --- | --- | --- | --- | --- |
| 21 | 时钟小部件 | `(1, 0)` | 2 × 2 | 第 2、3 列的前两行 |
| 22 | 相机快捷方式 | `(2, 1)` | 1 × 1 | 第 3 列第 2 行 |
| 23 | 工具文件夹 | `(0, 1)` | 1 × 1 | 第 1 列第 2 行 |

![时钟占用四格，相机原位在时钟右下格，将相机移动到第四列后不再冲突](./Diagrams/40-grid.png)

**答案**　21 和 22 的起点不同，覆盖范围却相交。若 `(3, 1)` 空闲，可把 22 放在那里。定位一项先看 `container`，再看坐标。底座用 `-101` 表示，`screen` 在底座里表示槽位顺序。归入工具文件夹的快捷方式使用 `container = 23`，文件夹内部坐标不占桌面格子。

**从表到视图**　`LauncherModel.LoaderTask` 在工作线程取数。若当前打开全部应用，可优先加载应用，否则先加载桌面。回调前要确认接收方仍是当前页面。主线程清理旧视图，先处理当前屏，再处理其余屏。

- `bindItems` 放快捷方式与文件夹图标，`bindFolders` 关联文件夹内容。快捷方式要解析 Intent 和图标，资源缺失时可尝试缓存图标及默认图标。
- 小部件根据 `appWidgetId` 找提供者，由宿主创建视图。表中 `_id = 21` 用来查布局记录，不能拿它替代小部件 ID。
- 全部应用首次查询后可分批绑定。页面重建且缓存有效时只需重绑，包或配置变化则更新缓存。CM 还能按组件名和系统应用类别过滤入口。对照 [Android 14 加载与绑定图](#l49) 时，留意两个版本的加载顺序差异。

**面试追问｜改了默认桌面 XML，为什么老用户没变化？** 先判断是否已迁入旧数据或存在用户布局，再检查设备选中的资源。需要给老用户新增入口时，应显式迁移，检查重复项和完整占用范围，保留原有排列。

<a id="l41"></a>

### 41　桌面拖放为什么会出现图标重复或重启后归位

继续使用上一课的相机 22 和工具文件夹 23。假设已修正冲突，相机位于 `(3, 1)`。现在把相机拖进文件夹。对照 [Android 14 的拖放图](#l50) 看记录归属如何变化，下面沿 Launcher2 的代码查错。

`Workspace` 管理分页，每一屏由 `CellLayout` 记录网格占用，`Hotseat` 是底座。`DragLayer` 承接顶层触摸与拖动显示，`DragController` 找目标并协调双方。拖动时搜索栏切换为目标区。松手后先看 `acceptDrop` 是否允许接收，成功才执行 `onDrop`，再由 `onDropCompleted` 通知来源处理结果。

![相机被移入工具文件夹、从抽屉新建相机快捷方式和拒绝拖放时的三种结果](./Diagrams/41-drop.png)

| 起点或结果 | 记录应该怎样变化 | 来源应该怎样处理 |
| --- | --- | --- |
| 从全部应用拖入 | 新建一条快捷方式，所属容器填 23 | 保留全部应用中的相机入口 |
| 把桌面相机移入 | 沿用 `_id = 22`，把 `container` 从 `-100` 改成 `23` | 成功后释放原格 |
| 目标拒绝接收 | 22 仍归桌面，坐标仍为 `(3, 1)` | 恢复图标和原格占用 |

**面试追问｜松手时正常，重启后却归位，怎么证明错在哪里？** 在 `LauncherModel.addItemToDatabase` 与 `moveItemInDatabase` 观察新增和移动分支。分别记录松手前、写入完成后、下次加载时的 ID、容器和坐标，再比对视图。

- **库中只有 22，容器仍为 -100**　查目标是否接受、写入任务是否执行、更新条件是否命中原记录。
- **22 还在桌面，文件夹里多出另一条相机记录**　先确认来源。若确实移动了 22，检查是否误走新增分支。若从全部应用拖入，这个结果符合预期。
- **库中 22 已归 23，界面仍显示两份**　检查旧视图是否移除、文件夹内容是否重复绑定。若原格仍不能放新图标，再查 `CellLayout` 占用标记。

**四个易混动作**　编辑名称改变快捷方式，移除图标删除桌面记录，卸载应用交给包管理流程，查看详情跳到应用信息页。CM 还使用延迟任务区分删除与卸载目标。旧版快捷方式广播由接收器更新记录并通知刷新，恢复默认桌面受初始化标志影响。壁纸则由选择器交给 `WallpaperManager`，与图标表分开管理。

> 继续学习 [Android 14 的 Launcher3 源码图解](#s11) · [桌面、全部应用和最近任务如何切换](#l51)

<a id="l42"></a>

### 42　NFC 收到消息后如何决定打开哪个页面

NDEF 是近场数据交换格式，一条消息可以包含多条记录。实体标签提供标签数据。旧版点对点推送的一条接收路径由 `NdefPushServer` 接受连接，工作线程收齐字节并解析消息，再通过回调进入分派。分析系统怎样选择处理者，可从 Android 4.2 的 [NfcDispatcher.dispatchTag](https://android.googlesource.com/platform/packages/apps/Nfc/+/refs/heads/jb-mr1-release/src/com/android/nfc/NfcDispatcher.java#169) 入手。

![图 42　NFC 先尝试前台应用和专用交接，再逐级尝试 NDEF 内容、标签技术和通用标签处理](./Diagrams/42-nfc-routing.png)

**读图方法**　从上往下看，每一行向右表示该分支匹配成功，一旦处理成功就停止。假设手机读到一张包含网址的标签。

1. `tryOverrides` 先检查前台应用注册的优先分派。若匹配，交给该应用的 PendingIntent。没有接手时，再由 `HandoverManager.tryHandover` 检查蓝牙等专用交接。
2. `tryNdef` 尝试按内容分派。系统从第一条记录提取 URI 或 MIME 类型，构造 `ACTION_NDEF_DISCOVERED`。网址可以按 URI 匹配，消息里的 Android Application Record（AAR）还能提供目标包提示。
3. 内容分派未成功，`tryTech` 用 `ACTION_TECH_DISCOVERED` 匹配标签技术，最后才尝试 `ACTION_TAG_DISCOVERED`。只监听通用标签动作的页面，有可能始终收不到这张网址标签。

**面试追问｜两部手机碰一下传图片，整张图都经过 NFC 吗？** 旧版 Android Beam 的文件交接场景中，应用提供待传文件的 URI，NFC 协商连接，蓝牙承担后续文件传输。能感应却没打开页面，查前台优先分派和内容匹配。能发起共享却收不到文件，查蓝牙接管状态和 URI 指向的内容是否可读。

> **版本提示**　[Android 10 已弃用 Beam](https://developer.android.com/about/versions/10/behavior-changes-all)。读取实体标签和解析 NDEF 仍是独立能力，设计新应用时应单独确认目标设备支持的功能。

[返回学习路线](#route) · [综合自测](#review)

<a id="s10"></a>

## 10　ROM 定制 · 从源码到镜像与恢复环境

[43 构建目标](#l43) · [44 应用身份](#l44) · [45 授权](#l45) · [46 启动镜像](#l46) · [47 Recovery 与 OTA](#l47)

<a id="l43"></a>

### 43　先把源码版本、设备代号和构建目标对齐

同一版 Android，给两台手机编出的系统镜像可能完全不同。要解释原因，先拆开平台源码、Linux 内核与设备专用配置。JDK 与平台构建工具处理 Android 平台代码，交叉编译器为目标 CPU 生成内核代码，设备配置决定启用的驱动与打包方式。平台源码的清单版本、内核分支及配置、设备适配文件和预编译依赖要互相匹配。

![同一版平台源码搭配不同板级配置、驱动和设备依赖，为两款产品分别构建](./Diagrams/43-target.png)

例如 2012 款 Nexus 7 Wi-Fi 版的设备代号是 `grouper`，Nexus 4 是 `mako`。AOSP 通过 `envsetup.sh` 初始化环境，`lunch` 指定产品和构建变体。CM 用设备代号关联设备专用代码，还可单独构建内核或生成恢复环境使用的包。**同一 Android 大版本并不保证设备共用内核或镜像。**

**面试追问｜构建成功为何仍可能无法启动？** 构建只验证当前依赖能生成产物。继续核对目标板、内核配置和驱动、启动镜像组成、早期挂载及用户空间依赖。若已能看到桌面而只有某模块异常，再缩到对应服务或应用。

<a id="l44"></a>

### 44　ROM、系统应用与 Root 各自代表什么

- **ROM** 在 Android 定制场景中通常指系统发行内容或安装包。按来源可分官方与第三方，按安装环境又可分引导加载器处理的镜像包和 Recovery 处理的更新包。两种分类彼此独立。
- **预装位置** 决定应用随哪份系统内容交付，**签名** 参与更新身份与签名权限判断，**进程 UID** 标识实际执行身份。例如应用预装在 `/system/app`，也不能据此断定它使用平台签名，或有权执行某项系统操作。
- **Root** 指 Linux UID 0 这一高权限身份。即使一个受信任的系统进程代应用执行了某项操作，应用进程本身也不会因此变成 root。启用强制访问控制后，[SELinux](https://source.android.com/docs/security/features/selinux) 对 UID 0 的进程也生效。

![区分预装位置、签名、进程 UID 与 SELinux 域的检查范围](./Diagrams/44-identity.png)

*预装和特权应用还要分开看。某些平台特权权限需要列入对应分区的[权限许可名单](https://source.android.com/docs/core/permissions/perms-allowlist)。*

**面试追问｜想给系统设置增加一个新功能，必须改变应用的 UID 吗？** 先找执行动作的系统服务及其权限检查。展示已有数据、请求服务执行动作、直接修改受保护文件是不同需求，应给组件完成任务所需的最小能力。

<a id="l45"></a>

### 45　CM 如何把身份识别、用户确认和权限执行分开

在 CyanogenMod 10.1 中，执行端需要知道“谁要求做什么”，授权界面负责让用户做决定。收到请求时，原生侧先识别请求者和目标操作，检查已有策略。需要交互时由授权页面展示调用方及可选时长，双方通过本地套接字传递请求与决定，执行端依据结果允许或拒绝。Android 的 `am` 命令可以请求启动 Activity、发送广播或启动服务，承担的是组件调度。

![已有授权决定与未匹配策略时的不同分支，决定可为允许或拒绝](./Diagrams/45-decision.png)

*图中展示历史系统的授权机制。判断能否执行时，要看真正的执行端如何处理决定。*

**为什么有时看不到确认页？** CM 10.1 把部分 Superuser 功能集成到 Settings，独立图标不能作为判断依据。用户又可选择仅本次、记住十分钟或长期记住，第二次没有弹窗也可能是命中有效策略。

**面试追问｜只记住应用显示名可以吗？** 显示名可重名，旧版共享 UID 还可能对应多个包。应结合可信的调用身份、用户范围、请求内容和有效期判断。身份不清、传输异常或没有有效决定时应拒绝。这样即使交互页面失败，也不会把错误误判成同意。

<a id="l46"></a>

### 46　镜像里究竟装了什么

镜像是为某一类存储区域准备的内容。先按启动顺序看早期启动需要什么，再确认哪个分区提供这些文件。下表采用传统独立分区布局。

| 产物 | 作用 | 最容易看错的地方 |
| --- | --- | --- |
| `boot.img` | 装载内核及早期启动所需的 ramdisk 等 | 内核二进制只是其中一部分 |
| `ramdisk.img` | 提供早期根文件系统、init 与初始化配置 | 运行中改内存副本，重新启动后通常会消失 |
| `system.img` | 承载框架、系统库、预装应用、媒体资源 | sparse 按块编码，文件长度可能小于展开后的逻辑大小 |
| `userdata.img`、`cache.img` | 前者描述初始用户数据区，后者对应缓存区 | 已使用设备的数据分区还含后续产生的个人数据 |
| `recovery.img` | 提供独立维护环境 | 与正常系统可以使用不同的早期根文件系统 |

![传统 boot 镜像与采用 init_boot 的通用内核架构对比](./Diagrams/46-boot.png)

**设备版本会改变文件位置。** 在采用[通用启动分区架构](https://source.android.com/docs/core/architecture/partitions/generic-boot)、出厂搭载 Android 13 的设备上，通用 ramdisk 从 `boot` 移到 `init_boot`。从 Android 12 升级的设备可以保留原架构。采用[动态分区](https://source.android.com/docs/core/architecture/partitions)时，`system` 等逻辑分区还可共享 `super` 的物理空间。

**面试追问｜为什么早期启动需要的工具只放到系统目录可能无效？** init 尚未挂载 system 时，系统目录内的文件不可用。早期必需的程序及其动态依赖必须在当时可访问的位置。按挂载时间排依赖，比只确认最终文件树中存在某个文件更可靠。

**三个定制案例**

- **开机动画**　`bootanimation.zip` 的 `desc.txt` 定义画布、帧率和各段播放安排，`part*` 保存有序图帧。例如播放速度为 15 帧/秒时，停顿 40 帧约为 2.67 秒。显示异常先查资源选择顺序、画布比例、帧排序，动画被截断还要看系统何时结束启动。
- **预装应用**　例如 Google Play 商店的部分功能依赖配套服务。Dalvik 时代单独的 ODEX 又可能依赖特定系统库的校验信息。跨 ROM 复制相同文件名的 APK 与 ODEX 仍可能不兼容，应按目标系统检查依赖并重新生成匹配产物。
- **更新包**　传统的 Bootloader 包组合分区镜像与设备约束文件，Recovery 包携带更新程序、脚本和目标内容。直接修改既有产物适合理解布局，源码定制则能让资源、模块和打包规则在后续构建中重复生成。

<a id="l47"></a>

### 47　Recovery 如何在正常系统尚未启动时工作

Recovery 是可以独立于正常 Android 界面运行的维护环境。正常系统还没有启动，只要它需要的启动内容和程序完好，就有机会进入维护界面。以传统 ClockworkMod 为例，源码入口在 `bootable/recovery`，菜单渲染、按键移动、确认分派构成事件循环。新增一项要同步菜单文本、选择编号和处理分支。汉化还要准备字形映射、初始化字库、按字符宽度绘制，单改字符串可能显示方框或错位。

**以传统非 A/B 设备的脚本更新为例**

1. SD 卡与 sideload 是更新包的不同来源。Recovery 负责接收、检查包并启动包内的 `update-binary`，通过管道接收进度。
2. 更新程序读取 `updater-script`。Edify 经过词法和语法分析形成表达式，求值时通过函数注册表找到原生实现。通用表达式函数、安装函数和设备扩展分别注册。
3. 脚本描述条件检查及更新动作。若设备约束不满足，应中止。维护界面再根据执行结果显示成功或错误。文件传输完成只能证明包已送到。

![传统 Recovery、A/B 非活动槽和虚拟 A/B 动态分区快照的三条更新路径](./Diagrams/47-ota.png)

**面试追问｜增量包为什么更挑设备的当前版本？** 增量更新基于特定旧内容计算差异，只有基线满足预期才能正确重建目标。全量更新携带更完整的目标内容，仍要校验产品和兼容性。传统流程可由正常系统留下升级请求，Recovery 重启后读取、执行并记录结果。排查要区分包下载、验证、写入和新系统成功启动。

> **版本提示**　[传统 A/B 更新](https://source.android.com/docs/core/ota/ab)将新内容写入非活动槽，保留旧系统供失败时回退。[虚拟 A/B](https://source.android.com/docs/core/ota/virtual_ab) 对动态分区使用快照，确认启动成功后再合并。读新设备时先确认更新方案。

**面试追问｜卸载文件系统、格式化和恢复备份有什么区别？** 卸载解除挂载关系，格式化会重建文件系统并破坏原数据，恢复则用备份里的内容还原指定范围。判断恢复能力要看备份实际涵盖哪些分区、版本是否兼容、能否验证完整性。重启或关机也不会自动撤销已经写入的更改。

[返回学习路线](#route) · [综合自测](#review)

<a id="s11"></a>

## 11　Launcher3 源码图解｜从开机桌面到最近任务

> **学习顺序**　[找到桌面入口](#l48) → [加载图标](#l49) → [拖动与保存](#l50) → [状态切换与点击](#l51) → [自测](#launcher-lab)
>
> 跟读 [AOSP Android 14.0.0_r1 的 Launcher3](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/)。常规桌面代码在 `src/com/android/launcher3/`，集成最近任务的实现还要看 `quickstep/src/`。图 L1–L4 是按源码绘制的手机示意图。关于旧版桌面的布局和拖放，见[第 40 课](#l40)和[第 41 课](#l41)。

<a id="l48"></a>

### 48　开机后，系统怎么知道该显示哪个桌面

**先认识三个名字。** Home 是系统要找的“主屏幕”角色，Launcher3 是能接这个角色的桌面应用，Quickstep 是其中处理最近任务和导航动画的一组代码。你换了默认桌面，回家时看到的图标排布会变，侧滑返回和最近任务仍有各自的处理路径。

![图 L1　桌面小部件、图标、文件夹、底座与全部应用列表对照，移除桌面图标仍能从抽屉启动](./Launcher/l1-home.png)

*图 L1　试着回答两个不同的问题。“邮件应用还能不能打开”去右边找入口。“我昨天把邮件放在哪儿”去左边找记录。右边的全部应用列表也常叫应用抽屉。*

**启动分三步。**

1. **系统选谁。** 普通开机路径里，[getHomeIntent](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/ActivityTaskManagerService.java#5268) 构造带 `CATEGORY_HOME` 的主屏请求。[RootWindowContainer](https://android.googlesource.com/platform/frameworks/base/+/android-14.0.0_r1/services/core/java/com/android/server/wm/RootWindowContainer.java#1426) 为相应用户和显示区域解析 Home，再交给活动启动流程。已经有合适的桌面实例时，回家可以复用它。
2. **桌面怎么声明。** 集成 Quickstep 的[清单文件](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/AndroidManifest-launcher.xml#46)为 `QuickstepLauncher` 声明 `MAIN + HOME + DEFAULT`。[QuickstepLauncher](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/launcher3/uioverrides/QuickstepLauncher.java#200) 继承 `Launcher`。普通应用供桌面列出的启动入口通常是 `MAIN + LAUNCHER`。一个是“谁来当桌面”，一个是“桌面上能启动谁”。
3. **桌面怎么搭起来。** [Launcher.onCreate](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/Launcher.java#505) 取得共享模型，创建状态管理器，执行 `setupViews()`，随后请求模型加载和绑定。打开 [launcher.xml](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/res/layout/launcher.xml#24) 对照下表看。

| 界面位置 | 对应代码 | 它要解决的问题 |
|---|---|---|
| 可以左右翻页的桌面 | `Workspace` 管页，每页由 `CellLayout` 管格子 | 当前在哪一页，哪个位置还放得下图标 |
| 底部常用入口 | `Hotseat` | 翻页时仍保留哪几个入口 |
| 图标跟随手指的上层区域 | `DragLayer` 与 `DragController` | 图标跨过不同控件时，谁持续跟踪，松手交给谁 |
| 全部应用 | `apps_view` 与 `AllAppsStore` | 哪些应用入口属于当前用户或工作资料 |
| 最近任务 | `overview_panel` 与 `RecentsView` | 当前展示哪些任务，选中哪张卡片 |

**面试追问｜为什么同一份桌面配置在两台手机上看起来不一样？** [InvariantDeviceProfile](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/InvariantDeviceProfile.java#319) 参与选择网格方案，例如[配置文件](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/res/xml/device_profiles.xml#54)中的行列、底座数量和默认布局。[DeviceProfile](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/DeviceProfile.java#556) 再结合可用空间计算图标尺寸、格子大小和边距。先问是“每行多了一格”还是“每格变宽了”，再选断点。

<a id="l49"></a>

### 49　图标从哪里来，为什么先亮出当前这一屏

想象一下搬家。上一次收拾好的桌面要按原位还原，抽屉里还得列出现在能打开的应用。这两件事需要两份数据。**桌面读摆放记录，抽屉查可启动入口。**

![图 L2　Launcher 的模型线程依次加载桌面记录、全部应用、深度快捷方式与小部件目录，并交给主线程更新](./Launcher/l2-binding.png)

*图 L2　以需要完整加载的路径为例。绑定就是把一条数据变成相应的界面内容，例如把“首屏的邮件图标”变成可以点的控件。图中省略了图标缓存维护、文件夹名称建议等工作。*

1. **先判断要不要重新读。** [LauncherAppState](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/LauncherAppState.java#157) 持有 `LauncherModel` 和 `IconCache`。[addCallbacksAndLoad → startLoader](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/LauncherModel.java#383) 注册当前页面。模型已加载且没有加载任务在运行时，可以用现有数据重新绑定。否则把 `LoaderTask` 交给模型线程。
2. **先恢复桌面。** [LoaderTask.run](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/LoaderTask.java#198) 读取 `favorites`，整理进内存模型 `BgDataModel`。普通图标、文件夹和已摆放的小部件都属于桌面项。[LoaderCursor](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/LoaderCursor.java#469) 会检查格子边界和冲突。同一屏两条记录占了同一格，不能期待两个图标都出现。
3. **先画用户看得见的那页。** [BaseLauncherBinder](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/BaseLauncherBinder.java#260) 把当前屏与其余页面分开。主线程通过 [bindItems](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/Launcher.java#2422) 创建控件。其余工作可以在[首轮绑定完成](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/Launcher.java#2750)后延迟执行。连续重载时，[绑定批次编号](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/BaseLauncherBinder.java#204)用于识别过期回调，避免旧结果覆盖新布局。
4. **再补全抽屉和可选内容。** [loadAllApps](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/LoaderTask.java#953) 按用户调用 `LauncherApps.getActivityList`，得到的应用入口由 [bindAllApplications](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/Launcher.java#2981) 交给 `AllAppsStore`。随后处理深度快捷方式和可添加的小部件目录。

**难点｜图标、快捷操作和小部件分别存什么？**

| 看到的东西 | 用什么定位 | 内容从哪里刷新 |
|---|---|---|
| 全部应用里的“邮件” | 启动组件和用户，对应 `AppInfo` | [LauncherApps](https://developer.android.com/reference/android/content/pm/LauncherApps) 查询与包变化回调。一个包可以暴露多个入口 |
| 桌面上的“邮件” | 桌面记录 ID、所属容器、用户和目标 Intent，对应 `WorkspaceItemInfo` | 位置从桌面库恢复，名称和图案可以从 [IconCache](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/icons/IconCache.java#230) 取 |
| 长按后出现的“写邮件” | 包名、快捷方式 ID、用户 | 应用发布快捷操作，系统通知 [onShortcutsChanged](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/LauncherModel.java#260) |
| 桌面上的日历小部件 | `appWidgetId` 区分实例，另存提供者和占用格数 | [LauncherWidgetHolder](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/widget/LauncherWidgetHolder.java#355) 创建宿主视图，提供方更新内容，详见[第 32 课](#l32) |

**面试追问｜应用升级后，抽屉图标是新的，桌面还是旧的，先清空桌面数据吗？** 先确认两边的组件和用户相同，再查 [PackageUpdatedTask](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/PackageUpdatedTask.java#133) 是否识别包更新。图标缓存更新时，[CacheDataUpdatedTask](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/CacheDataUpdatedTask.java#55) 分别处理桌面项和全部应用。只错一处，优先查对应的匹配、回调与视图绑定，保留用户原有布局。

<a id="l50"></a>

### 50　把邮件拖进文件夹，松手后怎样记住新位置

桌面把位置分成两层。**先记这个图标归谁管，再记它在里面排在哪里。** 假设桌面邮件图标的记录编号为 42，“工具”文件夹编号为 90，里面已经有两个图标。

![图 L3　邮件图标从桌面的第 2 列第 1 行拖入已有两个图标的文件夹，原 ID 42 保留，container 从负 100 改成 90](./Launcher/l3-folder.png)

*图 L3　数据为算例。[LauncherSettings.Favorites](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/LauncherSettings.java#182) 用 `-100` 表示桌面，`-101` 表示普通底座。进入文件夹后，`container` 改为文件夹的记录编号。`rank` 从 0 开始，所以排第三时为 2。*

| 操作过程 | 源码入口 | 关键判断 |
|---|---|---|
| 长按拖动 | [DragController](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/dragndrop/DragController.java#504) | 找到落点目标，询问是否接受，失败时让来源恢复 |
| 悬停在格子上 | [CellLayout.performReorder](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/CellLayout.java#2441) | 算出能否放下，先预演让位。只有最终提交才应保存结果 |
| 松在已有文件夹上 | [Workspace.onDrop](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/Workspace.java#1960) → [Folder.onAdd](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/folder/Folder.java#1376) | 识别文件夹目标，更新归属、排序和文件夹内部坐标 |
| 松在普通空格上 | [ModelWriter.modifyItemInDatabase](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/ModelWriter.java#214) | 更新原记录的 `screen`、`cellX/Y`、`spanX/Y` 等。页内起点与占用宽高都按格计算 |
| 其他图标被挤开 | [commitTempPlacement](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/CellLayout.java#1622) | 被拖动项另有保存路径，受影响的邻居也要逐项提交 |

**面试追问｜从抽屉拖过来，同样的手势为什么变成新增？** [AppInfo.makeWorkspaceItem](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/data/AppInfo.java#135) 可以创建新的桌面对象。[addOrMoveItemInDatabase](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/ModelWriter.java#121) 检查是否已有记录 ID。没有 ID 时新增，已有 ID 时移动。桌面上移走编号 42 的图标，抽屉中的邮件入口仍然存在。

**排查练习｜重启后归位，如何证明是哪一步错了？** 记录松手前后同一 ID 的 `container / screen / cellX / cellY / rank`，再对照下一次加载。界面已变而保存值未变，查落点分支和写入任务。保存正确却显示错，查加载校验与绑定。只有邻居归位，查临时占位是否提交。

**定制题｜改了默认布局，老设备为什么没变？** [ModelDbController.loadDefaultFavoritesIfNecessary](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/model/ModelDbController.java#372) 会先看新建空库标记。默认 XML 管初始化，用户已经摆过的桌面按保存记录恢复。要改变存量布局，先设计迁移规则，处理重复项、无空位和已有文件夹。测试分别覆盖新用户与升级用户。

<a id="l51"></a>

### 51　桌面上滑、点应用、点最近任务，分别走哪条路

![图 L4　桌面 NORMAL、全部应用 ALL_APPS 与最近任务 OVERVIEW 三种状态](./Launcher/l4-states.png)

*图 L4　左边上滑能到中间。右边展示集成 Quickstep 的概览状态。三个画面说明同一个桌面可以展示的不同内容，横向排列不代表必须按这个顺序操作。*

**上滑切界面。** [LauncherState](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/LauncherState.java#113) 定义 `NORMAL`、`ALL_APPS`、`OVERVIEW` 等状态。在竖屏桌面空白处上滑时，[PortraitStatesTouchController](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/quickstep/src/com/android/launcher3/uioverrides/touchcontrollers/PortraitStatesTouchController.java#93) 根据起始状态和方向选目标。[StateManager](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/statemanager/StateManager.java#222) 组织切换，[AllAppsTransitionController](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/allapps/AllAppsTransitionController.java#334) 控制抽屉动画。看到新画面，并不代表又启动了一个 Activity。

**点击去应用。** [ItemClickHandler](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/touch/ItemClickHandler.java#94) 先看控件绑定的是什么条目，再决定怎么打开。沿 [startActivitySafely](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/views/ActivityContext.java#332) 能区分下面几种动作。

| 用户点了什么 | 主要依据 | 常见路径 |
|---|---|---|
| 个人资料下的邮件图标 | 组件、Intent、用户 | 当前用户的普通入口通常经 `startActivity`，后续看[第 14 课](#l14) |
| 工作资料中的邮件图标 | 同一组件，目标用户不同 | 通过 `LauncherApps.startMainActivity` 指定用户。还要看工作资料是否可用 |
| “写邮件”深度快捷方式 | 包名、快捷方式 ID、用户 | 通过 [LauncherApps.startShortcut](https://android.googlesource.com/platform/packages/apps/Launcher3/+/android-14.0.0_r1/src/com/android/launcher3/views/ActivityContext.java#450) 进入指定操作 |
| 周报的最近任务卡片 | 任务编号 | 走[最近任务恢复](#ui-recents)，目标是那次工作的上下文 |

<a id="launcher-lab"></a>

#### 51.1　把 Launcher、SystemUI 和任务管理串起来

**用一台测试机做三组对照。** 记录观察结果，再对照下表。命令只读取当前状态，具体可见字段随设备而异。

| 操作 | 观察什么 | 怎样解释 |
|---|---|---|
| 在桌面空白处上滑，再从普通应用底边上滑并停住 | 前者能打开应用抽屉，后者能进入最近任务 | 同为上滑，起点、前台状态和处理者不同。分别看 `LauncherState` 与 `GestureEndTarget` |
| 在抽屉里找一个桌面上没有的应用，拖到空位，再从桌面移除 | 抽屉里的原入口仍在 | 改变的是桌面记录。若抽屉也少了，检查应用安装状态、用户与入口 |
| 先点应用图标，再从最近任务点回同一应用 | 比对 `taskId`、顶部 Activity 和 PID | 两种入口可能命中同一任务。是否重建进程、是否复用页面还需单独判断 |

```text
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
adb shell dumpsys activity activities
adb shell dumpsys activity recents
```

第一条查看当前 Home 请求会解析到哪个组件。若出现选择器，先核对默认桌面设置。后两条分别看活动与任务、最近任务列表。**面试收尾时先说清你在追哪种身份**。桌面摆放看记录 ID，应用入口看组件与用户，最近任务看任务 ID，进程存活看 PID。

[回到 Launcher 章首](#s11) · [回看全局手势](#ui-gestures) · [返回学习路线](#route) · [综合面试与自测](#review)

<a id="review"></a>

## 综合面试与自测

从现象倒推它经历了哪些系统组件。先盖住答案，画出进程边界和时间线，再用答题要点检查自己漏掉了哪一步。

### 从点桌面图标到点下首页按钮，画出完整路径

**题目**　桌面和目标应用不在同一进程，目标应用尚未启动。点击图标后，先出现空白背景，随后首页出来，点击按钮又迟迟没有反馈。该在哪些位置取证？

![两次点击之间的启动时间线，分清创建进程、首帧提交、呈现和下一次输入](./Diagrams/t1-start.png)

**第一段，先解释空白。** 输入系统把首次点击交给 Launcher。Launcher 发启动请求，系统解析 Intent、选任务、安排进程和窗口。Zygote 派生应用，应用向系统报到，主线程绑定应用、创建页面。系统可能先显示启动窗口。先辨认空白属于启动窗口，还是应用已经画出的空布局。

**第二段，再解释首帧。** 应用通过 WindowManager 添加 DecorView，ViewRootImpl 请求遍历并与 WMS 协商。应用测量、布局、绘制、提交，SurfaceFlinger 取帧合成，显示器呈现。给启动请求、进程创建、页面回调、首帧提交和实际呈现各留一个时间点。最大的间隔决定下一步往哪层查。

**第三段，解释第二次点击。** 此时目标已变成应用窗口。先核对触摸点是否落在可触区域、有无覆盖窗口，再看主线程是否收到输入、子项是否接下 DOWN、父项是否中途拦截。若点击处理很快，查异步结果何时返回、状态是否触发刷新以及新帧是否呈现。

**得分点**　两次点击的接收者不同。能看到窗口、能分发事件、业务完成和用户看到结果，都需要各自的证据。

### 主线程等 Binder，服务端也在等，先改哪里

**题目**　应用主线程持有锁 L，同步请求服务 S。S 在回复前同步回调应用，回调又要访问 L。日志里主线程停在 `transact`。能直接断定 Binder 驱动出错或一定死锁吗？

![主线程持锁同步等待远端，远端回调另一应用线程，而它在等待主线程的锁](./Diagrams/t2-wait.png)

**推演。** 先画出“主线程等 S，S 等回调”。若回调在另一线程等待 L，就形成环。若嵌套回调复用原线程，结果取决于锁能否重入。即使锁可重入，回调也可能读到尚未更新完的状态。单看一条调用栈不够。

**改法。** 锁内只取一致快照与版本号，锁外调用 S，结果返回后再校验版本。耗时操作移出主线程，明确失败、超时和取消后如何处理迟到结果。用并发请求、服务中途退出、页面退出三种情形复测。仅把方法改成 `oneway` 会改变回复语义，无法自动保证业务正确。

### 升级后只有老用户看不到新功能，如何缩小范围

**题目**　ROM 增加一个预装应用、一个默认桌面图标和一个默认设置。新设备都正常，升级设备能从应用列表启动，却没有桌面图标，设置也还是旧值。

![新设备创建默认布局与设置，保留数据的升级设备则可能沿用用户已有记录](./Diagrams/t3-upgrade.png)

**推演。** 能启动说明至少有可用安装和入口，但仍需确认当前用户实际生效的版本。应用列表来自可启动组件，桌面排列来自 `favorites`，默认设置依赖 SettingsProvider 的建库与升级逻辑。两份 XML 即使已打进镜像，老库也可能完全不再读取它们。

**改法。** 用保留旧库的升级样本和新建库样本对照。先确定是否真的要给老用户补图标、改设置。若要求补齐，检查目标组件、已有记录和空位，设置项区分缺失与用户已选。迁移重复运行不得新增第二份记录。重启后再次读取，确认写入和显示一致。

### 变式快测

| 只改一个条件 | 先口答，再核对 | 回看 |
|---|---|---|
| 每 20 ms 来一个任务，串行执行要 50 ms | 每秒来 50 个，最多处理 20 个，每秒积压约 30 个。状态更新可合并，逐笔请求要控速 | [消息队列](#l10) |
| 跨进程服务换成本地实现 | AIDL 可能直接调用本地对象，执行线程和 `oneway` 的等待行为可能改变 | [Binder](#l12) |
| 父容器从 MOVE 开始拦截 | 原按钮应收到 CANCEL，取消长按和高亮，不能等本次 UP 再清理 | [触摸](#l21) |
| 屏幕从 60 Hz 切到 120 Hz | 显示间隔减半，原来 10 ms 的串行生产阶段无法每秒稳定供给 120 帧 | [合成](#l25) |
| PCM 从双声道变为单声道，采样率和位深不变 | 每秒字节数减半。相同字节数可缓冲的时长翻倍 | [音频](#l26) |
| 两个小部件属于同一应用 | 实例 ID 不同，更新和配置应各自对应，不能只按包名覆盖 | [小部件](#l32) |
| 侧滑已经让应用收到 CANCEL，松手后还在原页 | 应用触摸已结束，用户仍可以回拉取消系统返回 | [全局手势](#ui-gestures) |
| 两张最近任务卡片属于同一个包 | 查任务编号与分组，卡片数无法推出进程数 | [最近任务](#ui-recents) |
| 同一图标从应用抽屉和桌面分别拖入文件夹 | 前者通常新增一条桌面记录，后者沿用原 ID 改归属 | [桌面拖放](#l50) |

[返回学习路线](#route) · [SystemUI 专题](#l29) · [Launcher3 专题](#s11)
