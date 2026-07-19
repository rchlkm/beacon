import type { Preset, Phase, TimerTick, AlertStyle } from "./types";

let presets: Preset[] = [];
let current: Preset = { name: "New preset", phases: [], alertStyle: "pulse" };
let running = false;
let paused = false;
let overlayVisible = true;

const presetSelect = document.getElementById("preset-select") as HTMLSelectElement;
const presetName = document.getElementById("preset-name") as HTMLInputElement;
const phaseListEl = document.getElementById("phase-list") as HTMLElement;
const alertStyleSelect = document.getElementById("alert-style") as HTMLSelectElement;
const displaySelect = document.getElementById("display-select") as HTMLSelectElement;
const protectCheckbox = document.getElementById("protect-checkbox") as HTMLInputElement;
const statusEl = document.getElementById("status") as HTMLElement;

const startBtn = document.getElementById("start-btn") as HTMLButtonElement;
const pauseBtn = document.getElementById("pause-btn") as HTMLButtonElement;
const stopBtn = document.getElementById("stop-btn") as HTMLButtonElement;
const saveBtn = document.getElementById("save-preset") as HTMLButtonElement;
const newBtn = document.getElementById("new-preset") as HTMLButtonElement;
const deleteBtn = document.getElementById("delete-preset") as HTMLButtonElement;
const openFolderBtn = document.getElementById("open-folder") as HTMLButtonElement;
const addPhaseBtn = document.getElementById("add-phase") as HTMLButtonElement;
const toggleOverlayBtn = document.getElementById("toggle-overlay-btn") as HTMLButtonElement;

function uid(): string {
  return "id-" + Math.random().toString(36).slice(2, 9);
}

function noteSummary(phase: Phase): string {
  if (phase.notes.length === 0) return "No notes yet";
  const checklist = phase.notes.filter((n) => n.type === "checkbox").length;
  const text = phase.notes.length - checklist;
  const parts: string[] = [];
  if (text > 0) parts.push(`${text} note${text > 1 ? "s" : ""}`);
  if (checklist > 0) parts.push(`${checklist} checklist item${checklist > 1 ? "s" : ""}`);
  return parts.join(" · ");
}

function renderPresetOptions(): void {
  presetSelect.innerHTML = "";
  for (const p of presets) {
    const opt = document.createElement("option");
    opt.value = p.name;
    opt.textContent = p.name;
    presetSelect.appendChild(opt);
  }
  presetSelect.value = current.name;
}

// ---------------- Drag and drop reorder ----------------

function getDragAfterElement(container: HTMLElement, y: number): Element | null {
  const cards = [...container.querySelectorAll<HTMLElement>(".phase-card:not(.dragging)")];
  return cards.reduce<{ offset: number; element: Element | null }>(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) return { offset, element: child };
      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY, element: null }
  ).element;
}

phaseListEl.addEventListener("dragover", (e) => {
  e.preventDefault();
  const dragging = phaseListEl.querySelector<HTMLElement>(".dragging");
  if (!dragging) return;
  const afterElement = getDragAfterElement(phaseListEl, e.clientY);
  if (afterElement == null) phaseListEl.appendChild(dragging);
  else phaseListEl.insertBefore(dragging, afterElement);
});

