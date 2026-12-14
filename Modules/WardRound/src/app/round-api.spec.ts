import { orderText, WardOrder } from './round-api';

const base: WardOrder = {
  id: '1', kind: 'Medicine', status: 'Active', text: 'Paracetamol 500 mg', dose: '1 tablet', route: 'Oral', times: ['08:00', '20:00'],
  asNeeded: false, note: null, startAt: '', endAt: null, orderedByName: 'Dr Mehta', orderedAt: '', stoppedAt: null, stoppedByName: null,
  stopReason: null,
};

describe('orderText', () => {
  it('spells out a medicine with dose, route and times', () => {
    expect(orderText(base)).toBe('Paracetamol 500 mg · 1 tablet · By mouth · 08:00, 20:00');
    expect(orderText({ ...base, times: [], asNeeded: true, route: 'IV' })).toBe('Paracetamol 500 mg · 1 tablet · IV · when needed (SOS)');
  });

  it('shows other orders as written', () => {
    expect(orderText({ ...base, kind: 'Diet', text: 'Soft diet' })).toBe('Soft diet');
  });
});
