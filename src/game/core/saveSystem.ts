import { createDefaultSaveData } from './config';
import { validateSaveData } from './rules';
import type { SaveData } from './types';

const STORAGE_KEY = 'dead_mile_save_v1';

export function loadSaveData(): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultSaveData();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    const parsed: unknown = JSON.parse(raw);
    return validateSaveData(parsed);
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const validated = validateSaveData(data);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSaveData();
  persistSaveData(fresh);
  return fresh;
}
