import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { loadValues } from "@shared/settings";
import { cardXpm, colonXpm, flipXpm } from "@shared/flipfont";

/** The name the app draws under; the device clears elements by this id. */
const APP = manifest.id;

/**
 * Draw priority. 50 is the polite default: it wins over the built-in apps (10)
 * but leaves an active work session alone.
 */
const PRIORITY = 50;

const DIM = "#FFFFFF80";

/** Front display: 72x16, colour. Back display: 160x80, gray; its right 12 px are the firmware's own. */
const FRONT_W = 72;
const FRONT_H = 16;
const BACK_W = 160;
const BACK_H = 80;
const BACK_SAFE_W = BACK_W - 12;

/** Digit cards: the 3x5 font at 3 px per cell on the front (9x15 cards), 9 on the back (27x45). */
const FRONT_SCALE = 3;
const BACK_SCALE = 9;

/**
 * The fall of one card, phase 0..1, one frame per HTTP round trip. Three sweep
 * frames plus the landing: on the bar each frame is one ~100 ms request, so
 * the whole fall runs ~400 ms — a real split-flap's rhythm. More frames than
 * this read as slow on hardware, however fast the emulator draws them.
 */
const FLIP_PHASES = [0.28, 0.5, 0.78] as const;
const FLIP_STEP_MS = 120;

/** A draw that never settles must not freeze the clock: give up and keep drawing. */
const DRAW_TIMEOUT_MS = 3000;

/** How often to re-check the clock when nothing is due: cheap, and it survives a clock change. */
const MAX_SLEEP_MS = 5000;

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type Element = Record<string, unknown>;

/** Everything one face of the clock shows. digits: 0-9, or -1 for a blank card. */
interface Face {
  digits: number[];
  ampm: string;
  date: string;
}

/** One display's card geometry. */
interface Cards {
  scale: number;
  xs: number[]; // left edge of each of the four cards
  y: number; // top edge of the cards
  w: number;
  h: number;
  colonX: number;
  colonW: number;
  dot: number;
}

/** Four cards and a colon, centred in `usableW`, sitting in a `bandH` tall strip. */
function cardsFor(scale: number, usableW: number, bandH: number): Cards {
  const w = 3 * scale;
  const h = 5 * scale;
  const gap = Math.max(1, scale >> 2); // 1 px between cards on the front, 2 on the back
  const colonW = Math.max(2, Math.round((scale * 2) / 3)); // 2 px front, 6 px back
  const total = 4 * w + 4 * gap + colonW;
  const x0 = (usableW - total) >> 1;
  return {
    scale,
    y: (bandH - h) >> 1,
    w,
    h,
    colonX: x0 + 2 * (w + gap),
    colonW,
    dot: colonW,
    xs: [
      x0,
      x0 + (w + gap),
      x0 + 2 * (w + gap) + (colonW + gap),
      x0 + 3 * (w + gap) + (colonW + gap),
    ],
  };
}

const FRONT = cardsFor(FRONT_SCALE, FRONT_W, FRONT_H);
const BACK = cardsFor(BACK_SCALE, BACK_SAFE_W, BACK_H);

