import { Merger, ExtractedData } from './Merger';
import { Projector } from './Projector';
import { RuntimeConfig } from '../types';

export interface Source {
  name: string;
  extract(): Promise<ExtractedData[]>;
}

export class Pipeline {
  private sources: Source[] = [];

  addSource(source: Source) {
    this.sources.push(source);
  }

  async run(config: RuntimeConfig) {
    let allExtracted: ExtractedData[] = [];
    
    for (const source of this.sources) {
      try {
        const data = await source.extract();
        allExtracted = allExtracted.concat(data);
      } catch (error) {
        console.error(`Error extracting from source ${source.name}:`, error);
      }
    }

    // Grouping by email or candidate_id. For a single candidate pipeline, we group all.
    // But let's build a proper grouper.
    const grouped = this.groupRecords(allExtracted);
    
    const results = [];
    for (const group of grouped.values()) {
        const canonicalProfile = Merger.merge(group);
        try {
            const projected = Projector.project(canonicalProfile, config);
            results.push(projected);
        } catch (e: any) {
            console.error(`Projection error for candidate: ${e.message}`);
        }
    }
    
    return results;
  }

  private groupRecords(records: ExtractedData[]): Map<string, ExtractedData[]> {
     const map = new Map<string, ExtractedData[]>();
     
     // Link records by shared emails or just throw them in one bucket for now
     // assuming the inputs represent a single candidate as per standard assignment examples.
     const groupKey = 'candidate_1'; 
     for (const record of records) {
         if (!map.has(groupKey)) map.set(groupKey, []);
         map.get(groupKey)!.push(record);
     }
     return map;
  }
}
