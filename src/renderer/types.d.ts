export type NoteType = "text" | "checkbox";

export interface NoteItem {
  id: string;
  type: NoteType;
  text: string;
  checked: boolean;
}

export interface Phase {
  id: string;
  title: string;
  durationMin: number;
  notes: NoteItem[];
}

export type AlertStyle = "pulse" | "flash";

export interface Preset {
  name: string;
  phases: Phase[];
  alertStyle: AlertStyle;
}

export interface TimerTick {
  running: boolean;
  paused: boolean;
  phaseIndex: number;
  elapsedMsInPhase: number;
  phases: Phase[];
  alertStyle: AlertStyle;
  justAdvanced: boolean;
  finished: boolean;
}

export interface DisplayInfo {
  id: number;
  label: string;
  isPrimary: boolean;
}

declare global {
  interface Window {
    beacon: {
      listPresets: () => Promise<Preset[]>;
      savePreset: (preset: Preset) => Promise<Preset[]>;
      deletePreset: (name: string) => Promise<Preset[]>;
      openPresetsFolder: () => Promise<boolean>;
      listDisplays: () => Promise<DisplayInfo[]>;
      startTimer: (args: { preset: Preset; displayId: number | null; protect: boolean }) => Promise<boolean>;
      pauseTimer: () => Promise<boolean>;
      resumeTimer: () => Promise<boolean>;
      stopTimer: () => Promise<boolean>;
      dismissOverlay: () => Promise<boolean>;
      restoreOverlay: () => Promise<boolean>;
      setProtection: (protect: boolean) => Promise<boolean>;
      toggleNote: (args: { phaseIndex: number; noteId: string }) => Promise<boolean>;
      onTick: (callback: (tick: TimerTick) => void) => void;
      openPhaseEditor: (phase: Phase | null) => Promise<Phase | null>;
      onPhaseEditorInit: (callback: (phase: Phase | null) => void) => void;
      savePhaseEditor: (phase: Phase) => Promise<boolean>;
      cancelPhaseEditor: () => Promise<boolean>;
    };
  }
}
