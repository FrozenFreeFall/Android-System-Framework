// 浏览器与命令行使用同一个实验目录。
function createCatalog(base, extra, runtime) {
  const scenarios = {...base.scenarios, ...extra.scenarios, ...runtime.scenarios};
  const groups = [
    ['系统与应用', ['launch','boot','service','stack','package','memory','permission']],
    ['消息与通信', ['handler','binder','binderPro','oneway','death','anr','binderWait']],
    ['窗口与媒体', ['window','input','draw','surface','audio']],
    ['桌面与系统界面', ['launcher','systemui','notification','pending','recents','gesture']]
  ];
  const faults = {
    handler:['主线程阻塞','长回调占用主线程，后面的消息即使到期也要等待。','把耗时工作移到工作线程，只在主线程提交界面变化。'],
    anr:['持锁超时','主线程等待工作线程持有的锁，未能按期返回输入回执。','缩小临界区，在锁外执行慢操作。'],
    binderWait:['Binder 同步等待','输入线程卡在远端同步事务。检查阻塞线程及服务端处理时长。','让工作线程执行远程调用，主线程及时返回。'],
    death:['Binder 服务死亡','旧代理指向已经退出的进程，调用可能抛出 DeadObjectException。','清理代理并重新获取服务，确认业务结果后再决定是否重发。'],
    binderPro:['Binder 线程池耗尽','没有空闲工作线程，请求先排队。','缩短事务处理时间，避免在 Binder 线程中等待慢任务。'],
    window:['无效窗口令牌','窗口所属的 Activity 令牌无效，WMS 拒绝登记。','在有效的 Activity 生命周期内使用与窗口类型匹配的令牌。'],
    memory:['后台进程回收','原进程和实例已经消失，卡片仍可能存在。','保存页面恢复所需的最少状态，对照新旧 PID 和恢复来源。'],
    notification:['关闭通知渠道','渠道被关闭时 NMS 过滤通知，面板没有新增记录。','确认渠道设置，由用户决定是否重新开启。'],
    draw:['渲染超时掉帧','帧错过显示期限，合成时只能继续使用旧缓冲区。','减少重复绘制和过度绘制，再对照帧时间。'],
    service:['服务未注册','服务表中没有 audio，客户端查询得到空引用。','检查发布顺序，在查询不到时延迟使用服务。'],
    package:['更新包签名不符','候选包未通过身份兼容检查，旧版本继续保留。','使用与已安装应用兼容的签名版本。'],
    binder:['写入权限不足','服务端拒绝操作并把异常写回客户端。','按服务约定申请操作权限，处理被拒绝的结果。']
  };
  function engine(id) {
    if (Object.hasOwn(base.scenarios,id)) return base;
    if (Object.hasOwn(extra.scenarios,id)) return extra;
    return runtime;
  }
  // 按调用与端点的最长公共子序列对齐，缺失的一侧停留在上一步。
  function align(a,b) {
    const same = (x,y) => x.method === y.method && x.from === y.from && x.to === y.to;
    const dp = Array.from({length:a.length+1}, () => Array(b.length+1).fill(0));
    for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--) {
      dp[i][j] = same(a[i],b[j]) ? 1 + dp[i+1][j+1] : Math.max(dp[i+1][j],dp[i][j+1]);
    }
    const rows = [];
    let i=0,j=0;
    while(i<a.length || j<b.length) {
      const x=a[i], y=b[j];
      if (x && y && same(x,y)) rows.push([a[i++],b[j++]]);
      else if (!y || (x && dp[i+1][j] >= dp[i][j+1])) rows.push([a[i++],null]);
      else rows.push([null,b[j++]]);
    }
    return rows;
  }
  return {scenarios,groups,faults,engine,align,run:(id,condition) => engine(id).run(id,condition)};
}
if (typeof window !== 'undefined') window.LabCatalog = createCatalog(FrameworkLab, ExtraLab, RuntimeLab);
if (typeof module !== 'undefined') module.exports = createCatalog(require('./engine'), require('./experiments'), require('./runtime'));
