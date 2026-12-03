export interface ImageModerationResponse {
  ok: boolean;
  category?: string;
  error?: string;
}

export interface ProcessedImageResult {
  ok: true;
  dataUrl: string;
}

export interface RejectedImageResult {
  ok: false;
  error: string;
}

export type ImageUploadCheckResult = ProcessedImageResult | RejectedImageResult;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function normalizeRasterImage(
  rawDataUrl: string,
  fileType: string,
  maxDimension: number,
  quality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (fileType === 'image/gif') {
      resolve(rawDataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const largest = Math.max(img.width, img.height);
        const ratio = largest > maxDimension ? maxDimension / largest : 1;
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const targetMime =
          fileType === 'image/png' || fileType === 'image/webp' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(targetMime, quality));
      } catch {
        reject(new Error('Failed to process the selected image.'));
      }
    };
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = rawDataUrl;
  });
}

export async function moderateImageDataUrl(
  imageDataUrl: string,
  context = 'user upload'
): Promise<ImageModerationResponse> {
  try {
    const response = await fetch('/api/moderate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, context })
    });

    const data = (await response.json().catch(() => null)) as {
      allowed?: boolean;
      category?: string;
      reason?: string;
      error?: string;
    } | null;

    if (!response.ok) {
      return {
        ok: false,
        error: data?.error || data?.reason || 'Unable to verify image safety.'
      };
    }

    if (!data?.allowed) {
      return {
        ok: false,
        category: data?.category,
        error: data?.reason || data?.error || 'This image was flagged as inappropriate and cannot be uploaded.'
      };
    }

    return {
      ok: true,
      category: data.category
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while checking image safety. Please try again.'
    };
  }
}

export async function processAndModerateImageFile(
  file: File,
  options?: {
    maxDimension?: number;
    quality?: number;
    context?: string;
  }
): Promise<ImageUploadCheckResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    return { ok: false, error: 'Please select a valid image file.' };
  }

  if (file.type === 'image/svg+xml') {
    return {
      ok: false,
      error: 'SVG images are not supported. Please upload a PNG, JPEG, WebP, or GIF image.'
    };
  }

  if (file.type === 'image/gif' && file.size > 8 * 1024 * 1024) {
    return {
      ok: false,
      error: 'GIF files must be 8MB or smaller.'
    };
  }

  try {
    const rawDataUrl = await readFileAsDataUrl(file);
    const maxDimension = options?.maxDimension ?? 1400;
    const quality = options?.quality ?? 0.86;
    const normalizedDataUrl = await normalizeRasterImage(rawDataUrl, file.type, maxDimension, quality);

    const moderation = await moderateImageDataUrl(normalizedDataUrl, options?.context);
    if (!moderation.ok) {
      return {
        ok: false,
        error: moderation.error || 'This image was flagged as inappropriate and cannot be uploaded.'
      };
    }

    return {
      ok: true,
      dataUrl: normalizedDataUrl
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to process the selected image.'
    };
  }
}
