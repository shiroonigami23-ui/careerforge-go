import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, '../scripts/score.mjs');
const ex = (f) => path.join(here, '../examples', f);
const run = (args, input) => {
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', input });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch { /* not JSON */ }
  return { code: r.status, json, err: r.stderr };
};

test('example résumé: the documented numbers', () => {
  const { code, json } = run(['--resume', ex('resume.txt'), '--jd', ex('job_description.txt')]);
  assert.equal(code, 0);
  assert.equal(json.quality_score, 70);
  assert.equal(json.keyword_coverage, 67);
  assert.equal(json.section_score, 100);
  assert.equal(json.action_verb_count, 5);
  assert.equal(json.quantified_achievement_count, 6);
  assert.deepEqual(json.missing_keywords, ['aws', 'cd', 'ci', 'redis', 'run']);
});

test('--min turns a low score into exit code 2', () => {
  assert.equal(run(['--resume', ex('resume.txt'), '--jd', ex('job_description.txt'), '--min', '90']).code, 2);
  assert.equal(run(['--resume', ex('resume.txt'), '--jd', ex('job_description.txt'), '--min', '60']).code, 0);
});

test('plurals, two-letter skills and phone numbers', () => {
  const r = run(['--resume', '-', '--jd-text', 'REST API pipeline ML'], 'SKILLS\nREST APIs, pipelines, ML\n\nEXPERIENCE\n- Call 9876543210 or +1 555 123 4567 in 2019-2023\n');
  assert.equal(r.code, 0);
  assert.equal(r.json.keyword_coverage, 100);
  assert.equal(r.json.quantified_achievement_count, 0);
});

test('binary formats and missing input are refused with exit 1', () => {
  assert.equal(run(['--resume', 'cv.pdf', '--jd-text', 'x']).code, 1);
  assert.equal(run(['--resume', ex('resume.txt')]).code, 1);
  assert.equal(run(['--resume', '-', '--jd-text', 'python'], '   ').code, 1);
  assert.equal(run(['--resume', 'nope.txt', '--jd-text', 'python']).code, 1);
});
