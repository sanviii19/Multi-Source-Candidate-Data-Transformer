/**
 * generate-pdf.js  —  strict single-page A4
 * Run: node scripts/generate-pdf.js
 */
'use strict';

const PDFDocument = require('pdfkit');
const fs   = require('fs');
const path = require('path');

const OUTPUT = path.join(
  __dirname,
  '../docs/SanviKumari_sanvikumari19@gmail.com_Eightfold.pdf'
);

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 0, bottom: 0, left: 0, right: 0 },
  info: {
    Title:  'Multi-Source Candidate Data Transformer',
    Author: 'Sanvi Kumari',
  },
  autoFirstPage: true,
});
doc.pipe(fs.createWriteStream(OUTPUT));

// ── constants ─────────────────────────────────────────────────────────────────
const PW   = 595.28;          // A4 width
const PH   = 841.89;          // A4 height
const ML   = 28;              // left margin
const MR   = 28;              // right margin
const CW   = PW - ML - MR;   // content width  (539.28)

const C = {
  blueDark  : '#1E3A8A',
  blue      : '#1D4ED8',
  blueLight : '#DBEAFE',
  blueMid   : '#2563EB',
  dark      : '#111827',
  mid       : '#374151',
  muted     : '#6B7280',
  rule      : '#D1D5DB',
  white     : '#FFFFFF',
  altRow    : '#F0F4FF',
};

// ── primitive helpers (all Y is absolute) ─────────────────────────────────────

function rect(x, y, w, h, fill) {
  doc.save().rect(x, y, w, h).fill(fill).restore();
}

function line(x1, y1, x2, y2, color, width) {
  doc.save()
    .moveTo(x1, y1).lineTo(x2, y2)
    .strokeColor(color || C.rule).lineWidth(width || 0.5).stroke()
    .restore();
}

function txt(text, x, y, w, font, size, color, align) {
  doc.save()
    .font(font || 'Helvetica')
    .fontSize(size || 8)
    .fillColor(color || C.dark)
    .text(String(text), x, y, {
      width     : w,
      lineBreak : false,
      align     : align || 'left',
    })
    .restore();
}

function wrap(text, x, y, w, font, size, color) {
  doc.save()
    .font(font || 'Helvetica')
    .fontSize(size || 7.8)
    .fillColor(color || C.mid)
    .text(String(text), x, y, { width: w, lineGap: 1 })
    .restore();
  // return actual rendered height
  return doc.heightOfString(String(text), {
    font: font || 'Helvetica',
    fontSize: size || 7.8,
    width: w,
  });
}

// ── Section header band ───────────────────────────────────────────────────────
function secHead(label, y) {
  rect(ML, y, CW, 15, C.blueLight);
  rect(ML, y, 3, 15, C.blue);
  txt(label, ML + 7, y + 3.5, CW - 10, 'Helvetica-Bold', 8, C.blueDark);
  return y + 19;   // returns Y after the header
}

// ─────────────────────────────────────────────────────────────────────────────
//  HEADER BAND
// ─────────────────────────────────────────────────────────────────────────────
rect(0, 0, PW, 44, C.blueDark);

txt('Multi-Source Candidate Data Transformer', ML, 8, CW * 0.65, 'Helvetica-Bold', 13, C.white);
txt('Technical Design  |  Step 1  |  One-Pager', ML, 26, CW * 0.6, 'Helvetica', 7.5, '#93C5FD');

txt('Sanvi Kumari  |  sanvikumari19@gmail.com', ML, 14, CW, 'Helvetica', 7.5, '#93C5FD', 'right');
txt('Eightfold AI Assessment', ML, 27, CW, 'Helvetica', 7, '#93C5FD', 'right');

var Y = 50;

// ─────────────────────────────────────────────────────────────────────────────
//  SEC 1 — PIPELINE BREAKDOWN
// ─────────────────────────────────────────────────────────────────────────────
Y = secHead('1.  Pipeline Breakdown', Y);

// flow boxes
var steps = ['Ingest', 'Extract', 'Normalise', 'Merge', 'Confidence', 'Project', 'Validate'];
var boxW  = 62;
var boxH  = 17;
var gap   = 6;
var totalBoxW = steps.length * boxW + (steps.length - 1) * gap;
var bx    = ML + Math.floor((CW - totalBoxW) / 2);

steps.forEach(function(s, i) {
  var col = i % 2 === 0 ? C.blue : C.blueMid;
  rect(bx, Y, boxW, boxH, col);
  txt(s, bx, Y + 5, boxW, 'Helvetica-Bold', 7, C.white, 'center');
  if (i < steps.length - 1) {
    var ax = bx + boxW;
    var ay = Y + boxH / 2;
    doc.save()
      .moveTo(ax + 1, ay).lineTo(ax + gap - 1, ay)
      .strokeColor(C.muted).lineWidth(0.8).stroke()
      .moveTo(ax + gap - 3, ay - 2).lineTo(ax + gap, ay).lineTo(ax + gap - 3, ay + 2)
      .fill(C.muted)
      .restore();
  }
  bx += boxW + gap;
});
Y += boxH + 6;

