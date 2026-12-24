import {canonical} from './rmapStore';
import type { SaveKind } from '../data/mockData';

const STORAGE_KEY = 'rmap_saved_places_v1';
let memoryFallback: Record<string, SaveKind> = {};

function sanitizeSavedMap(input: unknown): Record<string, SaveKind> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const clean: Record<string, SaveKind> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (val === 'liked' || val === 'interested') clean[canonical(key)] = val;
  }
  return clean;
}

export function loadSavedPlaces(): { data: Record<string, SaveKind>; persistent: boolean } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { data: { ...memoryFallback }, persistent: false };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return { data: raw ? sanitizeSavedMap(JSON.parse(raw)) : {}, persistent: true };
  } catch {
    return { data: { ...memoryFallback }, persistent: false };
  }
}

export function persistSavedPlaces(next: Record<string, SaveKind>): boolean {
  memoryFallback = { ...next };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
