import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type AdmissionStatus = 'Admitted' | 'Discharged' | 'Cancelled';
export type AdmissionSource = 'Opd' | 'Referral' | 'Emergency' | 'Direct';
export type WardGender = 'Any' | 'Male' | 'Female';

export const SOURCES: { value: AdmissionSource; label: string }[] = [
  { value: 'Opd', label: 'From OPD' },
  { value: 'Referral', label: 'Referred from outside' },
  { value: 'Emergency', label: 'Emergency' },
  { value: 'Direct', label: 'Planned or direct' },
];

export const STATUS_LABELS: Record<AdmissionStatus, string> = {
  Admitted: 'In the hospital',
  Discharged: 'Discharged',
  Cancelled: 'Cancelled',
};

export interface PatientHit {
  id: string;
  uhid: string;
  name: string;
  gender: string;
  age: number | null;
  phone: string | null;
  city: string | null;
}

export interface Doctor {
  id: string;
  name: string;
}

export interface FreeBed {
  id: string;
  code: string;
  room: string | null;
  bedType: string;
  dailyCharge: number;
}

export interface FreeWard {
  id: string;
  name: string;
  gender: WardGender;
  beds: FreeBed[];
}

export interface AdmissionRow {
  id: string;
  number: string;
  status: AdmissionStatus;
  admittedAt: string;
  patientId: string;
  patientName: string;
  patientUhid: string;
  patientGender: string;
  patientAge: number | null;
  bedCode: string;
  wardName: string;
  treatingDoctorName: string;
  days: number;
}

export interface Stay {
  id: string;
  bedId: string;
  bedCode: string;
  wardName: string;
  bedType: string;
  dailyCharge: number;
  from: string;
  until: string | null;
  reason: string | null;
  byName: string;
}

export interface Details {
  source: AdmissionSource;
  sourceNote: string | null;
  treatingDoctorId: string;
  reason: string;
  provisionalDiagnosis: string | null;
  kinName: string | null;
  kinRelation: string | null;
  kinPhone: string | null;
  consentSigned: boolean;
  consentSignedBy: string | null;
}

export interface Admission extends Details {
  id: string;
  number: string;
  status: AdmissionStatus;
  admittedAt: string;
  patientId: string;
  patientUhid: string;
  patientName: string;
  patientGender: string;
  patientAge: number | null;
  patientPhone: string | null;
  admittingDoctorName: string;
  treatingDoctorName: string;
  bedId: string;
  bedCode: string;
  wardName: string;
  createdByName: string;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
  days: number;
  stays: Stay[];
  dischargedAt: string | null;
  dischargeType: DischargeType | null;
  dischargedByName: string | null;
  unbilledReason: string | null;
  finalBillNumber: string | null;
}

export type DischargeType = 'Normal' | 'OnRequest' | 'Referred' | 'Death';

export const DISCHARGE_LABELS: Record<DischargeType, string> = {
  Normal: 'Discharged on advice',
  OnRequest: 'Discharged on request, against advice',
  Referred: 'Referred to another hospital',
  Death: 'Death',
};

export interface SummaryState {
  status: 'Draft' | 'Signed';
  type: DischargeType;
  version: number;
  signedByName: string | null;
  signedAt: string | null;
  finalDiagnosis: string | null;
}

export interface NewAdmission extends Omit<Details, 'treatingDoctorId'> {
  patientId: string;
  bedId: string;
  admittingDoctorId: string | null;
  treatingDoctorId: string | null;
  admittedAt: string | null;
}

interface BoardBed extends FreeBed {
  state: string;
}

interface BoardWard {
  id: string;
  name: string;
  gender: WardGender;
  beds: BoardBed[];
}

export function fieldErrors(e: unknown): Record<string, string> | null {
  if (e instanceof HttpErrorResponse && e.status === 400 && e.error?.errors) {
    const errors = e.error.errors as Record<string, string[]>;
    return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
  }
  return null;
}

export function fitsWard(gender: WardGender, patientGender: string): boolean {
  return gender === 'Any' || gender.toLowerCase() === patientGender.toLowerCase();
}

export function localInput(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function whenText(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

@Injectable({ providedIn: 'root' })
export class AdmissionApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  canAdmit(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'receptionist', 'manager');
  }

  canEdit(): boolean {
    return this.canAdmit() || this.auth.hasModuleRole('ipd', 'doctor');
  }

  isManager(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'manager');
  }

  canCancel(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'manager');
  }

  canFindPatients(): boolean {
    return this.auth.hasModule('patients');
  }

  list(params: { status?: AdmissionStatus; q?: string; patientId?: string }): Promise<AdmissionRow[]> {
    const p: Record<string, string> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v) {
        p[k] = v;
      }
    }
    return firstValueFrom(this.http.get<AdmissionRow[]>('/api/ipd/admissions/', { params: p }));
  }

  get(id: string): Promise<Admission> {
    return firstValueFrom(this.http.get<Admission>(`/api/ipd/admissions/${id}`));
  }

  admit(input: NewAdmission): Promise<Admission> {
    return firstValueFrom(this.http.post<Admission>('/api/ipd/admissions/', input));
  }

  update(id: string, input: Details): Promise<Admission> {
    return firstValueFrom(this.http.put<Admission>(`/api/ipd/admissions/${id}`, input));
  }

  transfer(id: string, bedId: string, at: string | null, reason: string | null): Promise<Admission> {
    return firstValueFrom(this.http.post<Admission>(`/api/ipd/admissions/${id}/transfer`, { bedId, at, reason }));
  }

  cancel(id: string, reason: string): Promise<Admission> {
    return firstValueFrom(this.http.post<Admission>(`/api/ipd/admissions/${id}/cancel`, { reason }));
  }

  summary(id: string): Promise<SummaryState | null> {
    return firstValueFrom(this.http.get<SummaryState | null>(`/api/ipd/admissions/${id}/discharge-summary/`));
  }

  discharge(id: string, at: string | null, withoutBillReason: string | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`/api/ipd/admissions/${id}/discharge`, { at, withoutBillReason }));
  }

  async openSummary(id: string): Promise<void> {
    const blob = await firstValueFrom(this.http.get(`/api/ipd/admissions/${id}/discharge-summary/pdf`, { responseType: 'blob' }));
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  doctors(): Promise<Doctor[]> {
    return firstValueFrom(this.http.get<Doctor[]>('/api/ipd/doctors'));
  }

  async freeBeds(): Promise<FreeWard[]> {
    const board = await firstValueFrom(this.http.get<{ wards: BoardWard[] }>('/api/ipd/board'));
    return board.wards
      .map((w) => ({ id: w.id, name: w.name, gender: w.gender, beds: w.beds.filter((b) => b.state === 'Free') }))
      .filter((w) => w.beds.length > 0);
  }

  async patients(q: string): Promise<PatientHit[]> {
    const r = await firstValueFrom(this.http.get<{ items: PatientHit[] }>('/api/patients/', { params: { q } }));
    return r.items;
  }

  async patient(id: string): Promise<PatientHit> {
    const p = await firstValueFrom(
      this.http.get<{ id: string; uhid: string; firstName: string; lastName: string | null; gender: string; age: number | null; phone: string | null; city: string | null }>(
        `/api/patients/${id}`,
      ),
    );
    return { id: p.id, uhid: p.uhid, name: p.lastName ? `${p.firstName} ${p.lastName}` : p.firstName, gender: p.gender, age: p.age, phone: p.phone, city: p.city };
  }
}
