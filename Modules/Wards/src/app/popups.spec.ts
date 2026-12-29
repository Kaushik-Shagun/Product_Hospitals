import { HttpErrorResponse } from '@angular/common/http';
import { openPage, refusal } from '../../../../Shared/testing';
import { Beds } from './beds';
import { Board } from './board';
import { IpdApi } from './ipd-api';
import { Wards } from './wards';

const bed = {
  id: 'b1', code: 'GW-01', wardId: 'w1', roomId: null, room: null, bedTypeId: 't1', bedType: 'General', dailyCharge: 800, state: 'Free', stateNote: null, stateChangedAt: null,
  stateChangedBy: null, isActive: true, patient: null,
};
const counts = { total: 1, free: 1, occupied: 0, cleaning: 0, blocked: 0 };
const ward = { id: 'w1', code: 'GW', name: 'General ward', floor: null, gender: 'Any', isActive: true, rooms: [{ id: 'r1', name: '101', isActive: true }] };

function start(over: Record<string, unknown> = {}) {
  const sent: unknown[][] = [];
  const note = (name: string, result: unknown) => async (...args: unknown[]) => {
    sent.push([name, ...args]);
    return result;
  };
  const api = {
    canSetUp: () => true, canChangeBeds: () => true, board: async () => ({ counts, wards: [{ ...ward, counts, beds: [bed] }] }), beds: async () => [bed], wards: async () => [ward],
    bedTypes: async () => [{ id: 't1', code: 'GEN', name: 'General', dailyCharge: 800, gstRate: null, suggestedDeposit: null, isActive: true }],
    setState: note('setState', bed), addBeds: note('addBeds', []), saveRoom: note('saveRoom', { id: 'r2', name: '102', isActive: true }), ...over,
  };
  return { sent, providers: [{ provide: IpdApi, useValue: api }] };
}

describe('Ward popups', () => {
  it('sets a bed from the board, and needs no save button for a taken bed', async () => {
    const { sent, providers } = start();
    const { press, save, popup } = await openPage(Board, providers);
    await press('GW-01');
    await press('Cleaning', 'dialog');
    await save();
    expect(sent).toEqual([['setState', 'b1', 'Cleaning', null]]);
    expect(popup()).toBeNull();
  });

  it('gives no save button for a bed with a patient', async () => {
    const taken = { ...bed, state: 'Occupied', patient: { admissionId: 'a1', number: 'IPD-1', name: 'Asha Verma', uhid: 'U-1', gender: 'Female', age: 34, admittedAt: '2026-12-28T05:00:00Z', doctor: 'Dr. Mehra' } };
    const { providers } = start({ board: async () => ({ counts, wards: [{ ...ward, counts, beds: [taken] }] }) });
    const { press, popup } = await openPage(Board, providers);
    await press('GW-01');
    expect(popup()!.textContent).toContain('Open the admission');
    expect(popup()!.querySelector('.yes')).toBeNull();
  });

  it('adds many beds at once and keeps the popup open when a number is taken', async () => {
    const { providers } = start({ addBeds: async () => { throw new HttpErrorResponse(refusal({ codes: ['GW-02 is already used.'] })); } });
    const { press, fill, save, popup } = await openPage(Beds, providers);
    await press('Add beds');
    await fill('codes', 'GW-02-04');
    expect(popup()!.querySelector('.yes')!.textContent!.trim()).toBe('Add 3 beds');
    await save();
    expect(popup()!.querySelector('.wrong')!.textContent).toContain('GW-02 is already used.');
    expect(popup()!.querySelector<HTMLInputElement>('[name=codes]')!.value).toBe('GW-02-04');
  });

  it('adds a room to its ward', async () => {
    const { sent, providers } = start();
    const { root, press, fill, save, popup } = await openPage(Wards, providers);
    await press('Add room');
    await fill('roomName', '102');
    await save();
    expect(sent).toEqual([['saveRoom', 'w1', '102', true, undefined]]);
    expect(popup()).toBeNull();
    expect(root.querySelector('.rooms')!.textContent).toContain('102');
  });
});
