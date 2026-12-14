import { ChangeDetectionStrategy, Component, inject, OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { NursingApi, shiftLabel, Station, timeText } from './nursing-api';
import { WardChoice, WardSelect } from './ward-choice';

@Component({
  selector: 'hms-station',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, WardSelect],
  template: `
    <div class="page-head">
      <h1>Nurse's station</h1>
      <div class="links">
        <a class="btn secondary" routerLink="/round">Medicine round</a>
        <a class="btn secondary" routerLink="/handover">Handover</a>
        @if (incharge) { <a class="btn secondary" routerLink="/duties">Duty list</a> }
      </div>
    </div>
    <div class="bar">
      <hms-ward-select (changedChange)="load()" />
      @if (station(); as s) { <span class="muted">{{ shift(s) }}</span> }
    </div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    <div class="grid">
      @for (p of station()?.patients ?? []; track p.admissionId) {
        <a class="card bed" [routerLink]="['/', p.admissionId]" [class.alarm]="p.lastVitals?.flags?.length || p.dosesOverdue">
          <div class="top"><strong class="code">{{ p.bedCode }}</strong><span class="muted">Day {{ p.days }}</span></div>
          <div class="name">{{ p.patientName }}</div>
          <div class="muted small">{{ p.patientGender }}@if (p.patientAge !== null) {, {{ p.patientAge }} y} · {{ p.treatingDoctorName }}</div>
          <div class="small">
            @if (p.lastVitals; as v) {
              Vitals {{ time(v.at) }}@for (f of v.flags; track f) { <span class="flag">{{ f }}</span> }
            } @else {
              <span class="warn">No vitals yet</span>
            }
          </div>
          <div class="small">
            @if (p.dosesOverdue) { <span class="flag">{{ p.dosesOverdue }} dose{{ p.dosesOverdue > 1 ? 's' : '' }} overdue</span> }
            @if (p.dosesDue) { <span class="due">{{ p.dosesDue }} due now</span> }
            @if (p.intake || p.output) { <span class="muted">In {{ p.intake }} / out {{ p.output }} ml</span> }
          </div>
        </a>
      } @empty {
        <p class="muted">{{ loading() ? 'Loading…' : 'No patient in this ward.' }}</p>
      }
    </div>
  `,
  styles: `
    .links { display: flex; gap: .5rem; flex-wrap: wrap; }
    .bar { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; margin-bottom: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: .75rem; }
    .bed { display: grid; gap: .25rem; color: inherit; text-decoration: none; border-left: 4px solid var(--hms-primary, #0f766e); }
    .bed.alarm { border-left-color: #dc2626; }
    .top { display: flex; justify-content: space-between; }
    .code { font-size: 1.1rem; }
    .name { font-weight: 600; }
    .small { font-size: .85rem; display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; }
    .flag { padding: 0 .4rem; border-radius: 999px; background: #fee2e2; color: #991b1b; font-size: .75rem; }
    .due { padding: 0 .4rem; border-radius: 999px; background: #fef3c7; color: #92400e; font-size: .75rem; }
    .warn { color: #92400e; }
  `,
})
export class StationPage implements OnDestroy {
  private readonly api = inject(NursingApi);
  private readonly choice = inject(WardChoice);
  private readonly timer = setInterval(() => void this.load(), 60_000);

  protected readonly incharge = this.api.isIncharge();
  protected readonly station = signal<Station | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  protected time(iso: string): string {
    return timeText(iso);
  }

  protected shift(s: Station): string {
    return shiftLabel(s.shift);
  }

  protected async load(): Promise<void> {
    const ward = this.choice.wardId();
    if (!ward) {
      this.loading.set(false);
      return;
    }
    this.error.set('');
    try {
      this.station.set(await this.api.station(ward));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }
}
