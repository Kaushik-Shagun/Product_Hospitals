import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { inr, messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { BedType, BedTypeInput, fieldErrors, IpdApi } from './ipd-api';
import { Tabs } from './tabs';

@Component({
  selector: 'hms-bed-types',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Popup, Tabs],
  template: `
    <div class="page-head">
      <h1>Bed types</h1>
      <button type="button" class="btn" (click)="start(null)">Add bed type</button>
    </div>
    <hms-tabs />
    <p class="muted">Each bed has a type, and the type sets the charge per day on the patient's bill.</p>
    @if (error() && editing() === null) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (editing() !== null) {
      <hms-popup [mark]="editing() ? '✎' : '+'" [heading]="editing() ? 'Change bed type' : 'Add bed type'" about="The type sets the charge per day on the patient's bill." action="Save bed type"
                 [error]="error()" [busy]="busy()" (done)="save()" (closed)="shut()">
        <div class="form">
          <label class="field">Code
            <input name="code" [(ngModel)]="d.code" maxlength="8" placeholder="e.g. GEN" autocomplete="off" />
            @if (errs()['code']) { <small class="field-error">{{ errs()['code'] }}</small> }
          </label>
          <label class="field">Name
            <input name="name" [(ngModel)]="d.name" maxlength="100" placeholder="e.g. General ward bed" autocomplete="off" />
            @if (errs()['name']) { <small class="field-error">{{ errs()['name'] }}</small> }
          </label>
          <label class="field">Charge per day ₹
            <input name="dailyCharge" type="number" min="1" step="0.01" [(ngModel)]="d.dailyCharge" />
            @if (errs()['dailyCharge']) { <small class="field-error">{{ errs()['dailyCharge'] }}</small> }
          </label>
          <label class="field">GST
            <select name="gstRate" [(ngModel)]="d.gstRate">
              <option [ngValue]="null">Not set</option>
              @for (r of rates; track r) { <option [ngValue]="r">{{ r }}%</option> }
            </select>
            @if (errs()['gstRate']) { <small class="field-error">{{ errs()['gstRate'] }}</small> }
          </label>
          <label class="field full">Suggested deposit ₹
            <input name="suggestedDeposit" type="number" min="1" step="0.01" [(ngModel)]="d.suggestedDeposit" placeholder="optional" />
            @if (errs()['suggestedDeposit']) { <small class="field-error">{{ errs()['suggestedDeposit'] }}</small> }
          </label>
          @if (editing()) { <label class="tick full"><input type="checkbox" name="active" [(ngModel)]="d.isActive" /> In use</label> }
        </div>
      </hms-popup>
    }

    <table class="list">
      <thead><tr><th>Code</th><th>Name</th><th class="num">Per day</th><th>GST</th><th class="num">Deposit</th></tr></thead>
      <tbody>
        @for (t of items(); track t.id) {
          <tr [class.inactive]="!t.isActive" (click)="start(t)" tabindex="0" (keydown.enter)="start(t)">
            <td>{{ t.code }}</td>
            <td>{{ t.name }}@if (!t.isActive) { <span class="tag">not in use</span> }</td>
            <td class="num">{{ money(t.dailyCharge) }}</td>
            <td>{{ t.gstRate === null ? '—' : t.gstRate + '%' }}</td>
            <td class="num">{{ t.suggestedDeposit === null ? '—' : money(t.suggestedDeposit) }}</td>
          </tr>
        } @empty {
          <tr><td colspan="5" class="muted">{{ loading() ? 'Loading…' : 'No bed types yet. Add one, e.g. General, Private room, ICU.' }}</td></tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    .num { text-align: right; }
  `,
})
export class BedTypes implements OnInit {
  private readonly api = inject(IpdApi);

  protected readonly rates = [0, 5, 12, 18];
  protected readonly items = signal<BedType[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});
  protected readonly editing = signal<string | null | ''>(null);
  protected d: BedTypeInput = this.blank();

  async ngOnInit(): Promise<void> {
    try {
      this.items.set(await this.api.bedTypes(true));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected money(n: number): string {
    return inr(n);
  }

  protected start(t: BedType | null): void {
    this.d = t
      ? { code: t.code, name: t.name, dailyCharge: t.dailyCharge, gstRate: t.gstRate, suggestedDeposit: t.suggestedDeposit, isActive: t.isActive }
      : this.blank();
    this.error.set('');
    this.errs.set({});
    this.editing.set(t ? t.id : '');
  }

  protected shut(): void {
    this.error.set('');
    this.editing.set(null);
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      const id = this.editing() || undefined;
      const saved = await this.api.saveBedType({ ...this.d, code: this.d.code.trim(), name: this.d.name.trim() }, id);
      this.items.update((list) => (id ? list.map((t) => (t.id === id ? saved : t)) : [...list, saved]).sort((a, b) => a.dailyCharge - b.dailyCharge));
      this.editing.set(null);
    } catch (e) {
      const fields = fieldErrors(e);
      if (fields) {
        this.errs.set(fields);
        this.error.set(problem(fields));
      } else {
        this.error.set(messageOf(e));
      }
    } finally {
      this.busy.set(false);
    }
  }

  private blank(): BedTypeInput {
    return { code: '', name: '', dailyCharge: null, gstRate: null, suggestedDeposit: null, isActive: true };
  }
}
