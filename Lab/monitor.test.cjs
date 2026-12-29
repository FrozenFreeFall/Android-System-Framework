const test = require('node:test');
const assert = require('node:assert/strict');
const { render, execute, tabs } = require('./monitor.js');
const basic = require('./engine.js');
const extra = require('./experiments.js');
const runtime = require('./runtime.js');

test('所有实验的各步都能查看七个监视页，渲染不得改变历史记录', () => {
  assert.equal(Object.keys(tabs).length, 7);
  for (const lab of [basic, extra, runtime]) {
    for (const [id, scene] of Object.entries(lab.scenarios)) {
      for (const variant of ['normal', scene.variant].filter(Boolean)) {
        const steps = lab.run(id, variant);
        const saved = structuredClone(steps);
        for (const [i, step] of steps.entries()) {
          for (const tab of Object.keys(tabs)) {
            const html = render(tab, steps, i);
            assert.ok(html.includes('T+' + step.time + ' ms'), id + '/' + tab);
            assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/);
          }
        }
        assert.deepEqual(steps, saved);
      }
    }
  }
});

test('冷启动时服务出现早于相册 PID，首帧前后窗口焦点和图层同步', () => {
  const steps = basic.run('launch');
  const last = steps.length - 1;
  assert.doesNotMatch(execute('adb shell ps -A', steps, 0), /8421/);
  assert.match(execute('adb shell service list', steps, 0), /activity_task/);
  assert.match(execute('adb shell dumpsys window', steps, last - 1), /mCurrentFocus=Launcher/);
  assert.match(execute('dumpsys window', steps, last), /mCurrentFocus=GalleryActivity/);
  assert.match(execute('layers', steps, last), /GalleryActivity/);
  assert.match(render('layers', steps, last), /GalleryActivity/);
});

