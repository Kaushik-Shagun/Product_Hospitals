import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AccountApi } from './account-api';
import { AdmissionApi } from './admission-api';
import { routes } from './app.routes';

const beds = [{ id: 'w1', name: 'Female ward', gender: 'Female', beds: [{ id: 'b2', code: 'F-2', room: null, bedType: 'General', dailyCharge: 800 }] },
  { id: 'w2', name: 'Male ward', gender: 'Male', beds: [{ id: 'b9', code: 'M-9', room: null, bedType: 'General', dailyCharge: 800 }] }];
const admission = {
  id: 'a1', number: 'ADM-1', status: 'Admitted', admittedAt: '2026-12-28T05:00:00Z', patientName: 'Asha Verma', patientUhid: 'U-1', patientGender: 'Female', patientAge: 34,
  bedId: 'b1', bedCode: 'F-1', wardName: 'Female ward', treatingDoctorId: 'd1', treatingDoctorName: 'Dr. Mehra', source: 'Opd', reason: 'Fever', consentSigned: false, days: 2, stays: [],
  finalBillNumber: null as string | null,
};
const statement = {
  patientName: 'Asha Verma', admissionNumber: 'ADM-1', status: 'Admitted', admittedAt: '2026-12-28T05:00:00Z', until: '2026-12-29T05:00:00Z', deposits: [], depositsHeld: 0, finalBill: null,
  pharmacy: [], diagnosis: [], notRead: [], hospitalTotal: 300, totalDue: 300,
  lines: [{ kind: 'Charge', description: 'Dressing', quantity: 1, unitPrice: 300, taxRate: 0, amount: 300, chargeId: 'c1', at: null, byName: null }],
};

async function open(url: string, over: Record<string, unknown> = {}) {
  const sent: unknown[][] = [];
  const note = (name: string, result: unknown) => async (...args: unknown[]) => {
    sent.push([name, ...args]);
    return result;
  };
  const api = {
    canAdmit: () => true, canEdit: () => true, canCancel: () => true, isManager: () => false, canFindPatients: () => true,
    list: async () => [], doctors: async () => [{ id: 'd1', name: 'Dr. Mehra' }], freeBeds: async () => beds, get: async () => admission,
    patients: async () => [{ id: 'p1', uhid: 'U-1', name: 'Asha Verma', gender: 'Female', age: 34, phone: null }],
    summary: async () => null, admit: note('admit', { id: 'a1' }), transfer: note('transfer', admission), cancel: note('cancel', admission), ...over,
  };
  const account = {
    canRead: () => true, canCharge: () => true, isSenior: () => true, statement: async () => statement, prices: async () => [],
    cancelCharge: note('cancelCharge', null), takeDeposit: note('takeDeposit', null),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes.map((r) => ({ ...r, canActivate: [] })), withComponentInputBinding()),
      { provide: AdmissionApi, useValue: api }, { provide: AccountApi, useValue: account },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const page = harness.fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((done) => setTimeout(done));
      await harness.fixture.whenStable();
    }
  };
  await settle();
  const press = async (text: string) => {
    [...page.querySelectorAll<HTMLElement>('button, a')].reverse().find((b) => b.textContent!.trim().startsWith(text))!.click();
    await settle();
  };
  const fill = async (name: string, value: string) => {
    const box = page.querySelector<HTMLInputElement>(`dialog [name=${name}]`)!;
    box.value = value;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  };
  const action = () => page.querySelector<HTMLButtonElement>('dialog .yes');
  return { page, press, settle, fill, action, sent, router: TestBed.inject(Router) };
}

describe('Admission popups', () => {
  it('admits from a popup over the list, only to a bed that fits the patient', async () => {
    const { page, press, fill, action, sent, router } = await open('/');
    await press('Admit a patient');
    expect(router.url).toBe('/new');
    expect(page.querySelector('hms-admission-list')).not.toBeNull();
    await press('M-9');
    await fill('pq', 'asha');
    await press('Find');
    await press('Asha Verma');
    expect(action()!.disabled).toBe(true);
    expect(page.querySelector('dialog')!.textContent).not.toContain('M-9');
    await press('F-2');
    await press('Admit Asha Verma to F-2');
    expect(sent[0][0]).toBe('admit');
    expect(sent[0][1]).toMatchObject({ patientId: 'p1', bedId: 'b2' });
    expect(router.url).toBe('/a1');
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('asks before a half-filled admission is lost', async () => {
    const { page, press, settle, router } = await open('/new');
    await press('F-2');
    page.querySelector<HTMLElement>('dialog .x')!.click();
    await settle();
    await press('Close it');
    expect(router.url).toBe('/');
    expect(page.querySelector('dialog')).toBeNull();
  });

  it('gives no discharge button until the summary is signed', async () => {
    const { page, press, action } = await open('/a1');
    await press('Discharge');
    expect(page.querySelector('dialog')!.textContent).toContain('No discharge summary yet.');
    expect(action()).toBeNull();
  });

  it('keeps the move popup open with the message when the server refuses', async () => {
    const { page, press } = await open('/a1', { transfer: async () => { throw new Error('refused'); } });
    await press('Move to another bed');
    await press('F-2');
    await press('Move to F-2');
    expect(page.querySelector('dialog .wrong')).not.toBeNull();
    expect(page.querySelectorAll('[role=alert]').length).toBe(1);
  });

  it('does not move a patient whose final bill was made meanwhile', async () => {
    let reads = 0;
    const { page, press } = await open('/a1', { get: async () => ({ ...admission, finalBillNumber: reads++ ? 'B-7' : null }) });
    await press('Move to another bed');
    expect(page.querySelector('dialog')).toBeNull();
    expect(page.textContent).toContain('Final bill B-7 is made');
  });

  it('cancels a charge only with a reason', async () => {
    const { page, press, fill, action, sent } = await open('/a1');
    await press('Cancel');
    expect(page.querySelector('dialog h2')!.textContent).toBe('Cancel this charge');
    action()!.click();
    await fill('dropWhy', 'entered twice');
    expect(sent.length).toBe(0);
    action()!.click();
    await fill('dropWhy', 'entered twice');
    expect(sent).toEqual([['cancelCharge', 'a1', 'c1', 'entered twice']]);
  });
});
