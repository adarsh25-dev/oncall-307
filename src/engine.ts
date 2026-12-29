// Deterministic outage simulator. No DOM, no clock, no Math.random: the same
// inputs always give the same run, so every lever can be tested.

export type ScenarioId = "stampede" | "storm" | "leak";
export type Lever =
  | "restart" | "pool" | "retry" | "shed" | "coalesce"
  | "backoff" | "deadline" | "rollback";

export interface Request {
  age: number; // since the visitor sent it
  run: number; // time holding a database door
  done: number; // work finished, 0 to 1
  gone: boolean; // visitor already saw an error
  stuck: boolean; // leaked: will never release its door
  retried: boolean;
}

export type Outcome = "served" | "failed" | "shed";

export interface State {
  scenario: ScenarioId;
  t: number;
  injected: boolean;
  cached: boolean;
  slow: number; // seconds of database slowdown left
  leaking: boolean;
  queue: Request[];
  active: Request[];
  on: Record<Lever, boolean>;
  used: Set<Lever>;
  budget: number; // percent
  calm: number; // seconds spent healthy since the fault
  status: "running" | "won" | "lost";
  log: { t: number; text: string }[];
  events: Outcome[]; // outcomes of the latest step, for drawing
  recent: { t: number; ok: boolean }[];
  seed: number;
  carry: number;
}

export const STEP = 1 / 60;
const FAULT_AT = 2;
const PATIENCE = 1.2; // seconds before a visitor gives up
const MAX_QUEUE = 300;

const TRAFFIC: Record<ScenarioId, number> = { stampede: 40, storm: 14, leak: 14 };

const LEVERS: Lever[] = ["restart", "pool", "retry", "shed", "coalesce", "backoff", "deadline", "rollback"];

export function createState(scenario: ScenarioId, seed = 7): State {
  const on = Object.fromEntries(LEVERS.map((l) => [l, false])) as Record<Lever, boolean>;
  // The storm starts with the bad habit already switched on.
  if (scenario === "storm") on.retry = true;
  return {
    scenario, t: 0, injected: false, cached: true, slow: 0, leaking: false,
    queue: [], active: [], on, used: new Set(), budget: 100, calm: 0,
    status: "running", log: [], events: [], recent: [], seed, carry: 0,
  };
}

export const doors = (s: State) => (s.on.pool ? 32 : 8);

export function failRate(s: State): number {
  return s.recent.length ? s.recent.filter((r) => !r.ok).length / s.recent.length : 0;
}

function random(s: State): number {
  s.seed = (s.seed * 48271) % 2147483647;
  return s.seed / 2147483647;
}

function note(s: State, text: string) {
  s.log.push({ t: s.t, text });
}

const request = (retried = false): Request =>
  ({ age: 0, run: 0, done: 0, gone: false, stuck: false, retried });

function crowd(s: State, n: number) {
  for (let i = 0; i < n; i++) s.queue.push(request());
}

function record(s: State, outcome: Outcome) {
  s.events.push(outcome);
  if (outcome === "shed") {
    s.budget -= 0.02;
    return;
  }
  s.recent.push({ t: s.t, ok: outcome === "served" });
  if (outcome === "failed") s.budget -= 2.2 / TRAFFIC[s.scenario]; // same burn speed in every outage
}

function fail(s: State, r: Request) {
  r.gone = true;
  record(s, "failed");
  if (!s.on.retry || s.queue.length >= MAX_QUEUE) return;
  if (s.on.backoff) {
    // One retry, spread out, and only for a first attempt.
    if (!r.retried && random(s) < 0.1) s.queue.push(request(true));
  } else if (!r.retried) {
    s.queue.push(request(true), request(true));
  }
}

function inject(s: State) {
  s.injected = true;
  if (s.scenario === "stampede") {
    s.cached = false;
    crowd(s, 30);
    note(s, "The website forgot its quick answer. Everyone is now asking the database.");
  } else if (s.scenario === "storm") {
    s.cached = false;
    s.slow = 5;
    note(s, "The database slowed down for a few seconds. Payments are failing.");
  } else {
    s.cached = false;
    s.leaking = true;
    note(s, "An update just went out. Database spaces are being taken and not given back.");
  }
}

