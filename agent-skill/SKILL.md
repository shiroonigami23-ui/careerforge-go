---
name: resume-job-fit-scorer
description: Score a resume against a job description with a transparent, repeatable method. Returns a 0-100 fit score, keyword coverage, matched and missing keywords, section coverage and fix-first recommendations. Use when tailoring a resume, checking fit before applying, or comparing resume versions. Needs Node 18+.
---

# Résumé vs job description scorer

The scoring engine of [CareerForge](https://github.com/shiroonigami23-ui/careerforge-go), headless. Same formula, same numbers as the app. No install, no network, no API key: Node 18 or newer is the only requirement.

```bash
node scripts/score.mjs --resume resume.txt --jd job.txt
node scripts/score.mjs --resume resume.md --jd-text "We need Python, Docker and Kubernetes" --min 70
cat resume.txt | node scripts/score.mjs --resume - --jd job.txt --compact
```

Inputs are plain text or Markdown. **For PDF or DOCX, extract the text first** with your own file tools and pass the result; the script refuses binary formats rather than guessing. Output is JSON. Exit code 0 means scored, 1 means bad input, 2 means `quality_score` is below `--min`.

## What the numbers mean

```
fit = 0.45 × keyword coverage + 0.25 × section coverage
    + 1.2 × min(action verbs, 25) + 1.5 × min(quantified results, 20)      (capped at 100)
```

| Field | Meaning |
|---|---|
| `quality_score` | the fit score above; 75+ strong, 50–74 workable, below 50 needs work |
| `keyword_coverage` | share of the job description's top keywords (filler words removed) that also appear in the résumé; plurals match singulars, so `APIs` covers `API` |
| `section_score` | sections found out of six (contact, skills, experience, projects, education, certifications and so on) |
| `action_verb_count` | bullets that use past-tense verbs such as *built*, *led*, *reduced* |
| `quantified_achievement_count` | numbers and percentages in the résumé; phone numbers, e-mails, links and calendar years are not counted |
| `matched_keywords`, `missing_keywords` | the evidence behind coverage, most frequent in the job description first |
| `recommendations` | up to six fix-first suggestions |

The résumé is sectioned by its headings (SKILLS, EXPERIENCE, EDUCATION and similar). Put each heading on its own line; a résumé with no recognisable headings is scored as one block and loses section points.

## How to use the result

- Treat `missing_keywords` as a prompt to check, not text to paste. Add a keyword only where the person genuinely has that experience; never invent skills or metrics.
- Re-run after each edit and compare `quality_score` and `keyword_coverage`; the method is deterministic, so the same inputs always give the same output.
- Say plainly that this is a keyword-and-structure heuristic, not an applicant-tracking-system simulation and not a hiring prediction. It cannot judge how good the work is.

## Limits

- Keywords are single words. A phrase such as "machine learning" is scored as `machine` and `learning`.
- Short skills read: `ai ml js ts ui ux qa ci cd`. One-letter and ambiguous names (Go, R, C) are not read, because the résumé is lower-cased before scoring and "go" is also a common verb; write `Golang` if it matters.
- English text only.
- `scripts/engine/` is a copy of CareerForge's on-device engine; a test in the repository fails if the copies drift.

Details and worked numbers: `references/scoring.md`.
