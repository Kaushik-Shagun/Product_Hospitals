import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type Shift = 'Morning' | 'Evening' | 'Night';
export type Outcome = 'Given' | 'Held' | 'Refused';
export type Direction = 'Intake' | 'Output';
export type FluidKind = 'Oral' | 'IV' | 'Feed' | 'Urine' | 'Drain' | 'Vomit' | 'Stool' | 'Other';
export type EntryKind = 'vitals' | 'notes' | 'fluids' | 'doses';

export const SHIFTS: { value: Shift; label: string }[] = [
  { value: 'Morning', label: 'Morning (8 am to 2 pm)' },
  { value: 'Evening', label: 'Evening (2 pm to 8 pm)' },
  { value: 'Night', label: 'Night (8 pm to 8 am)' },
];

export const FLUID_KINDS: Record<Direction, { value: FluidKind; label: string }[]> = {
  Intake: [
    { value: 'Oral', label: 'By mouth' },
    { value: 'IV', label: 'IV fluid' },
    { value: 'Feed', label: 'Tube feed' },
    { value: 'Other', label: 'Other' },
  ],
  Output: [
    { value: 'Urine', label: 'Urine' },
    { value: 'Drain', label: 'Drain' },
    { value: 'Vomit', label: 'Vomit' },
    { value: 'Stool', label: 'Stool' },
    { value: 'Other', label: 'Other' },
  ],
};

export interface WardRef {
  id: string;
  name: string;
}

export interface Struck {
  at: string;
  byName: string;
  reason: string;
}

export interface Vitals {
  id: string;
  at: string;
  temperature: number | null;
  pulse: number | null;
  respiration: number | null;
  systolic: number | null;
  diastolic: number | null;
  spO2: number | null;
  pain: number | null;
  sugar: number | null;
  note: string | null;
  flags: string[];
  byName: string;
  struck: Struck | null;
  canStrike: boolean;
}

export type VitalsInput = Partial<Pick<Vitals, 'temperature' | 'pulse' | 'respiration' | 'systolic' | 'diastolic' | 'spO2' | 'pain' | 'sugar'>> & {
  note?: string | null;
  at?: string | null;
};

export interface Note {
  id: string;
  at: string;
  text: string;
  byName: string;
  struck: Struck | null;
  canStrike: boolean;
}

export interface Fluid {
  id: string;
  at: string;
  direction: Direction;
  kind: FluidKind;
  ml: number;
  note: string | null;
  byName: string;
  struck: Struck | null;
  canStrike: boolean;
}

export interface FluidDay {
  date: string;
  intake: number;
  output: number;
  balance: number;
  entries: Fluid[];
}

export interface Dose {
  id: string;
  orderId: string;
  medicine: string;
  dose: string | null;
  route: string | null;
  dueAt: string | null;
  outcome: Outcome;
  reason: string | null;
  at: string;
  byName: string;
  struck: Struck | null;
  canStrike: boolean;
}

export interface Slot {
  orderId: string;
  admissionId: string;
  medicine: string;
  dose: string | null;
  route: string | null;
  note: string | null;
  dueAt: string | null;
  state: 'Later' | 'Due' | 'Overdue' | 'AsNeeded' | Outcome;
  record: Dose | null;
}

export interface PatientRound {
  admissionId: string;
  number: string;
  patientName: string;
  patientUhid: string;
  bedCode: string;
  slots: Slot[];
}

export interface StationRow {
  admissionId: string;
  number: string;
  patientName: string;
  patientUhid: string;
  patientGender: string;
  patientAge: number | null;
  bedCode: string;
  wardName: string;
  treatingDoctorName: string;
  admittedAt: string;
  days: number;
  lastVitals: Vitals | null;
  dosesDue: number;
  dosesOverdue: number;
  intake: number;
  output: number;
}

export interface Station {
  date: string;
  shift: Shift;
  patients: StationRow[];
}

export interface Admission {
  id: string;
  number: string;
  status: string;
  admittedAt: string;
  patientName: string;
  patientUhid: string;
  patientGender: string;
  patientAge: number | null;
  bedCode: string;
  wardName: string;
  treatingDoctorName: string;
  reason: string;
  provisionalDiagnosis: string | null;
  kinName: string | null;
  kinPhone: string | null;
  days: number;
}

export interface WardOrder {
  id: string;
  kind: 'Medicine' | 'Diet' | 'Test' | 'Nursing';
  status: 'Active' | 'Stopped';
  text: string;
  dose: string | null;
  route: string | null;
  times: string[];
  asNeeded: boolean;
  note: string | null;
  orderedByName: string;
}

export interface Handover {
  id: string;
  wardId: string;
  wardName: string;
  date: string;
  shift: Shift;
  summary: string;
  byName: string;
  writtenAt: string;
  acceptedByName: string | null;
  acceptedAt: string | null;
  canEdit: boolean;
  canAccept: boolean;
}

export interface Duty {
  id: string;
  date: string;
  shift: Shift;
  wardId: string;
  wardName: string;
  nurseId: string;
  nurseName: string;
}

export interface Nurse {
  id: string;
  name: string;
}

