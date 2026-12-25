import { normalizePreferences, type Preferences } from '../preferences';

const key = 'preferences';

export async function readPreferences() {
  const record = await chrome.storage.local.get(key);
  return normalizePreferences(record[key]);
}

export function savePreferences(preferences: Preferences) {
  return chrome.storage.local.set({ [key]: normalizePreferences(preferences) });
}

export function watchPreferences(listener: (preferences: Preferences) => void, signal: AbortSignal) {
  if (signal.aborted) return;
  const onChanged: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[key]) listener(normalizePreferences(changes[key].newValue));
  };
  chrome.storage.onChanged.addListener(onChanged);
  signal.addEventListener('abort', () => chrome.storage.onChanged.removeListener(onChanged), { once: true });
}
