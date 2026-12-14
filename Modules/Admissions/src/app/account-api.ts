import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type PaymentMode = 'Cash' | 'Upi' | 'Card' | 'NetBanking' | 'Cheque' | 'Other';

export const MODES: { value: PaymentMode; label: string }[] = [
  { value: 'Cash', label: 'Cash' },
  { value: 'Upi', label: 'UPI' },
  { value: 'Card', label: 'Card' },
  { value: 'NetBanking', label: 'Net banking' },
  { value: 'Cheque', label: 'Cheque' },
  { value: 'Other', label: 'Other' },
];

export interface StatementLine {
  kind: string;
  description: string;
  code: string | null;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  amount: number;
  chargeId: string | null;
  at: string | null;
  byName: string | null;
}

export interface Deposit {
  id: string;
  number: string;
  date: string;
  at: string;
  mode: PaymentMode;
  amount: number;
  reference: string | null;
  byName: string;
  applied: number;
  refunded: number;
  unused: number;
  refundedAt: string | null;
  refundedByName: string | null;
  refundReason: string | null;
  version: string;
}

export interface OtherBill {
  kind: string;
  department: string;
  id: string;
  number: string;
  date: string;
  billId: string | null;
  billNumber: string | null;
  billed: number | null;
  paid: number;
  balance: number;
}

export interface FinalBill {
  id: string;
  number: string;
  status: string;
  total: number;
  credited: number;
  paid: number;
  balance: number;
}

export interface Statement {
  admissionId: string;
  admissionNumber: string;
  status: string;
  patientUhid: string;
  patientName: string;
  wardName: string;
  bedCode: string;
  treatingDoctorName: string;
  admittedAt: string;
  until: string;
  days: number;
  lines: StatementLine[];
  hospitalTotal: number;
  deposits: Deposit[];
  depositsHeld: number;
  finalBill: FinalBill | null;
  hospitalDue: number;
  pharmacy: OtherBill[];
  diagnosis: OtherBill[];
  notRead: string[];
  totalDue: number;
}

export interface PriceItem {
  id: string;
  name: string;
  code: string | null;
  category: string;
  price: number;
  taxRate: number;
}

export interface NewCharge {
  priceItemId?: string;
  description?: string;
  unitPrice?: number;
  taxRate?: number;
  quantity: number;
}

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  canRead(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('billing', 'receptionist', 'accountant', 'manager', 'doctor');
  }

  canCharge(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('billing', 'receptionist', 'accountant', 'manager');
  }

  isSenior(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('billing', 'accountant', 'manager');
  }

  statement(id: string): Promise<Statement> {
    return firstValueFrom(this.http.get<Statement>(`/api/billing/admissions/${id}/statement`));
  }

  prices(): Promise<PriceItem[]> {
    return firstValueFrom(this.http.get<PriceItem[]>('/api/billing/price-items/'));
  }

  addCharges(id: string, lines: NewCharge[]): Promise<unknown> {
    return firstValueFrom(this.http.post(`/api/billing/admissions/${id}/charges`, { lines }));
  }

  cancelCharge(id: string, chargeId: string, reason: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`/api/billing/admissions/${id}/charges/${chargeId}/cancel`, { reason }));
  }

  takeDeposit(id: string, mode: PaymentMode, amount: number, reference: string | null): Promise<Deposit> {
    return firstValueFrom(this.http.post<Deposit>(`/api/billing/admissions/${id}/deposits`, { mode, amount, reference }));
  }

  refundDeposit(id: string, d: Deposit, mode: PaymentMode, amount: number, reason: string): Promise<Deposit> {
    return firstValueFrom(this.http.post<Deposit>(`/api/billing/admissions/${id}/deposits/${d.id}/refund`, { mode, amount, reason, version: d.version }));
  }

  finalBill(id: string, payment: { mode: PaymentMode; amount: number; reference: string | null } | null): Promise<{ id: string; number: string }> {
    return firstValueFrom(this.http.post<{ id: string; number: string }>('/api/billing/bills/from-admission', { admissionId: id, payment }));
  }
}
