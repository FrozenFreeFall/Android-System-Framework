// 离线校验导航结构、版本和步骤映射，无须在每次测试时请求上游站点。
const test = require('node:test');
const assert = require('node:assert/strict');
const { entries, render } = require('./aosp.js');
const { run, scenarios } = require('./catalog.js');

test('每个实验有 3–6 个 Android 14 源码入口，定位和教学字段完整', () => {
  assert.deepEqual(Object.keys(entries).sort(), Object.keys(scenarios).sort());
  for (const [id, items] of Object.entries(entries)) {
    assert.ok(items.length >= 3 && items.length <= 6, id);
    assert.equal(new Set(items.map(item => item.url)).size, items.length, id);
    for (const item of items) {
      const url = new URL(item.url);
      assert.equal(url.origin, 'https://android.googlesource.com');
      assert.equal(url.pathname.replace('/+/android-14.0.0_r1/', '/'), '/platform/' + item.path);
      assert.ok(url.pathname.includes('/+/android-14.0.0_r1/'));
      assert.match(item.path, /\.(java|kt|cpp)$/);
      assert.ok(Number.isInteger(item.line) && item.line > 0);
      assert.equal(url.hash, '#' + item.line);
      for (const field of ['method', 'params', 'role', 'principle', 'upstream', 'downstream']) {
        assert.ok(item[field].trim(), id + ' ' + field);
      }
    }
  }
});

test('遍历所有默认和对照流程，每一步仅高亮一项，链接以独立页面打开', () => {
  for (const [id, scenario] of Object.entries(scenarios)) {
    for (const condition of ['normal', scenario.variant].filter(Boolean)) {
      const steps = run(id, condition);
      for (const [i, step] of steps.entries()) {
        const html = render(id, step, i, steps.length);
        const count = (html.match(/<a /g) || []).length;
        assert.ok(count >= 3 && count <= 6, id);
        assert.equal((html.match(/aria-current="step"/g) || []).length, 1, step.method);
        assert.equal((html.match(/target="_blank" rel="noopener noreferrer"/g) || []).length, count);
        assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/);
      }
    }
  }
  assert.equal(render('constructor', {}), '');
  assert.doesNotMatch(render('launch', {method: '<img src=x onerror=alert(1)>'}), /<img/);
});

test('同名事务、模拟命令和跨实验的步骤能指向对应实现', () => {
  const selected = (id, method) => render(id, {method})
    .match(/aria-current="step">[\s\S]*?<strong>([^<]+)<\/strong>/)[1];
  assert.equal(selected('launch', 'scheduleTransaction()'), 'ClientLifecycleManager.scheduleTransaction');
  assert.equal(selected('launch', 'addWindow()'), 'WindowManagerService.addWindow');
  assert.equal(selected('boot', 'ActivityThread.main()'), 'ActivityThread.main');
  assert.equal(selected('package', 'getPackageInfo()'), 'ApplicationPackageManager.getPackageInfo');
  assert.equal(selected('binderPro', 'BC_REPLY'), 'IPCThreadState.sendReply');
  assert.equal(selected('oneway', 'BR_TRANSACTION_COMPLETE'), 'IPCThreadState.waitForResponse');
  assert.equal(selected('binderWait', 'inputDispatchingTimedOut()'), 'InputDispatcher.onAnrLocked');
  assert.equal(selected('workshop', 'relaunchActivity()'), 'ActivityThread.handleRelaunchActivity');
});
