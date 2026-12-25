import type { TabDocument } from './document-viewer';

const faces = [
  ['Lens Plex', 'latin-400.woff2', '400'],
  ['Lens Plex', 'latin-600.woff2', '600'],
  ['Lens Arabic', 'arabic-400.woff2', '400'],
  ['Lens Arabic', 'arabic-600.woff2', '600'],
] as const;

interface EncodedFont {
  family: string;
  weight: string;
  source: string;
}

// Chrome serializes this function and runs it in the target's isolated world.
function registerFonts(fonts: EncodedFont[], session: number) {
  const scope = globalThis as typeof globalThis & { lensViewerFontSession?: { id: number; signal: AbortSignal } };
  const active = scope.lensViewerFontSession;
  if (active?.id !== session || active.signal.aborted) return;
  const { signal } = active;
  const loadedFaces: FontFace[] = [];
  signal.addEventListener('abort', () => {
    for (const face of loadedFaces) document.fonts.delete(face);
  }, { once: true });
  for (const { family, weight, source } of fonts) {
    try {
      const bytes = Uint8Array.from(atob(source), character => character.charCodeAt(0));
      const face = new FontFace(family, bytes, { weight });
      void face.load().then(loaded => {
        if (signal.aborted) return;
        document.fonts.add(loaded);
        loadedFaces.push(loaded);
      }).catch(() => {});
    } catch {
      // A failed face remains on the platform fallback and can be retried on reopen.
    }
  }
}

export async function installViewerFonts({ tabId, documentId }: TabDocument, session: number) {
  const results = await Promise.allSettled(faces.map(async ([family, file, weight]): Promise<EncodedFont> => {
    const response = await fetch(chrome.runtime.getURL(`fonts/${file}`));
    if (!response.ok) throw new Error('Font unavailable');
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 4096) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 4096));
    }
    return { family, weight, source: btoa(binary) };
  }));
  const fonts = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  if (!fonts.length) return;
  await chrome.scripting.executeScript({
    target: { tabId, documentIds: [documentId] },
    world: 'ISOLATED',
    func: registerFonts,
    args: [fonts, session],
  });
}

