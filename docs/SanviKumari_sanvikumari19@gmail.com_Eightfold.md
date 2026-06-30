# Multi-Source Candidate Data Transformer: Technical Design
**Candidate:** Sanvi Kumari | **Email:** sanvikumari19@gmail.com

## 1. Pipeline Breakdown
Our pipeline architecture is modeled as a standard ETL process to ensure robustness and determinism.
1. **Ingestion & Extraction:** Extractors read from structured (CSV) and unstructured (Resume PDF) sources, mapping raw formats to an intermediate `ExtractedData` interface.
2. **Normalization:** Individual fields are standardized (`E.164` for phones via `libphonenumber-js`, `YYYY-MM` for dates, and lowercase deduplication for skills).
3. **Merging:** Records are grouped by unique identifiers. For each group, fields are merged. 
4. **Conflict Resolution & Confidence:** We track `provenance` (field, source, method) for every selected value. Confidence is boosted when multiple sources agree on a value (e.g., skills). A deterministic policy resolves scalar conflicts.
5. **Projection:** A configuration-driven layer reshapes the canonical profile into the final requested schema.
6. **Validation:** Ensure the projected payload meets strict schema constraints (handling missing values via `on_missing` behavior: `null`, `omit`, or `error`).

## 2. Deterministic Hybrid Resume Extractor
Instead of relying on a non-deterministic LLM, we use a robust heuristic pipeline for Resume PDFs:
- **PDF Text Extraction:** `pdf-parse` converts the buffer to raw prose.
- **Section Detection:** Text is split logically by common headings (`EXPERIENCE`, `EDUCATION`, `SKILLS`).
- **Regex & Entity Extraction:** Emails, phones, and links are extracted globally using highly reliable regex patterns.
- **Heuristics & Dictionaries:** Skills are detected via a dictionary match across the text. Names are guessed as the first non-contact-info line. Dates for experience are parsed via regex from the experience sections.

## 3. Merge & Conflict-Resolution Policy
- **Keys:** Match records based on exact `email` match or a shared `candidate_id`.
- **Policy:** Arrays (like skills, emails) are unioned. Objects and scalars prioritize the first non-null seen or a predefined source weight.
- **Confidence:** Base confidence is assigned per source/method (e.g., Email Regex = 100). If multiple sources report the same skill, the confidence score for that skill is cumulatively boosted (up to 100).

## 4. Runtime Custom-Output Config
The pipeline natively processes into the Canonical Schema. The final step passes this record and the `RuntimeConfig` to a `Projector`. The Projector:
1. Selects fields based on `config.fields`.
2. Remaps nested paths (e.g., `emails[0]` to `primary_email`) using the `from` property.
3. Applies missing value logic (`config.on_missing`). If set to `error` and a required field is empty, it crashes the projection for that candidate cleanly; if `omit`, the key is removed; if `null`, it emits `null`.

## 5. Edge Cases
1. **Missing Sections (PDF):** Handled gracefully. If `EXPERIENCE` is missing, experience array is empty; skills are still searched globally.
2. **Missing Contact Info:** Generates a synthetic `candidate_id` if email is absent, ensuring the pipeline doesn't crash on unidentifiable records.
3. **Malformed Phones:** `libphonenumber-js` will attempt to parse. If it fails completely, we retain the original string to prevent data loss while maintaining robustness.
4. *(Descoped)* **Fuzzy Matching Name/Company:** We only exact-match emails to group candidates. Fuzzy matching names across sources risks false positives.
