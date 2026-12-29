const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { run, scenarios } = require('./experiments.js');
const last = (id, variant) => run(id, variant).at(-1);
const values = step => Object.fromEntries(step.state.metrics);

test('13 组实验的步骤、计时和状态快照可重现，源码能定位', () => {
  const code = readFileSync(require.resolve('./experiments.js'), 'utf8');
  assert.equal(Object.keys(scenarios).length, 13);
  for (const [id, scenario] of Object.entries(scenarios)) {
    for (const variant of ['normal', scenario.variant]) {
      const steps = run(id, variant);
      assert.deepEqual(steps, run(id, variant));
      const count = new Set(steps.flatMap(s => [s.from, s.to])).size;
      assert.ok(count >= 3 && count <= 6, id);
      assert.ok(steps.length >= 5 && steps.length <= 11, id);
      let previous = 0;
      for (const step of steps) {
        assert.ok(step.time > previous, id);
        previous = step.time;
        assert.ok(code.includes('function ' + step.source + '('), id);
        assert.equal(step.state.metrics.length, 3);
      }
      steps.at(-1).state.queue.push('修改快照');
      assert.ok(!steps[0].state.queue.includes('修改快照'));
    }
  }
  assert.throws(() => run('__proto__'), RangeError);
  assert.throws(() => run('boot', 'busy'), RangeError);
});

test('开机顺序一致，慢扫描只增加等待时间', () => {
  const boot = run('boot');
  assert.deepEqual(boot.slice(0, 2).map(s => s.from), ['bootloader', 'kernel']);
  assert.deepEqual(boot.at(-1).state, last('boot', 'slow').state);
  assert.equal(boot.at(-1).state.screen, 'home');
  assert.ok(boot.at(-1).time < last('boot', 'slow').time);
});

test('standard 新建 B，singleTask 清除 B 上方记录', () => {
  assert.deepEqual(last('stack').state.stack, ['A', 'B', 'C', 'B′']);
  assert.deepEqual(last('stack', 'singleTask').state.stack, ['A', 'B']);
});

test('消息按到期时间排序，长回调令 B 迟到 80 ms', () => {
  const blocked = run('handler', 'blocked');
  assert.deepEqual(blocked[1].state.queue, ['A @ 80 ms', 'B @ 100 ms']);
  assert.equal(values(last('handler'))['B 延迟'], '0 ms');
  assert.equal(values(blocked.at(-1))['B 延迟'], '80 ms');
});

test('线程池繁忙时请求排队，业务返回值保持一致', () => {
  const busy = last('binderPro', 'busy');
  assert.deepEqual(busy.state.reply, { count: 3 });
  assert.deepEqual(busy.state.reply, last('binderPro').state.reply);
  assert.ok(busy.time > last('binderPro').time);
});

test('持锁超时保留未完成事件，正常回执清空等待队列', () => {
  const timeout = last('anr', 'timeout');
  assert.equal(timeout.error, 'INPUT_ANR');
  assert.equal(timeout.state.queue.length, 1);
  assert.deepEqual(last('anr').state.queue, []);
});

test('延迟渲染错过一个刷新周期', () => {
  assert.equal(values(last('draw', 'slow')).错过刷新, '1 次');
  assert.equal(values(last('draw')).错过刷新, '0 次');
});

test('父容器拦截后，旧目标收到 CANCEL 且没有后续 UP', () => {
  const cancelled = last('input', 'intercept').state;
  assert.deepEqual(cancelled.childEvents, ['DOWN', 'MOVE', 'CANCEL']);
  assert.equal(cancelled.screen, 'gallery');
  assert.equal(last('input').state.screen, 'detail');
});

test('签名匹配才替换版本，更新后相机权限仍未授予', () => {
  assert.equal(last('package', 'mismatch').state.installed.version, 4);
  assert.equal(last('package').state.installed.version, 5);
  assert.equal(values(last('package')).相机权限, '未授予');
});

test('低内存时退出、重建并从保存状态恢复', () => {
  const pressure = run('memory', 'pressure');
  assert.ok(pressure.some(s => s.state.pid === null));
  assert.notEqual(pressure.at(-1).state.pid, last('memory').state.pid);
  assert.equal(values(pressure.at(-1)).位置来源, '保存状态');
});

test('缓冲区先取得槽位，再等信号，归还前新帧已替换旧帧', () => {
  const busy = run('surface', 'busy');
  assert.equal(values(busy.find(s => s.method === 'waitFence()'))['槽位 S1'], 'ACQUIRED');
  assert.equal(values(busy.at(-1))['槽位 S1'], 'FREE');
  assert.ok(busy.at(-1).time > last('surface').time);
});

test('文件夹接收后更新原行，容量不足时保留桌面记录', () => {
  assert.deepEqual(last('launcher').state.item, { id: 42, container: 90, rank: 2 });
  assert.equal(last('launcher', 'full').state.item.container, -100);
});

test('相同授权下 AppOps 仍影响访问结果', () => {
  const denied = last('permission', 'ignored');
  assert.equal(values(denied).相机权限, values(last('permission')).相机权限);
  assert.equal(denied.state.reply.allowed, false);
  assert.equal(last('permission').state.reply.allowed, true);
});

test('重新获得焦点时，耳机拔出分支保持暂停', () => {
  const unplug = values(last('audio', 'unplug'));
  assert.equal(unplug.焦点, values(last('audio')).焦点);
  assert.equal(unplug.输出设备, '扬声器');
  assert.equal(unplug.播放状态, '暂停');
  assert.equal(values(last('audio')).播放状态, '播放中');
});
