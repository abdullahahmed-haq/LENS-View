import type { OpenReply, Request, ViewerRequest } from './protocol';

export interface TabDocument {
  tabId: number;
  documentId: string;
}

export function sendToDocument<T>({ tabId, documentId }: TabDocument, request: Request) {
  return chrome.tabs.sendMessage(tabId, request, { documentId }) as Promise<T>;
}

export async function openInDocument(document: TabDocument, request: ViewerRequest) {
  const target = { tabId: document.tabId, documentIds: [document.documentId] };
  const send = () => sendToDocument<OpenReply>(document, request);
  const reply = await send().catch(async () => {
    await chrome.scripting.executeScript({ target, files: ['content.js'] });
    return send();
  });
  if (reply.status !== 'needs-viewer') return reply;
  await chrome.scripting.executeScript({ target, files: ['viewer.js'] });
  return send();
}
