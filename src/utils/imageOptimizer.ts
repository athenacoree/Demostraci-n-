export async function compressFileToDataUrl(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await compressImageUrlToDataUrl(objectUrl, maxDimension, quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressImageUrlToDataUrl(
  url: string,
  maxDimension = 1100,
  quality = 0.8
): Promise<string> {
  if (!url || url.startsWith('data:image/')) {
    return url;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || 800;
        const natH = img.naturalHeight || 600;
        const ratio = Math.min(1, maxDimension / Math.max(natW, natH));
        const width = Math.max(1, Math.round(natW * ratio));
        const height = Math.max(1, Math.round(natH * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(url);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}
