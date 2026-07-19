import type { TimerTick } from "./types";

const panel = document.getElementById("panel") as HTMLElement;
const phaseName = document.getElementById("phase-name") as HTMLElement;
const bar = document.getElementById("bar") as HTMLElement;
const notesEl = document.getElementById("notes") as HTMLElement;
const dismissBtn = document.getElementById("dismiss-btn") as HTMLButtonElement;

let lastPhaseIndex = -1;

dismissBtn.onclick = () => {
  window.beacon.dismissOverlay();
};

function renderBar(tick: TimerTick): void {
  bar.innerHTML = "";
  const totalMin = tick.phases.reduce((sum, p) => sum + p.durationMin, 0) || 1;

  tick.phases.forEach((phase, i) => {
    const segment = document.createElement("div");
    segment.className = "segment";
    segment.style.flexGrow = String(phase.durationMin / totalMin);

    const fill = document.createElement("div");
    fill.className = "fill";

    let fraction = 0;
    if (i < tick.phaseIndex) fraction = 1;
    else if (i === tick.phaseIndex) {
      fraction = Math.min(1, tick.elapsedMsInPhase / (phase.durationMin * 60_000));
    }
    fill.style.width = `${fraction * 100}%`;

    segment.appendChild(fill);
    bar.appendChild(segment);
  });
}

function renderNotes(tick: TimerTick): void {
  notesEl.innerHTML = "";
  if (tick.phaseIndex < 0 || tick.phaseIndex >= tick.phases.length) return;
  const phase = tick.phases[tick.phaseIndex];

  for (const note of phase.notes) {
    const row = document.createElement("div");
    row.className = "note-row";

    if (note.type === "checkbox") {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = note.checked;
      checkbox.className = "note-checkbox";
      checkbox.onchange = () => {
        window.beacon.toggleNote({ phaseIndex: tick.phaseIndex, noteId: note.id });
      };
      const label = document.createElement("span");
      label.textContent = note.text;
      label.className = note.checked ? "note-label checked" : "note-label";
      row.append(checkbox, label);
    } else {
      const bullet = document.createElement("span");
      bullet.className = "note-bullet";
      bullet.textContent = "•";
      const label = document.createElement("span");
      label.textContent = note.text;
      label.className = "note-label";
      row.append(bullet, label);
    }

    notesEl.appendChild(row);
  }
}

function triggerAlert(tick: TimerTick): void {
  const cls = tick.alertStyle === "pulse" ? "pulse" : "flash";
  panel.classList.remove("pulse", "flash");
  void panel.offsetWidth; // force reflow so re-triggering the same class restarts the animation
  panel.classList.add(cls);
}

window.beacon.onTick((tick: TimerTick) => {
  if (tick.finished) {
    phaseName.textContent = "All phases complete";
    bar.innerHTML = "";
    notesEl.innerHTML = "";
    return;
  }

  if (tick.phaseIndex < 0 || tick.phaseIndex >= tick.phases.length) return;

  const phase = tick.phases[tick.phaseIndex];
  phaseName.textContent = tick.paused ? `${phase.title} — paused` : phase.title;

  renderBar(tick);
  renderNotes(tick);

  if (tick.justAdvanced && tick.phaseIndex !== lastPhaseIndex) {
    triggerAlert(tick);
    lastPhaseIndex = tick.phaseIndex;
  }
});
