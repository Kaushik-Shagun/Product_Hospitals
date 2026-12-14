import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface NamedCount {
  name: string;
  count: number;
}

export interface WardDay {
  date: string;
  admissions: number;
  discharges: number;
  census: number;
}

export interface WardRow {
  name: string;
  beds: number;
  admissions: number;
  discharges: number;
  occupancy: number | null;
}

export interface DoctorRow {
  name: string;
  admissions: number;
  discharges: number;
  averageStay: number | null;
}

export interface HospitalSummary {
  from: string;
  to: string;
  admissions: number;
  cancelled: number;
  discharges: number;
  onAdvice: number;
  onRequest: number;
  referred: number;
  deaths: number;
  averageStay: number | null;
  beds: number;
  occupancy: number | null;
  patientsNow: number;
  byWard: WardRow[];
  byDoctor: DoctorRow[];
  topDiagnoses: NamedCount[];
  byDay: WardDay[];
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function percent(n: number | null): string {
  return n === null ? '–' : `${n.toFixed(1)}%`;
}

export function days(n: number | null): string {
  return n === null ? '–' : `${n.toFixed(1)} ${n === 1 ? 'day' : 'days'}`;
}

export function csvText(s: HospitalSummary): string {
  const rows: (string | number)[][] = [['Date', 'Admissions', 'Discharges', 'In-patients at midnight']];
  for (const d of s.byDay) {
    rows.push([d.date, d.admissions, d.discharges, d.census]);
  }
  return rows.map((r) => r.join(',')).join('\r\n');
}

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);

  summary(from: string, to: string): Promise<HospitalSummary> {
    return firstValueFrom(this.http.get<HospitalSummary>('/api/ipd/reports/summary', { params: { from, to } }));
  }
}
