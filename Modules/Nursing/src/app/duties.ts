import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Popup } from '../../../../Shared/popup';
import { problem } from '../../../../Shared/problem';
import { Duty, fieldErrors, Nurse, NursingApi, Shift, SHIFTS, today, WardRef } from './nursing-api';

@Component({
  selector: 'hms-duties',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Popup],
  template: `
    <div class="page-head">
      <h1>Duty list</h1>
      <a routerLink="/" class="muted">← Nurse's station</a>
    </div>
    <div class="bar">
      <input type="date" [ngModel]="date()" (ngModelChange)="setDate($event)" name="date" aria-label="Date" />
      <div class="pills" role="group" aria-label="Shift">
        @for (s of shifts; track s.value) {
          <button type="button" class="pill" [class.on]="shift() === s.value" (click)="shift.set(s.value)">{{ s.label }}</button>
        }
      </div>
    </div>
    @if (error() && !editing()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @for (w of wards(); track w.id) {
      <section class="card">
        <div class="top">
          <h2>{{ w.name }}</h2>
          <button type="button" class="btn ghost" (click)="edit(w)">Change</button>
        </div>
        <p>{{ onWard(w.id) || 'No nurse on duty set.' }}</p>
      </section>
    }

    @if (editing(); as w) {
      <hms-popup size="wide" mark="✎" [heading]="'Nurses on ' + w.name" [about]="dayText() + ' · ' + shiftText()" action="Save duty list" [changed]="touched"
                 [error]="error()" [busy]="busy()" (done)="save(w)" (closed)="shut()">
        <div class="nurses">
          @for (n of nurses(); track n.id) {
            <label class="tick" [class.on]="picked().has(n.id)" [class.away]="elsewhere(n, w)">
              <input type="checkbox" [checked]="picked().has(n.id)" (change)="toggle(n.id)" [disabled]="!!elsewhere(n, w)" />
              <span>{{ n.name }}@if (elsewhere(n, w); as other) {<br /><small>on {{ other }}</small>}</span>
            </label>
          } @empty {
            <p class="muted">No user has a nursing role in this unit yet.</p>
          }
        </div>
        @if (errs()['nurseIds']) { <small class="field-error">{{ errs()['nurseIds'] }}</small> }
      </hms-popup>
    }
  `,
  styles: `
    .bar { display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; margin-bottom: 1rem; }
    .bar input { width: auto; }
    .pills { display: flex; gap: .3rem; flex-wrap: wrap; }
    .pill { border: 1px solid var(--hms-border, #e5e7eb); background: #fff; border-radius: 999px; padding: .25rem .8rem; font: inherit; cursor: pointer; }
    .pill.on { background: var(--hms-primary, #0f766e); border-color: var(--hms-primary, #0f766e); color: #fff; }
    .card { margin-bottom: .75rem; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    h2 { font-size: 1rem; margin: 0; }
    .nurses { display: grid; grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr)); gap: .5rem; }
    .nurses .tick { padding: .3rem .9rem; border: 2px solid var(--hms-border); border-radius: 12px; }
    .nurses .tick.on { border-color: var(--hms-primary); background: var(--hms-tint); }
    .away { color: var(--hms-muted, #6b7280); }
    .card p { margin: .4rem 0 0; }
  `,
})
export class DutiesPage implements OnInit {
  private readonly api = inject(NursingApi);

  protected readonly shifts = SHIFTS;
  protected readonly date = signal(today());
  protected readonly shift = signal<Shift>('Morning');
  protected readonly wards = signal<WardRef[]>([]);
  protected readonly nurses = signal<Nurse[]>([]);
  protected readonly duties = signal<Duty[]>([]);
  protected readonly inShift = computed(() => this.duties().filter((d) => d.shift === this.shift()));
  protected readonly editing = signal<WardRef | null>(null);
  protected readonly picked = signal(new Set<string>());
  protected touched = false;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly errs = signal<Record<string, string>>({});

  async ngOnInit(): Promise<void> {
    try {
      const [wards, nurses, now] = await Promise.all([this.api.wards(), this.api.nurses(), this.api.dutyNow()]);
      this.wards.set(wards);
      this.nurses.set(nurses);
      this.shift.set(now.shift);
      await this.load();
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected async setDate(d: string): Promise<void> {
    this.date.set(d || today());
    this.error.set('');
    try {
      await this.load();
    } catch (e) {
      this.error.set(messageOf(e));
    }
  }

  protected onWard(wardId: string): string {
    return this.inShift().filter((d) => d.wardId === wardId).map((d) => d.nurseName).join(', ');
  }

  protected elsewhere(n: Nurse, w: WardRef): string | null {
    return this.inShift().find((d) => d.nurseId === n.id && d.wardId !== w.id)?.wardName ?? null;
  }

  protected dayText(): string {
    return new Date(`${this.date()}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  protected shiftText(): string {
    return SHIFTS.find((s) => s.value === this.shift())?.label ?? this.shift();
  }

  protected shut(): void {
    this.error.set('');
    this.editing.set(null);
  }

  protected edit(w: WardRef): void {
    this.touched = false;
    this.error.set('');
    this.errs.set({});
    this.picked.set(new Set(this.inShift().filter((d) => d.wardId === w.id).map((d) => d.nurseId)));
    this.editing.set(w);
  }

  protected toggle(id: string): void {
    this.touched = true;
    const next = new Set(this.picked());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.picked.set(next);
  }

  protected async save(w: WardRef): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.errs.set({});
    try {
      await this.api.setDuties(this.date(), this.shift(), w.id, [...this.picked()]);
      this.editing.set(null);
      await this.load();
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

  private async load(): Promise<void> {
    this.duties.set(await this.api.duties(this.date()));
  }
}
