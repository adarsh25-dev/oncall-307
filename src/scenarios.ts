import type { Lever, ScenarioId, State } from "./engine";

export interface Scenario {
  id: ScenarioId;
  pager: string; // what the phone says
  title: string; // the problem in plain words
  name: string; // what engineers call it
  picture: string; // media file name
  levers: Lever[];
  hint: string;
  cause: string;
  fix: string;
  code: string;
}

export const LABELS: Record<Lever, string> = {
  restart: "Turn it off and on again",
  pool: "Let more in at once",
  retry: "Try again automatically",
  shed: "Turn most visitors away",
  coalesce: "Ask once, share the answer",
  backoff: "Wait before trying again",
  deadline: "Skip people who already left",
  rollback: "Undo the last update",
};

export const SCENARIOS: Scenario[] = [
  {
    id: "stampede",
    pager: "The most popular product will not load",
    title: "Everyone asks at once",
    name: "cache stampede",
    picture: "crowd",
    levers: ["restart", "pool", "retry", "shed", "coalesce"],
    hint: "Hundreds of people are asking the same question. Does the database need to answer it hundreds of times?",
    cause: "The website keeps popular answers in a quick memory. It forgot one, so every visitor asked the database for it at the same moment. The database was too crowded to answer anyone.",
    fix: "Ask the database once, and give that one answer to everybody who is waiting.",
    code: `const inflight = new Map<string, Promise<Item>>();

function load(id: string) {
  let p = inflight.get(id);
  if (!p) {
    p = queryItem(id).finally(() => inflight.delete(id));
    inflight.set(id, p);
  }
  return p;
}`,
  },
  {
    id: "storm",
    pager: "People cannot pay",
    title: "Trying again makes it worse",
    name: "retry storm",
    picture: "buttons",
    levers: ["restart", "pool", "retry", "shed", "backoff", "deadline"],
    hint: "Each failure sends more requests, and many are for people who have already gone. Cut that wasted work.",
    cause: "The database slowed down for a moment. Every failed payment was retried at once, so the traffic multiplied, and the database kept working for people who had already left.",
    fix: "Retry only a few times, wait a little longer each time, and stop work nobody is waiting for.",
    code: `for (let attempt = 0; attempt < 3; attempt++) {
  try {
    return await checkout({ signal: AbortSignal.timeout(1200) });
  } catch (error) {
    if (attempt === 2) throw error;
    await sleep(Math.random() * 200 * 2 ** attempt);
  }
}`,
  },
  {
    id: "leak",
    pager: "Orders stopped after an update",
    title: "Nothing gets handed back",
    name: "connection leak",
    picture: "keys",
    levers: ["restart", "pool", "shed", "rollback"],
    hint: "It started right after an update. What if the update never happened?",
    cause: "The database can only serve a few requests at once, like a few keys on a wall. The new update kept taking keys and not putting them back, until none were left.",
    fix: "Undo the update, then make sure the code always hands the connection back, even when something goes wrong.",
    code: `const client = await pool.connect();
try {
  await placeOrder(client);
} finally {
  client.release(); // runs on success and on error
}`,
  },
];

export const clock = (t: number) => {
  const s = Math.floor(t);
  return `03:${String(7 + Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export const score = (s: State) =>
  s.status === "won" ? Math.max(1, Math.round(s.budget * 10 - s.t * 4)) : 0;
