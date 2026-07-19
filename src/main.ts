import { app, BrowserWindow, ipcMain, screen, shell, Display } from "electron";
import * as fs from "fs";
import * as path from "path";
import { Preset, Phase, TimerTick, DEFAULT_PRESET } from "./shared";

const PRESETS_PATH = path.join(app.getPath("userData"), "Presets/beacon-presets.json");

let configWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let phaseEditorWindow: BrowserWindow | null = null;
let pendingEditorResolve: ((phase: Phase | null) => void) | null = null;

// ---- Timer state (authoritative, lives only in main) ----
let activePhases: Phase[] = [];
let activeAlertStyle: "pulse" | "flash" = "pulse";
let phaseIndex = -1;
let elapsedMsInPhase = 0;
let running = false;
let paused = false;
let intervalHandle: NodeJS.Timeout | null = null;

const OVERLAY_WIDTH = 340;
const OVERLAY_HEIGHT = 220;

// ---------------- Presets persistence ----------------

function loadPresets(): Preset[] {
  try {
    const raw = fs.readFileSync(PRESETS_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // no file yet, or malformed — fall through to default
  }
  const initial = [DEFAULT_PRESET];
  savePresets(initial);
  return initial;
}

function savePresets(presets: Preset[]): void {
  fs.mkdirSync(path.dirname(PRESETS_PATH), { recursive: true });
  fs.writeFileSync(PRESETS_PATH, JSON.stringify(presets, null, 2), "utf-8");
}

// ---------------- Timer engine ----------------

function currentTick(justAdvanced: boolean): TimerTick {
  return {
    running,
    paused,
    phaseIndex,
    elapsedMsInPhase,
    phases: activePhases,
    alertStyle: activeAlertStyle,
    justAdvanced,
    finished: running === false && phaseIndex >= activePhases.length
  };
}

function broadcastTick(justAdvanced: boolean): void {
  const tick = currentTick(justAdvanced);
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send("timer:tick", tick);
  }
  if (configWindow && !configWindow.isDestroyed()) {
    configWindow.webContents.send("timer:tick", tick);
  }
}

