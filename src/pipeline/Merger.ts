import { CanonicalProfile } from '../types';
import { Normalizer } from './Normalizer';

export interface ExtractedData {
  sourceName: string;
  candidate_id?: string;
  full_name?: string;
  emails?: string[];
  phones?: string[];
  headline?: string;
  overall_confidence?: number;
  skills?: Array<{ name: string; confidence?: number }>;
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
                const skillName = typeof s === 'string' ? s : s.name;
                const skillConfidence = typeof s === 'object' && s.confidence ? s.confidence : 80;
                const canon = Normalizer.canonicalizeSkill(skillName);

                if (skillMap.has(canon)) {
                    const existing = skillMap.get(canon)!;
                    if (!existing.sources.includes(record.sourceName)) {
                         existing.sources.push(record.sourceName);
                         // Use the AI's confidence, giving a small boost if found in multiple sources
                         existing.confidence = Math.min(100, Math.max(existing.confidence, skillConfidence) + 10);
                    }
                } else {
                    skillMap.set(canon, { confidence: skillConfidence, sources: [record.sourceName] });
                }
            });
        }

        if (record.headline && !profile.headline) {
            profile.headline = record.headline;
            profile.provenance.push({ field: 'headline', source: record.sourceName, method: 'extracted' });
        }

        if (record.location) {
            if (record.location.city && !profile.location.city) profile.location.city = record.location.city;
            if (record.location.region && !profile.location.region) profile.location.region = record.location.region;
            if (record.location.country && !profile.location.country) {
                profile.location.country = record.location.country;
                profile.provenance.push({ field: 'location', source: record.sourceName, method: 'extracted' });
            }
        }

        if (record.links) {
            if (record.links.github && !profile.links.github) profile.links.github = record.links.github;
            if (record.links.linkedin && !profile.links.linkedin) profile.links.linkedin = record.links.linkedin;
            if (record.links.portfolio && !profile.links.portfolio) profile.links.portfolio = record.links.portfolio;
            if (record.links.other) {
                record.links.other.forEach(url => {
                    if (!profile.links.other.includes(url)) profile.links.other.push(url);
                });
            }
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

        if (record.education) {
            record.education.forEach(edu => {
                const exists = profile.education.find(
                    e => e.institution === edu.institution && e.degree === edu.degree
                );
                if (!exists) {
                    profile.education.push(edu);
                    profile.provenance.push({ field: 'education', source: record.sourceName, method: 'extracted' });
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

    // Derive years_experience from experience entries if not explicitly provided
    if (profile.years_experience === null && profile.experience.length > 0) {
        const starts = profile.experience
            .map(e => parseInt(e.start?.slice(0, 4)))
            .filter(y => !isNaN(y));
        if (starts.length > 0) {
            const earliest = Math.min(...starts);
            profile.years_experience = Math.max(0, new Date().getFullYear() - earliest);
            profile.provenance.push({ field: 'years_experience', source: 'computed', method: 'derived_from_experience' });
        }
    }

    const confidences = extractedRecords.map(r => r.overall_confidence).filter(c => c !== undefined) as number[];
    profile.overall_confidence = confidences.length > 0 
        ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length) 
        : 90; 

    return profile;
  }
}
