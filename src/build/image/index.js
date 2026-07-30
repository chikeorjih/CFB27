export { ImageGenNotConfiguredError } from './errors.js';

// Provider-agnostic dispatch, same shape as src/build/llm/index.js. The
// entire surface a new provider needs to implement is one
// generateImage({prompt}) function returning a Buffer of image bytes -
// adding one later means adding one file with that export and one more
// case below, nothing else in src/build/ changes.
export async function generateImage(args) {
  const provider = process.env.CFB27_IMAGE_PROVIDER || 'cloudflare';
  switch (provider) {
    case 'cloudflare': {
      const { generateImage: cloudflareGenerateImage } = await import('./cloudflare.js');
      return cloudflareGenerateImage(args);
    }
    case 'gemini': {
      const { generateImage: geminiGenerateImage } = await import('./gemini.js');
      return geminiGenerateImage(args);
    }
    default:
      throw new Error(`Unknown CFB27_IMAGE_PROVIDER "${provider}" - only "cloudflare" and "gemini" are implemented.`);
  }
}
