// Sunroot Garden — save.js
// localStorage only: one progress slot + backup, settings and hiscores in
// separate keys. Everything is plain JSON with a version stamp; a corrupt or
// newer save falls back to defaults instead of crashing.

import { HISCORE_KEY, SAVE_KEY, SETTINGS_KEY } from './config.js';

const SAVE_VERSION = 1;

function readRaw(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeRaw(key, str) {
  try { localStorage.setItem(key, str); return true; } catch { return false; }
}

export function saveGame(data) {
  const json = JSON.stringify({ ...data, version: SAVE_VERSION });
  const prev = readRaw(SAVE_KEY);
  if (prev !== null) writeRaw(`${SAVE_KEY}.bak`, prev);
  return writeRaw(SAVE_KEY, json);
}

export function loadGame() {
  for (const key of [SAVE_KEY, `${SAVE_KEY}.bak`]) {
    const raw = readRaw(key);
    if (raw === null) continue;
    try {
      const data = JSON.parse(raw);
      if (data && typeof data === 'object' && data.version <= SAVE_VERSION && Array.isArray(data.plots)) return data;
    } catch { /* try backup / defaults */ }
  }
  return null;
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(`${SAVE_KEY}.bak`); } catch { /* ignore */ }
}

export function hasSave() {
  return readRaw(SAVE_KEY) !== null;
}

export function loadSettings() {
  const defaults = { muted: false };
  try {
    const raw = readRaw(SETTINGS_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch { /* defaults */ }
  return defaults;
}

export function saveSettings(settings) {
  writeRaw(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadBestScore() {
  try {
    const list = JSON.parse(readRaw(HISCORE_KEY) ?? '[]');
    return Array.isArray(list) && list.length > 0 ? list[0].score : 0;
  } catch { return 0; }
}

export function submitScore(score) {
  let list = [];
  try { list = JSON.parse(readRaw(HISCORE_KEY) ?? '[]'); } catch { list = []; }
  if (!Array.isArray(list)) list = [];
  list.push({ score, date: new Date().toISOString().slice(0, 10) });
  list.sort((a, b) => b.score - a.score);
  list = list.slice(0, 5);
  writeRaw(HISCORE_KEY, JSON.stringify(list));
  return list;
}
