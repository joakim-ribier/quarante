// The documentation's screenshots, taken from a calendar of made-up data: never
// data/, whose photos and names are real: demo/fr, demo/en. `make screenshots`.
//
// The folder (its data.json and photos/) is copied aside, then served by the API
// and the page on free ports, at a fixed "now" where some boxes are opened, one is
// ready and the next ones locked. The pictures go to <out>/<lang>/, in the
// language set for her in the data (Settings > Her), framed alike as the
// documentation wants: an equal margin, rounded corners, the same shadow, 2400 px at
// most.

import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

const [demoArg, outArg, onlyArg] = process.argv.slice(2);
/** Only these pictures (names, comma separated), else all of them. */
const only = onlyArg ? onlyArg.split(",") : [];
if (!demoArg || !outArg) {
  console.error("usage: node scripts/screenshots.mjs <demo folder> <out folder> [name,…]");
  process.exit(2);
}
const repo = resolve(import.meta.dirname, "../..");
const demo = resolve(demoArg);
const data = JSON.parse(await readFile(join(demo, "data.json"), "utf8"));
const lang = data.settings.lang === "en" ? "en" : "fr";
const out = join(resolve(outArg), lang);

// Three days after box 9's date: boxes 1 to 8 opened, 9 waiting for her.
const NOW = "2027-03-05T10:00:00+04:00";
const PASSWORD = "screenshots";
/** The plain paper the screens are laid on. */
const BACKDROP = "#d9cfb8";
const DESKTOP = { width: 1440, height: 1000 };
const PHONE = { width: 390, height: 844 };
/** The admin's pages are narrow: a smaller window, less empty paper. */
const ADMIN = { width: 860, height: 900 };

/** A port nobody listens on, so as to run beside make dev. */
const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

/** A command run to its end, or the script stops. */
function run(cmd, args, cwd) {
  return new Promise((ok, fail) =>
    spawn(cmd, args, { cwd, stdio: "inherit" }).on("exit", (code) =>
      code === 0 ? ok() : fail(new Error(`${cmd} ${args.join(" ")}: exit ${code}`)),
    ),
  );
}

