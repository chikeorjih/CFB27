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

// The three raw source documents every narrative call is grounded in. Read
// once per generateNarratives.js run and passed to every artifact's *LLM
// function - cheap, small files, no need to re-read per call.
export async function loadNarrativeSources() {
  const [instructions, personas, recapTemplate] = await Promise.all([
    readContextFile('storytelling instructions.md'),
    readContextFile('personas', 'gameday crew.md'),
    readContextFile('scripts', 'recap show.md'),
  ]);
  return { instructions, personas, recapTemplate };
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
