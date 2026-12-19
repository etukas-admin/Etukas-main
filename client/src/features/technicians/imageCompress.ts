/**
 * Compresses an uploaded image File to a base64 JPEG data URL (max 512px, <= ~500KB)
 * so registration avatars and booking site photos stay well under Vercel's 4.5MB limit.
 */
export async function compressImageFileToDataUrl(
  file: File,
  opts?: { maxDimension?: number; quality?: number; maxBytes?: number }
): Promise<string> {
  const maxDim = opts?.maxDimension ?? 640;
  const quality = opts?.quality ?? 0.78;
  const maxBytes = opts?.maxBytes ?? 550_000;

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, or WebP).");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const src = String(reader.result || "");
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported or corrupted image file."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Image compression unavailable in this browser."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL("image/jpeg", quality);
        const approxBytes = Math.ceil((out.length * 3) / 4);
        if (approxBytes > maxBytes) {
          const tighter = canvas.toDataURL("image/jpeg", 0.55);
          if (Math.ceil((tighter.length * 3) / 4) > maxBytes) {
            reject(new Error("Image is still too large after compression. Please pick a smaller photo."));
            return;
          }
          resolve(tighter);
          return;
        }
        resolve(out);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
