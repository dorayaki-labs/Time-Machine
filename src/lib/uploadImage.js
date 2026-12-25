// Shrinks a picture in the browser, then hands it to the upload-image function.
import { callFunction } from './backend.js';

const MAX_SIDE = 1600;

async function toBase64(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close?.();
  // WebP keeps see-through backgrounds. A browser that cannot write it gives PNG.
  return canvas.toDataURL('image/webp', 0.86).split(',')[1];
}

export async function uploadImage(file) {
  let image;
  try { image = await toBase64(file); } catch { throw new Error('That file could not be read as a picture.'); }
  if (image.length > 4_000_000) throw new Error('That picture is too big, even after shrinking it.');
  try {
    return (await callFunction('upload-image', { image }, { timeoutMs: 60_000 })).url;
  } catch (err) {
    if (err.status === 404) throw new Error('Uploads are not set up on the server yet.');
    throw err;
  }
}