/** The clock face for `now`. 24-hour always shows both hour cards; 12-hour drops the blank leading one. */
function faceAt(now: number, use24: boolean): Face {
  const d = new Date(now);
  const hour = d.getHours();
  const minute = d.getMinutes();
  const date = `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (use24) {
    return {
      digits: [Math.floor(hour / 10), hour % 10, Math.floor(minute / 10), minute % 10],
      ampm: "",
      date,
    };
  }
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return {
    digits: [h12 < 10 ? -1 : 1, h12 % 10, Math.floor(minute / 10), minute % 10],
    ampm: hour < 12 ? "AM" : "PM",
    date,
  };
}

function frontCard(i: number, from: number, to: number, phase: number): Element {
  return {
    id: `f_d${i}`,
    type: "xpmbitmap",
    display: "front",
    x: FRONT.xs[i],
    y: FRONT.y,
    align: "top_left",
    data: phase === 1 ? cardXpm(to, to, FRONT.scale) : flipXpm(from, to, phase, FRONT.scale),
  };
}

function backCard(i: number, from: number, to: number, phase: number): Element {
  return {
    id: `b_d${i}`,
    type: "xpmbitmap",
    display: "back",
    x: BACK.xs[i],
    y: BACK.y,
    align: "top_left",
    data: phase === 1 ? cardXpm(to, to, BACK.scale) : flipXpm(from, to, phase, BACK.scale),
  };
}

/** Everything that never changes once drawn: the two colons. */
function staticElements(): Element[] {
  return [
    {
      id: "f_col",
      type: "xpmbitmap",
      display: "front",
      x: FRONT.colonX,
      y: FRONT.y,
      align: "top_left",
      data: colonXpm(FRONT.colonW, FRONT.h, FRONT.dot),
    },
    {
      id: "b_col",
      type: "xpmbitmap",
      display: "back",
      x: BACK.colonX,
      y: BACK.y,
      align: "top_left",
      data: colonXpm(BACK.colonW, BACK.h, BACK.dot),
    },
  ];
}

/** The AM/PM card on the front, and the date line under the back display's clock. */
function faceExtras(face: Face): Element[] {
  const out: Element[] = [
    {
      id: "b_date",
      type: "text",
      display: "back",
      font: "small",
      x: BACK_SAFE_W >> 1,
      y: 68,
      align: "center",
      text: face.ampm ? `${face.ampm} ${face.date}` : face.date,
      color: DIM,
    },
  ];
  if (face.ampm) {
    out.push({
      id: "f_ampm",
      type: "text",
      display: "front",
      font: "tiny",
      x: FRONT_W - 1,
      y: FRONT_H >> 1,
      align: "mid_right",
      text: face.ampm,
      color: DIM,
    });
  }
  return out;
}

const report = (err: unknown): void =>
  console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

/** Elements waiting to go out, by id: a newer frame for an id replaces an older one still in flight. */
const pending = new Map<string, Element>();
/** Ids the device currently holds, so a drop only clears what is really on screen. */
const onScreen = new Set<string>();
const retiring: string[] = [];
let inFlight = false;

/** Queue elements for drawing. Coalesced per id; never more than one request in flight. */
function submit(...elements: Element[]): void {
  if (stopped) return;
  for (const e of elements) pending.set(String(e.id), e);
  void drain();
}

/** Retire an element: cleared right after the next draw lands. */
function drop(id: string): void {
  if (onScreen.has(id)) retiring.push(id);
  if (retiring.length > 0 && !inFlight) void drain();
}

async function drain(): Promise<void> {
  if (inFlight) return;
  inFlight = true;
  try {
    while (!stopped && (pending.size > 0 || retiring.length > 0)) {
      if (pending.size > 0) {
        const batch = [...pending.values()];
        pending.clear();
        await withWatchdog(device.DisplayDraw({ application_name: APP, priority: PRIORITY, elements: batch as never }));
        for (const e of batch) onScreen.add(String(e.id));
      }
      if (retiring.length > 0) {
        const ids = retiring.splice(0);
        await withWatchdog(device.DisplayClear({ application_name: APP, element_ids: ids } as never));
        for (const id of ids) onScreen.delete(id);
      }
    }
  } catch (err) {
    // One failed request ends this drain; the next submit starts a fresh one and the minute tick always does.
    report(err);
  } finally {
    inFlight = false;
  }
}

/**
 * Race a device call against a watchdog. A request that never settles (the
 * emulator can hang one mid-reinstall) must not freeze the app's drawing
 * forever: it is abandoned, reported, and the loop moves on. The stray call
 * may still land late — harmless, the next frame's element ids supersede it.
 */
async function withWatchdog(call: Promise<unknown>): Promise<void> {
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    await Promise.race([
      call,
      new Promise<void>((resolve) => {
        watchdog = setTimeout(() => {
          timedOut = true;
          resolve();
        }, DRAW_TIMEOUT_MS);
      }),
    ]);
    if (timedOut) report(new Error("a display request did not settle in time; drawing continues"));
  } finally {
    if (watchdog !== undefined) clearTimeout(watchdog);
  }
}

/** The face believed settled on screen; the animation starts from here. */
let shown: Face = { digits: [-1, -1, -1, -1], ampm: "", date: "" };
let use24 = true;
let soundOn = true;
/** Set once the bar refused the clack: no point retrying — or logging — every minute. */
let soundBroken = false;
let stopped = false;
let minuteTimer: ReturnType<typeof setTimeout> | undefined;
let flipTimers: ReturnType<typeof setTimeout>[] = [];

function cancelFlip(): void {
  for (const t of flipTimers) clearTimeout(t);
  flipTimers = [];
}

/**
 * One animation frame, on its own timer. A fired timer drops itself from the
 * pending list first: clearing an already-fired timer id is an error on the
 * device ("Interval not found"), so the list must only ever hold timers that
 * are still running.
 */
function scheduleFlip(step: number, send: () => void): void {
  const fire = (): void => {
    if (stopped) return;
    for (let i = flipTimers.length - 1; i >= 0; i--) {
      if (flipTimers[i] === handle) flipTimers.splice(i, 1);
    }
    send();
  };
  const handle = setTimeout(fire, step * FLIP_STEP_MS);
  flipTimers.push(handle);
}

/**
 * Flip every card whose digit changed, hinge-down like a real flip clock: the
 * old top card tilts away as a dim band shrinking toward the hinge while the
 * new top is revealed behind it; past the half, the card sweeps down over the
 * old bottom and lands as the new bottom half, which lights up on the final
 * frame — together with the clack, the AM/PM card and the date. All four cards
 * turn in lockstep, so 09:59 -> 10:00 reads as one movement. Cards that did
 * not change are not sent at all. `instant` skips the fall and settles at once.
 */
function showFace(target: Face, instant = false): void {
  const changing: number[] = [];
  for (let i = 0; i < 4; i++) if (shown.digits[i] !== target.digits[i]) changing.push(i);
  const ampmChanged = shown.ampm !== target.ampm;
  const dateChanged = shown.date !== target.date;
  if (changing.length === 0 && !ampmChanged && !dateChanged) return;

  cancelFlip();
  const from = shown.digits.slice();
  shown = { digits: target.digits.slice(), ampm: target.ampm, date: target.date };

  const steps = instant ? [] : FLIP_PHASES;
  for (let step = 0; step <= steps.length; step++) {
    const send = (): void => {
      if (stopped) return;
      const settled = step === steps.length;
      const elements: Element[] = [];
      for (const i of changing) {
        const phase = settled ? 1 : steps[step];
        elements.push(frontCard(i, from[i], target.digits[i], phase));
        elements.push(backCard(i, from[i], target.digits[i], phase));
      }
      if (settled) {
        if (ampmChanged || dateChanged) {
          elements.push(...faceExtras(target));
          if (!target.ampm) drop("f_ampm");
        }
        // The clack lands with the card: one sound per turn, only when a card actually fell.
        // Not at boot: `instant` settles without a fall, and a sound nothing moved for is a lie.
        if (!instant && soundOn && !soundBroken && changing.length > 0) {
          void device
            .AudioPlay({ application_name: APP, path: "sounds/flip.snd" })
            .catch((err) => {
              soundBroken = true;
              report(err);
            });
        }
      }
      submit(...elements);
    };
    scheduleFlip(step, send);
  }
}

/** Milliseconds to the next minute, plus a moment for the clock to settle. */
function msToNextMinute(now: number): number {
  return 60000 - (now % 60000) + 60;
}

/**
 * Wake at most every few seconds, but only draw when something changed. A plain
 * "sleep to the next minute" would sit on a stale screen for up to a minute if
 * the bar's clock is set or re-synced while the app runs.
 */
function tick(): void {
  if (stopped) return;
  const now = Date.now();
  showFace(faceAt(now, use24));
  minuteTimer = setTimeout(tick, Math.min(msToNextMinute(now), MAX_SLEEP_MS));
}

/**
 * Entry point, called at the end of the file: the device runs this script from top to bottom and
 * starts nothing by itself.
 */
function main(): void {
  const quit = (): void => {
    if (stopped) return;
    stopped = true;
    if (minuteTimer !== undefined) clearTimeout(minuteTimer);
    cancelFlip();
    // No element_ids: drop everything this app owns on both displays.
    void device
      .DisplayClear({ application_name: APP } as never)
      .catch(report)
      .finally(() => setTimeout(unbind, 0));
  };

  const unbind = listen("input", (event) => {
    if (stopped) return;

    if (event.key === "back" && event.action === "short") {
      quit();
      return;
    }
    // A quick format preview: flips 12/24 for this run. The saved choice lives in
    // the app's settings on the BUSY Bar (Setup screen or its web page).
    if (event.key === "ok" && event.action === "short") {
      use24 = !use24;
      showFace(faceAt(Date.now(), use24));
    }
  });

  // The settings are read once, before the first draw, so the clock never boots in the
  // wrong format. use_24h's default is true; only an explicit false flips it.
  void loadValues()
    .then((values) => {
      if (values && typeof values.use_24h === "boolean") use24 = values.use_24h;
      if (values && typeof values.flip_sound === "boolean") soundOn = values.flip_sound;
    })
    .catch(report)
    .finally(() => {
      submit(...staticElements());
      showFace(faceAt(Date.now(), use24), true); // boot: the time is simply there, no fall from blank cards
      tick();
    });
}

main();
