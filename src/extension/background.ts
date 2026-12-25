import { installViewerFonts } from './fonts';
import { openInDocument } from './document-viewer';
import { parseBackgroundRequest, type OpenReply } from './protocol';

async function toggleInDocument(tabId: number, documentId: string): Promise<OpenReply> {
  const document = { tabId, documentId };
  const reply = await openInDocument(document, { kind: 'lens.toggle' });
  if (reply.status === 'ok' && reply.fontSession !== undefined) {
    void installViewerFonts(document, reply.fontSession).catch(() => {});
  }
  return reply;
}

chrome.runtime.onMessage.addListener((raw: unknown, sender, reply: (result: OpenReply) => void) => {
  if (sender.id !== chrome.runtime.id) return;
  const request = parseBackgroundRequest(raw);
  if (!request) return;
  const tabId = sender.tab?.id;
  const documentId = sender.documentId;
  if (tabId === undefined || !documentId) {
    reply({ status: 'error' });
    return;
  }
  void toggleInDocument(tabId, documentId).then(reply, () => reply({ status: 'error' }));
  return true;
});
