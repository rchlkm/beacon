// Shared types between main process and preload. Renderer files keep their
// own lightweight copies of these interfaces to avoid cross-tsconfig rootDir issues.

export type NoteType = "text" | "checkbox";

export interface NoteItem {
  id: string;
  type: NoteType;
  text: string;
  checked: boolean; // only meaningful when type === "checkbox"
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
  phaseIndex: number; // -1 if not started / finished
  elapsedMsInPhase: number;
  phases: Phase[];
  alertStyle: AlertStyle;
  justAdvanced: boolean; // true only on the tick where the phase changed, used to trigger the alert
  finished: boolean;
}

export const DEFAULT_PRESET: Preset = {
  name: "Standard Interview",
  alertStyle: "pulse",
  phases: [
    {
      id: "phase-1",
      title: "Set requirements",
      durationMin: 7,
      notes: [
        { id: "note-1a", type: "text", text: "Clarify the problem before diving in", checked: false },
        { id: "note-1b", type: "checkbox", text: "Confirm constraints and success criteria", checked: false }
      ]
    },
    {
      id: "phase-2",
      title: "Step 2",
      durationMin: 10,
      notes: []
    },
    {
      id: "phase-3",
      title: "Step 3",
      durationMin: 15,
      notes: []
    },
    {
      id: "phase-4",
      title: "Wrap up",
      durationMin: 5,
      notes: [
        { id: "note-4a", type: "checkbox", text: "Summarize your approach", checked: false },
        { id: "note-4b", type: "checkbox", text: "Ask your questions", checked: false }
      ]
    }
  ]
};
