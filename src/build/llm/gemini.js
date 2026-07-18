import { GoogleGenAI } from '@google/genai';
import { LlmNotConfiguredError } from './errors.js';

// Google occasionally gates specific dated/named models off new API keys
// ("no longer available to new users" 404s, observed in testing for both
// gemini-2.5-flash and gemini-2.5-flash-lite on a fresh free-tier key) -
// the "-latest" alias family routes around that by design, which is why
// it's the default here rather than a specific dated model.
const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const RETRY_DELAY_MS = 1500;

// Concrete Gemini implementation of the generateJSON(...) provider surface
// (see index.js). Uses Gemini's structured-output mode (responseMimeType +
// responseSchema) so the model is constrained to return parseable JSON
// matching the shape the caller needs, rather than free-form prose that
// then has to be scraped for a JSON blob.
export async function generateJSON({ systemPrompt, userPrompt, responseSchema }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new LlmNotConfiguredError('GEMINI_API_KEY is not set.');

  const model = process.env.CFB27_LLM_MODEL || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  async function attempt() {
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
    const text = response.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return JSON.parse(text);
  }

  try {
    return await attempt();
  } catch (err) {
    // One retry on any failure (transient 5xx, timeout, occasional
    // malformed JSON) with a short fixed backoff - anything still wrong on
    // the second try is a real failure and propagates to the caller.
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return attempt();
  }
}
