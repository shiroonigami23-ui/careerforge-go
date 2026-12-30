// Port of internal/quality/report.go: resume-vs-JD quality report.

// Filler words that are never treated as job keywords (kept in sync with internal/quality/report.go).
const STOP_WORDS = new Set(`and the for are you our with from that this have your must should will role team years experience about using into build ability required strong need needs plus all any can has who what when where which how its not but also etc per out use via own may such more other their they them these those than then over well work working able good great nice new including include includes within across both each few most some very just like one two three year day days was were been being had having did does doing get gets got make makes made want wants looking seeking ideal candidate candidates job position responsibilities requirements preferred bonus knowledge skills understanding familiarity proven excellent solid hands while would could there here only same too why him her his she hers yours ours whom whose ever every many much less least based related relevant`.split(' '));
// Past-tense verbs that open strong résumé bullets. Base forms are left out on purpose:
// "engineer", "design" and "research" are usually nouns.
const ACTION_VERBS = new Set(`led built implemented designed optimized optimised improved delivered managed developed automated
migrated scaled launched reduced increased created engineered architected owned streamlined shipped mentored deployed
integrated analyzed analysed refactored accelerated generated coordinated established spearheaded drove resolved trained
tested maintained researched`.split(/\s+/));

// Two-letter skills that the three-letter word pattern misses. One-letter and ambiguous names
// ("Go", "R", "C") are not read: the résumé text is lower-cased before scoring, and "go" is also a verb.
const SHORT_SKILLS = /\b(?:ai|ml|js|ts|ui|ux|qa|ci|cd)\b/g;
const URL_RX = /(?:https?:\/\/|www\.)\S+|[\w.-]*(?:linkedin|github)\.com\S*/gi;
// A phone number as written on a résumé: groups of three or more digits, or one run of 10–12 digits.
const PHONE_STRIP_RX = /(?:\+\d{1,3}[\s-]?)?(?:\d{3,5}[\s-]\d{3,5}(?:[\s-]\d{2,5})?|\d{10,12})/g;
const YEAR_RX = /\b(?:19|20)\d{2}\b/g;

// "pipelines" matches "pipeline", "APIs" matches "api".
const fold = (w) => (w.length >= 4 && w.endsWith('s') && !/(?:ss|us|sis|xis)$/.test(w) ? w.slice(0, -1) : w);

// Emails, links, phone numbers and calendar years are not quantified achievements.
const stripNonAchievements = (text) => text
  .replace(/[\w.-]+@[\w.-]+/g, ' ').replace(URL_RX, ' ').replace(PHONE_STRIP_RX, ' ').replace(YEAR_RX, ' ');

export function extractKeywords(text) {
  const lower = String(text).toLowerCase();
  const found = (lower.match(/[a-z][a-z+#-]{2,}/g) || []).filter((w) => !STOP_WORDS.has(w));
  found.push(...(lower.match(SHORT_SKILLS) || []));
  const freq = new Map();
  found.forEach((t) => freq.set(t, (freq.get(t) || 0) + 1));
  return [...freq.entries()]
    .sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, 80)
    .map(([w]) => w);
}

// Same formula as the Fortran kernel / Go fallback in internal/native/coverage.
export const coveragePercent = (hits, total) => {
  if (total <= 0) return 0;
  const h = Math.min(Math.max(hits, 0), total);
  return Math.floor((h / total) * 100 + 0.5);
};

export function buildQualityReport(session) {
  if (!session || !session.resume?.length || !session.jd?.length) return null;
  const resumeText = session.resume.map((c) => c.chunk_text).join('\n');
  const jdText = session.jd.map((c) => c.chunk_text).join('\n');
  const sections = [...new Set(session.resume.map((c) => c.section).filter(Boolean))].sort();

  const resumeKeywords = extractKeywords(resumeText);
  const jdKeywords = extractKeywords(jdText);
  const resumeSet = new Set(resumeKeywords.map(fold));
  const jdSet = new Set(jdKeywords);
  const covered = (k) => resumeSet.has(fold(k));
  let hits = 0;
  jdSet.forEach((k) => { if (covered(k)) hits += 1; });
  const coverage = coveragePercent(hits, jdSet.size);

  const sectionScore = Math.min(100, sections.length < 6 ? Math.floor((sections.length / 6) * 100) : 100);
  const words = resumeText.toLowerCase().match(/[a-z]+/g) || [];
  const actionCount = words.filter((w) => ACTION_VERBS.has(w)).length;
  const quantified = (stripNonAchievements(resumeText).match(/\b\d+(?:\.\d+)?%?\b/g) || []).length;
  const hasEmail = /[\w.-]+@[\w.-]+/.test(resumeText);
  const hasPhone = /\+?\d[\d\s-]{8,}\d/.test(resumeText);
  const hasLinkedIn = resumeText.toLowerCase().includes('linkedin');

  const qualityScore = Math.min(100, Math.floor(coverage * 0.45 + sectionScore * 0.25
    + Math.min(actionCount, 25) * 1.2 + Math.min(quantified, 20) * 1.5));

  const matched = jdKeywords.filter(covered).slice(0, 12);
  const missing = jdKeywords.slice(0, 18).filter((k) => !covered(k)).slice(0, 8);

  const recommendations = [];
  if (coverage < 65) recommendations.push('Increase keyword overlap with the job description by tailoring skills, tools, and outcomes.');
  if (quantified < 8) recommendations.push('Add quantified impact metrics in experience bullets (percent, counts, time, revenue, latency).');
  if (actionCount < 10) recommendations.push('Rewrite bullets using stronger action verbs and clear ownership.');
  if (!hasLinkedIn) recommendations.push('Include LinkedIn URL in contact section for recruiter verification.');
  if (!hasEmail || !hasPhone) recommendations.push('Ensure both professional email and phone number are visible in contact header.');
  if (sectionScore < 70) recommendations.push('Improve section coverage: add clear Skills, Experience, Projects, and Education blocks.');

  return {
    quality_score: qualityScore,
    keyword_coverage: coverage,
    section_score: sectionScore,
    action_verb_count: actionCount,
    quantified_achievement_count: quantified,
    contact_checks: { email: hasEmail, phone: hasPhone, linkedin: hasLinkedIn },
    sections_detected: sections,
    matched_keywords: matched,
    missing_keywords: missing,
    recommendations,
  };
}
