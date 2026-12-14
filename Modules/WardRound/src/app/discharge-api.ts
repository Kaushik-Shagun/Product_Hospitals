import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type DischargeType = 'Normal' | 'OnRequest' | 'Referred' | 'Death';

export const DISCHARGE_TYPES: { value: DischargeType; label: string }[] = [
  { value: 'Normal', label: 'Discharged on advice' },
  { value: 'OnRequest', label: 'On request, against advice' },
  { value: 'Referred', label: 'Referred to another hospital' },
  { value: 'Death', label: 'Death' },
];

export interface DischargeMedicine {
  name: string;
  dose: string | null;
  frequency: string | null;
  days: number | null;
  note: string | null;
}

export interface SummaryFields {
  type: DischargeType;
  finalDiagnosis: string | null;
  finalIcd10: string | null;
  otherDiagnoses: string | null;
  course: string | null;
  procedures: string | null;
  condition: string | null;
  medicines: DischargeMedicine[];
  advice: string | null;
  followUpOn: string | null;
  followUpNote: string | null;
  referredTo: string | null;
  diedAt: string | null;
  causeOfDeath: string | null;
}

export interface Summary extends SummaryFields {
  id: string;
  status: 'Draft' | 'Signed';
  writtenByName: string;
  writtenAt: string;
  version: number;
  signedByName: string | null;
  signedAt: string | null;
  amendReason: string | null;
  inRecord: boolean;
  filingNote: string | null;
  canSign: boolean;
  rowVersion: string;
}

export interface DiagnosisHit {
  name: string;
  icd10: string | null;
}

export interface Signature {
  name: string;
  qualification: string | null;
  registration: string | null;
}

@Injectable({ providedIn: 'root' })
export class DischargeApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  searchesDiagnoses(): boolean {
    return this.auth.hasModuleRole('emr', 'ward') || this.auth.hasModuleRole('emr', 'doctor');
  }

  summary(id: string): Promise<Summary | null> {
    return firstValueFrom(this.http.get<Summary | null>(`/api/ipd/admissions/${id}/discharge-summary/`));
  }

  save(id: string, fields: SummaryFields, version: string | null): Promise<Summary> {
    return firstValueFrom(this.http.put<Summary>(`/api/ipd/admissions/${id}/discharge-summary/`, { ...fields, version }));
  }

  sign(id: string, version: string): Promise<Summary> {
    return firstValueFrom(this.http.post<Summary>(`/api/ipd/admissions/${id}/discharge-summary/sign`, { version }));
  }

  amend(id: string, reason: string, version: string): Promise<Summary> {
    return firstValueFrom(this.http.post<Summary>(`/api/ipd/admissions/${id}/discharge-summary/amend`, { reason, version }));
  }

  async openPdf(id: string): Promise<void> {
    const blob = await firstValueFrom(this.http.get(`/api/ipd/admissions/${id}/discharge-summary/pdf`, { responseType: 'blob' }));
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  diagnoses(q: string): Promise<DiagnosisHit[]> {
    return firstValueFrom(this.http.get<DiagnosisHit[]>('/api/emr/diagnoses', { params: { q } }));
  }

  signature(): Promise<Signature> {
    return firstValueFrom(this.http.get<Signature>('/api/ipd/signature'));
  }

  saveSignature(qualification: string | null, registration: string | null): Promise<Signature> {
    return firstValueFrom(this.http.put<Signature>('/api/ipd/signature', { qualification, registration }));
  }
}
