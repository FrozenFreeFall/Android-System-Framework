const test = require('node:test');
const assert = require('node:assert/strict');
const { session, run } = require('./runtime');
const catalog = require('./catalog');

test('目录无重复，对照的两侧按原顺序还原，跳过步骤不会丢失调用', () => {
  const ids = catalog.groups.flatMap(([, items]) => items);
  assert.equal(ids.length, 25);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const a = catalog.run(id), b = catalog.run(id,catalog.scenarios[id].variant);
    const pairs = catalog.align(a,b);
    assert.deepEqual(pairs.map(row => row[0]).filter(Boolean), a);
    assert.deepEqual(pairs.map(row => row[1]).filter(Boolean), b);
    assert.ok(pairs.every(([x,y]) => !x || !y || x.method === y.method));
    assert.ok(a.every((s,i) => i === 0 || s.time > a[i-1].time));
    assert.ok(b.every((s,i) => i === 0 || s.time > b[i-1].time));
  }
  for (const id in catalog.faults) assert.ok(catalog.scenarios[id]?.variant);
});

test('四种启动模式的复用条件，独占任务不会压入其他页面', () => {
  const {operate, state, steps} = session();
  operate('gallery');
  operate('detail');
  operate('detail');
  assert.equal(state.stack.length, 3);
  operate('detail','singleTop');
  assert.equal(steps.at(-1).method,'onNewIntent()');
  assert.equal(state.stack.length, 3);
  operate('gallery','singleTask');
  assert.deepEqual(state.stack,['GalleryActivity #1']);
  operate('detail','singleInstance');
  const isolated = state.taskId;
  operate('gallery');
  assert.notEqual(state.taskId,isolated);
  operate('detail','singleInstance');
  assert.equal(state.taskId,isolated);
  assert.equal(state.stack.length,1);
  assert.equal(steps.at(-1).method,'onNewIntent()');
  assert.throws(() => operate('detail','invalid'),RangeError);
});

test('旋转替换实例，返回移除详情，Home 保留任务，回收再恢复更换进程', () => {
  const {operate, state, steps} = session();
  operate('gallery');
  const id = state.taskId, pid = state.pid;
  operate('detail');
  operate('rotate');
  assert.equal(state.orientation,'landscape');
  assert.equal(state.pid,pid);
  assert.equal(state.taskId,id);
  assert.deepEqual(state.stack,['GalleryActivity #1','PhotoActivity #3']);
  operate('back');
  assert.equal(state.screen,'gallery');
  operate('home');
  operate('reclaim');
  assert.equal(state.pid,null);
  assert.equal(state.stacks[0].pages[0].instance,null);
  operate('recent');
  operate('switch','standard',id);
  assert.equal(state.taskId,id);
  assert.notEqual(state.pid,pid);
  assert.deepEqual(state.stack,['GalleryActivity #4']);
  assert.equal(steps.find(s => s.method === 'onResume()').state.pid,pid);
  assert.throws(() => operate('switch','standard',999), RangeError);
});

test('最近任务可复用旧进程，回收分支通过历史任务恢复', () => {
  const alive = run('recents'), killed = run('recents','reclaimed');
  assert.equal(alive.at(-1).state.pid,8421);
  assert.equal(killed.at(-1).state.pid,8422);
  assert.equal(killed.at(-1).state.screen,'gallery');
  assert.equal(killed.find(s => s.method === 'getRecentTasks()').state.stacks.length,2);
  assert.ok(killed.some(s => s.method === 'onCreate()'));
});

test('面板开关与通知跳转按操作生效，受限和撤销分支不越过拒绝点', () => {
  const {operate, state} = session();
  for (const name of ['init','group','folder','back','notify','shade','wifi','bluetooth']) operate(name);
  assert.equal(state.folder,true);
  assert.equal(state.wifi,false);
  assert.equal(state.bluetooth,false);
  assert.equal(state.focus,'NotificationShade');
  operate('tap');
  assert.equal(state.focus,'PhotoActivity');
  assert.equal(state.notifications.length,0);
  assert.equal(run('systemui','restricted').at(-1).state.wifi,true);
  assert.equal(run('pending','cancelled').at(-1).error,'CanceledException');
  assert.equal(run('pending').at(-1).state.screen,'detail');
  assert.equal(run('gesture','home').at(-1).state.screen,'home');
  assert.ok(run('gesture','home').some(s => s.method === 'ACTION_CANCEL'));
});

test('远程 oneway 的提交、服务死亡和超时处理', () => {
  const async = run('oneway','async'), death = run('death','dead');
  assert.equal(async.filter(s => s.method === 'onTransact()').length,2);
  assert.ok(!async.some(s => s.method === 'BR_REPLY'));
  assert.equal(run('oneway').at(-1).method,'BR_REPLY');
  assert.equal(death.find(s => s.error).state.reply.error,'DeadObjectException');
  assert.equal(death.at(-1).state.transaction.status,'已重新连接');
  assert.ok(!run('binderWait').some(s => s.error));
  assert.equal(run('binderWait','timeout').find(s => s.error).error,'Input ANR');
});
