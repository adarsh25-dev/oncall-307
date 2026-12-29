import { ABOUT } from "./about";

// The end credit: who made this. The name lights up once, like a bedside lamp.
export function createSign(root: HTMLElement, still: boolean) {
  const link = root.querySelector("a")!;
  link.href = ABOUT.link;
  link.textContent = ABOUT.name;
  if (still) return;
  root.classList.add("off");
  const seen = new IntersectionObserver(([e]) => {
    if (!e!.isIntersecting) return;
    root.classList.replace("off", "on");
    seen.disconnect();
  }, { threshold: 0.6 });
  seen.observe(root);
}
