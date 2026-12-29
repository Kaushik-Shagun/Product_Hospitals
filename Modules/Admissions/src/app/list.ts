import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterOutlet } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { AdmissionApi, AdmissionRow, AdmissionStatus, whenText } from './admission-api';

@Component({
  selector: 'hms-admission-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, RouterOutlet],
  template: `
    <div class="page-head">
      <h1>In-patients</h1>
      @if (canAdmit) { <a class="btn" routerLink="/new">Admit a patient</a> }
    </div>
    <form class="filters" (ngSubmit)="load()">
      <div class="pills" role="group" aria-label="Show">
        @for (s of statuses; track s.value) {
          <button type="button" class="pill" [class.on]="status() === s.value" (click)="show(s.value)">{{ s.label }}</button>
        }
      </div>
      <input name="q" [(ngModel)]="q" placeholder="Name, UHID, phone, bed or admission number" aria-label="Find an admission" />
      <button class="btn secondary">Find</button>
    </form>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    <table class="list">
      <thead><tr><th>Admission</th><th>Patient</th><th>Bed</th><th>Doctor</th><th>Admitted</th><th class="num">Days</th></tr></thead>
      <tbody>
        @for (a of items(); track a.id) {
          <tr [routerLink]="['/', a.id]" tabindex="0" class="go">
            <td>{{ a.number }}</td>
            <td><strong>{{ a.patientName }}</strong><br /><small class="muted">{{ a.patientUhid }} · {{ a.patientGender }}@if (a.patientAge !== null) {, {{ a.patientAge }} y}</small></td>
            <td>{{ a.bedCode }}<br /><small class="muted">{{ a.wardName }}</small></td>
            <td>{{ a.treatingDoctorName }}</td>
            <td>{{ when(a.admittedAt) }}</td>
            <td class="num">{{ a.status === 'Cancelled' ? '—' : a.days }}</td>
          </tr>
        } @empty {
          <tr><td colspan="6" class="muted">{{ loading() ? 'Loading…' : status() === 'Admitted' ? 'No patient is admitted.' : 'Nothing found.' }}</td></tr>
        }
      </tbody>
    </table>
    <router-outlet />
  `,
  styles: `
    .filters { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; margin-bottom: 1rem; }
    .filters input { flex: 1 1 260px; }
    .pills { display: flex; gap: .3rem; }
    .pill { border: 1px solid var(--hms-border, #e5e7eb); background: #fff; border-radius: 999px; padding: .25rem .8rem; font: inherit; cursor: pointer; }
    .pill.on { background: var(--hms-primary, #0f766e); border-color: var(--hms-primary, #0f766e); color: #fff; }
    .go { cursor: pointer; }
    .num { text-align: right; }
  `,
})
export class AdmissionList implements OnInit {
  private readonly api = inject(AdmissionApi);

  protected readonly canAdmit = this.api.canAdmit();
  protected readonly statuses: { value: AdmissionStatus; label: string }[] = [
    { value: 'Admitted', label: 'In the hospital' },
    { value: 'Cancelled', label: 'Cancelled' },
  ];
  protected readonly status = signal<AdmissionStatus>('Admitted');
  protected readonly items = signal<AdmissionRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected q = '';

  ngOnInit(): void {
    void this.load();
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected show(s: AdmissionStatus): void {
    this.status.set(s);
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.api.list({ status: this.status(), q: this.q.trim() }));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }
}
