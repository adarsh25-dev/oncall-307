import "@fontsource/martian-mono/400.css";
import "./style.css";
import { createState, doors, failRate, pull, step, STEP, type Lever, type State } from "./engine";
import { clock, LABELS, score, SCENARIOS, type Scenario } from "./scenarios";
import { createStage } from "./stage";
import { createSign } from "./sign";
import { createLanding } from "./landing/landing";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const stage = createStage($<HTMLCanvasElement>("stage"), () => reduced.matches);

let state: State | null = null;
let scenario: Scenario = SCENARIOS[0]!;
let logged = 0;
let last = 0;
let owed = 0;

// Storage can be blocked, so a missing best score is never an error.
const best = {
  get(id: string): number {
    try { return Number(localStorage.getItem(`307:${id}`)) || 0; } catch { return 0; }
  },
  set(id: string, value: number) {
    try { if (value > this.get(id)) localStorage.setItem(`307:${id}`, String(value)); } catch { /* not saved */ }
  },
};

function show(view: "home" | "game" | "end", focus: HTMLElement) {
  for (const v of ["home", "game", "end"]) $(v).hidden = v !== view;
  window.scrollTo(0, 0);
  landing.setActive(view === "home");
  focus.focus({ preventScroll: true });
}

function home() {
  state = null;
  delete document.body.dataset.scene;
  landing.refresh();
  show("home", document.querySelector<HTMLElement>("#home h1")!);
}

function start(next: Scenario) {
  scenario = next;
  state = createState(next.id);
  logged = 0;
  owed = 0;
  last = performance.now();
  stage.clear();
  $("title").textContent = next.title;
  $("hint").textContent = next.hint;
  $("hint").hidden = true;
  document.body.dataset.scene = next.id;
  $("log").textContent = "You picked up. Traffic is normal. For now.";
  $("levers").replaceChildren(...next.levers.map((lever) => {
    const button = document.createElement("button");
    button.textContent = LABELS[lever];
    button.dataset.lever = lever;
    if (lever !== "restart" && lever !== "rollback") button.setAttribute("aria-pressed", "false");
    button.onclick = () => { if (state) { pull(state, lever); sync(); } };
    return button;
  }));
  sync();
  show("game", $("title"));
  requestAnimationFrame(frame);
}

function sync() {
  if (!state) return;
  for (const button of $("levers").querySelectorAll("button")) {
    const lever = button.dataset.lever as Lever;
    if (button.hasAttribute("aria-pressed")) button.setAttribute("aria-pressed", String(state.on[lever]));
    if (lever === "rollback") button.disabled = state.on.rollback;
  }
  const failing = Math.round(failRate(state) * 100);
  $("clock").textContent = clock(state.t);
  $("fail").textContent = `${failing}%`;
  $("fail").classList.toggle("bad", failing > 2);
  $("busy").textContent = `${state.active.length}/${doors(state)}`;
  $("wait").textContent = String(state.queue.length);
  $("bud").style.width = `${state.budget}%`;
  $("bud").classList.toggle("low", state.budget < 35);
  $("meter").setAttribute("aria-valuenow", String(Math.round(state.budget)));
  if (state.log.length !== logged) {
    logged = state.log.length;
    $("log").replaceChildren(...state.log.slice(-4).map((entry) => {
      const p = document.createElement("p");
      p.textContent = `${clock(entry.t)}  ${entry.text}`;
      return p;
    }));
  }
}

function finish(s: State) {
  const won = s.status === "won";
  const points = score(s);
  if (won) best.set(scenario.id, points);
  const patched = won && s.used.has("shed");
  $("verdict").textContent = !won ? "Everyone gave up." : patched ? "Back up, at a price." : "You fixed it.";
  $("summary").textContent = `${Math.round(s.t)} seconds, ${Math.round(s.budget)}% patience left${won ? `, score ${points}` : ""}.${patched ? " You turned real visitors away to get there." : ""} Engineers call this a ${scenario.name}.`;
  $("cause").textContent = scenario.cause;
  $("fix").textContent = scenario.fix;
  $("code").textContent = scenario.code;
  $("timeline").replaceChildren(...s.log.map((entry) => {
    const li = document.createElement("li");
    li.textContent = `${clock(entry.t)}  ${entry.text}`;
    return li;
  }));
  document.body.dataset.scene = won ? "dawn" : "lost";
  show("end", $("verdict"));
}

function frame(now: number) {
  const s = state;
  if (!s) return;
  // Cap the catch-up so a hidden tab does not finish the outage by itself.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  owed += dt;
  while (owed >= STEP && s.status === "running") {
    step(s);
    stage.feed(s);
    owed -= STEP;
  }
  stage.draw(s, dt);
  sync();
  if (s.status === "running") requestAnimationFrame(frame);
  else finish(s);
}

$("quit").onclick = home;
$("hint-button").onclick = () => { $("hint").hidden = false; };
$("again").onclick = () => start(scenario);
$("next").onclick = () => start(SCENARIOS[(SCENARIOS.indexOf(scenario) + 1) % SCENARIOS.length]!);

createSign($("sign"), reduced.matches);

const landing = createLanding((id) => start(SCENARIOS.find((sc) => sc.id === id)!), (id) => best.get(id));
home();
