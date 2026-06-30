import { Normalizer } from './Normalizer';

describe('Normalizer', () => {
  it('should format valid US phone numbers to E.164', () => {
    expect(Normalizer.normalizePhone('202-555-0123')).toBe('+12025550123');
    expect(Normalizer.normalizePhone('(202) 555-0123')).toBe('+12025550123');
  });

  it('should return null if completely invalid phone', () => {
    expect(Normalizer.normalizePhone('invalid')).toBeNull();
  });

  it('should parse and format dates to YYYY-MM', () => {
    expect(Normalizer.normalizeDate('2023-01-15T00:00:00.000Z')).toBe('2023-01');
    expect(Normalizer.normalizeDate('Jan 2023')).toBe('2023-01');
    expect(Normalizer.normalizeDate('invalid date')).toBe('invalid date');
  });

  it('should canonicalize skills', () => {
    expect(Normalizer.canonicalizeSkill(' TypeScript ')).toBe('typescript');
    expect(Normalizer.canonicalizeSkill('React.js')).toBe('react.js');
  });
});
