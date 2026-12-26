import { useSyncExternalStore } from 'react';

/* The server has no field for a profile photo yet, so it is kept in this browser, one per account. */
const CHANGED = 'mm-avatar-change';
const keyOf = (username: string) => `mm_avatar:${username}`;

export function readAvatar(username: string): string | null {
  try {
    const saved = localStorage.getItem(keyOf(username));
    return saved?.startsWith('data:image/') ? saved : null;
  } catch { return null; }
}

/** Returns false when the browser refuses to store the photo. */
export function saveAvatar(username: string, photo: string | null): boolean {
  try {
    if (photo) localStorage.setItem(keyOf(username), photo); else localStorage.removeItem(keyOf(username));
  } catch { return false; }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

/** Keeps the photo when the account gets a new username. */
export function moveAvatar(from: string, to: string): void {
  if (from === to) return;
  const photo = readAvatar(from);
  saveAvatar(to, photo);
  saveAvatar(from, null);
}

function subscribe(notify: () => void) {
  window.addEventListener(CHANGED, notify); window.addEventListener('storage', notify);
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', notify); };
}
export const useAvatar = (username: string) => useSyncExternalStore(subscribe, () => readAvatar(username));

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_SIZE = 320;

/** Reads a chosen file as an image. It uses a data URL because the site's security policy blocks blob images. */
export async function loadPhoto(file: File): Promise<HTMLImageElement> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Pilih foto berformat JPG, PNG, atau WebP.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('Ukuran foto maksimal 10 MB.');
  try {
    const source = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image); image.onerror = reject;
      image.src = source;
    });
  } catch { throw new Error('Foto tidak bisa dibuka. Coba foto lain.'); }
}

export interface Crop { zoom: number; x: number; y: number }

/** Size of the photo and the furthest it may move, for a square frame, so the frame is always filled. */
export function placePhoto(width: number, height: number, frame: number, { zoom, x, y }: Crop) {
  const scale = (frame / Math.min(width, height)) * zoom;
  const w = width * scale, h = height * scale;
  const limit = (value: number, room: number) => Math.max(-room, Math.min(room, value));
  return { w, h, x: limit(x, (w - frame) / 2), y: limit(y, (h - frame) / 2) };
}

/** Draws the framed part as a small JPEG. Redrawing also drops the location and camera data in the file. */
export function cropPhoto(image: HTMLImageElement, frame: number, crop: Crop): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Foto tidak bisa dibuka. Coba foto lain.');
  const ratio = PHOTO_SIZE / frame;
  const { w, h, x, y } = placePhoto(image.naturalWidth, image.naturalHeight, frame, crop);
  context.fillStyle = '#fff'; context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, ((frame - w) / 2 + x) * ratio, ((frame - h) / 2 + y) * ratio, w * ratio, h * ratio);
  return canvas.toDataURL('image/jpeg', 0.86);
}
