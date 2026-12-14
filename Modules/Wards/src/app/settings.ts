import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { IpdApi, Settings as SettingsData } from './ipd-api';
import { Tabs } from './tabs';

@Component({
  selector: 'hms-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Tabs],
  template: `
    <div class="page-head"><h1>Settings</h1></div>
    <hms-tabs />
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }
    @if (saved()) { <p class="alert ok" role="status">Saved.</p> }

    @if (d) {
      <form class="card form" (ngSubmit)="save()">
        <fieldset>
          <legend>Count bed days</legend>
          <label class="check"><input type="radio" name="rule" value="CalendarDay" [(ngModel)]="d.bedDayRule" />
            <span><b>By calendar day</b><br /><small class="muted">Each date from admission counts once; the discharge day is not charged unless the stay was the same day.</small></span>
          </label>
          <label class="check"><input type="radio" name="rule" value="Per24Hours" [(ngModel)]="d.bedDayRule" />
            <span><b>Every 24 hours from admission</b><br /><small class="muted">A stay of 25 hours is two bed days.</small></span>
          </label>
        </fieldset>
        <label class="check"><input type="checkbox" name="deposits" [(ngModel)]="d.depositsOn" />
          <span><b>Ask for a deposit at admission</b><br /><small class="muted">The suggested amount comes from the bed type.</small></span>
        </label>
        <label class="field visit">Charge for one doctor visit (₹)
          <input type="number" name="visit" min="0" step="0.01" [(ngModel)]="d.visitCharge" placeholder="Not charged" />
          <small class="muted">Each doctor who writes a round note is charged once a day on the in-patient bill. Leave empty to not charge visits.</small>
        </label>
        <fieldset>
          <legend>Letterhead for discharge summaries</legend>
          <label class="field">Hospital name <input name="hn" [(ngModel)]="d.hospitalName" maxlength="200" /></label>
          <label class="field">Address <input name="ad" [(ngModel)]="d.address" maxlength="300" /></label>
          <div class="pair">
            <label class="field">Phone <input name="ph" [(ngModel)]="d.phone" maxlength="60" /></label>
            <label class="field">Email <input name="em" type="email" [(ngModel)]="d.email" maxlength="200" /></label>
          </div>
          <label class="field">Footer <input name="ft" [(ngModel)]="d.footer" maxlength="300" placeholder="e.g. In an emergency call 108 or come to Casualty" /></label>
        </fieldset>
        <div class="act"><button class="btn" [disabled]="busy()">Save settings</button></div>
      </form>
    } @else if (loading()) {
      <p class="muted">Loading…</p>
    }
  `,
  styles: `
    .form { display: grid; gap: .9rem; max-width: 40rem; }
    fieldset { display: grid; gap: .6rem; border: 1px solid var(--hms-border, #e5e7eb); border-radius: 6px; padding: .6rem .8rem; }
    .check { display: flex; gap: .5rem; align-items: start; }
    .check input { width: auto; margin-top: .25rem; }
    .act { display: flex; justify-content: flex-end; }
    .visit { display: grid; gap: .25rem; max-width: 22rem; }
    .pair { display: flex; gap: .75rem; flex-wrap: wrap; }
    .pair .field { flex: 1 1 12rem; }
  `,
})
export class Settings implements OnInit {
  private readonly api = inject(IpdApi);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);
  protected d: SettingsData | null = null;

  async ngOnInit(): Promise<void> {
    try {
      this.d = await this.api.settings();
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (!this.d) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.saved.set(false);
    try {
      this.d = await this.api.saveSettings(this.d);
      this.saved.set(true);
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }
}
