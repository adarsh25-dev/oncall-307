# 3:07

A two-minute game: a website breaks at night and you fix it. Each of three problems ends with a plain explanation and the real code.

| Problem | What engineers call it |
| --- | --- |
| Everyone asks at once | Cache stampede |
| Trying again makes it worse | Retry storm |
| Nothing gets handed back | Connection leak |

## Run

```bash
npm install
npm run dev     # local
npm test        # every outage is won and lost by the levers you would expect
npm run build   # static files in dist/
```

## How it works

- `src/engine.ts` is a fixed-step, seeded simulation with no DOM, so runs are repeatable and testable.
- `src/stage.ts` draws it on a canvas. `src/main.ts` is the game.
- `src/landing/` is the landing page: the photo film (`film.ts`) and the scroll scenes below it (`scenes.ts`).
- The numbers are simplified to make each failure visible. This is a teaching model, not a capacity planner.

## Credits

Made by [adarsh25-dev](https://github.com/adarsh25-dev).
