import "./style.css";
import { createGame } from "./game/Game";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Root app container was not found.");
}

app.innerHTML = `
  <main class="mx-auto w-[min(1040px,calc(100%-2rem))] px-0 py-5">
    <header class="mb-3 flex flex-col items-start gap-3 md:flex-row md:items-baseline md:justify-between">
      <h1 class="m-0 text-[clamp(1.3rem,2.4vw,2rem)] tracking-[0.04em]">Kaerix Prototype</h1>
      <p class="m-0 text-[0.95rem] opacity-80">Move: WASD or Arrow Keys | Survive until wave timer ends.</p>
    </header>
    <section
      id="game-root"
      class="overflow-hidden rounded-[14px] border border-kaerix-stroke/30 bg-gradient-to-br from-[#112537cc] to-[#0a0e18e6] shadow-arena"
    ></section>
  </main>
`;

const mountNode = document.querySelector<HTMLDivElement>("#game-root");

if (!mountNode) {
  throw new Error("Game mount node was not found.");
}

createGame(mountNode);
