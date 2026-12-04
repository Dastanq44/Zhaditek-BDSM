import { useEffect, useState } from 'react';

// ---------- hash router: #/  #/m/12  #/m/12/edit  #/m/12/history  #/new  #/me ----------
export function parseHash(hash = window.location.hash) {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'm' && parts[1]) return { view: parts[2] || 'meme', no: Number(parts[1]) };
  if (parts[0] === 'new') return { view: 'new' };
  if (parts[0] === 'me') return { view: 'me' };
  if (parts[0] === 'random') return { view: 'random' };
  return { view: 'library' };
}

export function useRoute() {
  const [route, setRoute] = useState(parseHash());
  useEffect(() => {
    const on = () => setRoute(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (path) => { window.location.hash = path; };
export const memeLink = (no) => `${window.location.origin}${window.location.pathname}#/m/${no}`;

// ---------- dates ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function formatMemeDate(date, precision) {
  if (!date || precision === 'unknown') return 'Date unknown';
  const [y, m, d] = date.split('-').map(Number);
  if (precision === 'year') return String(y);
  if (precision === 'month') return `${MONTHS[m - 1]} ${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatStamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const yearOf = (m) => (m.occurred_on && m.date_precision !== 'unknown' ? m.occurred_on.slice(0, 4) : null);

// ---------- media helpers ----------
export const MAX_FILE = 50 * 1024 * 1024;

export function kindOf(file) {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('video/')) return 'video';
  return null;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this picture.'));
    img.src = URL.createObjectURL(file);
  });
}

function canvasToFile(canvas, name, type = 'image/jpeg', quality = 0.85) {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(new File([b], name, { type })), type, quality));
}

// Shrinks photos to max 1920px so the free 1 GB lasts a long time. GIFs are kept as-is (animation).
export async function prepareImage(file, maxSide = 1920) {
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return { file, width: null, height: null };
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  const out = await canvasToFile(c, file.name.replace(/\.[^.]+$/, '') + '.jpg');
  return { file: out.size < file.size ? out : file, width: w, height: h };
}

// Square-cropped 320px profile picture.
export async function prepareAvatar(file) {
  const img = await loadImage(file);
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 320, 320);
  return canvasToFile(c, 'avatar.jpg');
}

export const prettySize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const safeLink = (u) => /^https?:\/\//i.test(u || '');

// ---------- signed media URLs ----------
export function useSignedUrls(api, paths) {
  const [urls, setUrls] = useState({});
  const key = paths.filter(Boolean).join('|');
  useEffect(() => {
    let alive = true;
    if (!key) return;
    api.signUrls(key.split('|')).then((u) => alive && setUrls(u)).catch(() => {});
    return () => { alive = false; };
  }, [api, key]);
  return urls;
}
