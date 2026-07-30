import { GoogleGenAI } from '@google/genai';
import { ImageGenNotConfiguredError } from './errors.js';

// Concrete Gemini implementation of the generateImage(...) provider surface
// (see index.js), using the "nano banana" image model. Reuses the same
// GEMINI_API_KEY already configured for narrative generation (src/build/
// llm/gemini.js) - no separate account/billing needed to try this provider.
const DEFAULT_MODEL = 'gemini-2.5-flash-image';
const RETRY_DELAY_MS = 1500;

export async function generateImage({ prompt }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ImageGenNotConfiguredError('GEMINI_API_KEY is not set.');

  const model = process.env.CFB27_IMAGE_MODEL || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  async function attempt() {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      // The model rejects an IMAGE-only modality list for this endpoint -
      // TEXT must be requested alongside it even though the text part (if
      // any) is discarded below.
      config: { responseModalities: ['TEXT', 'IMAGE'] },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((part) => part.inlineData?.data);
    if (!imagePart) throw new Error('Gemini response did not include an image part.');
    return Buffer.from(imagePart.inlineData.data, 'base64');
  }

  try {
    return await attempt();
  } catch (err) {
    // One retry on any failure (transient 5xx, timeout), same fixed-backoff
    // shape as the other providers - anything still wrong on the second
    // try is a real failure and propagates to the caller.
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return attempt();
  }
}
