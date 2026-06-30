import { Command } from 'commander';
import { Pipeline } from '../pipeline/Pipeline';
import { StructuredCSV } from '../sources/StructuredCSV';
import { UnstructuredResume } from '../sources/UnstructuredResume';
import { RuntimeConfig } from '../types';
import * as fs from 'fs';
import * as path from 'path';

const program = new Command();

program
  .name('eightfold-transformer')
  .description('Multi-Source Candidate Data Transformer')
  .version('1.0.0');

program
  .command('run')
  .description('Run the pipeline with given inputs and config')
  .requiredOption('-c, --config <path>', 'Path to runtime config JSON')
  .option('--csv <path>', 'Path to recruiter CSV')
  .option('--resume <path>', 'Path to Resume PDF')
  .option('-o, --out <path>', 'Output JSON file path (defaults to stdout)')
  .action(async (options) => {
    try {
      const configStr = fs.readFileSync(path.resolve(options.config), 'utf-8');
      const config: RuntimeConfig = JSON.parse(configStr);

      const pipeline = new Pipeline();

      if (options.csv) {
        pipeline.addSource(new StructuredCSV(path.resolve(options.csv)));
      }

      if (options.resume) {
        pipeline.addSource(new UnstructuredResume(path.resolve(options.resume)));
      }

      // Hack to check private property for demo CLI
      const anyPipeline = pipeline as any;
      if (anyPipeline.sources.length === 0) {
        console.error("Please provide at least one source (--csv or --resume).");
        process.exit(1);
      }

      const results = await pipeline.run(config);

      const outputStr = JSON.stringify(results, null, 2);
      
      if (options.out) {
        fs.writeFileSync(path.resolve(options.out), outputStr);
        console.log(`Output written to ${options.out}`);
      } else {
        console.log(outputStr);
      }
    } catch (e: any) {
      console.error('Error running pipeline:', e.message);
      process.exit(1);
    }
  });

program.parse();
