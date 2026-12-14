import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type OrderKind = 'Medicine' | 'Diet' | 'Test' | 'Nursing';
export type OrderStatus = 'Active' | 'Stopped';
export type Route = 'Oral' | 'IV' | 'IM' | 'SC' | 'Topical' | 'Inhaled' | 'Rectal' | 'Other';

export const KINDS: { value: OrderKind; label: string; hint: string }[] = [
  { value: 'Medicine', label: 'Medicine', hint: 'e.g. Paracetamol 500 mg' },
  { value: 'Diet', label: 'Diet', hint: 'e.g. Soft diet, no added salt' },
  { value: 'Test', label: 'Test', hint: 'e.g. CBC and CRP tomorrow morning' },
  { value: 'Nursing', label: 'Nursing instruction', hint: 'e.g. Temperature every 4 hours' },
];

export const ROUTES: { value: Route; label: string }[] = [
  { value: 'Oral', label: 'By mouth' },
  { value: 'IV', label: 'IV' },
  { value: 'IM', label: 'IM' },
  { value: 'SC', label: 'Under the skin (SC)' },
  { value: 'Topical', label: 'On the skin' },
  { value: 'Inhaled', label: 'Inhaled' },
  { value: 'Rectal', label: 'Rectal' },
  { value: 'Other', label: 'Other' },
];

export interface Inpatient {
  id: string;
  number: string;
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

export interface Admission extends Inpatient {
  status: 'Admitted' | 'Discharged' | 'Cancelled';
  reason: string;
  provisionalDiagnosis: string | null;
  admittingDoctorName: string;
}

export interface RoundNote {
  id: string;
  at: string;
  doctorName: string;
  findings: string;
  plan: string | null;
  editedAt: string | null;
  canEdit: boolean;
}

export interface WardOrder {
  id: string;
  kind: OrderKind;
  status: OrderStatus;
  text: string;
  dose: string | null;
  route: Route | null;
  times: string[];
  asNeeded: boolean;
  note: string | null;
  startAt: string;
  endAt: string | null;
  orderedByName: string;
  orderedAt: string;
  stoppedAt: string | null;
  stoppedByName: string | null;
  stopReason: string | null;
}

export interface NewOrder {
  kind: OrderKind;
  text: string;
  dose: string | null;
  route: Route | null;
  times: string | null;
  asNeeded: boolean;
  note: string | null;
  startAt: string | null;
  endAt: string | null;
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
  struck: unknown | null;
}

export interface Dose {
  id: string;
  medicine: string;
  dose: string | null;
  dueAt: string | null;
  outcome: 'Given' | 'Held' | 'Refused';
  reason: string | null;
  at: string;
  byName: string;
  struck: unknown | null;
}

export interface FluidDay {
  intake: number;
  output: number;
  balance: number;
}

export interface NursingNote {
  id: string;
  at: string;
  text: string;
  byName: string;
  struck: unknown | null;
}

export type RequestTarget = 'Pharmacy' | 'Pathology' | 'Radiology';
export type RequestStatus = 'Sent' | 'Done' | 'Cancelled';

export const TARGETS: { value: RequestTarget; label: string; kind: OrderKind }[] = [
  { value: 'Pharmacy', label: 'Pharmacy', kind: 'Medicine' },
  { value: 'Pathology', label: 'Pathology', kind: 'Test' },
  { value: 'Radiology', label: 'Radiology', kind: 'Test' },
];

export interface RequestLine {
  orderId: string | null;
  text: string;
  quantity: number | null;
}

export interface WardRequest {
  id: string;
  target: RequestTarget;
  status: RequestStatus;
  urgent: boolean;
  note: string | null;
  lines: RequestLine[];
  byName: string;
  sentAt: string;
  doneReference: string | null;
  doneNote: string | null;
  doneByName: string | null;
  doneAt: string | null;
  cancelledByName: string | null;
  cancelReason: string | null;
}

export interface NewRequest {
  target: RequestTarget;
  urgent: boolean;
  note: string | null;
  lines: RequestLine[];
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

export function localInput(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function orderText(o: WardOrder): string {
  if (o.kind !== 'Medicine') {
    return o.text;
  }
  const route = ROUTES.find((r) => r.value === o.route)?.label ?? o.route ?? '';
  const when = [o.times.join(', '), o.asNeeded ? 'when needed (SOS)' : ''].filter(Boolean).join('; ');
  return `${o.text} · ${o.dose ?? ''} · ${route} · ${when}`;
}

@Injectable({ providedIn: 'root' })
export class RoundApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  isDoctor(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'doctor');
  }

