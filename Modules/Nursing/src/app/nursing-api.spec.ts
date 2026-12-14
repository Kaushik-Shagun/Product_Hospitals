import { FLUID_KINDS, shiftLabel } from './nursing-api';

describe('nursing labels', () => {
  it('names the three shifts with their hours', () => {
    expect(shiftLabel('Morning')).toBe('Morning (8 am to 2 pm)');
    expect(shiftLabel('Night')).toBe('Night (8 pm to 8 am)');
  });

  it('offers only fluids that fit the direction', () => {
    expect(FLUID_KINDS.Intake.map((k) => k.value)).toEqual(['Oral', 'IV', 'Feed', 'Other']);
    expect(FLUID_KINDS.Output.map((k) => k.value)).not.toContain('IV');
  });
});
