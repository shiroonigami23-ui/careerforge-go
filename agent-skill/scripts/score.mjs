#!/usr/bin/env node
// score.mjs — résumé vs job description, the same numbers as the CareerForge app. Node >= 18, no install.
// Exit 0 = scored, 1 = bad input, 2 = quality_score is below --min.
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { processResume } from './engine/process.js';
import { buildQualityReport } from './engine/quality.js';

const USAGE = `score.mjs — score a résumé against a job description

  node score.mjs --resume resume.txt --jd job.txt [--min 70] [--compact]
  node score.mjs --resume resume.md --jd-text "We need Python and Docker"
  cat resume.txt | node score.mjs --resume - --jd job.txt

Inputs are plain text or Markdown. For PDF or DOCX, extract the text first and pass that.
Exit codes: 0 scored, 1 bad input, 2 quality_score below --min.`;

const fail = (msg) => { console.error(msg); process.exit(1); };

const opt = { min: 0, compact: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--resume') opt.resume = argv[++i];
  else if (a === '--jd') opt.jd = argv[++i];
  else if (a === '--jd-text') opt.jdText = argv[++i];
  else if (a === '--min') opt.min = Number(argv[++i]);
  else if (a === '--compact') opt.compact = true;
  else if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0); }
  else fail(`unknown option ${a}\n\n${USAGE}`);
}
if (!opt.resume || (!opt.jd && opt.jdText === undefined)) fail(USAGE);
if (opt.resume === '-' && opt.jd === '-') fail('only one of --resume and --jd can read standard input');
if (!Number.isFinite(opt.min)) fail('--min must be a number');

function readText(path) {
  if (path !== '-') {
    const ext = extname(path).toLowerCase();
    if (['.pdf', '.docx', '.doc', '.png', '.jpg', '.jpeg'].includes(ext)) {
      fail(`${path}: this tool reads plain text. Extract the text from the ${ext} file first and pass the result.`);
    }
  }
  try { return readFileSync(path === '-' ? 0 : path, 'utf8'); } catch (e) { fail(`${path}: ${e.message}`); }
}

const resumeText = readText(opt.resume);
const jdText = opt.jd ? readText(opt.jd) : opt.jdText;
if (!resumeText.trim()) fail('the résumé has no readable text');
if (!jdText.trim()) fail('the job description has no readable text');

const resume = processResume(resumeText);
const report = buildQualityReport({
  resume,
  jd: [{ section: 'job_description', chunk_text: jdText }],
});
if (!report) fail('could not score: no résumé content found');

console.log(JSON.stringify(report, null, opt.compact ? 0 : 2));
process.exit(report.quality_score < opt.min ? 2 : 0);
