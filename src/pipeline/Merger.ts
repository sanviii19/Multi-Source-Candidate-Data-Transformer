import { CanonicalProfile } from '../types';
import { Normalizer } from './Normalizer';

export interface ExtractedData {
  sourceName: string;
  candidate_id?: string;
  full_name?: string;
  emails?: string[];
  phones?: string[];
  headline?: string;
  skills?: string[];
  experience?: Array<{ company: string; title: string; start: string; end?: string; summary?: string }>;
  education?: Array<{ institution: string; degree?: string; field?: string; end_year?: number }>;
  links?: { linkedin?: string; github?: string; portfolio?: string; other?: string[] };
  location?: { city?: string; region?: string; country?: string };
}

export class Merger {
  static merge(extractedRecords: ExtractedData[]): CanonicalProfile {
    const profile: CanonicalProfile = {
      candidate_id: '',
      full_name: '',
      emails: [],
      phones: [],
      location: {},
      links: { other: [] },
      headline: null,
      years_experience: null,
      skills: [],
      experience: [],
      education: [],
      provenance: [],
      overall_confidence: 0
    };

    const emails = new Set<string>();
    const phones = new Set<string>();
    const skillMap = new Map<string, { confidence: number, sources: string[] }>();

    for (const record of extractedRecords) {
        if (record.candidate_id && !profile.candidate_id) {
             profile.candidate_id = record.candidate_id;
        }
        if (record.full_name && !profile.full_name) {
             profile.full_name = record.full_name;
             profile.provenance.push({ field: 'full_name', source: record.sourceName, method: 'first_seen' });
        }
        
        if (record.emails) {
            record.emails.forEach(e => {
                if (!emails.has(e)) {
                    emails.add(e);
                    profile.emails.push(e);
                    profile.provenance.push({ field: `emails[${profile.emails.length - 1}]`, source: record.sourceName, method: 'extracted' });
                }
            });
        }

        if (record.phones) {
             record.phones.forEach(p => {
                 const norm = Normalizer.normalizePhone(p) || p;
                 if (!phones.has(norm)) {
                     phones.add(norm);
                     profile.phones.push(norm);
                     profile.provenance.push({ field: `phones[${profile.phones.length - 1}]`, source: record.sourceName, method: 'normalized_E164' });
                 }
             });
        }

        if (record.skills) {
            record.skills.forEach(s => {
                const canon = Normalizer.canonicalizeSkill(s);
                if (skillMap.has(canon)) {
                    const existing = skillMap.get(canon)!;
                    if (!existing.sources.includes(record.sourceName)) {
                         existing.sources.push(record.sourceName);
                         existing.confidence = Math.min(100, existing.confidence + 20); // Boost confidence
                    }
                } else {
                    skillMap.set(canon, { confidence: 80, sources: [record.sourceName] });
                }
            });
        }

        if (record.links) {
            if (record.links.github && !profile.links.github) profile.links.github = record.links.github;
            if (record.links.linkedin && !profile.links.linkedin) profile.links.linkedin = record.links.linkedin;
        }

        if (record.experience) {
            record.experience.forEach(exp => {
                // simple deduplication based on company and title
                const exists = profile.experience.find(e => e.company === exp.company && e.title === exp.title);
                if (!exists) {
                    profile.experience.push({
                         ...exp,
                         start: Normalizer.normalizeDate(exp.start) || exp.start,
                         end: exp.end ? Normalizer.normalizeDate(exp.end) || exp.end : undefined
                    });
                }
            });
        }
    }

    profile.skills = Array.from(skillMap.entries()).map(([name, data]) => ({
        name,
        confidence: data.confidence,
        sources: data.sources
    }));

    if (!profile.candidate_id) {
        profile.candidate_id = profile.emails[0] ? profile.emails[0] : `cand_${Date.now()}`;
    }

    profile.overall_confidence = 85; 
    return profile;
  }
}
