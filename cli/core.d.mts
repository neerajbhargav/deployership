// Types for core.mjs, so the web app can import it.
export type Session = { date: string; title?: string | null; where?: string; messages: string[] };
export type Chat = { id: string; date: string; title: string; first: string; later: string; where?: string };
export type Dropped = { title: string; reason: string };
export type UnshippedReply = {
  deployership: "unshipped/v1";
  history_access: true;
  assistant: string | null;
  ideas: { title: string; first_mentioned: string; source_chat: string; chats: number; stage: unknown; has_code: boolean; cause_of_death: unknown }[];
};

export function makeChats(sessions: Session[]): Chat[];
export function digest(chats: Chat[]): string;
export function historyPrompt(chats: Chat[]): string;
export function checkReply(
  text: string,
  chats: Chat[],
  assistant?: string | null,
): { ok: true; json: UnshippedReply; dropped: Dropped[] } | { ok: false; error: string };