async function waitFor(url) {
  for (let i = 0; i < 240; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} never answered`);
}

/** A page logged in as her, or as the admin, in the data's language. */
async function open(viewport, { admin = false, theme = "day" } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    locale: lang === "en" ? "en-GB" : "fr-FR",
    colorScheme: theme === "night" ? "dark" : "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("page:", e.message));
  // No scrollbar's gutter: the frame is the screen.
  await page.addInitScript(() =>
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "html{scrollbar-gutter:auto!important}";
      document.head.append(s);
    }),
  );
  const login = admin
    ? page.request.post(`${base}/api/admin/login`, { data: { password: PASSWORD } })
    : page.request.post(`${base}/api/visitor/login`, { data: { token: data.visitorToken } });
  if (!(await login).ok()) throw new Error(`login refused (${admin ? "admin" : "visitor"})`);
  return page;
}

/** What one screen shows: its page and where to stop, as a picture. */
async function screen(path, viewport, opts = {}) {
  const page = await open(viewport, opts);
  await page.goto(base + path);
  await page.waitForLoadState("networkidle");
  if (opts.ready) await opts.ready(page);
  await page.waitForTimeout(opts.wait ?? 1500);
  // No focus ring on the button focused as it opened.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  const png = opts.element ? await page.locator(opts.element).first().screenshot() : await page.screenshot();
  await page.context().close();
  return { png, viewport };
}

/** Scrolls whatever scrolls (the page, or a view laid over it) to its end. */
function scrollToEnd(page) {
  return page.evaluate(() => {
    for (const el of [document.scrollingElement, ...document.querySelectorAll("*")]) {
      const y = getComputedStyle(el).overflowY;
      if (el.scrollHeight > el.clientHeight && (el === document.scrollingElement || y === "auto" || y === "scroll"))
        el.scrollTop = el.scrollHeight;
    }
  });
}

/** Screens side by side on the backdrop, each rounded and shadowed. */
async function frame(name, shots) {
  // Wide enough for any row of screens: a picture is clipped to the window.
  const page = await browser.newPage({ viewport: { width: 4000, height: 3000 }, deviceScaleFactor: 2 });
  const imgs = shots
    .map(
      ({ png }) =>
        `<img src="data:image/png;base64,${png.toString("base64")}" style="height:auto;border-radius:14px;box-shadow:0 10px 24px rgba(60,48,30,.35)" />`,
    )
    .join("");
  await page.setContent(
    `<body style="margin:0;display:inline-flex;align-items:flex-start;gap:40px;padding:40px;background:${BACKDROP}">${imgs}</body>`,
  );
  // At the screen's own size: half the picture's pixels (deviceScaleFactor 2).
  await page.evaluate(() =>
    Promise.all(
      [...document.images].map((i) =>
        i.decode().then(() => {
          i.style.width = `${i.naturalWidth / 2}px`;
        }),
      ),
    ),
  );
  const box = await page.locator("body").boundingBox();
  const png = await page.screenshot({ clip: box });
  // 2400 px at most on either side, as every picture of the docs; in a palette, a
  // tenth of the weight for the eye's same picture.
  await sharp(png)
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .png({ palette: true, quality: 95, effort: 10, dither: 1 })
    .toFile(join(out, `${name}.png`));
  await page.close();
  console.log(`  ${name}.png`);
}

/** Throws the memories' pile from its corner to the middle of the page, as a mouse would. */
async function throwPile(page) {
  const box = await page.locator(".memories-btn").boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x + i * 45, y - i * 30);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

/** Her keepsakes of a few opened boxes, made as she makes them, so that her pile has some. */
async function makeSouvenirs(cases) {
  const page = await open(PHONE);
  for (const n of cases) {
    await page.goto(`${base}/case/${n}`);
    await page.getByRole("button", { name: /^(Mon souvenir|My keepsake)$/ }).click();
    await page.getByRole("button", { name: /^(Faire mon souvenir|Make my keepsake)$/ }).click();
    await page.getByRole("img", { name: /^(Ton souvenir|Your keepsake) / }).waitFor();
  }
  await page.context().close();
}

/** Each picture: its name, and the screens it lays side by side. */
const SHOTS = {
  // Her calendar, the collage of polaroids around it: they arrive one by one.
  calendar: () => [screen("/", DESKTOP, { wait: 13000 })],
  "calendar-phone": () => [screen("/", PHONE), screen("/", PHONE, { theme: "night" })],
  progress: () => [screen("/", PHONE, { element: ".progress" })],
  "case-ready": () => [screen("/case/9", PHONE)],
  "case-opened": () => [screen("/case/1", PHONE), screen("/case/1", PHONE, { ready: scrollToEnd })],
  memories: () => [screen("/memories", PHONE)],
  // Her memories' pile thrown onto the page, its photos spread on the table.
  table: () => [screen("/", DESKTOP, { wait: 13000, ready: throwPile })],
  // Her keepsake of a box, drawn from her answer.
  keepsake: () => [
    screen("/case/1", PHONE, {
      ready: (page) => page.getByRole("button", { name: /^(Mon souvenir|My keepsake)$/ }).click(),
      wait: 4000,
    }),
  ],
  "admin-login": () => [screen("/admin", ADMIN)],
  "admin-cases": () => [screen("/admin", ADMIN, { admin: true })],
  "admin-case": () => [screen("/admin/cases/9", ADMIN, { admin: true })],
  "admin-preview": () => [screen("/admin/cases/9/apercu", PHONE, { admin: true })],
  ...Object.fromEntries(
    ["elle", "mails", "souvenirs"].map((section) => [
      `admin-settings-${section}`,
      () => [screen(`/admin/reglages/${section}`, ADMIN, { admin: true })],
    ]),
  ),
};

async function shoot() {
  for (const [name, screens] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name)) continue;
    await frame(name, await Promise.all(screens()));
  }
}

// The copy the API writes to (sessions, replies), the demo folder untouched.
const dir = await mkdtemp(join(tmpdir(), "quarante-shots-"));
await cp(demo, join(dir, "data"), { recursive: true });
const [apiPort, uiPort] = [await freePort(), await freePort()];
const base = `http://localhost:${uiPort}`;
// Built, then run as is: a `go run` stopped leaves its program running.
const api = join(dir, "quarante");
await run("go", ["build", "-o", api, "./cmd/quarante"], join(repo, "server"));
const children = [
  spawn(api, [], {
    stdio: "ignore",
    env: {
      ...process.env,
      QUARANTE_DEV: "1",
      QUARANTE_ADMIN_PASSWORD: PASSWORD,
      QUARANTE_ADDR: `127.0.0.1:${apiPort}`,
      QUARANTE_DATA: join(dir, "data"),
      QUARANTE_CACHE: join(dir, "cache"),
      QUARANTE_PLACES: join(repo, "cache/cities1000.txt"),
      QUARANTE_PUBLIC_URL: base,
      QUARANTE_NOW: NOW,
    },
  }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--bypass-lock"], {
    cwd: join(repo, "ui"),
    stdio: "ignore",
    env: { ...process.env, API_PORT: String(apiPort), UI_PORT: String(uiPort) },
  }),
];
const stop = () => children.forEach((c) => c.kill());
process.on("exit", stop);

const browser = await chromium.launch({ channel: "chrome" });
try {
  await waitFor(`http://127.0.0.1:${apiPort}/api/health`);
  await waitFor(base);
  await mkdir(out, { recursive: true });
  // Box 1 is shown before her keepsake is made of it: the next ones have theirs.
  await makeSouvenirs([2, 3, 4]);
  await shoot();
  console.log(`screenshots in ${out}`);
} finally {
  await browser.close();
  stop();
  await rm(dir, { recursive: true, force: true });
}
