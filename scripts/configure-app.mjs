import { readFileSync, writeFileSync } from 'node:fs';

const [project, port, baseHref] = process.argv.slice(2);
if (!project || !port || !baseHref) {
  console.error('usage: node scripts/configure-app.mjs <project> <devPort> <productionBaseHref>');
  process.exit(1);
}

const file = new URL('../angular.json', import.meta.url);
const workspace = JSON.parse(readFileSync(file, 'utf8'));
const app = workspace.projects[project];
if (!app || app.projectType !== 'application') {
  console.error(`No application named ${project}`);
  process.exit(1);
}

const build = app.architect.build;

const brandAsset = { glob: '*', input: 'node_modules/@kaushik-shagun/hms-ui/brand', output: 'brand' };
build.options.assets = (build.options.assets ?? []).filter((a) => !(typeof a === 'object' && (a.input === '../config' || a.input === 'node_modules/@kaushik-shagun/hms-ui/brand')));
build.options.assets.push(brandAsset);

const base = 'node_modules/@kaushik-shagun/hms-ui/styles/base.scss';
build.options.styles = [base, ...(build.options.styles ?? []).filter((s) => s !== base)];

build.configurations.production.baseHref = baseHref;

app.architect.serve.options = { ...(app.architect.serve.options ?? {}), port: Number(port), proxyConfig: 'proxy.conf.json' };

writeFileSync(file, JSON.stringify(workspace, null, 2) + '\n');
console.log(`configured ${project}: dev port ${port}, production base href ${baseHref}`);