export function fieldErrors(e: unknown): Record<string, string> | null {
  if (e instanceof HttpErrorResponse && e.status === 400 && e.error?.errors) {
    const errors = e.error.errors as Record<string, string[]>;
    return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
  }
  return null;
}

export function whenText(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function timeText(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function shiftLabel(s: Shift): string {
  return SHIFTS.find((x) => x.value === s)?.label ?? s;
}

@Injectable({ providedIn: 'root' })
export class NursingApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  isNurse(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('nursing', 'nurse', 'incharge');
  }

  isIncharge(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('nursing', 'incharge');
  }

  async wards(): Promise<WardRef[]> {
    const board = await firstValueFrom(this.http.get<{ wards: WardRef[] }>('/api/ipd/board'));
    return board.wards.map((w) => ({ id: w.id, name: w.name }));
  }

  station(wardId: string): Promise<Station> {
    return firstValueFrom(this.http.get<Station>('/api/nursing/station', { params: wardId ? { wardId } : {} }));
  }

  round(wardId: string, date: string): Promise<PatientRound[]> {
    const params: Record<string, string> = { date };
    if (wardId) {
      params['wardId'] = wardId;
    }
    return firstValueFrom(this.http.get<PatientRound[]>('/api/nursing/round', { params }));
  }

  admission(id: string): Promise<Admission> {
    return firstValueFrom(this.http.get<Admission>(`/api/ipd/admissions/${id}`));
  }

  orders(id: string): Promise<WardOrder[]> {
    return firstValueFrom(this.http.get<WardOrder[]>(`/api/ipd/admissions/${id}/orders`));
  }

  vitals(id: string): Promise<Vitals[]> {
    return firstValueFrom(this.http.get<Vitals[]>(`/api/nursing/admissions/${id}/vitals`));
  }

  addVitals(id: string, input: VitalsInput): Promise<Vitals> {
    return firstValueFrom(this.http.post<Vitals>(`/api/nursing/admissions/${id}/vitals`, input));
  }

  notes(id: string): Promise<Note[]> {
    return firstValueFrom(this.http.get<Note[]>(`/api/nursing/admissions/${id}/notes`));
  }

  addNote(id: string, text: string): Promise<Note> {
    return firstValueFrom(this.http.post<Note>(`/api/nursing/admissions/${id}/notes`, { text }));
  }

  fluids(id: string, date: string): Promise<FluidDay> {
    return firstValueFrom(this.http.get<FluidDay>(`/api/nursing/admissions/${id}/fluids`, { params: { date } }));
  }

  addFluid(id: string, direction: Direction, kind: FluidKind, ml: number | null, note: string | null): Promise<Fluid> {
    return firstValueFrom(this.http.post<Fluid>(`/api/nursing/admissions/${id}/fluids`, { direction, kind, ml, note }));
  }

  patientRound(id: string, date: string): Promise<PatientRound> {
    return firstValueFrom(this.http.get<PatientRound>(`/api/nursing/admissions/${id}/round`, { params: { date } }));
  }

  chartDose(admissionId: string, slot: Slot, outcome: Outcome, reason: string | null): Promise<Dose> {
    return firstValueFrom(
      this.http.post<Dose>(`/api/nursing/admissions/${admissionId}/doses`, { orderId: slot.orderId, dueAt: slot.dueAt, outcome, reason }),
    );
  }

  strike(kind: EntryKind, id: string, reason: string): Promise<Struck> {
    return firstValueFrom(this.http.post<Struck>(`/api/nursing/${kind}/${id}/strike`, { reason }));
  }

  dutyNow(): Promise<{ date: string; shift: Shift; duty: Duty | null }> {
    return firstValueFrom(this.http.get<{ date: string; shift: Shift; duty: Duty | null }>('/api/nursing/duties/now'));
  }

  duties(date: string): Promise<Duty[]> {
    return firstValueFrom(this.http.get<Duty[]>('/api/nursing/duties/', { params: { date } }));
  }

  setDuties(date: string, shift: Shift, wardId: string, nurseIds: string[]): Promise<Duty[]> {
    return firstValueFrom(this.http.put<Duty[]>('/api/nursing/duties/', { date, shift, wardId, nurseIds }));
  }

  nurses(): Promise<Nurse[]> {
    return firstValueFrom(this.http.get<Nurse[]>('/api/nursing/nurses'));
  }

  handovers(wardId: string): Promise<Handover[]> {
    return firstValueFrom(this.http.get<Handover[]>('/api/nursing/handovers/', { params: wardId ? { wardId } : {} }));
  }

  writeHandover(wardId: string, summary: string): Promise<Handover> {
    return firstValueFrom(this.http.post<Handover>('/api/nursing/handovers/', { wardId, summary }));
  }

  editHandover(id: string, summary: string): Promise<Handover> {
    return firstValueFrom(this.http.put<Handover>(`/api/nursing/handovers/${id}`, { summary }));
  }

  acceptHandover(id: string): Promise<Handover> {
    return firstValueFrom(this.http.post<Handover>(`/api/nursing/handovers/${id}/accept`, {}));
  }
}
