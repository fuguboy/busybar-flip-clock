# Flip Clock

A split-flap clock for the [BUSY Bar](https://busy.app) — the minute turns like
a real departures board: the old top card tilts away and shrinks toward the
hinge while the new top is revealed behind it, the card sweeps down over the
old bottom half, and lands bright as the new bottom, with a short clack from
the bar's speaker as it lands.

The front display carries four 9×15 cards with the hinge line cut through
every digit; the back display carries the same clock at 27×45 with the date
underneath.

![Flip Clock, the minute flip](media/clip-1.gif)

<img src="screenshots/front-1@8x.png" width="576" alt="Flip Clock, front display, 24-hour">
<img src="screenshots/front-2@8x.png" width="576" alt="Flip Clock, front display, 12-hour with PM">
<img src="screenshots/back-1@4x.png" width="640" alt="Flip Clock, back display, 24-hour with date">
<img src="screenshots/back-2@4x.png" width="640" alt="Flip Clock, back display, 12-hour with PM and date">

## 12- or 24-hour

Two ways to choose:

- **Saved**: the app's settings on the BUSY Bar (APPS → Flip Clock → Setup, or
  the bar's web page) — **24-hour clock**, on by default. Read once at boot.
- **Live**: press **OK** on the bar to flip the format for the current run;
  every card that changes flips like a minute turn. 12-hour time drops the
  blank leading card and shows a dim AM/PM marker instead.

## How to use

| Control | Action |
| --- | --- |
| OK | Flip 12/24-hour format for this run |
| Back | Exit (clears both displays) |

The clock itself needs no input: cards flip on the minute, and the date on the
back display settles with the midnight turn.

## Settings

Change them in the BUSY Bar's local web interface.

- **24-hour clock**: off shows 12-hour time with an AM/PM card. Default: on.
- **Flip sound**: a clack from the bar's speaker as the cards land. Default: on.

## Build and install

```sh
npm ci
npm run build         # dist/app.fuguboy.busybar-flip-clock.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

Or open the folder in BUSY Bar Emulator and press Refresh. For a bar on
Wi-Fi: `npm run app:install -- --addr <bar-ip> --password <password>`.

## License

MIT: see [LICENSE](LICENSE).
