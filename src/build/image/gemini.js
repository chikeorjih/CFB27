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
      config: {
        // The model rejects an IMAGE-only modality list for this endpoint -
        // TEXT must be requested alongside it even though the text part (if
        // any) is discarded below.
        responseModalities: ['TEXT', 'IMAGE'],
        // Gemini image output is priced per output token, which scales with
        // resolution. "512" would be cheaper than the default "1K" but this
        // model rejects it outright ("Image size 512 is not supported for
        // this model" - confirmed against a real call); "1K" is the actual
        // floor for gemini-2.5-flash-image, pinned explicitly here rather
        // than left as an implicit default that could silently change.
        imageConfig: { imageSize: '1K' },
      },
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