  sendsRequests(): boolean {
    return this.auth.hasRole('client_admin') || ['doctor', 'receptionist', 'manager'].some((r) => this.auth.hasModuleRole('ipd', r))
      || ['nurse', 'incharge'].some((r) => this.auth.hasModuleRole('nursing', r));
  }

  readsNursing(): boolean {
    return this.auth.hasModule('nursing');
  }

  patients(mine: boolean, q: string): Promise<Inpatient[]> {
    const params: Record<string, string> = {};
    if (mine) {
      params['mine'] = 'true';
    }
    if (q) {
      params['q'] = q;
    }
    return firstValueFrom(this.http.get<Inpatient[]>('/api/ipd/admissions/', { params }));
  }

  admission(id: string): Promise<Admission> {
    return firstValueFrom(this.http.get<Admission>(`/api/ipd/admissions/${id}`));
  }

  notes(id: string): Promise<RoundNote[]> {
    return firstValueFrom(this.http.get<RoundNote[]>(`/api/ipd/admissions/${id}/rounds`));
  }

  addNote(id: string, findings: string, plan: string | null, at: string | null): Promise<RoundNote> {
    return firstValueFrom(this.http.post<RoundNote>(`/api/ipd/admissions/${id}/rounds`, { findings, plan, at }));
  }

  editNote(id: string, noteId: string, findings: string, plan: string | null): Promise<RoundNote> {
    return firstValueFrom(this.http.put<RoundNote>(`/api/ipd/admissions/${id}/rounds/${noteId}`, { findings, plan }));
  }

  orders(id: string): Promise<WardOrder[]> {
    return firstValueFrom(this.http.get<WardOrder[]>(`/api/ipd/admissions/${id}/orders`));
  }

  addOrder(id: string, order: NewOrder): Promise<WardOrder> {
    return firstValueFrom(this.http.post<WardOrder>(`/api/ipd/admissions/${id}/orders`, order));
  }

  stopOrder(id: string, orderId: string, reason: string | null): Promise<WardOrder> {
    return firstValueFrom(this.http.post<WardOrder>(`/api/ipd/admissions/${id}/orders/${orderId}/stop`, { reason }));
  }

  requests(id: string): Promise<WardRequest[]> {
    return firstValueFrom(this.http.get<WardRequest[]>(`/api/ipd/admissions/${id}/requests`));
  }

  sendRequest(id: string, request: NewRequest): Promise<WardRequest> {
    return firstValueFrom(this.http.post<WardRequest>(`/api/ipd/admissions/${id}/requests`, request));
  }

  cancelRequest(id: string, requestId: string, reason: string | null): Promise<WardRequest> {
    return firstValueFrom(this.http.post<WardRequest>(`/api/ipd/admissions/${id}/requests/${requestId}/cancel`, { reason }));
  }

  vitals(id: string): Promise<Vitals[]> {
    return firstValueFrom(this.http.get<Vitals[]>(`/api/nursing/admissions/${id}/vitals`));
  }

  doses(id: string): Promise<Dose[]> {
    return firstValueFrom(this.http.get<Dose[]>(`/api/nursing/admissions/${id}/doses`));
  }

  fluids(id: string): Promise<FluidDay> {
    return firstValueFrom(this.http.get<FluidDay>(`/api/nursing/admissions/${id}/fluids`));
  }

  nursingNotes(id: string): Promise<NursingNote[]> {
    return firstValueFrom(this.http.get<NursingNote[]>(`/api/nursing/admissions/${id}/notes`));
  }
}
