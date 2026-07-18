export { LlmNotConfiguredError } from './errors.js';

// Provider-agnostic dispatch. The entire surface a new provider needs to
// implement is one generateJSON({systemPrompt, userPrompt, responseSchema})
// function matching this signature - adding one later (OpenAI, Claude,
// etc.) means adding one file with that export and one more case below,
// nothing else in src/build/ changes.
export async function generateJSON(args) {
  const provider = process.env.CFB27_LLM_PROVIDER || 'gemini';
  switch (provider) {
    case 'gemini': {
      const { generateJSON: geminiGenerateJSON } = await import('./gemini.js');
      return geminiGenerateJSON(args);
    }
    default:
      throw new Error(`Unknown CFB27_LLM_PROVIDER "${provider}" - only "gemini" is implemented.`);
  }
}
