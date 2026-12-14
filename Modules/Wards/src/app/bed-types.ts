import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { inr, messageOf } from '@kaushik-shagun/hms-core';
import { BedType, BedTypeInput, fieldErrors, IpdApi } from './ipd-api';
import { Tabs } from './tabs';

@Component({
  selector: 'hms-bed-types',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Tabs],
  template: `
    <div class="page-head">
      <h1>Bed types</h1>
      @if (editing() === null) { <button type="button" class="btn" (click)="start(null)">Add bed type</button> }
    </div>
    <hms-tabs />
    <p class="muted">Each bed has a type, and the type sets the charge per day on the patient's bill.</p>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (editing() !== null) {
      <form class="card form" (ngSubmit)="save()">
        <div class="row">
          <label class="field">Code
            <input name="code" [(ngModel)]="d.code" maxlength="8" placeholder="e.g. GEN" autofocus />
            @if (errs()['code']) { <small>{{ errs()['code'] }}</small> }
          </label>
          <label class="field grow">Name
            <input name="name" [(ngModel)]="d.name" maxlength="100" placeholder="e.g. General ward bed" />
            @if (errs()['name']) { <small>{{ errs()['name'] }}</small> }
          </label>
        </div>
        <div class="row">
          <label class="field">Charge per day (₹)
            <input name="dailyCharge" type="number" min="1" step="0.01" [(ngModel)]="d.dailyCharge" />
            @if (errs()['dailyCharge']) { <small>{{ errs()['dailyCharge'] }}</small> }
          </label>
          <label class="field">GST
            <select name="gstRate" [(ngModel)]="d.gstRate">
              <option [ngValue]="null">Not set</option>
              @for (r of rates; track r) { <option [ngValue]="r">{{ r }}%</option> }
            </select>
            @if (errs()['gstRate']) { <small>{{ errs()['gstRate'] }}</small> }
          </label>
          <label class="field">Suggested deposit (₹)
            <input name="suggestedDeposit" type="number" min="1" step="0.01" [(ngModel)]="d.suggestedDeposit" placeholder="optional" />
            @if (errs()['suggestedDeposit']) { <small>{{ errs()['suggestedDeposit'] }}</small> }
          </label>
        </div>
        @if (editing()) { <label class="check"><input type="checkbox" name="active" [(ngModel)]="d.isActive" /> In use</label> }
        <div class="act">
          <button type="button" class="btn secondary" (click)="editing.set(null)">Close</button>
          <button class="btn" [disabled]="busy()">Save bed type</button>
        </div>
      </form>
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
    .form { display: grid; gap: .6rem; max-width: 48rem; margin-bottom: 1rem; }
    .row { display: flex; gap: .75rem; flex-wrap: wrap; }
    .row .field { flex: 1 1 10rem; }
    .row .grow { flex: 3 1 16rem; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .check input { width: auto; }
    .act { display: flex; gap: .5rem; justify-content: flex-end; }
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
    this.errs.set({});
    this.editing.set(t ? t.id : '');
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
