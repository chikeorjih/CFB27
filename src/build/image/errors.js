// Thrown by any provider's generateImage() when no API credentials are
// configured - the expected default state (no image provider set up yet),
// not a crash. Callers (generateHeroImage.js) catch this specifically to
// skip quietly, leaving the site showing its placeholder, with a "not
// configured" log line rather than an error stack trace. Mirrors
// src/build/llm/errors.js's LlmNotConfiguredError for the same reason.
export class ImageGenNotConfiguredError extends Error {}
