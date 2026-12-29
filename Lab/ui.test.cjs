// 安装 Playwright 后运行 node Lab/ui.test.cjs。可用 BROWSER_PATH 指定 Chromium 浏览器。
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { run, scenarios, groups, align, engine } = require('./catalog.js');
const experiments = groups.flatMap(([, ids]) => ids);
const factories = new Map(['engine', 'experiments', 'runtime'].map(file => {
  const path = require.resolve('./' + file + '.js');
  const code = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  return [require(path), { name: file + '.js', code, factory: code.match(/function create\w+\(\)/)[0] }];
}));

const home = pathToFileURL(require.resolve('./index.html')).href;
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined);
const errors = [];

async function open(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push([page.url(), e.stack || e.message]));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.goto(home);
  return page;
}

async function selectScene(page, id, touch = false) {
  const entry = `#experiments a[href="#${id}"]`;
  if (touch) {
    await page.tap('#menu');
    await page.tap(entry);
    await page.waitForSelector('#library', { state: 'hidden' });
  } else await page.click(entry);
  // 移动端导航已经收起，当前项仍应保留选中属性。
  await page.waitForSelector(entry + '[aria-current=page]', { state: 'attached' });
  await page.waitForSelector('[data-condition=normal][aria-pressed=true]');
}

