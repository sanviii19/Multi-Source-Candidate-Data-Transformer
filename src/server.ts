import * as dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { Pipeline } from './pipeline/Pipeline';
import { StructuredCSV } from './sources/StructuredCSV';
import { UnstructuredResume } from './sources/UnstructuredResume';
import { RuntimeConfig } from './types';

const app = express();
// Allow multiple files: one for CSV, one for Resume PDF
const upload = multer({ dest: 'uploads/' });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.post('/api/transform', upload.any(), async (req, res) => {
  try {
    const { config } = req.body;
    
    let parsedConfig: RuntimeConfig;
    try {
      parsedConfig = JSON.parse(config);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid config JSON format' });
    }

    const pipeline = new Pipeline();
    
    const files = (req.files as Express.Multer.File[]) || [];
    const csvFile = files.find(f => f.fieldname === 'csv');
    const resumeFile = files.find(f => f.fieldname === 'resume');

    if (csvFile) {
      pipeline.addSource(new StructuredCSV(csvFile.path));
    }

    if (resumeFile) {
      pipeline.addSource(new UnstructuredResume(resumeFile.path));
    }

    const anyPipeline = pipeline as any;
    if (anyPipeline.sources.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one source (CSV or Resume PDF)' });
    }

    const results = await pipeline.run(parsedConfig);
    
    // Cleanup
    if (csvFile) fs.unlinkSync(csvFile.path);
    if (resumeFile) fs.unlinkSync(resumeFile.path);

    res.json(results);
  } catch (error: any) {
    console.error("Pipeline Error:", error);
    const files = (req.files as Express.Multer.File[]) || [];
    const csvFile = files.find(f => f.fieldname === 'csv');
    const resumeFile = files.find(f => f.fieldname === 'resume');
    
    if (csvFile && fs.existsSync(csvFile.path)) fs.unlinkSync(csvFile.path);
    if (resumeFile && fs.existsSync(resumeFile.path)) fs.unlinkSync(resumeFile.path);
    
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
