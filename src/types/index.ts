export interface CanonicalProfile {
  candidate_id: string;
  full_name: string;
  emails: string[];
  phones: string[];
  location: {
    city?: string;
    region?: string;
    country?: string; // ISO-3166 alpha-2
  };
  links: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
    other: string[];
  };
  headline: string | null;
  years_experience: number | null;
  skills: Array<{ name: string; confidence: number; sources: string[] }>;
  experience: Array<{ company: string; title: string; start: string; end?: string; summary?: string }>;
  education: Array<{ institution: string; degree?: string; field?: string; end_year?: number }>;
  provenance: Array<{ field: string; source: string; method: string }>;
  overall_confidence: number;
}

export type OnMissingBehavior = 'null' | 'omit' | 'error';

export interface FieldConfig {
  path: string;      // The output field name
  from?: string;     // The canonical path (e.g. emails[0])
  type: string;      // The output type (e.g., string, string[])
  required?: boolean;
  normalize?: string;// Normalization type (e.g., E164, canonical)
}

export interface RuntimeConfig {
  fields: FieldConfig[];
  include_confidence?: boolean;
  on_missing?: OnMissingBehavior;
}

export interface SourceData {
  sourceName: string;
  data: any;
}
