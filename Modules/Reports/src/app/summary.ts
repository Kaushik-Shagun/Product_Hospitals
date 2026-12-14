import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { messageOf } from '@kaushik-shagun/hms-core';
import { csvText, days, HospitalSummary as Summary, isoDate, NamedCount, percent, ReportsApi } from './reports-api';

@Component({
  selector: 'hms-hospital-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-head">
      <h1>Hospital reports</h1>
    </div>

    <div class="card period">
      <div class="quick">
        <button type="button" class="btn secondary" (click)="pick(0)">Today</button>
        <button type="button" class="btn secondary" (click)="pick(6)">Last 7 days</button>
        <button type="button" class="btn secondary" (click)="pick(29)">Last 30 days</button>
        <button type="button" class="btn secondary" (click)="month()">This month</button>
      </div>
      <label>From <input type="date" name="from" [(ngModel)]="from" /></label>
      <label>To <input type="date" name="to" [(ngModel)]="to" /></label>
      <button type="button" class="btn" [disabled]="busy() || !from || !to" (click)="load()">Show</button>
    </div>
    @if (error()) { <p class="alert error" role="alert">{{ error() }}</p> }

    @if (summary(); as s) {
      <section class="card">
        <div class="head">
          <h2>In-patients</h2>
          <button type="button" class="link" (click)="csv(s)">Download CSV</button>
        </div>
        <div class="tiles">
          <div><b>{{ s.admissions }}</b><span>Admissions</span>@if (s.cancelled) { <small>{{ s.cancelled }} cancelled</small> }</div>
          <div><b>{{ s.discharges }}</b><span>Discharges</span></div>
          <div><b>{{ days(s.averageStay) }}</b><span>Average stay of those discharged</span></div>
          <div><b>{{ percent(s.occupancy) }}</b><span>Bed occupancy</span><small class="plain">{{ s.beds }} beds in use</small></div>
          <div><b>{{ s.patientsNow }}</b><span>In hospital now</span></div>
        </div>

        <h3>How patients left</h3>
        <div class="tiles small">
          <div><b>{{ s.onAdvice }}</b><span>On advice</span></div>
          <div><b>{{ s.onRequest }}</b><span>On request</span></div>
          <div><b>{{ s.referred }}</b><span>Referred</span></div>
          <div><b>{{ s.deaths }}</b><span>Deaths</span></div>
        </div>

        <div class="cols">
          <div>
            <h3>By ward</h3>
            <table class="list">
              <thead><tr><th>Ward</th><th class="num">Beds</th><th class="num">Admitted</th><th class="num">Discharged</th><th class="num">Occupancy</th></tr></thead>
              <tbody>
                @for (w of s.byWard; track w.name) {
                  <tr class="static"><td>{{ w.name }}</td><td class="num">{{ w.beds }}</td><td class="num">{{ w.admissions }}</td>
                    <td class="num">{{ w.discharges }}</td><td class="num">{{ percent(w.occupancy) }}</td></tr>
                } @empty { <tr class="static"><td colspan="5" class="muted">No wards.</td></tr> }
              </tbody>
            </table>
          </div>
          <div>
            <h3>By treating doctor</h3>
            <table class="list">
              <thead><tr><th>Doctor</th><th class="num">Admitted</th><th class="num">Discharged</th><th class="num">Average stay</th></tr></thead>
              <tbody>
                @for (d of s.byDoctor; track d.name) {
                  <tr class="static"><td>{{ d.name }}</td><td class="num">{{ d.admissions }}</td><td class="num">{{ d.discharges }}</td>
                    <td class="num">{{ days(d.averageStay) }}</td></tr>
                } @empty { <tr class="static"><td colspan="4" class="muted">No admissions or discharges.</td></tr> }
              </tbody>
            </table>
          </div>
        </div>

        <h3>Final diagnoses of those discharged</h3>
        <ul class="bars">
          @for (n of s.topDiagnoses; track n.name) {
            <li><span>{{ n.name }}</span><i [style.width.%]="share(n, s.topDiagnoses)"></i><b>{{ n.count }}</b></li>
          } @empty { <li class="muted">No signed discharge summaries in this period.</li> }
        </ul>

        @if (s.byDay.length > 1) {
          <table class="list">
            <thead><tr><th>Date</th><th class="num">Admissions</th><th class="num">Discharges</th><th class="num">In-patients at midnight</th></tr></thead>
            <tbody>
              @for (d of s.byDay; track d.date) {
                <tr class="static"><td>{{ d.date | date: 'EEE d MMM' }}</td><td class="num">{{ d.admissions }}</td>
                  <td class="num">{{ d.discharges }}</td><td class="num">{{ d.census }}</td></tr>
              }
            </tbody>
          </table>
        }
      </section>
    }

    <p class="muted note">
      Occupancy counts the patients in a bed at midnight against the beds not blocked today. Stay is counted in bed days, as on the bill.
      Money for in-patients is in Billing.
    </p>
  `,
  styles: `
    .card { margin-bottom: 1rem; }
    .period { display: flex; gap: .75rem; align-items: end; flex-wrap: wrap; }
    .period label { display: grid; gap: .2rem; font-size: .85rem; }
    .period input { width: auto; }
    .quick { display: flex; gap: .35rem; flex-wrap: wrap; margin-right: auto; }
    .head { display: flex; justify-content: space-between; align-items: center; }
    h2 { font-size: 1.1rem; margin: 0 0 .75rem; }
    h3 { font-size: .95rem; margin: 1.1rem 0 .4rem; }
    .tiles { display: grid; gap: .6rem; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
    .tiles div { display: grid; gap: .1rem; padding: .6rem .75rem; border-radius: 8px; background: #f3f4f6; }
    .tiles b { font-size: 1.35rem; color: var(--hms-primary-text); }
    .tiles.small b { font-size: 1.1rem; }
    .tiles span { font-size: .82rem; color: var(--hms-muted); }
    .tiles small { font-size: .75rem; color: #92400e; }
    .tiles small.plain { color: var(--hms-muted); }
    .cols { display: grid; gap: 1.5rem; grid-template-columns: 1fr 1fr; }
    .bars { list-style: none; margin: 0; padding: 0; display: grid; gap: .3rem; }
    .bars li { display: grid; grid-template-columns: minmax(140px, 40%) 1fr auto; gap: .5rem; align-items: center; font-size: .88rem; }
    .bars li.muted { display: block; }
    .bars span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bars i { display: block; height: .55rem; border-radius: 4px; background: var(--hms-primary); min-width: 2px; }
    .bars b { min-width: 2.5rem; text-align: right; }
    table.list { margin-top: .25rem; }
    table.list tbody tr.static { cursor: default; }
    section > table.list { margin-top: 1.25rem; }
    .num { text-align: right !important; }
    .link { background: none; border: 0; color: var(--hms-primary-text); cursor: pointer; }
    .note { font-size: .85rem; }
    @media (max-width: 860px) { .cols { grid-template-columns: 1fr; } }
  `,
})
export class HospitalSummary implements OnInit {
  private readonly api = inject(ReportsApi);

  protected readonly summary = signal<Summary | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected from = isoDate(new Date());
  protected to = isoDate(new Date());
  protected readonly days = days;
  protected readonly percent = percent;

  ngOnInit(): Promise<void> {
    return this.pick(6);
  }

  protected share(n: NamedCount, all: NamedCount[]): number {
    const top = Math.max(...all.map((x) => x.count), 1);
    return Math.round((n.count / top) * 100);
  }

  protected pick(daysBack: number): Promise<void> {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - daysBack);
    this.from = isoDate(start);
    this.to = isoDate(end);
    return this.load();
  }

  protected month(): Promise<void> {
    const now = new Date();
    this.from = isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    this.to = isoDate(now);
    return this.load();
  }

  protected async load(): Promise<void> {
    if (this.to < this.from) {
      this.error.set('The end date is before the start date.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.summary.set(await this.api.summary(this.from, this.to));
    } catch (e) {
      this.summary.set(null);
      this.error.set(e instanceof HttpErrorResponse && e.status === 403
        ? 'Hospital reports are for IPD managers and report readers.'
        : messageOf(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected csv(s: Summary): void {
    const url = URL.createObjectURL(new Blob(['﻿' + csvText(s)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospital-${s.from}-to-${s.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
