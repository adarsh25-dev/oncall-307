import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ScenarioId } from "../engine";
import { SCENARIOS } from "../scenarios";
import { createFilm } from "./film";
import { createScenes } from "./scenes";

gsap.registerPlugin(ScrollTrigger);

const clampCut = gsap.utils.clamp(0, 1);

export function createLanding(play: (id: ScenarioId) => void, best: (id: ScenarioId) => number) {
  const $ = (id: string) => document.getElementById(id)!;
  const home = $("home");
  const film = $("film");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let active = true;

  const refresh = () => {
    $("reels").replaceChildren(...SCENARIOS.map((sc) => {
      const reel = document.createElement("article");
      const fixed = best(sc.id);
      reel.innerHTML = `<video src="/media/${sc.picture}.mp4" poster="/media/${sc.picture}.jpg" muted loop playsinline aria-hidden="true"></video><div><h3>${sc.title}</h3><p>${sc.pager}.</p><button type="button" data-play="${sc.id}">${fixed ? `Fixed, score ${fixed}. Play again` : "Play this one"}</button></div>`;
      return reel;
    }));
    if (!still) $("reels").querySelectorAll("video").forEach((v) => seen.observe(v));
  };

  // Clips play only while on screen.
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const video = e.target as HTMLVideoElement;
      if (e.isIntersecting) video.play().catch(() => { /* poster stays */ });
      else video.pause();
    }
  });
  if (!still) home.querySelectorAll("video").forEach((v) => seen.observe(v));

  home.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    const { play: id, jump } = button.dataset;
    if (id) play(id as ScenarioId);
    if (jump) {
      // Buttons, not hash links: scroll, move focus, leave the address alone.
      const target = $(jump);
      target.scrollIntoView({ behavior: still ? "auto" : "smooth" });
      target.focus({ preventScroll: true });
    }
  });

  // Headlines arrive letter by letter; words stay whole.
  for (const line of film.querySelectorAll<HTMLElement>(".line")) {
    const words = line.textContent!;
    line.innerHTML = `<span class="sr">${words}</span>` + words.split(" ").map((w) => `<span class="w" aria-hidden="true">${[...w].map((c) => `<span class="ch">${c}</span>`).join("")}</span>`).join(" ");
  }

  const scenes = [...film.querySelectorAll<HTMLElement>(".scene")];
  for (const scene of scenes) scene.style.setProperty("--img", `url(/media/${scene.dataset.img}.jpg)`);
  let current = -1;
  const showScene = (index: number) => {
    if (index === current) return;
    current = index;
    scenes.forEach((scene, i) => {
      scene.classList.toggle("on", i === index);
      if (i !== index) return;
      gsap.fromTo(scene.querySelectorAll(".ch"), { y: "110%", rotate: 6 }, { y: "0%", rotate: 0, duration: 0.9, ease: "expo.out", stagger: 0.018 });
      gsap.fromTo(scene.querySelectorAll("p, button"), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, delay: 0.3, stagger: 0.1 });
    });
  };

  let target = 0, progress = 0, mouseX = 0, mouseY = 0, filmSeen = true;
  let draw: Awaited<ReturnType<typeof createFilm>> | null = null;

  let scroll: ReturnType<typeof createScenes> | null = null;

  if (still) home.classList.add("still", "nogl");
  else {
    scroll = createScenes();
    // You wake up: the eyes open, close once, then open for good.
    gsap.timeline({ onComplete: () => $("lids").remove() })
      .to("#lids i", { scaleY: 0.72, duration: 0.5, ease: "power2.out", delay: 0.15 })
      .to("#lids i", { scaleY: 1, duration: 0.22, ease: "power2.in" })
      .to("#lids i", { scaleY: 0, duration: 1, ease: "power3.inOut" })
      .fromTo("#gl", { filter: "blur(16px)" }, { filter: "blur(0px)", duration: 1.3, clearProps: "filter" }, 0.5);
    showScene(0);
    createFilm($("gl") as HTMLCanvasElement).then((d) => { draw = d; }).catch(() => {
      home.classList.add("nogl"); // no WebGL: the scenes read as a stack of photographs
      ScrollTrigger.refresh();
    });
    ScrollTrigger.create({ trigger: film, start: "top top", end: "bottom bottom", onUpdate: (s) => { target = s.progress; } });
    new IntersectionObserver(([e]) => { filmSeen = e!.isIntersecting; }).observe(film);
    addEventListener("pointermove", (e) => { mouseX = e.clientX / innerWidth - 0.5; mouseY = e.clientY / innerHeight - 0.5; });

    // The three columns close like a gate, from above and below.
    gsap.fromTo("#reels", { "--in": 1 }, { "--in": 0, ease: "none", scrollTrigger: { trigger: "#problems", start: "top 85%", end: "top 8%", scrub: 0.6 } });
  }

  let before = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!active) return;
    scroll?.(dt, now);

    if (draw && filmSeen) {
      progress += (target - progress) * (1 - Math.exp(-dt / 0.16));
      showScene(Math.min(2, Math.round(progress * 2 - 0.12)));
      const t = now / 1000;
      const ringing = progress < 0.15 && t % 3 < 0.5 ? Math.sin(t * 90) * 0.16 : 0;
      draw(progress, t, mouseX + ringing, mouseY);
      const at = progress * 2;
      const cut = Math.max(0, Math.sin(clampCut((at % 1 - 0.45) / 0.55) * Math.PI));
      $("bars").style.setProperty("--cut", String(at < 2 ? cut : 0));
      scenes.forEach((scene, i) => { scene.style.transform = `translateY(${(i - at) * 16}vh)`; });
      $("progress").style.transform = `scaleX(${progress})`;
    }
  };
  requestAnimationFrame(tick);

  return {
    refresh,
    setActive(on: boolean) {
      active = on;
      if (on) requestAnimationFrame(() => ScrollTrigger.refresh());
    },
  };
}
