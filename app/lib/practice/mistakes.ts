import { record, type Drill, type Mistake } from './study.ts';

const key = 'notebook-mistakes-v1';
export const changed = 'notebook-mistakes-changed';
export function mistakes(): Mistake[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(value)) return value;
  } catch {}
  return [];
}
export function remember(item: Drill, correct: boolean) {
  const current = mistakes();
  const next = record(current, item, correct, new Date().toDateString());
  if (next === current) return;
  try {
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(changed));
  } catch {
    window.dispatchEvent(new Event('study-save-failed'));
  }
}
