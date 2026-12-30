# Scoring details

## Keywords

1. Lower-case the text and take words of three or more letters (letters, `+`, `#`, `-`), plus the two-letter skills `ai ml js ts ui ux qa ci cd`.
2. Drop 151 filler words (*and*, *the*, *experience*, *team*, *required*, …).
3. Count frequencies; keep the 80 most frequent, ties broken alphabetically.
4. A job-description keyword is **covered** when the résumé has the same word, or the same word with a plural `s` added or removed (`pipelines` ≈ `pipeline`). Words ending in `ss`, `us`, `sis` or `xis` are left alone.

`keyword_coverage` = covered ÷ distinct job-description keywords, rounded to a whole percent.

## Action verbs

Counted per occurrence: led, built, implemented, designed, optimized, improved, delivered, managed, developed, automated, migrated, scaled, launched, reduced, increased, created, engineered, architected, owned, streamlined, shipped, mentored, deployed, integrated, analyzed, refactored, accelerated, generated, coordinated, established, spearheaded, drove, resolved, trained, tested, maintained, researched (and the British spellings of optimized and analyzed). Base forms such as *design* or *research* are not counted because they are usually nouns.

## Quantified results

Every number, decimal or percentage in the résumé after removing e-mail addresses, links, phone numbers and four-digit years (1900–2099). `40%`, `12 services` and `2M` count as written; `2M` is not read as a number because the letter is attached.

## Worked example

Résumé with six sections, five action verbs and six numbers against a job description it covers two thirds of: `0.45 × 67 + 0.25 × 100 + 1.2 × 5 + 1.5 × 6 = 70.15`, shown as 70. Run `examples/` to reproduce it.
