# Android Framework 原生实验

一个 Android Studio 工程，七个可操作的实验。用[网页实验室](../Lab/index.html)逐步推演流程，再用这个应用观察真实的 PID、线程、Activity 实例和窗口标识。所有实验都使用普通应用 API，无需 root、系统签名或网络权限。

## 运行

用 Android Studio 打开本目录，等待 Gradle 同步，选择 **app** 并运行到 Android 8.0（API 26）及以上的手机或模拟器。应用名为 **Framework 实验室**。首页列出全部实验，每个页面下方显示最新事件，长按可选择文本，点击「清空」可重新观察。

项目使用 Java 17、Gradle Wrapper 9.4.1、Android Gradle Plugin 9.2.1、Android SDK Platform 36 和 Build Tools 36.0.0。命令行运行时让 `JAVA_HOME` 指向兼容的 JDK，`ANDROID_HOME` 指向 SDK。首次构建需要下载工具和依赖，已有完整缓存时可加 `--offline`。

```powershell
# 在 AndroidExamples 目录中执行
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest
```

macOS 或 Linux 可用 `sh gradlew :app:assembleDebug :app:testDebugUnitTest`。输出位于 `app/build/outputs/apk/debug/app-debug.apk`，仅用于本地调试。项目不提交 APK、调试密钥或个人 SDK 路径。

## 七个实验

| 实验与入口 | 操作 | 观察结果 |
| --- | --- | --- |
| [01 BinderDemo](app/src/main/java/com/example/frameworklab/BinderDemo.java) | 等待连接，发起调用，再解除绑定并重试 | 服务 PID 与客户端 PID 不同。读取回复的顺序对应 [RawBinderService](app/src/main/java/com/example/frameworklab/RawBinderService.java) 的写入顺序。 |
| [02 AIDLDemo](app/src/main/java/com/example/frameworklab/AIDLDemo.java) | 连续发起两次调用 | 由 [ICalculator.aidl](app/src/main/aidl/com/example/frameworklab/ICalculator.aidl) 生成的代理把请求序号交给 [CalculatorService](app/src/main/java/com/example/frameworklab/CalculatorService.java)，依次得到 43、44。 |
| [03 HandlerDemo](app/src/main/java/com/example/frameworklab/HandlerDemo.java) | 投递任务组，观察 3 秒。再次投递，马上取消 | 较晚投递的即时任务先执行。移除延迟消息后，仍能收到工作线程的回调。重复投递只保留最后一个延迟任务。 |
| [04 ActivityStackDemo](app/src/main/java/com/example/frameworklab/ActivityStackDemo.java) | 在 A 连续两次新建 B，再以 SINGLE_TOP 打开 B，最后返回 A | 对照任务 ID、实例号和 `onNewIntent`。返回 A 使用 CLEAR_TOP 与 SINGLE_TOP 组合，移除上方实例并复用 A。 |
| [05 WindowDemo](app/src/main/java/com/example/frameworklab/WindowDemo.java) | 添加子 View，再打开并关闭 Dialog | 子 View 和 Activity 共用根视图及窗口标识。Dialog 有自己的根视图。显示的 token 是 `View.getWindowToken()` 对象的标识哈希，不是 WMS 内部记录编号。 |
| [06 NotificationDemo](app/src/main/java/com/example/frameworklab/NotificationDemo.java) | 发送通知，在通知栏点击它。再尝试更新、取消或关闭渠道 | Android 13 及以上首次发送时申请通知权限。应用只发送本地实验通知，不读取或备份照片。点击经不可变 PendingIntent 返回应用。系统通知设置和免打扰模式可能影响呈现。 |
| [07 ANRDemo](app/src/main/java/com/example/frameworklab/ANRDemo.java) | 分别选择同一队列和分流，比较探针等待时间 | 700 ms 工作只在独立 HandlerThread 执行。串行时探针等待前面的任务，分流后通常更快。实验不阻塞应用主线程，也不触发系统 ANR。 |

[AndroidManifest.xml](app/src/main/AndroidManifest.xml) 声明两个仅应用内可绑定的远端服务，分别运行在 `:raw` 与 `:aidl` 进程。它们和主进程属于同一应用、共享 UID。两个客户端共用 [IpcDemo](app/src/main/java/com/example/frameworklab/IpcDemo.java) 的连接管理，在工作线程执行同步调用，离开页面时解绑。可在 [MainActivity](app/src/main/java/com/example/frameworklab/MainActivity.java) 查看全部页面入口。

## 对照 Logcat

连接已授权的设备，打开实验后在 Android Studio Logcat 过滤 `tag:FrameworkLab`。也可以执行下面的只读命令。

```sh
adb logcat -s FrameworkLab:I
adb shell dumpsys activity activities
adb shell dumpsys window windows
```

日志中的 `onTransact` 和 `ICalculator.add` 来自远端 Binder 线程。在返回栈实验对照任务和 Activity 记录，在窗口实验比较打开和关闭 Dialog 前后的窗口列表。

## 测试

- [JournalTest](app/src/test/java/com/example/frameworklab/JournalTest.java) 在 JVM 验证记录顺序、容量上限、清空重置和无效容量。
- [IpcTest](app/src/androidTest/java/com/example/frameworklab/IpcTest.java) 在 Android 设备上验证真实跨进程回显、调用方 PID、AIDL 服务 PID 和大整数相加。
- `assembleDebugAndroidTest` 只编译设备测试包。执行 `connectedDebugAndroidTest` 需要可用的测试设备或模拟器，会安装应用与测试包。

```powershell
.\gradlew.bat :app:assembleDebugAndroidTest
.\gradlew.bat :app:connectedDebugAndroidTest
```

若 Windows 上的 Gradle 在启动时报告 `Unable to establish loopback connection` 且堆栈包含 `UnixDomainSockets.connect`，可在当前 PowerShell 终端切换到本项目的临时目录后重试。

```powershell
$env:JAVA_TOOL_OPTIONS = '"-Djdk.net.unixdomain.tmpdir=' + $PWD.Path + '\build\tmp\gradle-daemon-local-sockets"'
.\gradlew.bat --offline :app:assembleDebug :app:testDebugUnitTest :app:assembleDebugAndroidTest
```
