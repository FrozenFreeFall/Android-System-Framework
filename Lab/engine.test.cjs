// node --test Lab/engine.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { run, scenarios } = require('./engine.js');

test('所有分支均可复现，模拟时钟递增，每一步均能定位源码', () => {
  const code = readFileSync(require.resolve('./engine.js'), 'utf8');
  for (const [id, { variant }] of Object.entries(scenarios)) {
    for (const condition of ['normal', variant]) {
      const trace = run(id, condition);
      assert.ok(trace.length > 1);
      assert.deepEqual(trace, run(id, condition));
      let previous = 0;
      for (const step of trace) {
        assert.ok(step.time > previous);
        previous = step.time;
        assert.ok(code.includes('function ' + step.source + '('));
        assert.ok(step.from && step.to && step.title && step.detail && step.method);
      }
    }
  }
  assert.throws(() => run('constructor'), RangeError);
  assert.throws(() => run('launch', 'denied'), RangeError);
});

test('冷启动先建立记录再创建进程，onResume 和提交缓冲区时还未上屏', () => {
  const trace = run('launch');
  const at = method => trace.find(step => step.method === method).state;
  assert.equal(at('startActivity()').token, false);
  assert.equal(at('startProcessAsync()').token, true);
  assert.equal(at('startProcessAsync()').pid, null);
  assert.ok(at('fork()').pid > 0);
  assert.equal(at('onResume()').activity, 'RESUMED');
  assert.equal(at('onResume()').window, '未添加');
  assert.equal(at('queueBuffer()').screen, 'home');
  assert.equal(trace.at(-1).state.screen, 'gallery');
});

test('热启动复用进程、任务和窗口，快照相互独立', () => {
  const trace = run('launch', 'hot');
  assert.equal(trace[0].state.activity, 'STOPPED');
  assert.ok(trace.every(step => step.state.pid === trace[0].state.pid));
  assert.ok(!trace.some(step => step.to === 'zygote' || step.to === 'wms'));
  assert.deepEqual(trace.at(-1).state.tasks, ['Launcher', 'GalleryActivity']);
  trace.at(-1).state.tasks.pop();
  assert.deepEqual(trace[1].state.tasks, ['Launcher', 'GalleryActivity']);
  assert.deepEqual(run('launch', 'hot').at(-1).state.tasks, ['Launcher', 'GalleryActivity']);
});

test('Binder 服务端完成写入后，调用方还需等待 BR_REPLY，拒绝请求不修改音量', () => {
  const trace = run('binder');
  assert.equal(trace[0].state.volume, 3);
  const sent = trace.find(step => step.method === 'BC_REPLY');
  assert.equal(sent.state.volume, trace[0].state.parcel.value);
  assert.equal(sent.state.reply, null);
  assert.equal(trace.at(-1).method, 'BR_REPLY');
  assert.deepEqual(trace.at(-1).state.reply, { volume: 7 });
  const denied = run('binder', 'denied');
  assert.ok(denied.every(step => step.state.volume === 3));
  assert.equal(denied.at(-1).state.reply.error, 'SecurityException');
});

test('发布服务后可按名称取句柄并直接调用，未发布则终止查询', () => {
  const trace = run('service');
  assert.ok(!trace[0].state.services.includes('audio'));
  assert.ok(trace.at(-1).state.services.includes('audio'));
  assert.ok(trace.find(step => step.to === 'app').state.reply.handle > 0);
  assert.equal(trace.at(-1).to, 'audio');
  assert.equal(trace.at(-1).state.reply.volume, 3);
  const missing = run('service', 'missing').at(-1);
  assert.equal(missing.error, 'SERVICE_NOT_FOUND');
  assert.equal(missing.state.reply.handle, null);
});

test('窗口令牌决定是否能登记窗口，无效时不会进入绘制和合成', () => {
  const trace = run('window');
  assert.ok(trace.some(step => step.state.window === 'DRAW_PENDING'));
  assert.equal(trace.at(-1).state.window, 'HAS_DRAWN');
  const invalid = run('window', 'invalid');
  assert.equal(invalid.at(-1).error, 'BadTokenException');
  assert.ok(invalid.every(step => step.state.window === '未添加' && step.to !== 'surface'));
});

test('NMS 的活动记录先于界面出现，关闭渠道后没有记录和回调', () => {
  const trace = run('notification');
  const post = trace.find(step => step.method === 'postNotification()');
  assert.deepEqual(post.state.notifications, ['照片已备份']);
  assert.equal(post.state.screen, 'gallery');
  assert.equal(trace.at(-1).state.screen, 'notification');
  const blocked = run('notification', 'blocked');
  assert.ok(blocked.every(step => !step.state.notifications.length && step.to !== 'systemui'));
  assert.equal(blocked.at(-1).error, 'CHANNEL_BLOCKED');
});
