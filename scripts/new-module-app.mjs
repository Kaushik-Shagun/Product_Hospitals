import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [code, folder, label, description, features = '', module = code] = process.argv.slice(2);
if (!code || !folder || !label) {
  console.error('usage: node scripts/new-module-app.mjs <code> <folder> "<Label>" "<description>" "f1|f2" [backendModule]');
  process.exit(1);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const app = join(root, folder, 'src', 'app');
const planned = features.split('|').map((f) => f.trim()).filter(Boolean);

const files = {
  'app.ts': `import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Layout } from '@kaushik-shagun/hms-ui';

@Component({
  selector: 'hms-root',
  imports: [RouterOutlet, Layout],
  template: \`<hms-layout current="${code}"><router-outlet /></hms-layout>\`,
})
export class App {}
`,
  'app.config.ts': `import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHmsPlatform } from '@kaushik-shagun/hms-core';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHmsPlatform({ app: '${code}', requiresLogin: true, portal: 'hospital' }),
  ],
};
`,
  'app.routes.ts': `import { Routes } from '@angular/router';
import { moduleGuard } from '@kaushik-shagun/hms-core';
import { PlaceholderPage } from '@kaushik-shagun/hms-ui';

export const routes: Routes = [
  {
    path: '',
    canActivate: [moduleGuard('${module}')],
    children: [
      {
        path: '',
        component: PlaceholderPage,
        data: {
          title: ${JSON.stringify(label)},
          description: ${JSON.stringify(description ?? '')},
          planned: ${JSON.stringify(planned)},
        },
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
`,
};

for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(app, name), content);
}
for (const stale of ['app.html', 'app.scss', 'app.spec.ts']) {
  const path = join(app, stale);
  if (existsSync(path)) rmSync(path);
}
console.log(`wrote module app ${code} in ${folder}`);
