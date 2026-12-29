import { HttpErrorResponse } from '@angular/common/http';
import { openPage, refusal } from '../../../../Shared/testing';
import { DutiesPage } from './duties';
import { HandoverPage } from './handover';
import { NursingApi } from './nursing-api';
import { NursingPatient } from './patient';

const admission = {
  id: 'a1', number: 'IPD-1', status: 'Admitted', admittedAt: '2026-12-28T05:00:00Z', patientName: 'Asha Verma', patientUhid: 'U-1', patientGender: 'Female', patientAge: 34, bedCode: 'F-1',
  wardName: 'Female ward', treatingDoctorName: 'Dr. Mehra', reason: 'Fever', provisionalDiagnosis: null, kinName: null, kinPhone: null, days: 2,
};
const vitals = {
  id: 'v1', at: '2026-12-29T05:00:00Z', temperature: 38, pulse: null, respiration: null, systolic: null, diastolic: null, spO2: null, pain: null, sugar: null, note: null, flags: [],
  byName: 'Sister Rekha', struck: null, canStrike: true,
};
const slot = { orderId: 'o1', admissionId: 'a1', medicine: 'Paracetamol', dose: '1 tablet', route: 'Oral', note: null, dueAt: '2026-12-29T05:00:00Z', state: 'Due', record: null };

function start(over: Record<string, unknown> = {}) {
  const sent: unknown[][] = [];
  const note = (name: string, result: unknown) => async (...args: unknown[]) => {
    sent.push([name, ...args]);
    return result;
  };
  const api = {
    isNurse: () => true, admission: async () => admission, vitals: async () => [vitals], notes: async () => [], orders: async () => [],
    fluids: async () => ({ date: '', intake: 0, output: 0, balance: 0, entries: [] }), patientRound: async () => ({ slots: [slot] }), wards: async () => [{ id: 'w1', name: 'Female ward' }],
    dutyNow: async () => ({ shift: 'Morning', duty: null }), nurses: async () => [{ id: 'n1', name: 'Sister Rekha' }], duties: async () => [], handovers: async () => [],
    addVitals: note('addVitals', { ...vitals, id: 'v2' }), addFluid: note('addFluid', null), strike: note('strike', null), chartDose: note('chartDose', {}), setDuties: note('setDuties', null),
    writeHandover: note('writeHandover', null), ...over,
  };
  return { sent, providers: [{ provide: NursingApi, useValue: api }] };
}

describe('Nursing popups', () => {
  it('charts only the vitals that were measured', async () => {
    const { sent, providers } = start();
    const { press, fill, save, popup } = await openPage(NursingPatient, providers, { id: 'a1' });
    await press('Chart vitals');
    await fill('t', '38.5');
    await fill('p', '90');
    await fill('p', '');
    await save();
    expect(sent).toEqual([['addVitals', 'a1', { temperature: 38.5 }]]);
    expect(popup()).toBeNull();
  });

  it('charts output with its own kinds', async () => {
    const { sent, providers } = start();
    const { press, fill, save } = await openPage(NursingPatient, providers, { id: 'a1' });
    await press('Intake and output');
    await press('Add intake or output');
    await press('Output', 'dialog');
    await fill('ml', '200');
    await save();
    expect(sent[0]).toEqual(['addFluid', 'a1', 'Output', 'Urine', 200, null]);
  });

  it('keeps the strike-out popup open until the server accepts the reason', async () => {
    const { providers } = start({ strike: async () => { throw new HttpErrorResponse(refusal({ reason: ['Say why.'] })); } });
    const { press, save, popup } = await openPage(NursingPatient, providers, { id: 'a1' });
    await press('Strike out');
    await save();
    expect(popup()!.querySelector('.field-error')!.textContent).toBe('Say why.');
  });

  it('asks why a dose was held', async () => {
    const { sent, providers } = start();
    const { press, fill, save, popup } = await openPage(NursingPatient, providers, { id: 'a1' });
    await press('Medicines');
    await press('Held');
    expect(sent.length).toBe(0);
    await fill('reason', 'BP 90/60');
    await save();
    expect(sent[0].slice(3)).toEqual(['Held', 'BP 90/60']);
    expect(popup()).toBeNull();
  });

  it('sets the nurses of a ward', async () => {
    const { sent, providers } = start();
    const { press, save, popup } = await openPage(DutiesPage, providers);
    await press('Change');
    await press('Sister Rekha', 'dialog');
    await save();
    expect(sent[0].slice(2)).toEqual(['Morning', 'w1', ['n1']]);
    expect(popup()).toBeNull();
  });

  it('writes a handover for the chosen ward', async () => {
    sessionStorage.clear();
    const { sent, providers } = start();
    const { press, fill, save, popup } = await openPage(HandoverPage, providers);
    await press('Write handover');
    await fill('summary', 'Watch bed F-1');
    await save();
    expect(sent).toEqual([['writeHandover', 'w1', 'Watch bed F-1']]);
    expect(popup()).toBeNull();
  });
});
