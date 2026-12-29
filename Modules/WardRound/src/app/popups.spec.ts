import { openPage } from '../../../../Shared/testing';
import { DischargeApi } from './discharge-api';
import { DischargeSummaryPanel } from './discharge';
import { RoundPatient } from './patient';
import { RoundApi } from './round-api';

const order = {
  id: 'o1', kind: 'Medicine', status: 'Active', text: 'Paracetamol 500 mg', dose: '1 tablet', route: 'Oral', times: ['08:00'], asNeeded: false, note: null, startAt: '2026-12-29T05:00:00Z',
  endAt: null, orderedByName: 'Dr. Mehra', orderedAt: '2026-12-29T05:00:00Z', stoppedAt: null, stoppedByName: null, stopReason: null,
};
const admission = {
  id: 'a1', number: 'IPD-1', status: 'Admitted', admittedAt: '2026-12-28T05:00:00Z', patientName: 'Asha Verma', patientUhid: 'U-1', patientGender: 'Female', patientAge: 34, bedCode: 'F-1',
  wardName: 'Female ward', treatingDoctorName: 'Dr. Mehra', reason: 'Fever', provisionalDiagnosis: null, admittingDoctorName: 'Dr. Mehra', days: 2,
};
const summary = {
  status: 'Draft', type: 'Normal', version: 1, canSign: true, rowVersion: 'v1', finalDiagnosis: 'Viral fever', finalIcd10: null, medicines: [], signedAt: null, amendReason: null,
  writtenByName: 'Dr. Mehra', writtenAt: '2026-12-29T05:00:00Z',
};

function start(current: object | null = summary) {
  const sent: unknown[][] = [];
  const note = (name: string, result: unknown) => async (...args: unknown[]) => {
    sent.push([name, ...args]);
    return result;
  };
  const round = {
    isDoctor: () => true, readsNursing: () => false, sendsRequests: () => true, admission: async () => admission, notes: async () => [], orders: async () => [order], requests: async () => [],
    addOrder: note('addOrder', { ...order, id: 'o2' }), stopOrder: note('stopOrder', { ...order, status: 'Stopped', stoppedAt: '2026-12-29T06:00:00Z' }),
    addNote: note('addNote', { id: 'n1', at: '2026-12-29T06:00:00Z', doctorName: 'Dr. Mehra', findings: 'Better', plan: null, editedAt: null, canEdit: true }),
    sendRequest: note('sendRequest', { id: 'q1', target: 'Pharmacy', status: 'Sent', urgent: false, lines: [], note: null, sentAt: '2026-12-29T06:00:00Z', byName: 'Dr. Mehra' }),
  };
  const discharge = {
    summary: async () => current, searchesDiagnoses: () => false, save: note('save', { ...summary, rowVersion: 'v2' }), sign: note('sign', { ...summary, status: 'Signed' }),
    amend: note('amend', { ...summary, amendReason: 'Wrong date' }), signature: async () => ({ qualification: null, registration: null }),
  };
  return { sent, providers: [{ provide: RoundApi, useValue: round }, { provide: DischargeApi, useValue: discharge }] };
}

describe('Ward round popups', () => {
  it('adds an order with the quick times', async () => {
    const { sent, providers } = start();
    const { press, fill, save, popup } = await openPage(RoundPatient, providers, { id: 'a1' });
    await press('Add an order');
    await fill('text', 'Cefixime 200 mg');
    await press('Twice a day', 'dialog');
    expect(popup()!.querySelector<HTMLInputElement>('[name=times]')!.value).toBe('08:00 20:00');
    await save();
    expect(sent[0][2]).toMatchObject({ kind: 'Medicine', text: 'Cefixime 200 mg', times: '08:00 20:00' });
    expect(popup()).toBeNull();
  });

  it('asks before an order is stopped', async () => {
    const { sent, providers } = start();
    const { root, press, save } = await openPage(RoundPatient, providers, { id: 'a1' });
    await press('Stop');
    expect(sent.length).toBe(0);
    await save();
    expect(sent).toEqual([['stopOrder', 'a1', 'o1', null]]);
    expect(root.textContent).toContain('No active orders.');
  });

  it('adds a round note', async () => {
    const { sent, providers } = start();
    const { root, press, fill, save } = await openPage(RoundPatient, providers, { id: 'a1' });
    await press('Add a round note');
    await fill('findings', 'Better');
    await save();
    expect(sent).toEqual([['addNote', 'a1', 'Better', null, null]]);
    expect(root.querySelector('.note')!.textContent).toContain('Better');
  });

  it('sends chosen medicines with their units', async () => {
    const { sent, providers } = start();
    const { press, settle, save, popup } = await openPage(RoundPatient, providers, { id: 'a1' });
    await press('Send to Pharmacy');
    await press('Paracetamol', 'dialog');
    const units = popup()!.querySelector<HTMLInputElement>('.units input')!;
    units.value = '10';
    units.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    await save();
    expect(sent[0][2]).toMatchObject({ target: 'Pharmacy', lines: [{ orderId: 'o1', quantity: 10 }] });
  });

  it('never signs a summary by accident', async () => {
    const { sent, providers } = start();
    const { press, settle, save, popup } = await openPage(DischargeSummaryPanel, providers, { admissionId: 'a1' });
    await press('Continue the summary');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    popup()!.querySelector('[name=dx]')!.dispatchEvent(enter);
    await settle();
    expect(enter.defaultPrevented).toBe(true);
    await save();
    expect(sent.map((s) => s[0])).toEqual(['save']);
    await press('Continue the summary');
    await press('Save and sign');
    expect(sent.map((s) => s[0])).toEqual(['save', 'save', 'sign']);
    expect(popup()).toBeNull();
  });

  it('needs a reason to amend a signed summary, then opens it', async () => {
    const { sent, providers } = start({ ...summary, status: 'Signed' });
    const { press, fill, save, popup } = await openPage(DischargeSummaryPanel, providers, { admissionId: 'a1' });
    await press('Amend');
    expect(popup()!.querySelector<HTMLButtonElement>('.yes')!.disabled).toBe(true);
    await fill('amendWhy', 'Wrong date');
    await save();
    expect(sent).toEqual([['amend', 'a1', 'Wrong date', 'v1']]);
    expect(popup()!.textContent).toContain('Amending: Wrong date');
  });
});
