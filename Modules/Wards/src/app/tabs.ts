import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IpdApi } from './ipd-api';

@Component({
  selector: 'hms-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="tabs" aria-label="Wards">
      <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Bed board</a>
      @if (setUp) {
        <a routerLink="/wards" routerLinkActive="on">Wards and rooms</a>
        <a routerLink="/beds" routerLinkActive="on">Beds</a>
        <a routerLink="/bed-types" routerLinkActive="on">Bed types</a>
        <a routerLink="/settings" routerLinkActive="on">Settings</a>
      }
    </nav>
  `,
  styles: `
    .tabs { display: flex; gap: .25rem; border-bottom: 1px solid var(--hms-border, #e5e7eb); margin-bottom: 1rem; flex-wrap: wrap; }
    .tabs a { padding: .5rem .9rem; text-decoration: none; color: inherit; border-bottom: 2px solid transparent; margin-bottom: -1px; }
    .tabs a.on { border-bottom-color: var(--hms-primary); color: var(--hms-primary-text); font-weight: 600; }
  `,
})
export class Tabs {
  protected readonly setUp = inject(IpdApi).canSetUp();
}
