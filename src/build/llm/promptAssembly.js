import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatDataAvailabilityNotes } from './promptContext.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTEXT_DIR = path.resolve(__dirname, '../../../context');

async function readContextFile(...segments) {
  try {
    return await readFile(path.join(CONTEXT_DIR, ...segments), 'utf8');
  } catch {
    return '';
  }
}

// The raw source documents narrative calls are grounded in. Read once per
// generateNarratives.js run and passed to every artifact's *LLM function -
// cheap, small files, no need to re-read per call.
export async function loadNarrativeSources() {
  const [instructions, personas, recapTemplate, beatwriting] = await Promise.all([
    readContextFile('storytellinginstructions.md'),
    readContextFile('personas', 'gameday crew.md'),
    readContextFile('scripts', 'recapshow.md'),
    readContextFile('scripts', 'beatwriting.md'),
  ]);
  return { instructions, personas, recapTemplate, beatwriting };
}

// Combines the storytelling instructions + personas (system prompt) with
// the real-data context + availability notes + this artifact's own output
// contract (user prompt). `artifactInstructions` is where each *LLM
// function supplies its own specifics (which segments/fields to produce,
// the fixed persona roster, any extra reference text like the recap show
// template) - kept generic here so this one function serves all three
// artifacts.
export function assembleNarrativePrompt({ sources, dataContext, artifactInstructions, outputContractDescription }) {
  const systemPrompt = [
    'You are generating narrative content for a college football dynasty recap web app called "The Weekly Snap."',
    'Follow these storytelling instructions as your primary creative guide for narrative angles, tone, and formatting:',
    '',
    sources.instructions,
    '',
    'The four recurring personas you are writing for/as are defined here - stay strictly in these established voices, do not invent a fifth:',
    '',
    sources.personas,
    '',
    artifactInstructions,
  ].join('\n');

  const userPrompt = [
    '## DATA',
    '```json',
    JSON.stringify(dataContext, null, 2),
    '```',
    '',
    '## DATA AVAILABILITY (read before writing - do not violate these)',
    formatDataAvailabilityNotes(dataContext),
    '',
    '## OUTPUT CONTRACT',
    outputContractDescription,
    '',
    'Return ONLY valid JSON matching the response schema. No markdown fences, no commentary outside the JSON structure.',
  ].join('\n');

  return { systemPrompt, userPrompt };
}

// Byline journalism (the On10 national stories) isn't pundit dialogue, so it
// doesn't fit assembleNarrativePrompt's persona-voice framing - this is a
// parallel assembly that uses the editorial content-strategy doc
// (beatwriting.md) as the creative guide instead of the storytelling
// instructions + fixed personas.
export function assembleBeatWritingPrompt({ sources, dataContext, artifactInstructions, outputContractDescription }) {
  const systemPrompt = [
    'You are a national college football beat writer for a dynasty-save sports media site called "On10" (part of "The Weekly Snap").',
    'Follow this editorial content strategy as your guide for story angles - pick angles the real data below actually supports, never force an angle the data can\'t back up:',
    '',
    sources.beatwriting,
    '',
    artifactInstructions,
  ].join('\n');

  const userPrompt = [
    '## DATA',
    '```json',
    JSON.stringify(dataContext, null, 2),
    '```',
    '',
    '## DATA AVAILABILITY (read before writing - do not violate these)',
    formatDataAvailabilityNotes(dataContext),
    "- League-wide per-player attributes (recruit star ratings, dev traits, physical ratings) are NOT available for any team other than the user's own - ground national stories in what's actually here: Top 25 rankings/movement, records, polls, prestige, and team ratings for ranked teams, plus the user's own team's real recruiting/coaching/injury data.",
    '',
    '## OUTPUT CONTRACT',
    outputContractDescription,
    '',
    'Return ONLY valid JSON matching the response schema. No markdown fences, no commentary outside the JSON structure.',
  ].join('\n');

  return { systemPrompt, userPrompt };
}
