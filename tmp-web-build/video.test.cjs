// Run with Node and Playwright after building index.html. No server or user profile is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const home = pathToFileURL(path.join(root, 'index.html')).href;
const getURL = file => pathToFileURL(path.join(root, 'Video', file)).href;
const directory = fs.readFileSync(path.join(root, 'Video', '00_全51集.html'), 'utf8');
const catalog = JSON.parse(directory.match(/<script id="data" type="application\/json">([\s\S]+?)<\/script>/)[1]);
const idFor = number => String(number).padStart(2, '0');
const entry = number => `#video-nav [data-video-id="${idFor(number)}"]`;
const player = '#video-player #course-video';

async function openPage(browser, width) {
  const page = await browser.newPage({
    viewport: {width, height: width > 980 ? 900 : 844},
    reducedMotion: 'reduce',
    hasTouch: width <= 980,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  page.setDefaultTimeout(12000);
  await page.goto(home, {waitUntil: 'domcontentloaded'});
  await page.evaluate(() => document.fonts.ready);
  return {page, errors};
}

async function loaded(page, number) {
  const row = catalog[number - 1];
  await page.locator(player).waitFor({state: 'visible'});
  await page.waitForFunction(url => {
    const v = document.getElementById('course-video');
    return v.currentSrc === url && (v.error || v.readyState >= 1);
  }, getURL(row.file));
  const info = await page.locator(player).evaluate(v => ({
    error: v.error?.message, seconds: v.duration, width: v.videoWidth, height: v.videoHeight
  }));
  assert.ok(!info.error, `${row.file} ${info.error}`);
  assert.ok(Math.abs(info.seconds - row.seconds) < 0.25, row.file);
  assert.deepEqual([info.width, info.height], [1920, 1080]);
  assert.equal(await page.locator('#video-chapters [data-chapter]').count(), row.scenes.length);
}

async function inViewport(page) {
  const layout = await page.locator(player).evaluate(v => {
    const rect = v.getBoundingClientRect();
    return {
      documentOverflow: document.documentElement.scrollWidth - innerWidth,
      within: rect.left >= -1 && rect.right <= innerWidth + 1 && rect.bottom > 0 && rect.top < innerHeight
    };
  });
  assert.ok(layout.documentOverflow <= 1 && layout.within, JSON.stringify(layout));
}

async function keepReadingPosition(page) {
  const diagram = page.locator('#l29 .diagram').first();
  const target = await diagram.evaluate(el => {
    el.scrollIntoView({block: 'start'});
    return el.getBoundingClientRect().top;
  });
  await page.locator('#video-player.v-mini').waitFor();
  const top = () => diagram.evaluate(el => el.getBoundingClientRect().top);
  assert.ok(Math.abs(await top() - target) <= 2, 'Mini player should preserve reading position');
  await page.click('#video-close');
  assert.ok(Math.abs(await top() - target) <= 2, 'Closing mini player should preserve reading position');
}

async function allEpisodes(browser) {
  const {page, errors} = await openPage(browser, 1280);
  assert.equal(await page.locator('#video-nav .v-group').count(), 11);
  assert.deepEqual(await page.locator('#video-data').evaluate(el => JSON.parse(el.textContent)), catalog);
  assert.equal(await page.locator(player).evaluate(v => v.currentSrc), '');
  await page.click('#watch-start');
  for (const [i, row] of catalog.entries()) {
    if (i) await page.locator(entry(i + 1)).evaluate(button => button.click());
    await loaded(page, i + 1);
    assert.equal(await page.locator(player).evaluate(v => v.closest('.lesson').id), 'l' + (i + 1));
    assert.equal(await page.textContent('#playing-title'), row.title);
    assert.deepEqual(await page.locator('#video-chapters button span').allTextContents(), row.scenes.map(s => s.title));
    assert.equal(await page.isDisabled('#video-prev'), i === 0);
    assert.equal(await page.isDisabled('#video-next'), i === catalog.length - 1);
  }
  await page.click('#video-close');
  await page.click('#open-search');
  await page.fill('#term', 'QSTileHost');
  await page.click('[data-scope="video"]');
  await page.click('#results a.video-result');
  await loaded(page, 29);
  const scene = catalog[28].scenes.find(s => s.terms.includes('QSTileHost'));
  await page.waitForFunction(t => {
    const v = document.getElementById('course-video');
    return !v.paused && !v.seeking && Math.abs(v.currentTime - t) < 3;
  }, scene.start);
  await keepReadingPosition(page);
  assert.deepEqual(errors, []);
  await page.close();
}

async function desktop(browser) {
  const {page, errors} = await openPage(browser, 1440);
  assert.equal(catalog.length, 51);
  assert.equal(await page.locator('article.lesson').count(), 51);
  assert.equal(await page.locator('.stage .diagram img').count(), 70);
  assert.equal(await page.locator('.toc .group').count(), 11);
  assert.equal(await page.locator('.lesson .watch-lesson').count(), 51);
  await page.click('#video-mode');
  await page.locator('#video-filter').waitFor();
  const links = page.locator('#video-nav [data-video-id]');
  assert.deepEqual(await links.evaluateAll(els => els.map(el => el.dataset.videoId)), catalog.map(row => row.id));
  await page.click('#reading-mode');
  await page.locator('#video-nav').waitFor({state: 'hidden'});
  await page.click('#video-mode');

  const filter = page.locator('#video-filter');
  await filter.fill('不存在的课程XYZ987');
  await page.locator('#video-nav [data-video-id]:visible').first().waitFor({state: 'hidden'});
  await filter.fill('下拉面板');
  await page.locator(entry(29)).waitFor();
  assert.equal(await page.locator(entry(1)).isVisible(), false);
  await filter.fill('systemui');
  await page.locator(entry(29)).waitFor();
  await page.locator(entry(30)).waitFor();
  await filter.fill('');
  await page.click(entry(29));
  await loaded(page, 29);
  await inViewport(page);
  const video = page.locator(player);
  await page.waitForFunction(() => {
    const v = document.getElementById('course-video');
    return !v.paused && v.currentTime > 0.12;
  });
  await page.selectOption('#video-rate', '1.5');
  assert.equal(await video.evaluate(v => v.playbackRate), 1.5);
  const chapter = 2;
  const start = catalog[28].scenes[chapter].start;
  await page.locator('#video-chapters [data-chapter]').nth(chapter).click();
  await page.waitForFunction(t => {
    const v = document.getElementById('course-video');
    return !v.seeking && Math.abs(v.currentTime - t) < 3;
  }, start);
  await video.evaluate(v => v.pause());
  const position = await video.evaluate(v => v.currentTime);
  await page.click('#video-next');
  await loaded(page, 30);
  await page.click('#video-prev');
  await loaded(page, 29);
  await page.waitForFunction(t => Math.abs(document.getElementById('course-video').currentTime - t) < 4, position);

  await page.click('#video-notes');
  await video.waitFor({state: 'visible'});
  await inViewport(page);
  await page.click('#video-close');
  await video.waitFor({state: 'hidden'});
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.click('#l29 .watch-lesson');
  await loaded(page, 29);
  await page.waitForFunction(t => Math.abs(document.getElementById('course-video').currentTime - t) < 6, position);
  await page.check('#autoplay-next');
  // Use a real media end, including an actual seek and decoding the last frames.
  await video.evaluate(v => { v.currentTime = v.duration - 0.6; return v.play(); });
  await loaded(page, 30);
  await page.waitForFunction(() => !document.getElementById('course-video').paused);
  await page.uncheck('#autoplay-next');
  await video.evaluate(v => { v.currentTime = v.duration - 0.6; return v.play(); });
  await page.waitForFunction(() => document.getElementById('course-video').ended);
  await loaded(page, 30);
  await page.click('#video-close');
  assert.deepEqual(errors, []);
  await page.close();
}

async function mobile(browser) {
  const {page, errors} = await openPage(browser, 390);
  await page.tap('#drawer');
  await page.tap('#video-mode');
  await page.tap(entry(1));
  await loaded(page, 1);
  await inViewport(page);
  await page.tap('#video-notes');
  await inViewport(page);
  await page.tap('#video-close');
  await page.locator(player).waitFor({state: 'hidden'});
  await page.tap('#l29 .watch-lesson');
  await loaded(page, 29);
  await page.waitForFunction(() => document.getElementById('course-video').currentTime > 0.2);
  await keepReadingPosition(page);
  await page.tap('#l51 .watch-lesson');
  await loaded(page, 51);
  await inViewport(page);
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const executablePath = process.env.BROWSER_PATH || (fs.existsSync(edge) ? edge : undefined);
  const browser = await chromium.launch({executablePath, headless: true, args: ['--mute-audio']});
  try {
    await allEpisodes(browser);
    console.log('All 51 local files, durations, dimensions, chapters and search jumps passed.');
    await desktop(browser);
    console.log('Desktop video, search, chapters, resume and autoplay passed.');
    await mobile(browser);
    console.log('Mobile navigation, playback and layout passed.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
