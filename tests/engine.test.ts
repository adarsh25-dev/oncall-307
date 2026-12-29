import { describe, expect, it } from "vitest";
import { createState, pull, step, type Lever, type ScenarioId, type State } from "../src/engine";

/** Play a run, pulling the given levers 5 seconds in. */
function play(id: ScenarioId, levers: Lever[] = []): State {
  const s = createState(id);
  let pulled = false;
  while (s.status === "running" && s.t < 120) {
    step(s);
    if (!pulled && s.t >= 5) {
      levers.forEach((l) => pull(s, l));
      pulled = true;
    }
  }
  return s;
}

const cases: [ScenarioId, Lever[], State["status"]][] = [
  ["stampede", [], "lost"],
  ["stampede", ["restart"], "lost"],
  ["stampede", ["pool"], "lost"],
  ["stampede", ["retry"], "lost"],
  ["stampede", ["coalesce"], "won"],
  ["stampede", ["shed"], "won"],
  ["storm", [], "lost"],
  ["storm", ["restart"], "lost"],
  ["storm", ["pool"], "lost"],
  ["storm", ["retry", "deadline"], "won"],
  ["storm", ["backoff", "deadline"], "won"],
  ["leak", [], "lost"],
  ["leak", ["restart"], "lost"],
  ["leak", ["pool"], "lost"],
  ["leak", ["rollback"], "won"],
];

describe("outages", () => {
  it.each(cases)("%s with %j is %s", (id, levers, status) => {
    expect(play(id, levers).status).toBe(status);
  });

  it("replays identically", () => {
    expect(play("storm", ["backoff", "deadline"])).toEqual(play("storm", ["backoff", "deadline"]));
  });
});
