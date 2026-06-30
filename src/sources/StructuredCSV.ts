import { Source } from '../pipeline/Pipeline';
import { ExtractedData } from '../pipeline/Merger';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';

export class StructuredCSV implements Source {
  name = 'recruiter_csv';

  constructor(private filePath: string) {}

  async extract(): Promise<ExtractedData[]> {
    if (!fs.existsSync(this.filePath)) {
      throw new Error(`File not found: ${this.filePath}`);
    }
    const fileContent = fs.readFileSync(this.filePath, 'utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
    });

    return records.map((row: any) => ({
      sourceName: this.name,
      full_name: row.name,
      emails: row.email ? [row.email] : [],
      phones: row.phone ? [row.phone] : [],
      experience: row.current_company ? [{
        company: row.current_company,
        title: row.title || 'Unknown',
        start: '1970-01' // Placeholder for missing data
      }] : []
    }));
  }
}
