import { csvText, days, percent } from './reports-api';

describe('hospital report helpers', () => {
  it('formats occupancy and stay', () => {
    expect(percent(72.456)).toBe('72.5%');
    expect(percent(null)).toBe('–');
    expect(days(1)).toBe('1.0 day');
    expect(days(3.25)).toBe('3.3 days');
  });

  it('writes one CSV row per day', () => {
    const text = csvText({
      from: '2026-12-01', to: '2026-12-02', admissions: 1, cancelled: 0, discharges: 1, onAdvice: 1, onRequest: 0, referred: 0, deaths: 0,
      averageStay: 1, beds: 4, occupancy: 25, patientsNow: 0, byWard: [], byDoctor: [], topDiagnoses: [],
      byDay: [{ date: '2026-12-01', admissions: 1, discharges: 0, census: 1 }, { date: '2026-12-02', admissions: 0, discharges: 1, census: 0 }],
    });
    expect(text.split('\r\n')).toEqual(['Date,Admissions,Discharges,In-patients at midnight', '2026-12-01,1,0,1', '2026-12-02,0,1,0']);
  });
});