// 6 compact one-liner numbered items  (bold label  +  body on same line)
var items1 = [
  ['Ingest & Extract',    'PDF sent as base64 inline blob to Gemini 2.5 Flash, returning structured JSON matching ExtractedData. CSV read row-by-row via csv-parse.'],
  ['Normalise',           'Phones -> E.164 (libphonenumber-js). Dates -> YYYY-MM. Skill names -> lowercase canonical. Country codes -> ISO-3166 alpha-2.'],
  ['Merge',               'Arrays (emails, phones, skills) are unioned. Scalars use first-non-null policy. Skills are deduped by a Map<canonical_name, {confidence, sources}>. Records are grouped under a shared key.'],
  ['Confidence',          'Skills from a skills section start at 95; inferred from experience at 80. Cross-source match = +10 boost (cap 100). overall_confidence = average of source confidences (default 90).'],
  ['Project',             'Projector reads RuntimeConfig (fields[], on_missing, include_confidence) and reshapes the canonical profile, supporting path remapping like emails[0] -> primary_email.'],
  ['Validate',            'on_missing: "null" emits null  |  "omit" drops key  |  "error" throws. Missing candidate_id is auto-generated as cand_<timestamp>.'],
];

items1.forEach(function(it, i) {
  var labelW = doc.widthOfString((i + 1) + '.  ' + it[0] + '  ', { font: 'Helvetica-Bold', fontSize: 7.5 });
  txt((i + 1) + '.', ML + 4, Y + 1, 12, 'Helvetica-Bold', 7.5, C.blue);
  txt(it[0], ML + 14, Y + 1, labelW, 'Helvetica-Bold', 7.5, C.dark);
  // body text flows after the label on the same line
  var bodyX = ML + 14 + labelW;
  var h = wrap(it[1], bodyX, Y + 1, CW - 14 - labelW, 'Helvetica', 7.5, C.mid);
  Y += Math.max(h, 10) + 3;
});

Y += 4;

// ─────────────────────────────────────────────────────────────────────────────
//  SEC 2 — CANONICAL SCHEMA TABLE
// ─────────────────────────────────────────────────────────────────────────────
Y = secHead('2.  Canonical Output Schema & Normalisation', Y);

var cols  = [ML, ML + 110, ML + 250, ML + 385];
var rowH  = 11;

// table header
rect(ML, Y, CW, 13, C.blueDark);
['Field', 'Type / Shape', 'Normalisation / Notes', ''].forEach(function(h, i) {
  txt(h, cols[i] + 3, Y + 3, (cols[i + 1] || ML + CW) - cols[i] - 4, 'Helvetica-Bold', 7, C.white);
});
Y += 13;

var schemaRows = [
  ['candidate_id',       'string',                             'emails[0]  or  cand_<timestamp>'],
  ['full_name',          'string',                             'As read by Gemini from the PDF'],
  ['headline',           'string | null',                      'Professional title / summary line'],
  ['emails',             'string[]',                           'Deduped; original casing preserved'],
  ['phones',             'string[]',                           'E.164 via libphonenumber-js'],
  ['location',           '{ city, region, country }',          'country -> ISO-3166 alpha-2'],
  ['links',              '{ linkedin, github, portfolio, other[] }', 'Extracted directly by Gemini'],
  ['years_experience',   'number | null',                      'Stated or derived from earliest start'],
  ['skills',             '[{ name, confidence, sources[] }]',  'Canonical lowercase; confidence 80-100'],
  ['experience',         '[{ company, title, start, end, summary }]', 'Dates -> YYYY-MM'],
  ['education',          '[{ institution, degree, field, end_year }]', ''],
  ['provenance',         '[{ field, source, method }]',        'Full per-field audit trail'],
  ['overall_confidence', 'number',                             'Average of per-source confidences; defaults to 90 if none provided'],

];

schemaRows.forEach(function(row, idx) {
  if (idx % 2 === 0) rect(ML, Y, CW, rowH, C.altRow);
  txt(row[0], cols[0] + 3, Y + 2.5, cols[1] - cols[0] - 4, 'Helvetica-Bold', 7,   C.dark);
  txt(row[1], cols[1] + 3, Y + 2.5, cols[2] - cols[1] - 4, 'Helvetica',      7,   C.blue);
  txt(row[2], cols[2] + 3, Y + 2.5, ML + CW - cols[2] - 3, 'Helvetica',      6.8, C.muted);
  Y += rowH;
});

Y += 6;

// ─────────────────────────────────────────────────────────────────────────────
//  SEC 3 & 4 — SIDE BY SIDE  (Merge Policy  |  Runtime Config)
// ─────────────────────────────────────────────────────────────────────────────
var colL  = ML;
var colR  = ML + CW / 2 + 5;
var halfW = CW / 2 - 5;
var startY34 = Y;

// --- Left: Merge & Conflict Resolution ---
var yL = secHead_half('3.  Merge & Conflict-Resolution', colL, halfW, startY34);

