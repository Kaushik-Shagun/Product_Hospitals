import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { inr } from '@kaushik-shagun/hms-core';
import { fitsWard, FreeWard } from './admission-api';

@Component({
  selector: 'hms-bed-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (w of shown(); track w.id) {
      <div class="ward">
        <div class="name">{{ w.name }}@if (w.gender !== 'Any') { <span class="muted"> · {{ w.gender === 'Female' ? 'women' : 'men' }} only</span> }</div>
        <div class="beds">
          @for (b of w.beds; track b.id) {
            <button type="button" class="bed" [class.on]="value() === b.id" [attr.aria-pressed]="value() === b.id" (click)="value.set(b.id)"
              [title]="b.bedType + ', ' + money(b.dailyCharge) + ' a day'">
              <strong>{{ b.code }}</strong><small>{{ b.bedType }} · {{ money(b.dailyCharge) }}</small>
            </button>
          }
        </div>
      </div>
    } @empty {
      <p class="muted">No free bed{{ gender() ? ' for this patient' : '' }}. Set a bed free on the bed board, or move a patient.</p>
    }
  `,
  styles: `
    :host { display: grid; gap: .6rem; }
    .name { font-weight: 600; margin-bottom: .4rem; }
    .beds { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: .6rem; }
    .bed { display: grid; align-content: center; gap: .15rem; min-height: 64px; padding: .5rem .8rem; border: 2px solid #d9dce3; border-radius: 12px; background: #fff; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .bed strong { font-size: 1.1rem; overflow-wrap: anywhere; }
    .bed small { font-size: .85rem; }
    .bed:hover { border-color: var(--hms-secondary); }
    .bed.on { border-color: var(--hms-primary); background: var(--hms-tint); box-shadow: 0 0 0 1px var(--hms-primary); }
    .bed:focus-visible { outline: 3px solid var(--hms-secondary); outline-offset: 2px; }
  `,
})
export class BedPicker {
  readonly wards = input.required<FreeWard[]>();
  readonly gender = input<string | null>(null);
  readonly except = input<string | null>(null);
  readonly value = model<string>('');

  protected readonly shown = computed(() => {
    const gender = this.gender();
    const except = this.except();
    return this.wards()
      .filter((w) => !gender || fitsWard(w.gender, gender))
      .map((w) => ({ ...w, beds: w.beds.filter((b) => b.id !== except) }))
      .filter((w) => w.beds.length > 0);
  });

  protected money(n: number): string {
    return inr(n);
  }
}