async function trace(page, id, variant) {
  const steps = run(id, variant);
  if (variant === 'normal') await selectScene(page, id);
  else {
    await page.click(`[data-condition="${variant}"]`);
    await page.waitForSelector(`[data-condition="${variant}"][aria-pressed=true]`);
  }
  // 逐步点击界面控件并批量读回，避免为每个字段单独往返浏览器。
  const result = await page.evaluate(() => {
    const $ = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    const inspect = name => $('[data-inspect=' + name + ']').click();
    const methods = all('#steps code').map(el => el.textContent);
    const start = $('#previous').disabled;
    const rows = methods.map((_, i) => {
      if (i) $('#next').click();
      return [
        Number($('#seek').value), $('#steps [aria-current=step] b').textContent,
        $('#readout p').textContent, $('#diagram .callout').textContent,
        $('#diagram .target').dataset.node, $('#phone .px-device').dataset.screen,
        $('#phone [role=meter]').getAttribute('aria-valuenow'), $('#phone .px-card strong').textContent,
        Boolean($('#diagram .edge.active')), Boolean($('#steps .current.failed'))
      ];
    });
    const end = $('#next').disabled;
    inspect('state');
    const snapshot = Object.fromEntries(all('#readout > div').map(row =>
      [row.firstElementChild.textContent, row.lastElementChild.textContent]));
    inspect('monitor');
    const tabs = all('#mon-tabs button').length;
    const time = $('#readout .mon-head time').textContent;
    inspect('aosp');
    const current = $('#readout [aria-current=step] a');
    const link = current.href;
    const fields = all('#readout [aria-current=step] dd').length;
    inspect('log');
    const log = all('#readout code').map(el => el.textContent);
    const failure = $('#readout .failed')?.textContent;
    $('#source').click();
    const snippet = $('#listing code').textContent;
    const file = $('.filebar span').textContent;
    const command = $('#command').textContent;
    $('[data-code=full]').click();
    const full = $('#listing code').textContent;
    $('#code-view .close').click();
    $('#readout [data-jump="0"]').click();
    const reset = all('#readout button').length;
    inspect('explain');
    return { methods, start, rows, end, snapshot, tabs, time, link, fields, log, failure,
      snippet, file, command, factory: full.split('\n')[0], reset };
  });
  const { state, source, error, time } = steps.at(-1);
  const { snapshot, snippet } = result;
  assert.ok(result.start && result.end);
  assert.deepEqual(result.methods, steps.map(s => s.method));
  for (const [i, step] of steps.entries()) {
    const [n, title, detail, method, target, screen, volume, notification, edge, failed] = result.rows[i];
    assert.deepEqual([n, title, detail, method, target, screen, edge, failed],
      [i + 1, step.title, step.detail, step.method, step.to, step.state.screen, step.from !== step.to, Boolean(step.error)]);
    if (id === 'binder') assert.equal(volume, String(step.state.volume));
    if (screen === 'notification') assert.equal(notification, step.state.notifications.at(-1) || '');
  }
  assert.equal(snapshot.Activity, state.activity);
  assert.equal(snapshot.窗口状态, state.window);
  assert.equal(snapshot.媒体音量, String(state.volume));
  assert.equal(snapshot.已注册服务, state.services.join(', ') || '无');
  assert.equal(snapshot.调用结果, state.reply ? JSON.stringify(state.reply) : '—');
  assert.equal(snapshot.通知记录, state.notifications.join(', ') || '无');
  assert.equal(result.tabs, 7);
  assert.equal(result.time, 'T+' + time + ' ms');
  assert.equal(result.fields, 4);
  assert.equal(new URL(result.link).origin, 'https://android.googlesource.com');
  assert.match(result.link, /android-14\.0\.0_r1\/.+#\d+$/);
  const { name, code, factory } = factories.get(engine(id));
  assert.equal(result.file, name);
  assert.ok(result.factory.includes(factory));
  assert.ok(snippet.startsWith(`function ${source}(`) && snippet.trimEnd().endsWith('}'));
  const indent = code.match(new RegExp('^( +)function ' + source + '\\(', 'm'))[1];
  assert.ok(code.includes(snippet.split('\n').map(line => line && indent + line).join('\n')));
  assert.equal(result.command, 'node Lab/cli.cjs ' + id + (variant === 'normal' ? '' : ' ' + variant));
  assert.deepEqual(result.log, steps.map(s => s.method));
  if (error) assert.ok(result.failure.includes(error));
  assert.equal(result.reset, 1);
}

async function controls(page) {
  await page.click('#diagram [data-node=ams]');
  await page.click('#info [data-jump="1"]');
  assert.equal(await page.inputValue('#seek'), '2');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('#seek'), '3');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.inputValue('#seek'), '2');
  await page.keyboard.press('r');
  assert.ok(await page.isDisabled('#previous'));
  await page.selectOption('#speed', '2');
  await page.click('.px-photo');
  await page.waitForFunction(() => document.querySelector('#seek').value !== '1');
  await page.click('#play');
  assert.match(await page.textContent('#play'), /继续/);
  await page.click('#reset');
  assert.equal(await page.inputValue('#seek'), '1');
  await page.press('#seek', 'End');
  assert.ok(await page.isDisabled('#next'));
  await page.click('#title');
  await page.keyboard.press('Space');
  assert.equal(await page.inputValue('#seek'), '1');
  assert.match(await page.textContent('#play'), /暂停/);
  await page.keyboard.press('Space');
  assert.match(await page.textContent('#play'), /播放/);
  await page.click('#expand');
  assert.ok(await page.isVisible('#expanded-detail'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#expanded-detail'));
  await page.click('#mode');
  await page.reload();
  assert.equal(await page.getAttribute('html', 'data-mode'), 'dark');
}

async function compare(page, id) {
  const rows = align(run(id), run(id, scenarios[id].variant));
  await page.click('#compare');
  await page.waitForSelector('#compare[aria-pressed=true]');
  const actual = await page.evaluate(() => {
    const $ = selector => document.querySelector(selector);
    const headings = [...document.querySelectorAll('#pair header b')].map(el => el.textContent);
    const sequence = [...document.querySelectorAll('#steps li')].map((_, i) => {
      if (i) $('#next').click();
      return [...document.querySelectorAll('#pair .half')].map(side =>
        [side.classList.contains('absent'), side.querySelector('h3').textContent,
          side.querySelector('.px-device')?.dataset.screen]);
    });
    $('[data-inspect=monitor]').click();
    const times = [...document.querySelectorAll('#readout time')].map(el => el.textContent);
    $('[data-inspect=explain]').click();
    return { headings, sequence, times, end: $('#next').disabled };
  });
  const previous = [null, null];
  assert.deepEqual(actual.headings, ['A · ' + scenarios[id].normal, 'B · ' + scenarios[id].alternate]);
  assert.deepEqual(actual.sequence, rows.map(pair => pair.map((step, i) => {
    if (step) previous[i] = step;
    return [!step, step?.title || '跳过此步', previous[i]?.state.screen];
  })));
  assert.deepEqual(actual.times, previous.map(step => 'T+' + step.time + ' ms'));
  assert.ok(actual.end);
}

async function inspect(page) {
  await page.click('#compare');
  await page.waitForSelector('#pair', { state: 'hidden' });
  await page.fill('#filter', 'lmkd');
  assert.deepEqual(await page.locator('#experiments a:visible').allTextContents(), [scenarios.memory.title]);
  await page.fill('#filter', '');
  await selectScene(page, 'launch');
  await page.click('[data-inspect=aosp]');
  const aosp = '#readout .aosp-item[aria-current=step] a';
  assert.match(await page.textContent(aosp), /startActivity/);
  await page.click('#steps [data-jump="7"]');
  assert.match(await page.textContent(aosp), /WindowManagerService\.addWindow/);
  assert.equal(await page.getAttribute(aosp, 'target'), '_blank');
  await page.click('#source');
  assert.equal(await page.textContent('[data-code=current]'), 'addWindow()');
  await page.click('[data-code=full]');
  assert.match(await page.textContent('#listing code'), /createFrameworkLab\(\)\.run\('launch', 'normal'\)/);
  await page.keyboard.press('Escape');

  await page.click('[data-inspect=monitor]');
  for (const tab of ['tasks', 'processes', 'windows', 'binder', 'queue', 'services', 'layers']) {
    await page.click(`[data-monitor=${tab}]`);
    assert.equal(await page.getAttribute('[data-monitor][aria-pressed=true]', 'data-monitor'), tab);
    assert.ok(await page.isVisible('#readout .mon-panel'));
  }
  await page.click('[data-inspect=adb]');
  const input = page.locator('#command-input');
  await input.fill('adb shell dumpsys window');
  await input.press('Enter');
  assert.match(await page.textContent('#output'), /GalleryWindow=NO_SURFACE/);
  await input.press('ArrowUp');
  assert.equal(await input.inputValue(), 'adb shell dumpsys window');
  await page.click('#steps li:last-child button');
  await input.press('Enter');
  assert.match(await page.textContent('#output'), /GalleryWindow=HAS_DRAWN/);
  await page.getByRole('button', { name: 'ps -A', exact: true }).click();
  assert.match(await page.textContent('#output'), /8421/);
  await page.click('#clear-output');
  assert.doesNotMatch(await page.textContent('#output'), /8421/);
  await input.fill('adb shell unsupported');
  await input.press('Enter');
  assert.match(await page.textContent('#output'), /不支持/);
  await page.click('[data-inspect=explain]');

  await page.click('#faults');
  await page.click('#info a[href="#anr/timeout"]');
  await page.waitForSelector('#diagnosis a');
  assert.match(await page.textContent('#diagnosis'), /持锁超时/);
  await page.click('#diagnosis a');
  await page.waitForSelector('#pair .half');
  await page.press('#seek', 'End');
  assert.match(await page.textContent('#pair .half.failed'), /INPUT_ANR/);
  await page.click('#native');
  assert.equal(await page.locator('#info .native-list a').count(), 7);
  await page.keyboard.press('Escape');
}

async function workshop(page) {
  const phone = '#phone .px-device';
  const screen = async name => assert.equal(await page.getAttribute(phone, 'data-screen'), name);
  const task = () => page.textContent('#readout .mon-selected');
  await page.click('#workshop');
  await page.waitForSelector('#actions');
  await screen('home');
  assert.ok(await page.isDisabled('#play'));
  await page.click('#phone .px-photo');
  await screen('gallery');
  assert.match(await task(), /GalleryActivity #1/);
  await page.locator('#phone .px-grid').first().click();
  await screen('detail');
  assert.match(await task(), /PhotoActivity #2/);
  await page.selectOption('#launch-mode', 'singleTop');
  await page.click('#actions [data-action=detail]');
  assert.equal(await page.textContent('#steps [aria-current] code'), 'onNewIntent()');
  assert.match(await task(), /PhotoActivity #2/);
  await page.click('.device-keys [data-action=rotate]');
  assert.equal(await page.getAttribute(phone, 'data-rotation'), 'landscape');
  assert.match(await task(), /PhotoActivity #3/);
  await page.click('.device-keys [data-action=rotate]');
  await page.click('.device-keys [data-action=back]');
  await screen('gallery');
  await page.click('.device-keys [data-action=home]');
  await page.click('#phone .px-settings');
  await screen('settings');
  await page.click('#actions [data-action=reclaim]');
  await page.click('[data-monitor=processes]');
  assert.doesNotMatch(await page.textContent('#readout'), /8421/);
  await page.click('.device-keys [data-action=recent]');
  await screen('recents');
  assert.equal(await page.locator('#phone [data-task]').count(), 2);
  await page.click('#phone [data-task="21"]');
  await screen('gallery');
  assert.match(await page.textContent('#readout'), /8422/);
  await page.click('#actions [data-action=notify]');
  await page.click('#phone .px-status');
  await screen('notification');
  await page.click('#phone .px-tiles [data-action=wifi]');
  assert.equal(await page.getAttribute('#phone .px-tiles [data-action=wifi]', 'aria-pressed'), 'false');
  await page.click('#phone .px-card');
  await screen('detail');
  await page.click('#source');
  await page.click('[data-code=full]');
  assert.match(await page.textContent('#listing code'), /phone\.operate[\s\S]*"reclaim"[\s\S]*"tap"/);
  await page.keyboard.press('Escape');
  await page.click('#reset');
  await page.click('#actions [data-action=settings]');
  await screen('settings');
  assert.doesNotMatch(await page.textContent('#steps'), /processDied/);
  await page.click('#clear-device');
  await screen('home');
  assert.equal(await page.locator('#steps li').count(), 1);
  await page.dragAndDrop('#phone .px-photo', '#phone .px-settings');
  await page.click('#phone .px-folder');
  await screen('folder');
  await page.click('#phone .px-extra [data-action=gallery]');
  await screen('gallery');
}

async function mobile(page) {
  for (const id of experiments) {
    await selectScene(page, id, true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.tap('#next');
    assert.equal(await page.inputValue('#seek'), '2');
  }
  await selectScene(page, 'notification', true);
  await page.tap('[data-view=phone]');
  await page.tap('#steps li:last-child button');
  assert.ok(await page.isVisible('.px-card'));
  await page.tap('[data-condition=blocked]');
  await page.waitForSelector('[data-condition=blocked][aria-pressed=true]');
  await page.tap('#next');
  await page.tap('[data-view=phone]');
  assert.ok(await page.isHidden('.px-card'));
  await page.tap('[data-view=diagram]');
  assert.ok(await page.isVisible('#diagram .target.failed'));
  await page.tap('#compare');
  await page.waitForSelector('#pair .half');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.tap('#workshop');
  await page.tap('#phone .px-photo');
  assert.equal(await page.getAttribute('#phone .px-device', 'data-screen'), 'gallery');
  await page.tap('#actions [data-action=shade]');
  assert.ok(await page.isVisible('#phone .px-tiles'));
  await page.tap('.device-keys [data-action=back]');
  assert.equal(await page.getAttribute('#phone .px-device', 'data-screen'), 'gallery');
}

(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await open(browser, 1440);
    await controls(page);
    assert.equal(experiments.length, 25);
    assert.equal(await page.locator('#experiments a').count(), experiments.length);
    for (const id of experiments) {
      for (const condition of ['normal', scenarios[id].variant]) {
        try { await trace(page, id, condition); }
        catch (e) { console.error(id, condition, errors); throw e; }
      }
      await compare(page, id);
    }
    await inspect(page);
    await workshop(page);
    await page.close();
    await mobile(await open(browser, 390));
    assert.deepEqual(errors, []);
    console.log('25 组对照、50 条路径、源码、监视、ADB、自由操作与移动端回归均通过。');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