function stopInterval(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

function startTimer(preset: Preset): void {
  activePhases = preset.phases;
  activeAlertStyle = preset.alertStyle;
  phaseIndex = 0;
  elapsedMsInPhase = 0;
  running = true;
  paused = false;
  stopInterval();
  broadcastTick(true);

  intervalHandle = setInterval(() => {
    if (paused || !running) return;
    elapsedMsInPhase += 1000;
    const phaseDurationMs = activePhases[phaseIndex].durationMin * 60_000;
    let justAdvanced = false;

    if (elapsedMsInPhase >= phaseDurationMs) {
      phaseIndex += 1;
      elapsedMsInPhase = 0;
      justAdvanced = true;
      if (phaseIndex >= activePhases.length) {
        running = false;
        stopInterval();
      }
    }
    broadcastTick(justAdvanced);
  }, 1000);
}

function pauseTimer(): void {
  paused = true;
  broadcastTick(false);
}

function resumeTimer(): void {
  paused = false;
  broadcastTick(false);
}

function stopTimer(): void {
  running = false;
  paused = false;
  phaseIndex = -1;
  elapsedMsInPhase = 0;
  stopInterval();
  broadcastTick(false);
}

// ---------------- Windows ----------------

function createConfigWindow(): void {
  configWindow = new BrowserWindow({
    width: 720,
    height: 900,
    minWidth: 560,
    minHeight: 640,
    title: "Beacon",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  configWindow.loadFile(path.join(__dirname, "renderer", "config.html"));
}

function cornerPosition(display: Display, width: number, height: number) {
  const { x, y, width: w, height: h } = display.workArea;
  const margin = 20;
  return { x: x + w - width - margin, y: y + margin };
}

function ensureOverlayWindow(displayId: number | null, protect: boolean): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    return overlayWindow;
  }
  overlayWindow = new BrowserWindow({
    width: OVERLAY_WIDTH,
    height: OVERLAY_HEIGHT,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWindow.setAlwaysOnTop(true, "screen-saver");
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWindow.setContentProtection(protect);

  const displays = screen.getAllDisplays();
  const target = displays.find((d) => d.id === displayId) ?? screen.getPrimaryDisplay();
  const pos = cornerPosition(target, OVERLAY_WIDTH, OVERLAY_HEIGHT);
  overlayWindow.setPosition(pos.x, pos.y);

  overlayWindow.loadFile(path.join(__dirname, "renderer", "overlay.html"));
  return overlayWindow;
}

function openPhaseEditor(phase: Phase | null): Promise<Phase | null> {
  return new Promise((resolve) => {
    // Only one editor at a time.
    if (phaseEditorWindow && !phaseEditorWindow.isDestroyed()) {
      phaseEditorWindow.focus();
      resolve(null);
      return;
    }

    pendingEditorResolve = resolve;

    phaseEditorWindow = new BrowserWindow({
      width: 520,
      height: 680,
      minWidth: 440,
      minHeight: 520,
      parent: configWindow ?? undefined,
      modal: true,
      title: phase ? "Edit phase" : "New phase",
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        contextIsolation: true,
        nodeIntegration: false
      }
    });

    phaseEditorWindow.loadFile(path.join(__dirname, "renderer", "phase-editor.html"));
    phaseEditorWindow.webContents.once("did-finish-load", () => {
      phaseEditorWindow?.webContents.send("phase-editor:init", phase);
    });

    phaseEditorWindow.on("closed", () => {
      phaseEditorWindow = null;
      if (pendingEditorResolve) {
        pendingEditorResolve(null);
        pendingEditorResolve = null;
      }
    });
  });
}

// ---------------- IPC ----------------

ipcMain.handle("presets:list", () => loadPresets());

ipcMain.handle("presets:save", (_e, preset: Preset) => {
  const presets = loadPresets();
  const idx = presets.findIndex((p) => p.name === preset.name);
  if (idx >= 0) presets[idx] = preset;
  else presets.push(preset);
  savePresets(presets);
  return presets;
});

ipcMain.handle("presets:delete", (_e, name: string) => {
  const presets = loadPresets().filter((p) => p.name !== name);
  savePresets(presets.length > 0 ? presets : [DEFAULT_PRESET]);
  return loadPresets();
});

ipcMain.handle("presets:open-folder", () => {
  fs.mkdirSync(path.dirname(PRESETS_PATH), { recursive: true });
  if (!fs.existsSync(PRESETS_PATH)) savePresets(loadPresets());
  shell.showItemInFolder(PRESETS_PATH);
  return true;
});

ipcMain.handle("displays:list", () => {
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    label: `${d.size.width}x${d.size.height}${d.internal ? " (built-in)" : ""}`,
    isPrimary: d.id === screen.getPrimaryDisplay().id
  }));
});

ipcMain.handle(
  "timer:start",
  (_e, args: { preset: Preset; displayId: number | null; protect: boolean }) => {
    const win = ensureOverlayWindow(args.displayId, args.protect);
    win.showInactive();
    startTimer(args.preset);
    return true;
  }
);

ipcMain.handle("timer:pause", () => {
  pauseTimer();
  return true;
});

ipcMain.handle("timer:resume", () => {
  resumeTimer();
  return true;
});

ipcMain.handle("timer:stop", () => {
  stopTimer();
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
  return true;
});

ipcMain.handle("overlay:dismiss", () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
  return true;
});

ipcMain.handle("overlay:restore", () => {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.showInactive();
  return true;
});

ipcMain.handle("overlay:set-protection", (_e, protect: boolean) => {
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.setContentProtection(protect);
  return true;
});

ipcMain.handle("phase:toggle-note", (_e, args: { phaseIndex: number; noteId: string }) => {
  const phase = activePhases[args.phaseIndex];
  if (!phase) return false;
  const note = phase.notes.find((n) => n.id === args.noteId);
  if (!note) return false;
  note.checked = !note.checked;
  broadcastTick(false);
  return true;
});

ipcMain.handle("phase-editor:open", (_e, phase: Phase | null) => openPhaseEditor(phase));

ipcMain.handle("phase-editor:save", (_e, phase: Phase) => {
  if (pendingEditorResolve) {
    pendingEditorResolve(phase);
    pendingEditorResolve = null;
  }
  phaseEditorWindow?.close();
  return true;
});

ipcMain.handle("phase-editor:cancel", () => {
  if (pendingEditorResolve) {
    pendingEditorResolve(null);
    pendingEditorResolve = null;
  }
  phaseEditorWindow?.close();
  return true;
});

// ---------------- App lifecycle ----------------

app.whenReady().then(() => {
  createConfigWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createConfigWindow();
  });
});

app.on("window-all-closed", () => {
  stopInterval();
  if (process.platform !== "darwin") app.quit();
});
