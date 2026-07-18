// Thrown by any provider's generateJSON() when no API key/credentials are
// configured - the expected default state (no LLM set up yet), not a
// crash. Callers (generateNarratives.js) catch this specifically to fall
// back to the deterministic generator quietly, with a "not configured" log
// line rather than an error stack trace.
export class LlmNotConfiguredError extends Error {}
