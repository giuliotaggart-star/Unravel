import { data, isUrl } from "./data";
import { store } from "./store";

export type Answer = "true" | "false" | "dk";
export interface PollItem { id: string; statement: string; correct: Answer; why: string }
export interface StartPoll { kind: "start"; at: string; anonId: string; classCode: string; year: string; answers: Record<string, Answer>; conf: Record<string, number>; score: number }
export interface ExitPoll { kind: "exit"; at: string; anonId: string; classCode: string; answers: Record<string, Answer>; conf: Record<string, number>; r1: number | null; e1: number | null; e2: string; e3: string[]; e4: string; score: number }

export const KEYS: Answer[] = ["true", "false", "dk"];

/** Number of statements answered correctly; "don't know" and blanks never count. */
export function scoreOf(items: Pick<PollItem, "id" | "correct">[], answers: Record<string, Answer | undefined>): number {
  return items.filter((i) => answers[i.id] === i.correct).length;
}

/** Random anonymous id kept on this device so the start and exit polls pair up without a name. */
export function anonId(): string {
  const have = store.get<string>("anonId");
  if (have) return have;
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
  store.set("anonId", id);
  return id;
}

const QUEUE = "pollQueue";
let flushing = false;

/** One attempt to deliver a row. The collector cannot be read back (no-cors), so "sent" means the request got through the network. */
function post(endpoint: string, row: StartPoll | ExitPoll): Promise<boolean> {
  try {
    return fetch(endpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(row), keepalive: true }).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Deliver any poll rows still waiting on this device. A row waits when the wifi dropped at the moment it was
 * sent; it goes again, unchanged, the next time a page loads or the connection comes back. A row is never
 * altered, so if one is ever delivered twice the two copies are identical (same id, kind and time) and the
 * analysis drops the repeat.
 */
export async function flushPolls(): Promise<void> {
  const endpoint = data.config["pollEndpoint"];
  if (!isUrl(endpoint) || flushing) return;
  flushing = true;
  try {
    const waiting = store.get<(StartPoll | ExitPoll)[]>(QUEUE) ?? [];
    for (const row of waiting) {
      if (!(await post(endpoint, row))) break;
      const left = (store.get<(StartPoll | ExitPoll)[]>(QUEUE) ?? []).filter((r) => !(r.anonId === row.anonId && r.kind === row.kind && r.at === row.at));
      if (left.length) store.set(QUEUE, left);
      else store.del(QUEUE);
    }
  } finally {
    flushing = false;
  }
}

/** Send a poll row to the optional collection address; nothing is sent when it is not set. The row waits on the device until it has gone. */
export function sendPoll(row: StartPoll | ExitPoll) {
  if (!isUrl(data.config["pollEndpoint"])) return;
  store.set(QUEUE, [...(store.get<(StartPoll | ExitPoll)[]>(QUEUE) ?? []), row].slice(-10));
  void flushPolls();
}
export const pollEndpointOn = () => isUrl(data.config["pollEndpoint"]);
