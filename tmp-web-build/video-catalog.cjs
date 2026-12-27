const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const isText = value => typeof value === 'string' && value.trim().length > 0;
const isTerms = value => Array.isArray(value) && value.every(isText);

// Read only the JSON block in the offline player. No browser fetch or script execution.
function loadCatalog(root) {
  const dir = path.join(root, 'Video');
  const html = fs.readFileSync(path.join(dir, '00_全51集.html'), 'utf8');
  const block = html.match(/<script\b(?=[^>]*\bid=["']data["'])(?=[^>]*\btype=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i);
  assert(block, '视频目录缺少课程数据');
  const lessons = JSON.parse(block[1]);
  assert(Array.isArray(lessons) && lessons.length === 51, '视频目录应包含 51 集');
  for (const [index, lesson] of lessons.entries()) {
    const {id, title, sub, topic, extra, file, seconds, scenes} = lesson;
    const expected = String(index + 1).padStart(2, '0');
    assert.equal(id, expected, '视频目录集号不连续，预期第 ' + expected + ' 集');
    assert([title, sub, topic].every(isText) && isTerms(extra), '第 ' + id + ' 集标题或检索词无效');
    assert(isText(file) && file.startsWith(id + '_') && !/[\\/]/.test(file) && file.endsWith('.mp4'),
      '第 ' + id + ' 集文件名无效');
    const stat = fs.statSync(path.join(dir, file), {throwIfNoEntry: false});
    assert(stat?.isFile() && stat.size > 0, '未找到有效视频 Video/' + file);
    assert(Number.isFinite(seconds) && seconds > 0 && Array.isArray(scenes) && scenes[0]?.start === 0,
      '第 ' + id + ' 集时长或首章起点无效');
    let last = -1;
    for (const scene of scenes) {
      assert(isText(scene.title) && isTerms(scene.terms) && isText(scene.text) &&
        Number.isFinite(scene.start) && scene.start > last && scene.start < seconds,
        '第 ' + id + ' 集章节内容或时间码无效 ' + scene.title);
      last = scene.start;
    }
  }
  return lessons;
}

module.exports = {loadCatalog};
