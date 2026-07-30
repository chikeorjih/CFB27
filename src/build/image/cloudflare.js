import { ImageGenNotConfiguredError } from './errors.js';

// Concrete Cloudflare Workers AI implementation of the generateImage(...)
// provider surface (see index.js). Defaults to Flux Schnell - the best
// Flux variant Workers AI's catalog actually offers (Flux Dev/Pro aren't
// available there). Stable Diffusion XL was tried as a default too (real
// negative_prompt, width/height, up to 20 steps) but Flux's output quality
// won out; override via CFB27_IMAGE_MODEL if you want to point at SDXL
// (e.g. "@cf/stabilityai/stable-diffusion-xl-base-1.0") or another Workers
// AI model instead.
const DEFAULT_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const RETRY_DELAY_MS = 1500;

export async function generateImage({ prompt, negativePrompt }) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) throw new ImageGenNotConfiguredError('CLOUDFLARE_ACCOUNT_ID and/or CLOUDFLARE_API_TOKEN is not set.');

  const model = process.env.CFB27_IMAGE_MODEL || DEFAULT_MODEL;
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

  // Flux (schnell/dev/pro) only accepts prompt/steps - it has no
  // negative_prompt or width/height input. SDXL-family models accept the
  // richer set. Branch on the model slug so CFB27_IMAGE_MODEL can still
  // switch to either family without code changes.
  const isFlux = model.includes('flux');
  const body = isFlux
    ? { prompt, steps: 8 }
    : {
        prompt,
        negative_prompt: negativePrompt || undefined,
        num_steps: 20,
        // Widescreen to match the hero frame's actual display aspect
        // (web/components/HeroImage.tsx renders a wide, short crop) rather
        // than a square that gets aggressively center-cropped.
        width: 1024,
        height: 576,
      };

  async function attempt() {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      throw new Error(`Cloudflare Workers AI request failed (${response.status}): ${bodyText.slice(0, 500)}`);
    }

    // SDXL-family models return raw image bytes directly; Flux-family
    // models return JSON with a base64 field - branch on Content-Type so
    // this provider keeps working regardless of which model
    // CFB27_IMAGE_MODEL points at.
    const contentType = response.headers.get('content-type') || '';
    if (contentType.startsWith('image/')) {
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    }

    const data = await response.json();
    const base64Image = data?.result?.image;
    if (!base64Image) throw new Error('Cloudflare Workers AI response did not include image bytes or result.image.');
    return Buffer.from(base64Image, 'base64');
  }

  try {
    return await attempt();
  } catch (err) {
    // One retry on any failure (transient 5xx, timeout), same fixed-backoff
    // shape as src/build/llm/gemini.js - anything still wrong on the
    // second try is a real failure and propagates to the caller.
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return attempt();
  }
}
