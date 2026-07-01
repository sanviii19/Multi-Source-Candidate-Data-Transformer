import { StructuredCSV } from './StructuredCSV';
import * as path from 'path';

describe('StructuredCSV', () => {
  it('should extract data from a valid CSV file', async () => {
    // Using the existing recruiter.csv in your data folder
    const csvPath = path.resolve(__dirname, '../../data/recruiter.csv');
    const source = new StructuredCSV(csvPath);
    
    const data = await source.extract();

    expect(data.length).toBeGreaterThan(0);
    expect(data[0]).toMatchObject({
      sourceName: 'recruiter_csv',
      full_name: 'Sanvi Kumari',
      emails: ['sanvikumari19@gmail.com'],
      phones: ['123-456-7890']
    });
    expect(data[0].experience![0]).toMatchObject({
      company: 'Eightfold',
      title: 'SWE Intern',
      start: '1970-01'
    });
  });

  it('should reject if the file is not found', async () => {
    const source = new StructuredCSV('invalid/path/to/nonexistent.csv');
    
    await expect(source.extract()).rejects.toThrow('File not found: invalid/path/to/nonexistent.csv');
  });
});
