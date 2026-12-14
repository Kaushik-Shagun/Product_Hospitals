import { bedCodes } from './ipd-api';

describe('bedCodes', () => {
  it('reads single numbers, lists and ranges, keeping leading zeros', () => {
    expect(bedCodes('gw-01-03')).toEqual(['GW-01', 'GW-02', 'GW-03']);
    expect(bedCodes('101A, 101B 102')).toEqual(['101A', '101B', '102']);
    expect(bedCodes('ICU1-2')).toEqual(['ICU1', 'ICU2']);
  });

  it('keeps a part as it is when it is not a sensible range', () => {
    expect(bedCodes('B-5-2')).toEqual(['B-5-2']);
    expect(bedCodes('  ')).toEqual([]);
  });
});
