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
    .name { font-weight: 600; margin-bottom: .25rem; }
    .beds { display: flex; flex-wrap: wrap; gap: .4rem; }
    .bed { display: grid; text-align: left; border: 1px solid #a7f3d0; background: #ecfdf5; border-radius: 6px; padding: .3rem .6rem; font: inherit; cursor: pointer; }
    .bed small { color: var(--hms-muted, #6b7280); font-size: .75rem; }
    .bed.on { background: var(--hms-primary, #0f766e); border-color: var(--hms-primary, #0f766e); color: #fff; }
    .bed.on small { color: #e5e7eb; }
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
