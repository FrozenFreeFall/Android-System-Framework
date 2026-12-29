const { run, scenarios } = require('./catalog.js');

function help() {
  const choices = Object.entries(scenarios).map(([id, item]) =>
    `  ${id.padEnd(14)} ${item.title}　normal（${item.normal}）` +
    (item.variant ? ` / ${item.variant}（${item.alternate}）` : ''));
  return [
    'Android Framework 实验室',
    '用法　node Lab/cli.cjs [场景] [条件] [--json]',
    '默认运行 launch normal。--json 输出完整的步骤和状态快照。',
    '使用 --help 或 -h 查看帮助。',
    '', ...choices
  ].join('\n');
}

function main(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    console.log(help());
    return;
  }
  const json = args.includes('--json');
  const params = args.filter(arg => arg !== '--json');
  const [id = 'launch', variant = 'normal'] = params;
  if (params.length > 2 || args.length - params.length > 1 ||
      !Object.hasOwn(scenarios, id) || !['normal', scenarios[id].variant].includes(variant)) {
    console.error('场景、条件或选项无效。\n' + help());
    process.exitCode = 1;
    return;
  }

  const steps = run(id, variant);
  if (json) {
    console.log(JSON.stringify(steps, null, 2));
    return;
  }
  const scenario = scenarios[id];
  console.log(`${scenario.title} · ${variant === 'normal' ? scenario.normal : scenario.alternate}　（模拟时间）\n`);
  for (const [i, step] of steps.entries()) {
    const number = String(i + 1).padStart(2, '0');
    const route = step.from === step.to ? step.from : `${step.from} → ${step.to}`;
    console.log(`${number}  T+${step.time} ms　${step.title}　${route}　${step.method}`);
    console.log(`    ${step.detail}${step.error ? '　[' + step.error + ']' : ''}\n`);
  }
}

main(process.argv.slice(2));
