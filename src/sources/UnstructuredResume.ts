import { Source } from '../pipeline/Pipeline';
import { ExtractedData } from '../pipeline/Merger';
import * as fs from 'fs';
import * as path from 'path';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * UnstructuredResume — uses the Gemini API (gemini-1.5-flash) to read a
 * PDF resume and return data in the canonical ExtractedData schema.
 *
 * Instead of brittle regex / pdf-parse heuristics, Gemini reads the entire
 * PDF (sent as an inline base64 blob) and returns a structured JSON object
 * that maps directly to our CanonicalProfile fields.
 */
export class UnstructuredResume implements Source {
  name = 'resume_pdf';

  private genAI: GoogleGenerativeAI;

  constructor(private filePath: string) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new Error(
        '❌  GEMINI_API_KEY is not set. Please add it to your .env file.\n' +
        '   Get a free key at: https://aistudio.google.com/app/apikey'
      );
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  async extract(): Promise<ExtractedData[]> {
    if (!fs.existsSync(this.filePath)) {
      throw new Error(`File not found: ${this.filePath}`);
    }

    // Read the PDF as base64
    const pdfBuffer = fs.readFileSync(this.filePath);
    const pdfBase64 = pdfBuffer.toString('base64');
    const mimeType = 'application/pdf';

    const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `You are an expert resume parser. Analyze the attached PDF resume and extract all candidate information.

Return ONLY a valid JSON object (no markdown, no code fences, no explanation) with this EXACT structure:

{
  "full_name": "string — candidate's full name",
  "overall_confidence": "number (0-100) — AI's confidence in extraction accuracy",
  "headline": "string or null — professional title / summary headline",
  "emails": ["array of email addresses found"],
  "phones": ["array of phone numbers in E.164 format if possible, e.g. +919876543210"],
  "location": {
    "city": "string or null",
    "region": "string or null",
    "country": "ISO-3166 alpha-2 country code or null, e.g. IN, US, GB"
  },
  "links": {
    "linkedin": "LinkedIn URL or null",
    "github": "GitHub URL or null",
    "portfolio": "portfolio/personal website URL or null",
    "other": ["any other URLs"]
  },
  "years_experience": "number (total years of professional experience) or null",
  "skills": [
    {
      "name": "canonical skill name e.g. TypeScript, React, Docker",
      "confidence": 90,
      "sources": ["resume_pdf"]
    }
  ],
  "experience": [
    {
      "company": "Company name",
      "title": "Job title",
      "start": "YYYY-MM format or YYYY if month unknown",
      "end": "YYYY-MM or YYYY or null if current/present",
      "summary": "Brief 1-2 sentence summary of role and achievements"
    }
  ],
  "education": [
    {
      "institution": "University/College name",
      "degree": "e.g. Bachelor of Technology, Master of Science",
      "field": "e.g. Computer Science, Electrical Engineering",
      "end_year": 2023
    }
  ]
}

Rules:
- Extract ALL skills mentioned (programming languages, frameworks, tools, platforms, soft skills).
- For skills confidence: 95 if explicitly listed in a skills section, 80 if inferred from experience.
- For experience dates, use YYYY-MM format. If only year is known, use YYYY-01.
- If a field has no data, use null for scalars or [] for arrays.
- Do NOT invent data. Only include what is actually present in the resume.
- Return pure JSON only — no markdown, no \`\`\`json fences.`;

    const result = await model.generateContent([
      { text: prompt },
      {
        inlineData: {
          mimeType,
          data: pdfBase64,
        },
      },
    ]);

    const responseText = result.response.text().trim();

    // Strip any accidental markdown code fences Gemini might include
    const cleaned = responseText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      console.error('⚠️  Gemini returned non-JSON response:', responseText.slice(0, 500));
      throw new Error(`Gemini did not return valid JSON. Raw response:\n${responseText.slice(0, 300)}`);
    }

    // Map the Gemini response to ExtractedData
    const extracted: ExtractedData = {
      sourceName: this.name,
      overall_confidence: typeof parsed.overall_confidence === 'number' ? parsed.overall_confidence : undefined,
      full_name: parsed.full_name || '',
      headline: parsed.headline || undefined,
      emails: Array.isArray(parsed.emails) ? parsed.emails : [],
      phones: Array.isArray(parsed.phones) ? parsed.phones : [],
      location: parsed.location || {},
      links: {
        linkedin: parsed.links?.linkedin || undefined,
        github: parsed.links?.github || undefined,
        portfolio: parsed.links?.portfolio || undefined,
        other: Array.isArray(parsed.links?.other) ? parsed.links.other : [],
      },
      skills: Array.isArray(parsed.skills)
        ? parsed.skills.map((s: any) => typeof s === 'string' ? { name: s } : { name: s.name, confidence: s.confidence })
        : [],
      experience: Array.isArray(parsed.experience)
        ? parsed.experience.map((exp: any) => ({
            company: exp.company || 'Unknown',
            title: exp.title || 'Unknown',
            start: exp.start || '',
            end: exp.end || undefined,
            summary: exp.summary || undefined,
          }))
        : [],
      education: Array.isArray(parsed.education)
        ? parsed.education.map((edu: any) => ({
            institution: edu.institution || 'Unknown',
            degree: edu.degree || undefined,
            field: edu.field || undefined,
            end_year: edu.end_year ? Number(edu.end_year) : undefined,
          }))
        : [],
    };

    console.log(`✅  Gemini extracted resume for: ${extracted.full_name}`);
    return [extracted];
  }
}