var mergeItems = [
  ['Match Key:',     'All records grouped under a shared key (candidate_1). Email-based dedup is a planned enhancement.'],
  ['Scalar Policy:', '"First non-null wins" — preserves high-quality Gemini data over CSV fallback.'],
  ['Array Policy:',  'Union + dedup. Emails/phones use Set; skills use Map<name,{confidence,sources}>.'],
  ['Boost:',         'Skills found in both sources get +10 confidence (capped at 100).'],
  ['Provenance:',    'Every write logged as { field, source, method } for audit trail.'],
];
mergeItems.forEach(function(it) {
  doc.save().circle(colL + 5, yL + 4.5, 1.8).fill(C.blue).restore();
  txt(it[0], colL + 10, yL, 68, 'Helvetica-Bold', 7.2, C.dark);
  var h = wrap(it[1], colL + 78, yL, halfW - 78, 'Helvetica', 7.2, C.mid);
  yL += Math.max(h, 10) + 2.5;
});

// --- Right: Runtime Config ---
var yR = secHead_half('4.  Runtime Custom-Output Config', colR, halfW, startY34);

var configItems = [
  ['fields[]:',          'Declares path, from (source, e.g. emails[0]), and type. Supports dot & bracket notation.'],
  ['on_missing:',        '"null" -> emit null  |  "omit" -> drop key  |  "error" -> throw.'],
  ['include_confidence:','Appends overall_confidence + full provenance array to output.'],
  ['Projection:',        'getValueByPath() converts brackets to dots; traverses canonical profile.'],
];
configItems.forEach(function(it) {
  doc.save().circle(colR + 5, yR + 4.5, 1.8).fill(C.blue).restore();
  txt(it[0], colR + 10, yR, 80, 'Helvetica-Bold', 7.2, C.dark);
  var h = wrap(it[1], colR + 90, yR, halfW - 90, 'Helvetica', 7.2, C.mid);
  yR += Math.max(h, 10) + 2.5;
});

Y = Math.max(yL, yR) + 6;

// vertical divider between cols
line(ML + CW / 2 + 2, startY34, ML + CW / 2 + 2, Y - 4, C.rule, 0.5);

// ─────────────────────────────────────────────────────────────────────────────
//  SEC 5 — EDGE CASES
// ─────────────────────────────────────────────────────────────────────────────
Y = secHead('5.  Edge Cases & Deliberate Descopes', Y);

var edgeCols = [ML, ML + CW / 2 + 5];
var edgeW    = CW / 2 - 8;
var edgeItems = [
  ['No contact info:',         'Synthetic candidate_id (cand_<ts>) keeps pipeline alive.'],
  ['Gemini non-JSON:',         'Strips markdown fences, retries parse; throws with 300-char debug snippet.'],
  ['Malformed phone:',         'libphonenumber-js fallback retains raw string — zero data loss.'],
  ['Scanned / image PDF:',     'Gemini has native OCR; reads image-based PDFs pdf-parse cannot.'],
  ['Missing resume sections:', 'Gemini returns null/[] — partial resumes produce valid partial profiles.'],
  ['Fuzzy name match (descoped):','Exact email is the only safe dedup key; fuzzy risks false positives.'],
];

var eCol = 0;
var eY   = [Y, Y];

edgeItems.forEach(function(it, i) {
  var c = i % 2;   // alternate columns
  var x = edgeCols[c];
  doc.save().circle(x + 5, eY[c] + 4.5, 1.8).fill(C.blue).restore();
  txt(it[0], x + 10, eY[c], 110, 'Helvetica-Bold', 7.2, C.dark);
  var h = wrap(it[1], x + 120, eY[c], edgeW - 120, 'Helvetica', 7.2, C.mid);
  eY[c] += Math.max(h, 10) + 2.5;
});

Y = Math.max(eY[0], eY[1]) + 4;

// vertical divider
line(ML + CW / 2 + 2, Y - Math.max(eY[0], eY[1]) + Y - 40, ML + CW / 2 + 2, Math.max(eY[0], eY[1]), C.rule, 0.5);

// ─────────────────────────────────────────────────────────────────────────────
//  FOOTER
// ─────────────────────────────────────────────────────────────────────────────
var footY = PH - 18;
line(ML, footY - 4, ML + CW, footY - 4, C.rule);
txt('Sanvi Kumari  |  sanvikumari19@gmail.com  |  Multi-Source Candidate Data Transformer  |  Eightfold AI',
    ML, footY, CW, 'Helvetica', 6.8, C.muted, 'center');

doc.end();
console.log('PDF written to', OUTPUT);
console.log('Content height used:', Y.toFixed(0), '/ 842 px');

// ── helper for half-width section headers ────────────────────────────────────
function secHead_half(label, x, w, y) {
  rect(x, y, w, 15, C.blueLight);
  rect(x, y, 3, 15, C.blue);
  txt(label, x + 7, y + 3.5, w - 10, 'Helvetica-Bold', 7.8, C.blueDark);
  return y + 19;
}
