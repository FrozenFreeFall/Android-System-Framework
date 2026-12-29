// 安装 Playwright 后运行 node Lab/ui.test.cjs。可用 BROWSER_PATH 指定 Chromium 浏览器。
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { run, scenarios } = require('./engine.js');

const home = pathToFileURL(require.resolve('./index.html')).href;
const engine = readFileSync(require.resolve('./engine.js'), 'utf8').replaceAll('\r\n', '\n');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const executablePath = process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined);
const errors = [];

async function open(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.goto(home);
  return page;
}

async function trace(page, id, variant) {
  const steps = run(id, variant);
  if (variant === 'normal') await page.click(`#experiments a[href="#${id}"]`);
  else await page.click(`[data-condition="${variant}"]`);
  await page.waitForSelector(`#experiments a[href="#${id}"][aria-current]`);
  await page.waitForSelector(`[data-condition="${variant}"][aria-pressed=true]`);
  assert.deepEqual(await page.locator('#steps code').allTextContents(), steps.map(s => s.method));
  assert.ok(await page.isDisabled('#previous'));

  for (const [i, step] of steps.entries()) {
    if (i) await page.click('#next');
    assert.equal(await page.inputValue('#seek'), String(i + 1));
    assert.equal(await page.textContent('#steps [aria-current] b'), step.title);
    assert.equal(await page.textContent('#readout p'), step.detail);
    assert.equal(await page.textContent('#diagram .callout'), step.method);
    assert.equal(await page.getAttribute('#diagram .target', 'data-node'), step.to);
    assert.equal(await page.getAttribute('.px-device', 'data-screen'), step.state.screen);
    if (id === 'binder') assert.equal(await page.getAttribute('[role=meter]', 'aria-valuenow'), String(step.state.volume));
    if (step.state.screen === 'notification') assert.equal(await page.textContent('.px-card strong'), step.state.notifications.at(-1));
  }
  assert.ok(await page.isDisabled('#next'));
  const { state, source, error } = steps.at(-1);
  assert.equal(await page.isVisible('#steps .current.failed'), Boolean(error));

  await page.click('[data-inspect=state]');
  const snapshot = await page.locator('#readout > div').evaluateAll(rows =>
    Object.fromEntries(rows.map(row => [row.firstElementChild.textContent, row.lastElementChild.textContent])));
  assert.equal(snapshot.Activity, state.activity);
  assert.equal(snapshot.窗口状态, state.window);
  assert.equal(snapshot.媒体音量, String(state.volume));
  assert.equal(snapshot.已注册服务, state.services.join(', '));
  assert.equal(snapshot.调用结果, state.reply ? JSON.stringify(state.reply) : '—');
  assert.equal(snapshot.通知记录, state.notifications.join(', ') || '无');

  await page.click('#source');
  const snippet = await page.textContent('#listing code');
  assert.ok(snippet.startsWith(`function ${source}(`) && snippet.trimEnd().endsWith('}'));
  assert.ok(engine.includes(snippet.split('\n').map(line => line && '    ' + line).join('\n')));
  assert.equal(await page.textContent('#command'), 'node Lab/cli.cjs ' + id + (variant === 'normal' ? '' : ' ' + variant));
  await page.click('[data-code=full]');
  assert.ok((await page.textContent('#listing code')).includes('function createFrameworkLab()'));
  await page.keyboard.press('Escape');

  await page.click('[data-inspect=log]');
  assert.deepEqual(await page.locator('#readout code').allTextContents(), steps.map(s => s.method));
  if (error) assert.ok((await page.textContent('#readout .failed')).includes(error));
  await page.click('#readout [data-jump="0"]');
  assert.equal(await page.locator('#readout button').count(), 1);
  await page.click('[data-inspect=explain]');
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

async function mobile(page) {
  for (const id of Object.keys(scenarios)) {
    await page.tap(`#experiments a[href="#${id}"]`);
    await page.waitForSelector(`#experiments a[href="#${id}"][aria-current]`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.tap('#next');
    assert.equal(await page.inputValue('#seek'), '2');
  }
  await page.tap('#experiments a[href="#notification"]');
  await page.waitForSelector('#experiments a[href="#notification"][aria-current]');
  await page.tap('[data-view=phone]');
  await page.tap('#steps li:last-child button');
  assert.ok(await page.isVisible('.px-card'));
  await page.tap('[data-condition=blocked]');
  await page.waitForSelector('[data-condition=blocked][aria-pressed=true]');
  await page.tap('#next');
  assert.ok(await page.isHidden('.px-card'));
  await page.tap('[data-view=diagram]');
  assert.ok(await page.isVisible('#diagram .target.failed'));
}

(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await open(browser, 1440);
    await controls(page);
    for (const [id, { variant }] of Object.entries(scenarios)) {
      for (const condition of ['normal', variant]) await trace(page, id, condition);
    }
    await page.close();
    await mobile(await open(browser, 390));
    assert.deepEqual(errors, []);
    console.log('5 个场景、10 条执行路径和移动端操作均通过。');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
