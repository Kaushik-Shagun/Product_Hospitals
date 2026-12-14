import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'hms-no-access',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <h1>Module not available</h1>
    <p>Your organisation has not subscribed to this module, or your role does not include it.</p>
    <p>To add it, please contact us. Only our team can enable modules for your organisation.</p>
    <a routerLink="/">Back to home</a>
  `,
})
export class NoAccess {}
