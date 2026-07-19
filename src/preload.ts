import { contextBridge, ipcRenderer } from "electron";
import { Preset, Phase, TimerTick } from "./shared";

contextBridge.exposeInMainWorld("beacon", {
  listPresets: (): Promise<Preset[]> => ipcRenderer.invoke("presets:list"),
  savePreset: (preset: Preset): Promise<Preset[]> => ipcRenderer.invoke("presets:save", preset),
  deletePreset: (name: string): Promise<Preset[]> => ipcRenderer.invoke("presets:delete", name),
  openPresetsFolder: (): Promise<boolean> => ipcRenderer.invoke("presets:open-folder"),

  listDisplays: (): Promise<{ id: number; label: string; isPrimary: boolean }[]> =>
    ipcRenderer.invoke("displays:list"),

  startTimer: (args: { preset: Preset; displayId: number | null; protect: boolean }) =>
    ipcRenderer.invoke("timer:start", args),
  pauseTimer: () => ipcRenderer.invoke("timer:pause"),
  resumeTimer: () => ipcRenderer.invoke("timer:resume"),
  stopTimer: () => ipcRenderer.invoke("timer:stop"),

  dismissOverlay: () => ipcRenderer.invoke("overlay:dismiss"),
  restoreOverlay: () => ipcRenderer.invoke("overlay:restore"),
  setProtection: (protect: boolean) => ipcRenderer.invoke("overlay:set-protection", protect),
  toggleNote: (args: { phaseIndex: number; noteId: string }) =>
    ipcRenderer.invoke("phase:toggle-note", args),

  onTick: (callback: (tick: TimerTick) => void) => {
    ipcRenderer.on("timer:tick", (_e, tick: TimerTick) => callback(tick));
  },

  // Phase editor popup
  openPhaseEditor: (phase: Phase | null): Promise<Phase | null> =>
    ipcRenderer.invoke("phase-editor:open", phase),
  onPhaseEditorInit: (callback: (phase: Phase | null) => void) => {
    ipcRenderer.on("phase-editor:init", (_e, phase: Phase | null) => callback(phase));
  },
  savePhaseEditor: (phase: Phase) => ipcRenderer.invoke("phase-editor:save", phase),
  cancelPhaseEditor: () => ipcRenderer.invoke("phase-editor:cancel")
});
