import { Source } from '../pipeline/Pipeline';
import { ExtractedData } from '../pipeline/Merger';
import * as fs from 'fs';
import pdfParse = require('pdf-parse');

export class UnstructuredResume implements Source {
  name = 'resume_pdf';

  private knownSkills = [
    'javascript', 'typescript', 'python', 'java', 'react', 'node.js', 
    'sql', 'aws', 'docker', 'kubernetes', 'mongodb', 'c++', 'go', 'rust', 'html', 'css'
  ];

  private sectionHeadings = [
    'EXPERIENCE', 'WORK EXPERIENCE', 'PROFESSIONAL EXPERIENCE', 
    'EDUCATION', 'SKILLS', 'TECHNICAL SKILLS', 'PROJECTS', 'CERTIFICATIONS'
  ];

  constructor(private filePath: string) {}

  async extract(): Promise<ExtractedData[]> {
    if (!fs.existsSync(this.filePath)) {
      throw new Error(`File not found: ${this.filePath}`);
    }

    const dataBuffer = fs.readFileSync(this.filePath);
    // @ts-ignore
    const data = await pdfParse(dataBuffer);
    
    const rawText = data.text;
    const lines = rawText.split('\n').map((l: string) => l.trim()).filter(Boolean);

    const sections = this.splitIntoSections(lines);

    let fullName = '';
    let emails: string[] = [];
    let phones: string[] = [];
    let links: any = { other: [] };
    let skillsFound = new Set<string>();

    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/i;
    const phoneRegex = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
    const urlRegex = /https?:\/\/[^\s]+/i;

    const emailMatches = rawText.match(new RegExp(emailRegex, 'g'));
    if (emailMatches) emails = Array.from(new Set(emailMatches));

    const phoneMatches = rawText.match(new RegExp(phoneRegex, 'g'));
    if (phoneMatches) phones = Array.from(new Set(phoneMatches));

    const urlMatches = rawText.match(new RegExp(urlRegex, 'g'));
    if (urlMatches) {
       urlMatches.forEach((url: string) => {
           if (url.includes('github.com')) links.github = url;
           else if (url.includes('linkedin.com')) links.linkedin = url;
           else links.other.push(url);
       });
    }

    for (const line of lines) {
      if (line.match(emailRegex) || line.match(phoneRegex) || line.match(urlRegex) || line.toLowerCase().includes('address')) continue;
      if (line.split(' ').length > 4) continue;
      fullName = line;
      break;
    }

    const experience: any[] = [];
    
    const skillsText = sections.get('SKILLS') || sections.get('TECHNICAL SKILLS') || { lines };
    const lowerSkillsText = skillsText.lines.join(' ').toLowerCase();
    
    for (const skill of this.knownSkills) {
       if (lowerSkillsText.includes(skill)) {
           skillsFound.add(skill);
       }
    }

    const expSection = sections.get('EXPERIENCE') || sections.get('WORK EXPERIENCE') || sections.get('PROFESSIONAL EXPERIENCE');
    if (expSection) {
        const dateRegex = /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\s*(?:-|to)\s*(?:Present|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})|\d{4}\s*(?:-|to)\s*(?:Present|\d{4})|\d{2}\/\d{4}\s*(?:-|to)\s*(?:Present|\d{2}\/\d{4})/i;
        
        expSection.lines.forEach((line, index) => {
           const dates = line.match(dateRegex);
           if (dates && index > 0) {
               const prevLine = expSection.lines[index - 1];
               const parts = prevLine.split(/[,|-]/);
               experience.push({
                   company: parts[0]?.trim() || 'Unknown',
                   title: parts.length > 1 ? parts[1]?.trim() : 'Unknown',
                   start: dates[0]
               });
           }
        });
    }

    return [{
        sourceName: this.name,
        full_name: fullName,
        emails,
        phones,
        links,
        skills: Array.from(skillsFound),
        experience
    }];
  }

  private splitIntoSections(lines: string[]): Map<string, { title: string, lines: string[] }> {
      const map = new Map<string, { title: string, lines: string[] }>();
      let currentSection = 'HEADER';
      map.set(currentSection, { title: currentSection, lines: [] });

      for (const line of lines) {
          const upperLine = line.toUpperCase().trim();
          if (this.sectionHeadings.includes(upperLine)) {
              currentSection = upperLine;
              map.set(currentSection, { title: currentSection, lines: [] });
          } else {
              map.get(currentSection)!.lines.push(line);
          }
      }
      return map;
  }
}
