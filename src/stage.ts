import { doors, type State } from "./engine";

const BONE = "#F3EEE6", SUN = "#FFC57A", RED = "#FF3B2F", DIM = "#2A2C30", LINE = "#FFFFFF2E", ASH = "#8D8A85";

interface Bit { x0: number; y0: number; x1: number; y1: number; colour: string; p: number; time: number }

export function createStage(canvas: HTMLCanvasElement, still: () => boolean) {
  const g = canvas.getContext("2d")!;
  let bits: Bit[] = [];
  let zoom = 1;

  // Lit blocks glow, idle ones are a quiet outline.
  const box = (x: number, y: number, w: number, h: number, face: string, glow = false) => {
    g.shadowColor = glow ? face : "transparent";
    g.shadowBlur = glow ? 18 : 0;
    g.fillStyle = face;
    g.beginPath();
    g.roundRect(x, y, w, h, Math.min(6, w / 4));
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 1.5;
    g.strokeStyle = LINE;
    g.stroke();
  };
  const text = (value: string, x: number, y: number, colour = BONE) => {
    g.fillStyle = colour;
    g.font = `700 ${15 * zoom}px Satoshi, sans-serif`;
    g.fillText(value, x, y);
  };
  const bit = (x0: number, y0: number, x1: number, y1: number, colour: string, time = 0.6) => {
    if (!still() && bits.length < 160) bits.push({ x0, y0, x1, y1, colour, time, p: 0 });
  };

  return {
    clear: () => { bits = []; },

    /** Turn the outcomes of one simulation step into moving parcels. */
    feed(s: State) {
      for (const e of s.events) {
        if (e === "served") {
          bit(60, 220, 400, 180, BONE, 0.45);
          bit(440, 120, 60, 70, SUN);
        } else if (e === "failed") bit(660, 330, 520 + Math.random() * 100, 450, RED);
        else bit(60, 220, 60, 450, RED);
      }
    },

    draw(s: State, dt: number) {
      zoom = Math.min(2.1, Math.max(1, 800 / canvas.clientWidth));
      g.clearRect(0, 0, 1100, 440);

      box(20, 90, 80, 260, DIM);
      text("Visitors", 20, 385);

      box(360, 70, 180, 150, s.cached ? "#16181B" : "#3A1412");
      text("Quick memory", 360, 52);
      for (let i = 0; i < 8; i++) {
        const x = 378 + (i % 4) * 39, y = 92 + Math.floor(i / 4) * 58;
        if (s.cached || i) box(x, y, 28, 38, i ? DIM : SUN, !i);
        else {
          g.setLineDash([5, 4]);
          g.strokeStyle = RED;
          g.strokeRect(x, y, 28, 38);
          g.setLineDash([]);
        }
      }
      text(s.cached ? "Has the answer" : "Forgot it", 360, 256, s.cached ? BONE : RED);

      const count = doors(s), columns = count > 8 ? 8 : 4, w = count > 8 ? 30 : 62;
      text(s.slow > 0 ? "Database: slow" : "Database", 780, 52, s.slow > 0 ? RED : BONE);
      for (let i = 0; i < count; i++) {
        const x = 780 + (i % columns) * (w + 8), y = 75 + Math.floor(i / columns) * (w + 30);
        const r = s.active[i];
        box(x, y, w, w + 12, !r ? DIM : r.stuck ? RED : "#3B3E43", !!r?.stuck);
        if (r?.stuck) {
          g.strokeStyle = BONE;
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x + 8, y + 10); g.lineTo(x + w - 8, y + w + 2);
          g.moveTo(x + w - 8, y + 10); g.lineTo(x + 8, y + w + 2);
          g.stroke();
        } else if (r) {
          const height = (w + 4) * Math.min(1, r.done);
          g.fillStyle = r.gone ? ASH : SUN;
          g.fillRect(x + 4, y + w + 8 - height, w - 8, height);
        }
      }
      const stuck = s.active.filter((r) => r.stuck).length;
      if (stuck) text(`${stuck} never returned`, 780, 256, RED);

      // Waiting requests. Red ones belong to visitors who already gave up.
      for (let i = 0; i < Math.min(s.queue.length, 120); i++) {
        box(740 - (i % 10) * 19, 385 - Math.floor(i / 10) * 14, 14, 10, s.queue[i]!.gone ? RED : ASH);
      }
      text(s.queue.length ? `${s.queue.length} waiting` : "Nobody waiting", 570, 428);

      bits = bits.filter((b) => (b.p += dt / b.time) < 1);
      for (const b of bits) {
        const x = b.x0 + (b.x1 - b.x0) * b.p;
        const y = b.y0 + (b.y1 - b.y0) * b.p - Math.sin(b.p * Math.PI) * 36;
        box(x, y, 12, 12, b.colour, b.colour !== BONE);
      }
    },
  };
}
