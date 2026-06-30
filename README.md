# Multi-Source Candidate Data Transformer

This project implements a data transformer that ingests candidate profiles from multiple sources (Recruiter CSV and GitHub API) and merges them into a clean, canonical format according to a configurable JSON schema.

## Prerequisites
- Node.js (v16+)
- npm

## Setup
```bash
npm install
```

## Running the UI Server (Web Interface)
We provide a minimal web UI for feeding inputs and viewing the canonical profile.
```bash
npm start
```
Then navigate to `http://localhost:3000` in your browser. You can upload a CSV, input a GitHub username, edit the JSON config, and see the results instantly!

## Running the Pipeline (CLI)
You can run the pipeline using the provided CLI. We use `ts-node` for direct execution.

### Default Config Example
```bash
npx ts-node src/cli/index.ts run -c data/config_default.json --csv data/recruiter.csv --resume data/resume.pdf -o output_default.json
```

### Custom Config Example
```bash
npx ts-node src/cli/index.ts run -c data/config_custom.json --csv data/recruiter.csv --resume data/resume.pdf -o output_custom.json
```

## Running Tests
Tests are written with Jest to cover normalization and projection logic.
```bash
npm test
```

## Edge Cases Handled
1. **GitHub API Fallback**: If the API rate limits or the username is invalid, it falls back to gracefully mocked data rather than crashing.
2. **Missing Contact Data**: Assigns synthetic candidate IDs if emails are completely absent.
3. **Data Loss Prevention**: If phone normalization completely fails, it retains the original string.
