# Beacon

**Find your way back.**

Beacon is a private executive function companion — an external orientation
system that helps you stay connected to what you already planned, even
through interruptions and context switching. It doesn't manage your life;
it helps you reconnect with the choices you already made.

This project is **Presentation / Interview Mode**: a focused mode for
high-pressure situations. You define a sequence of phases (e.g. "Set
requirements — 7 min"), hit Start, and a small floating panel keeps you
oriented — on top of everything else on screen, including fullscreen apps
like Keynote or Zoom.

This is a macOS-only Electron + TypeScript app. It needs to run on your own
Mac (it won't run in a browser or on a headless machine).

---

## Setup

Requires [Node.js](https://nodejs.org) (v18+) and npm.

```bash
npm install
npm run build
npm start
```

`npm start` rebuilds and launches the app each time — good for development.

### Building a real Mac app (no terminal needed to run it)

This project now includes `electron-builder`, so you can package Beacon
into an actual `.app` you can double-click or drag into Applications,
instead of always launching it via `npm start`.

```bash
npm run package
```

This builds the TypeScript, then runs `electron-builder --mac`, and drops
the results in `release/`:

- `release/mac/Beacon.app` — the app itself
- `release/Beacon-1.0.0.dmg` — an installer-style disk image
- `release/Beacon-1.0.0-mac.zip` — a zipped copy of the `.app`

**Note on Gatekeeper:** the build config sets `identity: null`, meaning the
app isn't code-signed (that requires a paid Apple Developer account). The
first time you open `Beacon.app`, macOS will likely refuse to launch it
normally. Right-click (or Control-click) the app and choose **Open**, then
confirm in the dialog that appears — this only needs to happen once. If
Gatekeeper is still stubborn, `xattr -cr /Applications/Beacon.app` clears
the quarantine flag.

**Versioning:** the app version comes from `"version"` in `package.json`
(currently `1.0.0`). Bump it there before running `npm run package` again
to produce a new versioned build.

**Custom icon:** electron-builder will use a default Electron icon until
you provide your own. Drop a 1024×1024 `icon.png` at `build/icon.png` and
electron-builder will auto-generate the `.icns` for you — no extra config
needed.

---

## What changed in this rebrand

- **Renamed from Candet to Beacon**, with the tagline "Find your way back"
  carried into the UI (main window subtitle) and this README.
- **Visual metaphor**: the accent color across the whole app is now a warm
  amber/beacon-light tone instead of blue, and the main window header has
  a small radiating-light icon next to the wordmark. The phase-transition
  pulse animation on the overlay now reads as a soft beacon flash rather
  than a generic UI pulse.
- **Packaging**: added `electron-builder` as a dev dependency, with a
  `build` config block in `package.json` and a `package` npm script — see
  above.
- Presets file renamed to `beacon-presets.json`; the app's data folder is
  now `~/Library/Application Support/beacon/`.

I kept the internal term **"phase"** (from the last round) rather than
switching to "stage" from the vision doc wording — it was a deliberate
choice last time, and the two aren't functionally different. Easy to
rename globally if you'd rather match the vision doc exactly.

---

## How to use it

1. **Main window** opens on launch — your control panel. It stays on your
   own screen and is never shown to anyone else.
2. Pick or create a **preset**, and give it a name.
3. Build your phase list:
   - **"+ Add phase"** opens the phase editor popup. Give it a title, a
     duration in minutes, and any notes — **"+ Text note"** for a reminder,
     **"+ Checklist item"** for something to check off live. Click the
     icon next to a note to switch its type at any time.
   - **Drag phase cards** by the ⋮⋮ handle to reorder them.
   - **Edit** reopens a phase in the same popup; **Delete** removes it.
4. Choose which **display** the overlay should appear on, pick an alert
   style, and optionally check **"Hide overlay from screen recording /
   sharing."**
5. Hit **Start**. The overlay shows the current phase name, a subtle
   segmented progress bar (deliberately no numeric countdown), and that
   phase's notes — with live checkboxes for checklist items.
6. **Pause / Stop** from the main window at any time. **Hide overlay**
   dismisses it without stopping the timer; **Show overlay** brings it back.
7. When a phase ends, the panel gives a brief beacon-style pulse (or flash)
   and moves to the next phase automatically.

---

## The "only I see it" trick

- **Two screens** (presenting on an external display/projector): point the
  overlay at your own laptop display via the display picker.
- **One shared screen** (sharing your whole screen over Zoom/Meet): check
  "Hide overlay from screen recording / sharing." This uses macOS's window
  content-protection API — you'll still see it, but screen-share viewers
  and recordings won't.

The overlay window is focusable (so clicking its checkboxes registers
reliably), which means clicking it can briefly pull keyboard focus away
from whatever you're presenting. It only happens if you actually click it.

---

## Known limitations / explicit non-goals for this version

- **No ahead/behind-schedule handling** — the timer assumes you're running
  exactly on pace.
- **No audio alerts** — visual only, by design.
- **No global keyboard shortcut** to show/hide the overlay — it's a button
  in the main window.
- **No preset import/export or cloud sync** — presets are a local JSON
  file; "Open presets folder" makes manual backup/sync easy.
- **macOS only** — content protection and fullscreen-overlay behavior both
  rely on macOS-specific Electron APIs.
- This is one mode (Presentation/Interview) of the larger Beacon vision —
  the broader "external orientation system" (direction-setting, ambient
  reminders, drift recovery across a whole day) isn't built here.

---

## Project structure

```
beacon/
  src/
    main.ts                     # Electron main process — timer engine, windows, IPC
    preload.ts                  # Safe bridge exposing window.beacon to renderers
    shared.ts                   # Shared types + default preset
    renderer/
      config.html/.ts/.css        # Main control window (preset + phase list)
      phase-editor.html/.ts/.css  # Popup editor for a single phase
      overlay.html/.ts/.css       # Floating overlay window
      types.d.ts                  # Renderer-side type mirror of shared.ts
  scripts/
    copy-assets.js             # Copies html/css into dist/ after tsc runs
  build/                       # (optional) drop icon.png here for a custom app icon
  package.json                 # Includes electron-builder "build" config
  tsconfig.json                # Compiles main + preload (CommonJS)
  tsconfig.renderer.json       # Compiles renderer scripts (ES modules)
```

Presets are stored at
`~/Library/Application Support/beacon/beacon-presets.json` — or just use
the "Open presets folder" button in the app.
