# Android Framework 实验室

保留仓库目录结构，双击 [index.html](./index.html) 离线打开。可直接进入 [25 组对照实验](#实验目录)、[自由操作](./index.html#workshop) 或返回[精读笔记](../index.html)。网页无需安装依赖或连接手机。要在手机上观察真实的线程和进程，使用 [Android Studio 原生工程](../AndroidExamples/README.md)。

![Activity 启动实验，交互图、模拟手机和执行步骤同步显示 Launcher 的启动请求](./assets/preview.png)

## 第一次实验

**页面进入前台时，屏幕上已经有画面了吗？**

1. 打开 [Activity 冷启动](./index.html#launch)，单步执行到 `onResume()`。在“系统监视”中查看相册进程的 PID 和任务栈里的页面状态，再看看模拟手机上是什么画面。
2. 继续执行，观察 WMS 登记窗口、应用提交缓冲区、SurfaceFlinger 合成画面。找出手机上的桌面被相册替换的那一步。
3. 打开[冷启动与热启动对照](./index.html#launch/normal/compare)。在热启动一侧，后台已保留页面实例和窗口。对照两侧的进程与窗口，找出跳过的创建步骤。

点击节点可查看职责，点击调用连线或步骤可直接跳转。空格键播放或暂停，左右方向键单步，R 键重置，Esc 键关闭弹窗或退出放大。窄屏可切换交互图和模拟设备。

## 自己操作手机

进入[自由操作](./index.html#workshop)，在“综合实验”中选择练习。每完成一个目标，右侧清单都会更新。可以先完成动作，再拖动时间轴检查中间过程。回看途中执行新动作时，系统从最近一个已完成的动作继续，替换之后的历史。

| 练习 | 操作 | 要核对的现象 |
| --- | --- | --- |
| 回收后恢复 | 打开相册 → 按主屏键 → 回收后台 → 从最近任务返回相册 | 比较回收前后的任务记录、PID 和页面实例。 |
| 从通知打开照片 | 发送通知 → 下拉状态栏 → 点击备份通知 | 跟踪 PendingIntent 到照片详情页，查看通知和任务栈的变化。 |
| 实例与任务 | 打开相册中的照片 → 用 singleTop 再开详情 → 旋转 → 返回 | 对照收到新 Intent、页面重建和出栈时的实例标识。 |

也可以打开设置、下拉切换快捷开关、上滑进入最近任务，或将相册图标拖到设置上创建文件夹。桌面图标中只有实验涉及的入口可操作。

## 排查问题

从“故障注入”进入 12 种预设故障，查看触发原因和修复建议。以 [Binder 同步等待](./index.html#binderWait/timeout) 为例，先看输入事件交给谁，再找出远端调用何时返回。打开“并排对照”，核对快速返回与远端阻塞两条路径中的队列和回执。

- **并排对照** 根据调用方法、调用方和接收方对齐步骤。一侧跳过调用时，该侧画面保留上一步的状态。
- **系统监视** 包含任务栈、进程、窗口、Binder、消息队列、系统服务和图层。对照模式会分别展示两侧记录。
- **状态快照与运行日志** 可定位相邻步骤间变化的字段，查看截至当前步骤的事件。
- **ADB 终端** 读取相同步骤的模拟快照，对照模式同时输出 A 和 B。用上下方向键回看历史，输入 `help` 查看命令，`clear` 清屏。切换步骤后可再次运行命令。

```sh
adb shell dumpsys activity activities
adb shell dumpsys window
adb shell dumpsys package
adb shell dumpsys meminfo
adb shell dumpsys SurfaceFlinger --list
adb shell service list
adb shell ps -A
adb logcat
queue
```

网页终端只识别内置查询，`queue` 是实验室专用命令。所有查询均在网页内完成，不执行本机 Shell 或连接真实设备。

## 实验目录

点击实验名称打开并排对照。在仓库根目录使用 Node.js 18 或更高版本运行相同场景。场景和条件区分大小写，省略条件时使用 `normal`。

```sh
node Lab/cli.cjs --help
node Lab/cli.cjs launch hot
node Lab/cli.cjs binder denied --json
node Lab/cli.cjs stack singleTask
```

不带参数时默认演示冷启动。`--json` 输出所有步骤和状态快照。模拟权限拒绝等预期结果时命令正常完成，输入无效参数时退出码为 1。

### 系统与应用

| 打开对照 | 场景 | 默认条件 `normal` | 对照条件 |
| --- | --- | --- | --- |
| [Activity 启动](./index.html#launch/normal/compare) | `launch` | 冷启动 | 热启动 `hot` |
| [开机与桌面](./index.html#boot/normal/compare) | `boot` | 正常启动 | 扫描变慢 `slow` |
| [系统服务](./index.html#service/normal/compare) | `service` | 正常注册 | 未注册 `missing` |
| [Activity 任务栈](./index.html#stack/normal/compare) | `stack` | standard | singleTask `singleTask` |
| [APK 安装更新](./index.html#package/normal/compare) | `package` | 签名匹配 | 签名不符 `mismatch` |
| [内存回收与恢复](./index.html#memory/normal/compare) | `memory` | 保留进程 | 内存紧张 `pressure` |
| [权限与 AppOps](./index.html#permission/normal/compare) | `permission` | 允许操作 | 操作受限 `ignored` |

### 消息与通信

| 打开对照 | 场景 | 默认条件 `normal` | 对照条件 |
| --- | --- | --- | --- |
| [Handler 消息队列](./index.html#handler/normal/compare) | `handler` | 短回调 | 主线程阻塞 `blocked` |
| [Binder IPC](./index.html#binder/normal/compare) | `binder` | 允许调用 | 权限不足 `denied` |
| [Binder 线程池](./index.html#binderPro/normal/compare) | `binderPro` | 线程空闲 | 线程池忙 `busy` |
| [同步与 oneway](./index.html#oneway/normal/compare) | `oneway` | 同步调用 | oneway `async` |
| [Binder 服务死亡](./index.html#death/normal/compare) | `death` | 服务在线 | 进程退出 `dead` |
| [ANR 与锁等待](./index.html#anr/normal/compare) | `anr` | 及时释放 | 持锁超时 `timeout` |
| [ANR 与远程等待](./index.html#binderWait/normal/compare) | `binderWait` | 快速返回 | 远端阻塞 `timeout` |

### 窗口与媒体

| 打开对照 | 场景 | 默认条件 `normal` | 对照条件 |
| --- | --- | --- | --- |
| [窗口管理](./index.html#window/normal/compare) | `window` | 有效令牌 | 无效令牌 `invalid` |
| [触摸分发](./index.html#input/normal/compare) | `input` | 轻触照片 | 父容器拦截 `intercept` |
| [View 绘制与掉帧](./index.html#draw/normal/compare) | `draw` | 按时绘制 | 渲染超时 `slow` |
| [BufferQueue 合成](./index.html#surface/normal/compare) | `surface` | 写入完成 | 等待写入 `busy` |
| [音频焦点与路由](./index.html#audio/normal/compare) | `audio` | 耳机连接 | 拔出耳机 `unplug` |

### 桌面与系统界面

| 打开对照 | 场景 | 默认条件 `normal` | 对照条件 |
| --- | --- | --- | --- |
| [Launcher 桌面](./index.html#launcher/normal/compare) | `launcher` | 允许移入 | 文件夹已满 `full` |
| [状态栏与快捷设置](./index.html#systemui/normal/compare) | `systemui` | 切换成功 | 策略限制 `restricted` |
| [SystemUI 通知](./index.html#notification/normal/compare) | `notification` | 渠道开启 | 渠道关闭 `blocked` |
| [点击通知与跳转](./index.html#pending/normal/compare) | `pending` | 有效凭据 | 已取消 `cancelled` |
| [最近任务](./index.html#recents/normal/compare) | `recents` | 进程存活 | 后台回收 `reclaimed` |
| [全局手势](./index.html#gesture/normal/compare) | `gesture` | 应用内滑动 | 系统接管 `home` |

## 对照源码

- **查看源码** 定位到当前步骤的 JavaScript 函数。切换到“完整示例”并复制，可在浏览器控制台或独立的 JavaScript 文件中运行。自由操作的完整示例包含本次操作序列。
- **AOSP 源码** 展示对应方法、路径、行号、参数和上下游调用。映射固定到 `android-14.0.0_r1`。说明可离线阅读，打开 Android 官方源码链接需要联网。一个教学步骤可能概括多个真实调用。
- **原生示例** 提供 Binder、AIDL、Handler、Activity 任务栈、窗口、通知和 ANR 等待演示。见[构建步骤与测试说明](../AndroidExamples/README.md)。等待演示使用独立工作线程，避免阻塞应用主线程。

在实验室页面的浏览器控制台中，可比较收到权限异常前后的音量和回执。

```js
const steps = LabCatalog.run('binder', 'denied');
console.table(steps.map(({ time, method, state }) => ({
  time, method, volume: state.volume, reply: state.reply
})));
```

[实验目录](./catalog.js) 统一调度[基础流程](./engine.js)、[扩展实验](./experiments.js)和[自由操作](./runtime.js)。每一步都保存独立快照，供[监视与查询](./monitor.js)、[交互图](./diagram.js)和[模拟手机](./device.js)读取。[AOSP 映射](./aosp.js)按步骤关联源码。

网页使用单个 JavaScript 线程模拟调用顺序。PID、UID、PSS、窗口范围和耗时均为教学样例。Binder 实验通过教学接口和序列化演示参数传递，省略驱动内存管理和真实线程调度。网页不会修改系统设置或向设备发送通知。

## 回归测试

以下测试只依赖 Node.js。浏览器回归另需 Playwright 和 Chromium 或 Edge，可通过环境变量 `BROWSER_PATH` 指定浏览器路径。

```sh
node --test Lab/engine.test.cjs Lab/experiments.test.cjs Lab/runtime.test.cjs Lab/monitor.test.cjs Lab/aosp.test.cjs
node Lab/ui.test.cjs
```
