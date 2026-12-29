// The scroll scenes below the opening film. Each one reads its own section's
// scroll position, eases towards it, and draws itself.
type Scene = (dt: number, now: number) => void;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const $ = (id: string) => document.getElementById(id)!;

/** Calls draw with 0 to 1 while a tall section with a sticky child passes. */
function scrub(section: HTMLElement, draw: (progress: number, now: number) => void): Scene {
  let eased = -1;
  return (dt, now) => {
    const box = section.getBoundingClientRect();
    if (box.bottom < -innerHeight || box.top > innerHeight * 1.5) { eased = -1; return; }
    const goal = clamp(-box.top / (box.height - innerHeight));
    eased = eased < 0 ? goal : eased + (goal - eased) * (1 - Math.exp(-dt / 0.13));
    draw(eased, now / 1000);
  };
}

/** A strip of film that runs left to right, curved like a drum. */
function people(): Scene {
  const strip = $("strip");
  const frames = [...strip.querySelectorAll<HTMLElement>("figure")];
  return scrub($("people"), (p) => {
    const travel = strip.scrollWidth - innerWidth;
    const x = -travel * (1 - p);
    strip.style.transform = `translate3d(${x}px,0,0)`;
    for (const frame of frames) {
      const off = (frame.offsetLeft + frame.offsetWidth / 2 + x) / innerWidth - 0.5;
      const turn = clamp(off, -1.2, 1.2);
      frame.style.transform = `perspective(1100px) translateZ(${-Math.abs(turn) * 190}px) rotateY(${turn * -42}deg)`;
      frame.querySelector("img")!.style.transform = `scale(1.2) translateX(${turn * -7}%)`;
    }
  });
}

/** The camera flies through the broken windows visitors are looking at. */
function tunnel(): Scene {
  const windows = [...$("windows").children] as HTMLElement[];
  const first = $("see-first"), last = $("see-last");
  const GAP = 400, START = 700, END = START + GAP * windows.length + 220;
  const spots = windows.map((_, i) => {
    const angle = i * 2.4; // golden angle: neighbours never overlap
    return { x: Math.cos(angle), y: Math.sin(angle), z: START + i * GAP, tilt: Math.cos(angle) * -16 };
  });
  return scrub($("see"), (p, now) => {
    const camera = p * END;
    const wide = Math.min(innerWidth * 0.4, 560), tall = innerHeight * 0.3;
    windows.forEach((el, i) => {
      const s = spots[i]!;
      const depth = s.z - camera;
      const visible = depth > -560 && depth < 4200;
      el.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      const near = clamp((depth + 560) / 420), far = clamp((4200 - depth) / 1800);
      el.style.opacity = String(near * far * smooth((p - 0.05) / 0.1));
      el.style.transform = `translate(-50%,-50%) translate3d(${s.x * wide}px,${s.y * tall + Math.sin(now + i) * 8}px,${-depth}px) rotateY(${s.tilt}deg)`;
    });
    first.style.opacity = String(1 - smooth((p - 0.06) / 0.16));
    first.style.transform = `scale(${1 + p * 3})`;
    const arrive = smooth((p - 0.78) / 0.18);
    last.style.opacity = String(arrive);
    last.style.transform = `scale(${0.5 + arrive * 0.5})`;
    $("see").style.setProperty("--heat", String(smooth(p / 0.7) * (1 - arrive)));
  });
}

