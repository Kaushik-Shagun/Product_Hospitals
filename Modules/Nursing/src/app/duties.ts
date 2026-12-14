import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Duty, fieldErrors, Nurse, NursingApi, Shift, SHIFTS, today, WardRef } from './nursing-api';

@Component({
  selector: 'hms-duties',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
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
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @for (w of wards(); track w.id) {
      <section class="card">
        <div class="top">
          <h2>{{ w.name }}</h2>
          @if (editing() === w.id) {
            <div class="act">
              <button type="button" class="btn secondary" (click)="editing.set('')">Close</button>
              <button type="button" class="btn" [disabled]="busy()" (click)="save(w)">Save</button>
            </div>
          } @else {
            <button type="button" class="btn ghost" (click)="edit(w)">Change</button>
          }
        </div>
        @if (editing() === w.id) {
          <div class="nurses">
            @for (n of nurses(); track n.id) {
              <label class="check" [class.away]="elsewhere(n, w)">
                <input type="checkbox" [checked]="picked().has(n.id)" (change)="toggle(n.id)" [disabled]="!!elsewhere(n, w)" />
                {{ n.name }}@if (elsewhere(n, w); as other) { <small class="muted"> (on {{ other }})</small> }
              </label>
            } @empty {
              <p class="muted">No user has a nursing role in this department yet.</p>
            }
          </div>
          @if (errs()['nurseIds']) { <small class="why">{{ errs()['nurseIds'] }}</small> }
        } @else {
          <p>{{ onWard(w.id) || 'No nurse on duty set.' }}</p>
        }
      </section>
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
    .act { display: flex; gap: .5rem; }
    .nurses { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: .3rem; margin-top: .5rem; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .check input { width: auto; }
    .away { color: var(--hms-muted, #6b7280); }
    .why { color: #b91c1c; }
    p { margin: .4rem 0 0; }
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
  protected readonly editing = signal('');
  protected readonly picked = signal(new Set<string>());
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
    this.editing.set('');
    await this.load();
  }

  protected onWard(wardId: string): string {
    return this.inShift().filter((d) => d.wardId === wardId).map((d) => d.nurseName).join(', ');
  }

  protected elsewhere(n: Nurse, w: WardRef): string | null {
    return this.inShift().find((d) => d.nurseId === n.id && d.wardId !== w.id)?.wardName ?? null;
  }

  protected edit(w: WardRef): void {
    this.errs.set({});
    this.picked.set(new Set(this.inShift().filter((d) => d.wardId === w.id).map((d) => d.nurseId)));
    this.editing.set(w.id);
  }

  protected toggle(id: string): void {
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
      this.editing.set('');
      await this.load();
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

  private async load(): Promise<void> {
    this.duties.set(await this.api.duties(this.date()));
  }
}
