import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatDataAvailabilityNotes } from './promptContext.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTEXT_DIR = path.resolve(__dirname, '../../../context');

// Applies to every narrative artifact (pundit takes, recap show, gameday
// preview, national stories, the Beat Report article) - the DATA section
// below still contains real numeric overall ratings for grounding/judgment,
// but none of that should leak into the prose as a raw "NN-rated" or "NN
// overall" figure. Anchored to the two examples the ratings language was
// explicitly requested to use, with intermediate tiers extrapolated the
// same way.
const RATING_LANGUAGE_RULE = [
  '## RATING LANGUAGE RULE',
  'Never cite a team\'s or unit\'s raw numeric overall rating in the written prose (e.g. do not write "a 94-rated offense" or "an 80 overall defense"). Translate the rating into a qualitative descriptor instead, roughly: 90+ = elite/dominant, 80-89 = middling/average, 70-79 = below-average/shaky, under 70 = poor/struggling. For example, write "an elite offense" instead of "a 94-rated offense," and "a middling defense" instead of "an 80-rated defense." Use judgment for context (a middling unit in a brutal conference can still read as scrappy/overachieving) rather than applying the tiers mechanically. The numbers in the DATA section are for your own grounding only - never surface them as a raw rating figure in the output text.',
].join('\n');

// Applies to any artifact where multiple named personas talk to/react to
// each other (recap show, gameday preview) - a recurring failure mode is a
// persona's own line addressing or describing themselves in the third
// person using their own nickname (e.g. Marcus Spears's line saying
// "Exactly, Big Mo!" when he's the one speaking), because a catchy nickname
// gets pattern-matched as a hype interjection regardless of who's actually
// talking. Nicknames are things OTHER personas call someone, never a
// self-reference.
const DIALOGUE_SPEAKER_CONSISTENCY_RULE = [
  '## DIALOGUE SPEAKER CONSISTENCY RULE',
  'If this artifact has multiple personas speaking in sequence: a persona\'s own line must never refer to themselves in the third person or address themselves by their own name/nickname (e.g. Marcus Spears\'s own lines must never say "Big Mo" - that nickname is only for the OTHER personas to call him). When a line is reacting to or agreeing with what the immediately preceding speaker said, address that PREVIOUS speaker\'s real name, not your own. Before finalizing each line, check who is actually speaking it and make sure the words make sense coming from that specific person, not the person they\'re reacting to.',
].join('\n');

// Every artifact that asks the model for a `personaId` (pundits, recap
// show, gameday preview) uses the same fixed 4-value enum. This used to
// include "homer" for Marcus Spears, which collided with Desmond Howard's own
// persona spec literally describing HIM as "The Enthusiastic Homer" - a
// strong enough textual signal that the model consistently swapped Marcus's
// and Desmond's *content* under the two ids even after being told the
// mapping explicitly (confirmed in real output: Marcus's generated line
// talked Big Ten/Michigan, Desmond's talked trenches, while a downstream
// personaId->speaker-name lookup papered over just the label mismatch, not
// the underlying content swap). Marcus's id was renamed to "trenches" to
// remove the collision at the source - this rule is now a defense-in-depth
// backstop for any other persona/id pairing that isn't as obviously
// mismatched as "homer" was.
const PERSONA_ID_MAPPING_RULE = [
  '## PERSONA ID MAPPING',
  'personaId is a fixed application identifier, not a description - do not infer it from how a persona is described. Use exactly this mapping, with no exceptions:',
  '- personaId "analyst" = Rece Davis',
  '- personaId "trenches" = Marcus Spears',
  '- personaId "skeptic" = Paul Finebaum',
  '- personaId "insider" = Desmond Howard',
].join('\n');

// Desmond Howard and Marcus Spears's persona specs both call for frequent
// laughter as part of their voice - left unconstrained, that tends to come
// out as literal "Hahaha!"/"haha" spelled into the dialogue text itself.
// Applies wherever these personas produce written lines (pundit takes,
// recap show, gameday preview), not just multi-speaker exchanges.
const LAUGHTER_STYLE_RULE = [
  '## LAUGHTER STYLE RULE',
  'When a persona laughs, represent it as a parenthetical stage direction - "(laughs)", "(chuckles)", "(laughing)" - never spelled out in the actual words as "Hahaha!", "haha", or similar.',
].join('\n');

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
  const [instructions, personas, recapTemplate, beatwriting, postgameArticleGuide] = await Promise.all([
    readContextFile('storytellinginstructions.md'),
    readContextFile('personas', 'gameday crew.md'),
    readContextFile('scripts', 'recapshow.md'),
    readContextFile('scripts', 'beatwriting.md'),
    readContextFile('scripts', 'postgame-article-style-guide.md'),
  ]);
  return { instructions, personas, recapTemplate, beatwriting, postgameArticleGuide };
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
    PERSONA_ID_MAPPING_RULE,
    '',
    RATING_LANGUAGE_RULE,
    '',
    DIALOGUE_SPEAKER_CONSISTENCY_RULE,
    '',
    LAUGHTER_STYLE_RULE,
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
    RATING_LANGUAGE_RULE,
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

// The "OnE" page's two postgame articles (Report Card + Numbered Rewatch) -
// same journalism framing as assembleBeatWritingPrompt (not pundit dialogue),
// but grounded in the dedicated style guide instead of beatwriting.md, since
// these two formats have their own fixed structural rules (six graded
// sections in a fixed order, a numbered chronological rewatch) that the
// general editorial doc doesn't cover.
export function assemblePostgameArticlePrompt({ sources, dataContext, artifactInstructions, outputContractDescription }) {
  const systemPrompt = [
    'You are a national college football writer producing two postgame article formats for a dynasty-save sports media site called "On10" (part of "The Weekly Snap").',
    'Follow this style guide exactly for structure, section order, and voice - it defines the two formats ("Report Card" and "X Things We Learned") in full:',
    '',
    sources.postgameArticleGuide,
    '',
    RATING_LANGUAGE_RULE,
    '',
    'DATA HONESTY: this app has no play-by-play or drive-level data - only whole-game team totals, per-quarter SCORE (not yardage), and whole-game per-player stat lines (see the DATA section and its availability notes). Never invent a specific down/distance, defender/blocker matchup, drive result, or play description that isn\'t derivable from the real numbers provided. Where the style guide calls for something the data can\'t support (e.g. a literal play-by-play beat, a real attributed quote), adapt gracefully: ground the "Numbered Rewatch" in the real quarter-by-quarter score movement and real player stat lines instead of invented snaps, and omit quotes entirely rather than fabricating one attributed as real.',
    '',
    'WEEK NUMBERING: dataContext.nextGame.week is an internal 0-indexed field - never print it directly as a week number. Use dataContext.nextGame.displayWeek instead wherever it is present; that field is already the correct number to print.',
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
    '- No play-by-play or drive-level data exists - do not describe individual plays, downs/distances, or specific defender/blocker matchups that aren\'t in the DATA section.',
    '- Per-quarter data is SCORE ONLY (dataContext.game.quarterFlow) - there is no per-quarter or per-half yardage split, so "half-by-half" claims must be phrased in points scored/allowed, not yards.',
    '- "Outlier-adjusted" stats must use the real longest-play figures already computed in the DATA section (e.g. a rusher\'s `longest` run) - never invent or estimate a number that isn\'t derivable from the provided fields.',
    '',
    '## OUTPUT CONTRACT',
    outputContractDescription,
    '',
    'Return ONLY valid JSON matching the response schema. No markdown fences, no commentary outside the JSON structure.',
  ].join('\n');

  return { systemPrompt, userPrompt };
}