/** One sideways shot. The line is the website's pulse, the dots are people. */
function night(): Scene {
  const track = $("track");
  const canvas = $("pulse") as HTMLCanvasElement;
  const g = canvas.getContext("2d")!;
  const ring = $("ring"), eye = $("eye"), lever = $("lever");
  const middle = (el: HTMLElement) => {
    let x = el.offsetWidth / 2;
    for (let n: HTMLElement | null = el; n && n !== track; n = n.offsetParent as HTMLElement | null) x += n.offsetLeft;
    return x;
  };
  const STEP = 13;

  return scrub($("how"), (p, now) => {
    const W = innerWidth, H = canvas.clientHeight;
    const x = p * (track.scrollWidth - W);
    track.style.transform = `translate3d(${-x}px,0,0)`;

    const head = x + W * (0.12 + 0.6 * smooth(p * 6));
    const broke = middle(ring), fixed = middle(lever), look = middle(eye);
    const near = (at: number, width: number) => clamp(1 - Math.abs(at - x - W / 2) / (W * width));

    // the phone buzzes, the eye opens, the lever brings the lights up
    const buzz = near(broke, 0.45) > 0 && now % 1.6 < 0.55 ? Math.sin(now * 95) : 0;
    ring.style.transform = `translateX(${buzz * 5}px) rotate(${-5 + buzz * 0.7}deg)`;
    const open = smooth((x + W * 0.9 - look) / (W * 0.45));
    eye.style.clipPath = `ellipse(50% ${1 + open * 49}% at 50% 50%)`;
    (eye.firstElementChild as HTMLElement).style.transform = `scale(${1.5 - open * 0.4})`;
    const on = smooth((head - fixed) / 160);
    lever.style.filter = `brightness(${0.28 + on * 0.82}) saturate(${0.3 + on * 0.7})`;
    lever.style.transform = `scale(${0.94 + on * 0.06})`;
    $("how").style.setProperty("--dawn", String(on));

    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) {
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    const base = H * 0.86;

    const beat = (at: number) => {
      if (at > broke && at < fixed) return Math.sin(at * 0.7 + now * 30) * 2.2 * clamp(1 - (at - broke) / 500);
      const f = ((at % 240) + 240) % 240;
      if (f < 100 || f > 156) return 0;
      if (f < 112) return (f - 100) * 0.9;
      if (f < 126) return 11 - (f - 112) * 6.2;
      if (f < 142) return -76 + (f - 126) * 6.6;
      return 29.6 - (f - 142) * 2.1;
    };
    const part = (from: number, to: number, colour: string) => {
      const a = Math.max(from, x), b = Math.min(to, x + W, head);
      if (b <= a) return;
      g.beginPath();
      for (let at = a; at <= b; at += 3) g.lineTo(at - x, base + beat(at));
      g.strokeStyle = colour;
      g.stroke();
    };
    g.lineWidth = 3.5;
    g.lineJoin = "round";
    part(-1, broke, "#f3eee6");
    part(broke, fixed, "#ff3b2f");
    part(fixed, Infinity, "#ffc57a");

    // people pile up while it is broken, then all go through at once
    const release = Math.max(0, head - fixed);
    const room = Math.floor((H * 0.86 - 24) / STEP);
    for (let at = broke + 60; at < Math.min(fixed - 30, head); at += STEP) {
      const i = Math.round((at - broke) / STEP);
      const full = (at - broke) / (fixed - broke);
      const noise = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const count = Math.min(room, Math.round(1 + full * full * room * 0.52 + noise * 2.4));
      for (let row = 0; row < count; row++) {
        const pace = 1.5 + ((i * 7 + row * 13) % 10) / 6;
        const px = at + release * pace - x;
        if (px < -10 || px > W + 10) continue;
        const settle = clamp(release / 260);
        const py = base - 14 - row * STEP * (1 - settle * 0.72) - Math.abs(Math.sin(now * 3 + i + row)) * 2.5;
        g.fillStyle = release > 0 ? "#ffc57a" : row > 5 ? "#ff3b2f" : "#e9b3a8";
        g.beginPath();
        g.arc(px, py, 4.1, 0, 7);
        g.fill();
      }
    }
    const hx = head - x, hy = base + beat(head);
    g.fillStyle = head > broke && head < fixed ? "#ff3b2f" : head >= fixed ? "#ffc57a" : "#f3eee6";
    g.beginPath();
    g.arc(hx, hy, 8, 0, 7);
    g.fill();
  });
}

/** Blinds open on the morning while the clock runs on. */
function morning(): Scene {
  const slats = [...$("blinds").children] as HTMLElement[];
  const time = $("morning-clock");
  const video = $("finale").querySelector("video")!;
  const light = $("first-light");
  return scrub($("finale"), (p) => {
    slats.forEach((slat, i) => { slat.style.transform = `scaleY(${1 - smooth((p - i * 0.035) / 0.5)})`; });
    // pull back from the one lit window to the whole sleeping building
    video.style.transform = `scale(${1.8 - smooth(p) * 0.78})`;
    light.style.opacity = String(smooth((p - 0.35) / 0.65));
    const minutes = Math.round(187 + smooth(p / 0.75) * 233); // 3:07 to 7:00
    time.textContent = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  });
}

export function createScenes(): Scene {
  const all = [people(), tunnel(), night(), morning()];
  return (dt, now) => { for (const scene of all) scene(dt, now); };
}
