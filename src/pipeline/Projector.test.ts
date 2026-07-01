import { Projector } from './Projector';
import { CanonicalProfile, RuntimeConfig } from '../types';

describe('Projector', () => {
  const mockProfile: CanonicalProfile = {
    candidate_id: '123',
    full_name: 'Sanvi Kumari',
    emails: ['sanvi@example.com'],
    phones: ['2025550123'], // Not normalized yet
    location: {},
    links: { other: [] },
    headline: null,
    years_experience: null,
    skills: [
      { name: ' TypeScript ', confidence: 100, sources: [] },
      { name: 'React', confidence: 100, sources: [] }
    ],
    experience: [],
    education: [],
    provenance: [],
    overall_confidence: 95
  };

  it('should map fields correctly', () => {
    const config: RuntimeConfig = {
      fields: [
        { path: 'name', from: 'full_name', type: 'string' },
        { path: 'primary_email', from: 'emails[0]', type: 'string' }
      ]
    };

    const result = Projector.project(mockProfile, config);
    expect(result.name).toBe('Sanvi Kumari');
    expect(result.primary_email).toBe('sanvi@example.com');
  });

  it('should apply per-field normalization for E.164 and canonical', () => {
    const config: RuntimeConfig = {
      fields: [
        { path: 'phone', from: 'phones[0]', type: 'string', normalize: 'E.164' },
        { path: 'top_skill', from: 'skills[0].name', type: 'string', normalize: 'canonical' }
      ]
    };

    const result = Projector.project(mockProfile, config);
    
    // Normalizer handles this depending on country code, assuming US default
    expect(result.phone).toBe('+12025550123'); 
    
    // canonicalizeSkill trims and lowercases
    expect(result.top_skill).toBe('typescript'); 
  });

  it('should validate against schema and throw if invalid', () => {
    const config: RuntimeConfig = {
      fields: [
        // Expecting a string but we map to an array
        { path: 'emails', type: 'string' }
      ]
    };

    expect(() => Projector.project(mockProfile, config)).toThrow(); // Zod error
  });

  it('should respect on_missing behavior', () => {
    const configOmit: RuntimeConfig = {
      on_missing: 'omit',
      fields: [
        { path: 'headline', type: 'string' }, // missing/null
        { path: 'name', from: 'full_name', type: 'string' }
      ]
    };

    const resultOmit = Projector.project(mockProfile, configOmit);
    expect(resultOmit.headline).toBeUndefined();
    expect(resultOmit.name).toBe('Sanvi Kumari');

    const configError: RuntimeConfig = {
      on_missing: 'error',
      fields: [
        { path: 'headline', type: 'string' }
      ]
    };
    expect(() => Projector.project(mockProfile, configError)).toThrow('Missing required field');
  });
});