const NOTES: Record<Lever, [on: string, off: string]> = {
  restart: ["You turned it off and on. Everyone came straight back.", ""],
  pool: ["You let more in at once. Each one is now slower.", "Back to 8 at a time."],
  retry: ["Failed visits now try again, twice each.", "Automatic retries are off."],
  shed: ["You are turning away 9 visitors in 10.", "Everyone is allowed in again."],
  coalesce: ["One visitor asks. Everyone else waits for the same answer.", "Everyone asks for themselves again."],
  backoff: ["Retries now wait a moment, and only a few try again.", "Retries no longer wait."],
  deadline: ["The database now skips people who already left.", "The database works for everyone again."],
  rollback: ["You undid the update. The stuck spaces are free.", ""],
};

export function pull(s: State, lever: Lever) {
  if (s.status !== "running") return;
  s.used.add(lever);
  if (lever === "restart") {
    s.queue = [];
    s.active = [];
    if (s.injected && (!s.cached || s.leaking)) crowd(s, s.scenario === "leak" ? 6 : 60);
    note(s, NOTES.restart[0]);
    return;
  }
  if (lever === "rollback") {
    if (s.on.rollback) return;
    s.on.rollback = true;
    s.leaking = false;
    s.active = s.active.filter((r) => !r.stuck);
    note(s, NOTES.rollback[0]);
    return;
  }
  s.on[lever] = !s.on[lever];
  note(s, NOTES[lever][s.on[lever] ? 0 : 1]);
}

export function step(s: State, dt = STEP) {
  if (s.status !== "running") return;
  s.events = [];
  s.t += dt;
  if (!s.injected && s.t >= FAULT_AT) inject(s);
  s.slow = Math.max(0, s.slow - dt);

  s.carry += dt * TRAFFIC[s.scenario];
  while (s.carry >= 1) {
    s.carry -= 1;
    if (s.on.shed && random(s) < 0.9) record(s, "shed");
    else if (s.cached) record(s, "served");
    else if (s.queue.length < MAX_QUEUE) s.queue.push(request());
    else record(s, "failed");
  }

  // Coalescing lets only one query for the same item through at a time.
  const cap = s.on.coalesce && s.scenario === "stampede" ? 1 : doors(s);
  while (s.active.length < cap && s.queue.length) {
    const next = s.queue.shift()!;
    if (s.on.deadline && next.gone) continue;
    next.stuck = s.leaking && random(s) < 0.12;
    s.active.push(next);
  }

  // A crowded database runs every query slower.
  const base = (s.scenario === "stampede" ? 0.3 : 0.08) * (s.slow > 0 ? 12 : 1);
  const speed = 1 / (base * (1 + (s.active.length / 4) ** 2));

  for (const r of [...s.queue, ...s.active]) {
    r.age += dt;
    if (!r.gone && r.age > PATIENCE) fail(s, r);
  }

  let answered = false;
  s.active = s.active.filter((r) => {
    if (r.stuck) return true;
    r.run += dt;
    r.done += dt * speed;
    if (r.done >= 1) {
      if (!r.gone) record(s, "served");
      answered = true;
      return false;
    }
    // Only the stampede's queries are killed at the timeout, so none can fill the cache.
    return !(s.scenario === "stampede" && r.run > PATIENCE);
  });

  if (s.scenario === "stampede" && answered && !s.cached) {
    s.cached = true;
    for (const r of [...s.queue, ...s.active]) if (!r.gone) record(s, "served");
    s.queue = [];
    s.active = [];
    note(s, "One answer arrived. The website remembers it again.");
  }

  s.recent = s.recent.filter((r) => s.t - r.t < 1.5);
  s.budget = Math.max(0, s.budget);

  const fixed =
    s.scenario === "stampede" ? s.cached :
    s.scenario === "storm" ? s.slow === 0 && s.queue.length < 8 :
    !s.leaking;
  s.calm = s.injected && fixed && failRate(s) < 0.02 ? s.calm + dt : 0;

  if (s.budget <= 0) s.status = "lost";
  else if (s.calm >= 3) s.status = "won";
}
