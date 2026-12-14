import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Dose, fieldErrors, NursingApi, Outcome, Slot, timeText } from './nursing-api';

@Component({
  selector: 'hms-medicine-slot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    @let s = slot();
    <div class="slot" [class]="s.state.toLowerCase()">
      <div class="when">{{ s.dueAt ? time(s.dueAt) : s.record ? time(s.record.at) : 'SOS' }}</div>
      <div class="what">
        <strong>{{ s.medicine }}</strong> {{ s.dose ?? '' }} <span class="muted">{{ s.route ?? '' }}</span>
        @if (s.note) { <br /><small class="muted">{{ s.note }}</small> }
        @if (s.record; as r) {
          <br /><small>{{ label(r.outcome) }} {{ time(r.at) }} by {{ r.byName }}@if (r.reason) { · {{ r.reason }}}</small>
        }
      </div>
      <div class="act">
        @if (s.record) {
          <span class="tag">{{ label(s.record.outcome) }}</span>
          @if (s.record.canStrike && canChart()) { <button type="button" class="link" (click)="strikeAsked.emit(s.record.id)">Strike out</button> }
        } @else if (canChart()) {
          @if (asking()) {
            <input [(ngModel)]="reason" name="reason" maxlength="200" [placeholder]="asking() === 'Held' ? 'Why held, e.g. BP 90/60' : 'What the patient said'"
              [attr.aria-label]="'Reason the dose was ' + asking()!.toLowerCase()" />
            <button type="button" class="btn" [disabled]="busy()" (click)="chart(asking()!)">Save</button>
            <button type="button" class="btn ghost" (click)="asking.set(null)">Back</button>
          } @else {
            <button type="button" class="btn" [disabled]="busy()" (click)="chart('Given')">{{ s.state === 'AsNeeded' ? 'Give now' : 'Given' }}</button>
            @if (s.state !== 'AsNeeded') {
              <button type="button" class="btn secondary" (click)="asking.set('Held')">Held</button>
              <button type="button" class="btn secondary" (click)="asking.set('Refused')">Refused</button>
            }
          }
        } @else {
          <span class="tag" [class.late]="s.state === 'Overdue'">{{ stateLabel(s.state) }}</span>
        }
      </div>
    </div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    .slot { display: grid; grid-template-columns: 4.5rem 1fr auto; gap: .75rem; align-items: center; padding: .5rem; border-bottom: 1px solid var(--hms-border, #e5e7eb); }
    .slot.overdue { background: #fef2f2; }
    .slot.due { background: #fffbeb; }
    .slot.given, .slot.held, .slot.refused { color: var(--hms-muted, #6b7280); }
    .when { font-weight: 600; }
    .act { display: flex; gap: .4rem; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
    .act input { width: 14rem; }
    .tag.late { background: #fee2e2; color: #991b1b; }
    .link { background: none; border: 0; color: var(--hms-primary, #0f766e); cursor: pointer; font: inherit; padding: 0 .3rem; }
  `,
})
export class MedicineSlot {
  private readonly api = inject(NursingApi);

  readonly slot = input.required<Slot>();
  readonly canChart = input(false);
  readonly charted = output<Dose>();
  readonly strikeAsked = output<string>();

  protected readonly asking = signal<Outcome | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected reason = '';

  protected time(iso: string): string {
    return timeText(iso);
  }

  protected label(o: Outcome): string {
    return o === 'Given' ? 'Given' : o === 'Held' ? 'Held' : 'Refused';
  }

  protected stateLabel(state: Slot['state']): string {
    return state === 'AsNeeded' ? 'When needed' : state === 'Later' ? 'Later' : state === 'Due' ? 'Due now' : state;
  }

  protected async chart(outcome: Outcome): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const dose = await this.api.chartDose(this.slot().admissionId, this.slot(), outcome, outcome === 'Given' ? null : this.reason.trim() || null);
      this.asking.set(null);
      this.reason = '';
      this.charted.emit(dose);
    } catch (e) {
      const fields = fieldErrors(e);
      this.error.set(fields ? Object.values(fields)[0] : messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }
}
