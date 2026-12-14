import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { MedicineSlot } from './medicine-slot';
import { NursingApi, PatientRound, today } from './nursing-api';
import { WardChoice, WardSelect } from './ward-choice';

@Component({
  selector: 'hms-medicine-round',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, WardSelect, MedicineSlot],
  template: `
    <div class="page-head">
      <h1>Medicine round</h1>
      <a routerLink="/" class="muted">← Nurse's station</a>
    </div>
    <div class="bar">
      <hms-ward-select (changedChange)="load()" />
      <input type="date" [ngModel]="day()" (ngModelChange)="setDay($event)" name="day" aria-label="Date" />
      <label class="check"><input type="checkbox" [ngModel]="openOnly()" (ngModelChange)="openOnly.set($event)" name="open" /> Only doses still to give</label>
    </div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @for (p of shown(); track p.admissionId) {
      <section class="card">
        <h2><a [routerLink]="['/', p.admissionId]">{{ p.bedCode }} · {{ p.patientName }}</a> <small class="muted">{{ p.patientUhid }}</small></h2>
        @for (s of p.slots; track $index) {
          <hms-medicine-slot [slot]="s" [canChart]="canChart && isToday()" (charted)="load()" />
        }
      </section>
    } @empty {
      <p class="muted">{{ loading() ? 'Loading…' : 'No medicines to give in this ward for this day.' }}</p>
    }
  `,
  styles: `
    .bar { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; margin-bottom: 1rem; }
    .bar input[type=date] { width: auto; }
    .check { display: flex; gap: .4rem; align-items: center; }
    .check input { width: auto; }
    .card { margin-bottom: .75rem; }
    h2 { font-size: 1rem; margin: 0 0 .25rem; }
    h2 a { color: inherit; }
  `,
})
export class MedicineRound {
  private readonly api = inject(NursingApi);
  private readonly choice = inject(WardChoice);

  protected readonly canChart = this.api.isNurse();
  protected readonly day = signal(today());
  protected readonly isToday = computed(() => this.day() === today());
  protected readonly openOnly = signal(true);
  protected readonly rounds = signal<PatientRound[]>([]);
  protected readonly shown = computed(() =>
    this.rounds()
      .map((p) => ({ ...p, slots: this.openOnly() ? p.slots.filter((s) => s.state === 'Due' || s.state === 'Overdue' || s.state === 'AsNeeded') : p.slots }))
      .filter((p) => p.slots.length > 0),
  );
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected async setDay(d: string): Promise<void> {
    this.day.set(d || today());
    await this.load();
  }

  protected async load(): Promise<void> {
    const ward = this.choice.wardId();
    if (!ward) {
      this.loading.set(false);
      return;
    }
    this.error.set('');
    try {
      this.rounds.set(await this.api.round(ward, this.day()));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }
}
