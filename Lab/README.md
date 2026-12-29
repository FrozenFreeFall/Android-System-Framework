# Android Framework 实验室

保留仓库目录结构，直接双击 [index.html](./index.html) 即可离线运行。用浏览器逐步观察调用和屏幕变化，或用 Node.js 18 及以上版本在终端运行相同的模拟器。两种方式都无需安装依赖或连接手机。

![冷启动第一步，Launcher 请求 ATMS 启动相册，手机仍显示桌面](./assets/preview.png)

## 第一次实验

1. 打开 **Activity 启动**，选择冷启动，逐步执行到 `onResume()`。相册进程已有 PID，页面处于 `RESUMED`，此时仍能看到桌面。
2. 继续观察 WMS 登记窗口、应用提交缓冲区和 SurfaceFlinger 合成画面。对照最后两步的屏幕变化，找出首帧真正显示的时刻。
3. 改为热启动再运行一次。假设后台保留了页面实例和窗口，观察哪些创建步骤消失、任务顺序如何变化。

点击节点查看职责，点击连线或步骤直接跳转。空格键播放或暂停，左右方向键单步，R 键重置。窄屏可在“进程交互图”和“模拟设备”之间切换。“状态快照”用绿色标出和上一步相比有变化的字段。“查看源码”可定位到产生当前步骤的函数。

## 五组对照实验

在仓库根目录执行下列命令。省略条件即为 `normal`。最后一列链接到[精读笔记](../README.md)中的对应章节。

| 场景 | 默认实验 | 对照实验 | 观察重点 |
| --- | --- | --- | --- |
| Activity 启动 | `node Lab/cli.cjs launch` | `node Lab/cli.cjs launch hot` | [第 14 课](../README.md#l14)　冷启动与复用已有实例的热启动 |
| Binder IPC | `node Lab/cli.cjs binder` | `node Lab/cli.cjs binder denied` | [第 12 课](../README.md#l12)　服务端拒绝写入时，客户端如何收到异常 |
| 系统服务 | `node Lab/cli.cjs service` | `node Lab/cli.cjs service missing` | [第 12 课](../README.md#l12) · [第 13 课](../README.md#l13)　跳过发布后能否按名称取得句柄 |
| 窗口管理 | `node Lab/cli.cjs window` | `node Lab/cli.cjs window invalid` | [第 15 课](../README.md#l15) · [第 16 课](../README.md#l16)　无效令牌让流程停在哪一步 |
| SystemUI 通知 | `node Lab/cli.cjs notification` | `node Lab/cli.cjs notification blocked` | [第 29 课](../README.md#l29)　关闭渠道后，NMS 有没有新增通知记录 |

```sh
node Lab/cli.cjs --help
node Lab/cli.cjs binder --json > binder.json
node --test Lab/engine.test.cjs
```

不带参数运行 [cli.cjs](./cli.cjs) 默认执行冷启动。对照实验中的权限拒绝、无效令牌等是预期结果，命令正常完成。输入无效参数时退出码为 1。

可选的浏览器回归测试使用 Playwright。在已安装 Playwright 和 Chromium 或 Edge 的环境中运行 `node Lab/ui.test.cjs`，可用环境变量 `BROWSER_PATH` 指定浏览器程序。

## 读源码和扩展

[engine.js](./engine.js) 的 `run(id, variant)` 每次创建独立服务表和状态，执行所选分支并返回步骤数组。`source` 指向产生该步的函数，`state` 是当时的独立快照。选择“查看源码 → 完整示例”，可将引擎连同当前实验的调用代码复制到浏览器控制台或新建的 JavaScript 文件中运行。

也可以在实验室页面的浏览器控制台运行以下代码，对照服务端音量和客户端回执。

```js
const steps = FrameworkLab.run('binder', 'denied');
console.table(steps.map(({ time, method, state }) => ({
  time, method, volume: state.volume, reply: state.reply
})));
```

想改变目标音量，可修改 `setVolume()` 中的 `args.value`，同时更新说明文字和[对应测试](./engine.test.cjs)。刷新页面或重跑命令，比较 `onTransact()` 写入的值和 `BR_REPLY` 返回的值。

模型沿用笔记中的 Android 14 职责划分。ATMS 管理任务和页面调度，AMS 管理进程，WMS 管理窗口，SystemUI 根据通知回调更新界面。模拟器在单个 JavaScript 进程中顺序执行，使用教学接口 `IAudioLab`、自定义权限和 JSON 编解码演示 Binder 普通参数的按值传递。PID、句柄和累计毫秒数为示例值，省略真实线程调度、驱动内存管理和部分绘制同步。实验不会修改设备音量或发布真实通知。