function syncOrderFromDom(): void {
  const ids = [...phaseListEl.querySelectorAll<HTMLElement>(".phase-card")].map((el) => el.dataset.id);
  current.phases.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

// ---------------- Phase list rendering ----------------

function renderPhaseList(): void {
  phaseListEl.innerHTML = "";

  if (current.phases.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No phases yet — add your first one below.";
    phaseListEl.appendChild(empty);
    return;
  }

  for (const phase of current.phases) {
    const card = document.createElement("div");
    card.className = "phase-card";
    card.draggable = true;
    card.dataset.id = phase.id;

    card.addEventListener("dragstart", () => {
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      syncOrderFromDom();
    });

    const handle = document.createElement("div");
    handle.className = "drag-handle";
    handle.textContent = "⋮⋮";

    const info = document.createElement("div");
    info.className = "phase-info";

    const titleRow = document.createElement("div");
    titleRow.className = "phase-title-row";
    const title = document.createElement("span");
    title.className = "phase-title";
    title.textContent = phase.title || "Untitled phase";
    const duration = document.createElement("span");
    duration.className = "phase-duration";
    duration.textContent = `${phase.durationMin} min`;
    titleRow.append(title, duration);

    const summary = document.createElement("div");
    summary.className = "phase-summary";
    summary.textContent = noteSummary(phase);

    info.append(titleRow, summary);

    const actions = document.createElement("div");
    actions.className = "phase-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "ghost small";
    editBtn.textContent = "Edit";
    editBtn.onclick = async () => {
      const result = await window.beacon.openPhaseEditor(phase);
      if (result) {
        const idx = current.phases.findIndex((p) => p.id === phase.id);
        if (idx >= 0) current.phases[idx] = result;
        renderPhaseList();
      }
    };

    const removeBtn = document.createElement("button");
    removeBtn.className = "ghost small";
    removeBtn.textContent = "Delete";
    removeBtn.onclick = () => {
      const idx = current.phases.findIndex((p) => p.id === phase.id);
      if (idx >= 0) current.phases.splice(idx, 1);
      renderPhaseList();
    };

    actions.append(editBtn, removeBtn);
    card.append(handle, info, actions);
    phaseListEl.appendChild(card);
  }
}

function loadCurrentIntoForm(): void {
  presetName.value = current.name;
  alertStyleSelect.value = current.alertStyle;
  renderPhaseList();
}

async function refreshPresets(selectName?: string): Promise<void> {
  presets = await window.beacon.listPresets();
  current = presets.find((p) => p.name === selectName) ?? presets[0];
  renderPresetOptions();
  loadCurrentIntoForm();
}

async function refreshDisplays(): Promise<void> {
  const displays = await window.beacon.listDisplays();
  displaySelect.innerHTML = "";
  for (const d of displays) {
    const opt = document.createElement("option");
    opt.value = String(d.id);
    opt.textContent = d.label + (d.isPrimary ? " — primary" : "");
    displaySelect.appendChild(opt);
  }
}

presetSelect.onchange = () => {
  const found = presets.find((p) => p.name === presetSelect.value);
  if (found) {
    current = JSON.parse(JSON.stringify(found));
    loadCurrentIntoForm();
  }
};

newBtn.onclick = () => {
  current = { name: "New preset", alertStyle: "pulse", phases: [] };
  loadCurrentIntoForm();
};

deleteBtn.onclick = async () => {
  presets = await window.beacon.deletePreset(current.name);
  current = presets[0];
  renderPresetOptions();
  loadCurrentIntoForm();
};

openFolderBtn.onclick = () => {
  window.beacon.openPresetsFolder();
};

addPhaseBtn.onclick = async () => {
  const result = await window.beacon.openPhaseEditor(null);
  if (result) {
    current.phases.push(result);
    renderPhaseList();
  }
};

saveBtn.onclick = async () => {
  current.name = presetName.value.trim() || "Untitled preset";
  current.alertStyle = alertStyleSelect.value as AlertStyle;
  presets = await window.beacon.savePreset(current);
  renderPresetOptions();
  statusEl.textContent = `Saved "${current.name}".`;
};

startBtn.onclick = async () => {
  current.name = presetName.value.trim() || current.name;
  current.alertStyle = alertStyleSelect.value as AlertStyle;
  const displayId = displaySelect.value ? Number(displaySelect.value) : null;
  await window.beacon.startTimer({ preset: current, displayId, protect: protectCheckbox.checked });
  running = true;
  paused = false;
  overlayVisible = true;
  updateTransportState();
};

toggleOverlayBtn.onclick = async () => {
  if (overlayVisible) {
    await window.beacon.dismissOverlay();
  } else {
    await window.beacon.restoreOverlay();
  }
  overlayVisible = !overlayVisible;
  toggleOverlayBtn.textContent = overlayVisible ? "Hide overlay" : "Show overlay";
};

pauseBtn.onclick = async () => {
  if (paused) {
    await window.beacon.resumeTimer();
    paused = false;
  } else {
    await window.beacon.pauseTimer();
    paused = true;
  }
  updateTransportState();
};

stopBtn.onclick = async () => {
  await window.beacon.stopTimer();
  running = false;
  paused = false;
  overlayVisible = true;
  toggleOverlayBtn.textContent = "Hide overlay";
  updateTransportState();
  statusEl.textContent = "Stopped.";
};

protectCheckbox.onchange = () => {
  window.beacon.setProtection(protectCheckbox.checked);
};

function updateTransportState(): void {
  startBtn.disabled = running;
  pauseBtn.disabled = !running;
  stopBtn.disabled = !running;
  toggleOverlayBtn.disabled = !running;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
}

window.beacon.onTick((tick: TimerTick) => {
  running = tick.running;
  if (tick.finished) {
    statusEl.textContent = "All phases complete.";
    updateTransportState();
    return;
  }
  if (tick.phaseIndex >= 0 && tick.phaseIndex < tick.phases.length) {
    const phase = tick.phases[tick.phaseIndex];
    const remaining = Math.max(0, Math.ceil((phase.durationMin * 60_000 - tick.elapsedMsInPhase) / 60_000));
    statusEl.textContent = `${tick.paused ? "Paused — " : ""}Phase ${tick.phaseIndex + 1}/${tick.phases.length}: ${phase.title} (~${remaining} min left)`;
  }
});

(async function init() {
  await refreshPresets();
  await refreshDisplays();
  updateTransportState();
})();