test('交互任务 ID、实例、方向和覆盖层焦点与查询一致', () => {
  const { operate, steps } = runtime.session();
  for (const action of ['init', 'gallery', 'detail', 'rotate', 'shade']) operate(action);
  const i = steps.length - 1;
  const labels = ['GalleryActivity #1', 'PhotoActivity #3'];
  for (const label of labels) {
    assert.ok(render('tasks', steps, i).includes(label));
    assert.ok(execute('adb shell dumpsys activity activities', steps, i).includes(label));
  }
  assert.match(execute('activities', steps, i), /Task #21 \[当前\]/);
  for (const text of [render('windows', steps, i), execute('window', steps, i)]) {
    assert.match(text, /landscape/);
    assert.match(text, /NotificationShade/);
  }
  operate('back');
  operate('home');
  operate('reclaim');
  assert.match(execute('activities', steps, steps.length - 1), /Home \[当前\]/);
  assert.doesNotMatch(execute('ps', steps, steps.length - 1), /8421/);
});

test('回收后进程列表和内存估值都移除原 PID，恢复后出现新 PID', () => {
  const steps = extra.run('memory', 'pressure');
  const killed = steps.findIndex(step => step.method === 'kill()');
  for (const command of ['adb shell ps -A', 'adb shell dumpsys meminfo']) {
    assert.match(execute(command, steps, 0), /8421/);
    assert.doesNotMatch(execute(command, steps, killed), /8421|8532/);
    assert.match(execute(command, steps, steps.length - 1), /8532/);
  }
  assert.doesNotMatch(render('processes', steps, killed), /8421/);
});

test('只读当前步骤和之前的日志与包状态', () => {
  const steps = extra.run('package');
  assert.match(execute('adb shell dumpsys package', steps, 0), /lab.paint versionCode=4/);
  assert.match(execute('package', steps, steps.length - 1), /lab.paint versionCode=5/);
  assert.doesNotMatch(execute('adb logcat', steps, 0), /onFinished/);
  assert.match(execute('logcat -d', steps, steps.length - 1), /onFinished/);
});

test('Binder 异步队列、服务死亡和重新发布可观察', () => {
  const async = runtime.run('oneway', 'async');
  const queued = async.findIndex(step => step.state.queue.length === 2);
  assert.match(render('queue', async, queued), /syncPhotos #2/);
  assert.match(render('binder', async, queued), /FLAG_ONEWAY/);
  const death = runtime.run('death', 'dead');
  const died = death.findIndex(step => step.error);
  assert.match(render('binder', death, died), /DeadObjectException/);
  assert.doesNotMatch(execute('services', death, died), /backup/);
  assert.match(render('services', death, death.length - 1), /backup/);
});

test('未识别命令返回提示，快照文本以纯文本呈现', () => {
  const steps = basic.run('launch');
  assert.match(execute('help', steps, 0), /adb shell dumpsys window/);
  assert.match(execute('adb shell ps -A | any', steps, 0), /不支持/);
  assert.match(execute('adb shell something', steps, 0), /help/);
  steps[0].state.focus = '<b>一个窗口</b>';
  assert.match(render('windows', steps, 0), /&lt;b&gt;/);
  assert.doesNotMatch(render('windows', steps, 0), /<b>/);
});

test('进程回收改变 PID 和优先级，应用身份保持不变', () => {
  const steps = extra.run('memory', 'pressure');
  for (const [i, pid, priority] of [[0, 8421, '前台'], [1, 8421, '缓存'], [steps.length - 1, 8532, '前台']]) {
    const ps = execute('adb shell ps -A', steps, i);
    assert.ok(ps.includes([pid, 10123, '相册', priority].join('\t')));
    const html = render('processes', steps, i);
    for (const field of [String(pid), '10123', priority]) assert.ok(html.includes(field));
  }
  const calls = extra.run('permission');
  const uid = Object.fromEntries(calls[1].state.metrics)['调用 UID'];
  assert.ok(execute('ps', calls, 1).includes(uid + '\t相册'));
});

test('旋转更换边界，面板展开时焦点转移，相册令牌保持不变', () => {
  const { operate, steps } = runtime.session();
  operate('gallery');
  const first = steps.length - 1;
  operate('rotate');
  const rotated = steps.length - 1;
  operate('shade');
  const shaded = steps.length - 1;
  const token = 'ActivityToken{GalleryActivity@21/1}';
  for (const [i, bounds] of [[first, '[0,72][1080,2304]'], [rotated, '[0,72][2400,984]'], [shaded, '[0,0][2400,1080]']]) {
    for (const text of [render('windows', steps, i), execute('window', steps, i)]) {
      assert.ok(text.includes(bounds));
      assert.ok(text.includes(token));
    }
  }
  assert.match(execute('window', steps, shaded), /mFocusToken=WindowToken\{NotificationShade\}/);
  assert.match(execute('layers', steps, shaded), /GalleryActivity  部分可见/);
  assert.match(render('layers', steps, shaded), /部分可见/);
  assert.doesNotMatch(execute('layers', steps, first), /NotificationShade/);
  operate('back');
  operate('home');
  operate('reclaim');
  assert.match(execute('window', steps, steps.length - 1), /GalleryToken=无有效令牌/);
});

test('按队列类型显示计划时间与回调，回看时不读取未来事件', () => {
  const jobs = extra.run('handler', 'blocked');
  const tx = runtime.run('oneway', 'async');
  const second = tx.findIndex(step => step.state.queue.length === 2);
  const anr = extra.run('anr', 'timeout');
  const service = basic.run('service');
  for (const [trace, i, fields] of [
    [jobs, 1, ['Handler', 'T+80 ms', 'A.run()', 'B.run()']],
    [tx, second, ['Binder', 'syncPhotos #2', '无定时', 'Stub.onTransact()']],
    [anr, 2, ['输入回执', 'T+5003 ms', 'finishInputEvent()']]
  ]) {
    for (const output of [render('queue', trace, i), execute('queue', trace, i)]) {
      for (const field of fields) assert.ok(output.includes(field));
    }
  }
  assert.doesNotMatch(execute('queue', jobs, 0), /A\.run/);
  assert.doesNotMatch(execute('queue', jobs, 2), /A\.run/);
  assert.doesNotMatch(execute('services', service, 2), /handle 1/);
  for (const output of [render('services', service, 4), execute('adb shell service list', service, 4)]) {
    assert.match(output, /IActivityManager/);
    assert.match(output, /IAudioLab · handle 1/);
  }
});
