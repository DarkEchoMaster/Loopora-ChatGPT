export interface ProcessedImageResult {
  ok: true;
  dataUrl: string;
}

export interface RejectedImageResult {
  ok: false;
  error: string;
}

export type ImageProcessingResult = ProcessedImageResult | RejectedImageResult;

const MAX_STORED_IMAGE_BYTES = 900 * 1024;
const MAX_GIF_BYTES = 700 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return Number.MAX_SAFE_INTEGER;
  const base64Length = dataUrl.length - comma - 1;
  const padding = dataUrl.endsWith('==') ? 2 : dataUrl.endsWith('=') ? 1 : 0;
  return Math.floor(base64Length * 3 / 4) - padding;
}

function normalizeRasterImage(
  rawDataUrl: string,
  maxDimension: number,
  quality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        let dimension = Math.min(maxDimension, Math.max(img.width, img.height));
        let output = '';

        // JPEG keeps uploaded photos compact enough to store reliably in D1.
        // Fill transparent pixels with white before converting.
        for (let attempt = 0; attempt < 7; attempt++) {
          const ratio = dimension / Math.max(img.width, img.height);
          const width = Math.max(1, Math.round(img.width * ratio));
          const height = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Your browser could not prepare this image. Please try another image.'));
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const attemptQuality = Math.max(0.48, quality - attempt * 0.06);
          output = canvas.toDataURL('image/jpeg', attemptQuality);
          if (dataUrlBytes(output) <= MAX_STORED_IMAGE_BYTES) {
            resolve(output);
            return;
          }
          dimension = Math.max(480, Math.round(dimension * 0.82));
        }

        if (output && dataUrlBytes(output) <= MAX_STORED_IMAGE_BYTES) resolve(output);
        else reject(new Error('This image is too large to save. Please choose a smaller image.'));
      } catch {
        reject(new Error('Failed to process the selected image.'));
      }
    };
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = rawDataUrl;
  });
}

export async function processImageFile(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
  }
): Promise<ImageProcessingResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    return { ok: false, error: 'Please select a valid image file.' };
  }

  if (file.type === 'image/svg+xml') {
    return {
      ok: false,
      error: 'SVG images are not supported. Please upload a PNG, JPEG, WebP, or GIF image.'
    };
  }

  if (file.type === 'image/gif') {
    if (file.size > MAX_GIF_BYTES) {
      return {
        ok: false,
        error: 'GIF files must be 700KB or smaller so they can be saved and displayed reliably.'
      };
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return dataUrlBytes(dataUrl) <= MAX_STORED_IMAGE_BYTES
        ? { ok: true, dataUrl }
        : { ok: false, error: 'This GIF is too large to save. Please choose a smaller GIF.' };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to read the selected GIF.'
      };
    }
  }

  try {
    const rawDataUrl = await readFileAsDataUrl(file);
    const dataUrl = await normalizeRasterImage(
      rawDataUrl,
      options?.maxDimension ?? 1200,
      options?.quality ?? 0.78
    );
    return { ok: true, dataUrl };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to process the selected image.'
    };
  }
}
