import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AuthService } from '@kaushik-shagun/hms-core';
import { firstValueFrom } from 'rxjs';

export type BedState = 'Free' | 'Occupied' | 'Cleaning' | 'Blocked';
export type WardGender = 'Any' | 'Male' | 'Female';
export type BedDayRule = 'CalendarDay' | 'Per24Hours';

export const STATE_LABELS: Record<BedState, string> = {
  Free: 'Free',
  Occupied: 'Occupied',
  Cleaning: 'Cleaning',
  Blocked: 'Blocked',
};

export const GENDERS: { value: WardGender; label: string }[] = [
  { value: 'Any', label: 'Any patient' },
  { value: 'Male', label: 'Men only' },
  { value: 'Female', label: 'Women only' },
];

export interface BedTypeInput {
  code: string;
  name: string;
  dailyCharge: number | null;
  gstRate: number | null;
  suggestedDeposit: number | null;
  isActive: boolean;
}

export interface BedType extends BedTypeInput {
  id: string;
  dailyCharge: number;
}

export interface Room {
  id: string;
  name: string;
  isActive: boolean;
}

export interface WardInput {
  code: string;
  name: string;
  floor: string | null;
  gender: WardGender;
  isActive: boolean;
}

export interface Ward extends WardInput {
  id: string;
  rooms: Room[];
}

export interface Bed {
  id: string;
  code: string;
  wardId: string;
  roomId: string | null;
  room: string | null;
  bedTypeId: string;
  bedType: string;
  dailyCharge: number;
  state: BedState;
  stateNote: string | null;
  stateChangedAt: string | null;
  stateChangedBy: string | null;
  isActive: boolean;
  patient: Occupant | null;
}

export interface Occupant {
  admissionId: string;
  number: string;
  name: string;
  uhid: string;
  gender: string;
  age: number | null;
  admittedAt: string;
  doctor: string;
}

export interface BedInput {
  code: string;
  wardId: string;
  roomId: string | null;
  bedTypeId: string;
  isActive: boolean;
}

export interface Counts {
  total: number;
  free: number;
  occupied: number;
  cleaning: number;
  blocked: number;
}

export interface BoardWard {
  id: string;
  code: string;
  name: string;
  floor: string | null;
  gender: WardGender;
  counts: Counts;
  beds: Bed[];
}

export interface Board {
  counts: Counts;
  wards: BoardWard[];
}

export interface Settings {
  bedDayRule: BedDayRule;
  depositsOn: boolean;
  visitCharge: number | null;
  hospitalName: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  footer: string | null;
}

export function fieldErrors(e: unknown): Record<string, string> | null {
  if (e instanceof HttpErrorResponse && e.status === 400 && e.error?.errors) {
    const errors = e.error.errors as Record<string, string[]>;
    return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
  }
  return null;
}

export function bedCodes(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[\s,]+/).map((p) => p.trim().toUpperCase()).filter(Boolean)) {
    const range = /^(.*?)(\d+)-(\d+)$/.exec(part);
    if (range && Number(range[3]) >= Number(range[2]) && Number(range[3]) - Number(range[2]) < 100) {
      const width = range[2].length;
      for (let n = Number(range[2]); n <= Number(range[3]); n++) {
        out.push(`${range[1]}${String(n).padStart(width, '0')}`);
      }
    } else {
      out.push(part);
    }
  }
  return out;
}

@Injectable({ providedIn: 'root' })
export class IpdApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  canSetUp(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'manager');
  }

  canChangeBeds(): boolean {
    return this.auth.hasRole('client_admin') || this.auth.hasModuleRole('ipd', 'receptionist', 'manager');
  }

  board(): Promise<Board> {
    return firstValueFrom(this.http.get<Board>('/api/ipd/board'));
  }

  setState(id: string, state: BedState, note: string | null): Promise<Bed> {
    return firstValueFrom(this.http.post<Bed>(`/api/ipd/beds/${id}/state`, { state, note }));
  }

  bedTypes(all = false): Promise<BedType[]> {
    return firstValueFrom(this.http.get<BedType[]>('/api/ipd/bed-types/', { params: all ? { all: 'true' } : {} }));
  }

  saveBedType(input: BedTypeInput, id?: string): Promise<BedType> {
    return firstValueFrom(id ? this.http.put<BedType>(`/api/ipd/bed-types/${id}`, input) : this.http.post<BedType>('/api/ipd/bed-types/', input));
  }

  wards(all = false): Promise<Ward[]> {
    return firstValueFrom(this.http.get<Ward[]>('/api/ipd/wards/', { params: all ? { all: 'true' } : {} }));
  }

  saveWard(input: WardInput, id?: string): Promise<Ward> {
    return firstValueFrom(id ? this.http.put<Ward>(`/api/ipd/wards/${id}`, input) : this.http.post<Ward>('/api/ipd/wards/', input));
  }

  saveRoom(wardId: string, name: string, isActive: boolean, id?: string): Promise<Room> {
    const body = { name, isActive };
    return firstValueFrom(
      id ? this.http.put<Room>(`/api/ipd/wards/${wardId}/rooms/${id}`, body) : this.http.post<Room>(`/api/ipd/wards/${wardId}/rooms`, body),
    );
  }

  beds(all = false): Promise<Bed[]> {
    return firstValueFrom(this.http.get<Bed[]>('/api/ipd/beds/', { params: all ? { all: 'true' } : {} }));
  }

  addBeds(wardId: string, roomId: string | null, bedTypeId: string, codes: string[]): Promise<Bed[]> {
    return firstValueFrom(this.http.post<Bed[]>('/api/ipd/beds/', { wardId, roomId, bedTypeId, codes }));
  }

  saveBed(id: string, input: BedInput): Promise<Bed> {
    return firstValueFrom(this.http.put<Bed>(`/api/ipd/beds/${id}`, input));
  }

  settings(): Promise<Settings> {
    return firstValueFrom(this.http.get<Settings>('/api/ipd/settings'));
  }

  saveSettings(input: Settings): Promise<Settings> {
    return firstValueFrom(this.http.put<Settings>('/api/ipd/settings', input));
  }
}
