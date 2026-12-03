/**
 * Shrink a photo on the phone before upload: upright per EXIF, longest side ≤ 1024 px, JPEG.
 * Phone photos are often 5–12 MB; this keeps uploads small on mobile data. The server
 * re-encodes again and strips all metadata.
 */
export async function shrinkPhoto(file: File, max = 1024): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Formats the browser cannot decode (some HEIC): let the server try
    if (file.size > 5 * 1024 * 1024) throw new Error('This photo is too large. Choose one under 5 MB.');
    return file;
  }
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read this photo'))), 'image/jpeg', 0.85));
}

/** Width and height of a w × h image turned by `deg` degrees. */
export function rotatedBox(w: number, h: number, deg: number) {
  const r = (deg * Math.PI) / 180;
  return {
    width: Math.round(Math.abs(Math.cos(r) * w) + Math.abs(Math.sin(r) * h)),
    height: Math.round(Math.abs(Math.sin(r) * w) + Math.abs(Math.cos(r) * h)),
  };
}

export type CropArea = { x: number; y: number; width: number; height: number };

/**
 * The photo upright (per EXIF) and at most `max` px, as a blob URL to crop from on screen.
 * Null when the browser cannot read the format (some HEIC); then it is uploaded uncropped.
 */
export async function photoForCropping(file: File, max = 2048): Promise<string | null> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Could not read this photo');
  return URL.createObjectURL(blob);
}

/** The chosen square of the (turned) photo as a `size` px JPEG, ready to upload. */
export async function cropPhoto(src: string, area: CropArea, rotation: number, size = 512): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await img.decode();
  // Draw the whole photo turned, then copy out the chosen square (the area is in turned-photo pixels)
  const box = rotatedBox(img.naturalWidth, img.naturalHeight, rotation);
  const turned = document.createElement('canvas');
  turned.width = box.width;
  turned.height = box.height;
  const t = turned.getContext('2d')!;
  t.translate(box.width / 2, box.height / 2);
  t.rotate((rotation * Math.PI) / 180);
  t.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const o = out.getContext('2d')!;
  o.imageSmoothingQuality = 'high';
  o.drawImage(turned, area.x, area.y, area.width, area.height, 0, 0, size, size);
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not crop this photo'))), 'image/jpeg', 0.9));
}
