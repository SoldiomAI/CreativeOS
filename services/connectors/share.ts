// Native share connector — zero-config path out of the app. Uses the Web
// Share API (with files where supported) and per-platform intent URLs.

import { PublishDraft } from './types';

export interface IntentLink {
  id: string;
  label: string;
  url: string;
}

export const draftCaption = (draft: PublishDraft): string => {
  const tags = draft.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  return tags && !draft.text.includes(tags) ? `${draft.text}\n\n${tags}` : draft.text;
};

export const draftFile = (draft: PublishDraft): File | null =>
  draft.media ? new File([draft.media.blob], draft.media.name, { type: draft.media.mime }) : null;

export const canShareFiles = (file: File | null): boolean =>
  !!file && !!navigator.canShare?.({ files: [file] });

export const canShareText = (): boolean => typeof navigator.share === 'function';

/** Opens the OS share sheet. Returns false when the user cancelled. */
export const shareNative = async (draft: PublishDraft): Promise<boolean> => {
  const text = draftCaption(draft);
  const file = draftFile(draft);
  try {
    if (file && canShareFiles(file)) {
      await navigator.share({ title: 'CreativeOS', text, files: [file] });
    } else {
      await navigator.share({ title: 'CreativeOS', text });
    }
    return true;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return false;
    throw err;
  }
};

/** Text-prefill compose links (no URL required, so they work for local media). */
export const intentLinks = (draft: PublishDraft): IntentLink[] => {
  const text = encodeURIComponent(draftCaption(draft));
  return [
    { id: 'x', label: 'X / Twitter', url: `https://twitter.com/intent/tweet?text=${text}` },
    { id: 'whatsapp', label: 'WhatsApp', url: `https://wa.me/?text=${text}` },
    { id: 'telegram', label: 'Telegram', url: `https://t.me/share/url?url=%20&text=${text}` },
    { id: 'linkedin', label: 'LinkedIn', url: `https://www.linkedin.com/feed/?shareActive=true&text=${text}` },
  ];
};
