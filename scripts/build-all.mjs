import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const workspace = JSON.parse(readFileSync(new URL('../angular.json', import.meta.url), 'utf8'));
const all = Object.entries(workspace.projects).filter(([, p]) => p.projectType === 'application').map(([name]) => name);
const only = process.argv.slice(2);
const apps = only.length ? all.filter((a) => only.includes(a)) : all;

const failed = [];
for (const app of apps) {
  console.log(`\n== ${app} ==`);
  const result = spawnSync(`npx ng build ${app}`, { stdio: 'inherit', shell: true });
  if (result.status !== 0) failed.push(app);
}

if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}`);
  process.exit(1);
}
console.log(`\nAll ${apps.length} apps built.`);
