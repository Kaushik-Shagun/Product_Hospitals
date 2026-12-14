import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { messageOf } from '@kaushik-shagun/hms-core';
import { Inpatient, RoundApi, whenText } from './round-api';

@Component({
  selector: 'hms-round-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-head"><h1>Ward round</h1></div>
    <form class="filters" (ngSubmit)="load()">
      <div class="pills" role="group" aria-label="Show">
        <button type="button" class="pill" [class.on]="mine()" (click)="show(true)">My patients</button>
        <button type="button" class="pill" [class.on]="!mine()" (click)="show(false)">All in-patients</button>
      </div>
      <input name="q" [(ngModel)]="q" placeholder="Name, UHID, bed or admission number" aria-label="Find a patient" />
      <button class="btn secondary">Find</button>
    </form>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    <table class="list">
      <thead><tr><th>Bed</th><th>Patient</th><th>Doctor</th><th>Admitted</th><th class="num">Day</th></tr></thead>
      <tbody>
        @for (p of items(); track p.id) {
          <tr [routerLink]="['/', p.id]" tabindex="0" class="go">
            <td><strong>{{ p.bedCode }}</strong><br /><small class="muted">{{ p.wardName }}</small></td>
            <td><strong>{{ p.patientName }}</strong><br /><small class="muted">{{ p.patientUhid }} · {{ p.patientGender }}@if (p.patientAge !== null) {, {{ p.patientAge }} y} · {{ p.number }}</small></td>
            <td>{{ p.treatingDoctorName }}</td>
            <td>{{ when(p.admittedAt) }}</td>
            <td class="num">{{ p.days }}</td>
          </tr>
        } @empty {
          <tr><td colspan="5" class="muted">{{ loading() ? 'Loading…' : mine() ? 'No in-patient is under your care.' : 'No patient is admitted.' }}</td></tr>
        }
      </tbody>
    </table>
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
export class RoundList implements OnInit {
  private readonly api = inject(RoundApi);

  protected readonly mine = signal(this.api.isDoctor());
  protected readonly items = signal<Inpatient[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected q = '';

  ngOnInit(): void {
    void this.load();
  }

  protected when(iso: string): string {
    return whenText(iso);
  }

  protected show(mine: boolean): void {
    this.mine.set(mine);
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const list = await this.api.patients(this.mine(), this.q.trim());
      this.items.set([...list].sort((a, b) => a.bedCode.localeCompare(b.bedCode, 'en', { numeric: true })));
    } catch (e) {
      this.error.set(messageOf(e));
    } finally {
      this.loading.set(false);
    }
  }
}
