export const topics=Object.fromEntries(`02|构建与版本|build|源码提交|模块产物|设备路径|Android.bp|PRODUCT_PACKAGES|pm path
03|安装与更新|package|旧版应用|更新包|安装校验|APK|versionCode|签名兼容
04|连接与调试|terminal|测试机|调试桥|前台窗口|adb devices -l|adb shell|dumpsys window
05|组件通信|image|选择照片|打开查看器|读取内容|ACTION_VIEW|image/png|content://
06|资源适配|image|设备旋转|匹配资源|显示图片|drawable|drawable-en|drawable-en-port
07|文本编码|text|三个码点|四个单元|八个字节|Unicode|UTF-16|UTF-8
08|进程与内存|memory|应用进程|共享页|音频服务|Process A|Shared Memory|Process B
09|线程协作|queue|生产者|缓冲区|消费者|write|buffer|read
10|消息循环|queue|发送任务|消息排队|目标线程|Handler|MessageQueue|Looper
11|语言与进程|bridge|应用代码|本地调用|远端服务|Java|JNI|Binder
12|跨进程调用|bridge|调用端|传输事务|服务端|Proxy|Binder|Stub
13|系统启动|boot|初始进程|派生进程|系统服务|init|Zygote|system_server
14|应用启动|stack|主屏幕|目标页面|返回路径|Launcher|Activity|Task
15|窗口管理|layers|视图树|窗口记录|合成图层|ViewRootImpl|WMS|SurfaceFlinger
16|首帧显示|layers|装载布局|窗口就绪|提交画面|setContentView|relayout|queueBuffer
17|窗口与输入法|keyboard|输入框|软键盘|可用空间|Window|IME|Insets
18|控件测量|ruler|父级约束|测量尺寸|确定位置|MeasureSpec|measure|layout
19|绘制与性能|music|封面|歌名|播放按钮|Canvas|RenderNode|GPU
20|事件派发|touch|读取设备|处理输入|选择窗口|EventHub|InputReader|InputDispatcher
21|触摸分发|touch|按下按钮|列表滑动|取消点击|DOWN|MOVE|CANCEL
22|响应超时|queue|输入派发|窗口处理|完成回执|dispatch|main|finish
23|图形编程|triangle|顶点位置|片段着色|交换缓冲|EGL|OpenGL ES|eglSwapBuffers
24|图形缓冲|queue|生产者|槽位队列|消费者|dequeueBuffer|queueBuffer|acquireBuffer
25|刷新与显示|clock|应用绘制|渲染完成|合成显示|VSync|GPU|Display
26|音频采样|wave|采样时刻|左右声道|排队时长|48 kHz|16 bit|PCM
27|音频控制|music|谁优先|多大声|哪里响|Focus|Volume|Route
28|媒体索引|music|歌曲文件|媒体索引|列表查询|URI|MediaStore|query
29|SystemUI|status|状态图标|通知列表|快捷设置|StatusBar|Notification|QS
30|SystemUI|gesture|窗口边界|任务概览|返回手势|Insets|Quickstep|Back
31|动态壁纸|image|壁纸服务|绘制引擎|壁纸窗口|WallpaperService|Engine|Surface
32|桌面小部件|widgets|城市配置|实例标识|桌面更新|AppWidgetId|RemoteViews|Host
33|应用协作|calculator|收到算式|检查输入|计算结果|Intent|Expression|Result
34|应用安装|package|准备安装包|用户确认|系统提交|PackageInstaller|Session|PackageManager
35|设置存储|settings|设置写入|读取快照|检查点|Settings|WAL|Checkpoint
36|无线连接|wireless|开关请求|状态变化|连接结果|Wi-Fi|Bluetooth|NetworkStats
37|屏幕亮度|settings|拖动滑杆|临时预览|持久设置|Brightness|Display|Settings
38|电话与联系人|dial|拨号界面|通话管理|电话服务|Contacts|Phone|Telephony
39|短信发送|message|编辑消息|发送队列|状态回执|SMS|PendingIntent|Provider
40|桌面数据|grid|数据库|桌面模型|图标位置|Launcher2|favorites|Workspace
41|桌面拖放|grid|拖动图标|检查占用|保存位置|Drag|CellLayout|Database
42|近场通信|wireless|识别标签|匹配请求|打开页面|NDEF|TECH|TAG
43|构建环境|build|源码版本|设备代号|目标产品|Revision|Device|Product
44|系统身份|layers|系统镜像|应用身份|进程权限|ROM|System App|UID
45|历史权限机制|terminal|识别身份|确认请求|执行决定|CyanogenMod|Policy|Decision
46|系统镜像|boot|启动组件|系统文件|设备实现|boot|system|vendor
47|系统升级|boot|检查更新|准备目标|启动验证|Recovery|A/B|Boot Control
48|Launcher3|grid|主页请求|默认桌面|工作区|HOME|Launcher|Workspace
49|Launcher3|grid|加载数据|绑定当前屏|补齐其他屏|LoaderTask|LauncherModel|Workspace
50|Launcher3|grid|选中邮件|拖入文件夹|保存顺序|DragController|FolderIcon|ModelWriter
51|Launcher3|gesture|应用列表|启动应用|最近任务|All Apps|Launcher|Quickstep`.split('\n').map(row=>{const [id,category,kind,...items]=row.split('|');return [id,{category,kind,items}]}));
