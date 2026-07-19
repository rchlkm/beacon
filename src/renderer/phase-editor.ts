import type { Phase, NoteItem, NoteType } from "./types";

let phaseId = "";
let notes: NoteItem[] = [];

const titleInput = document.getElementById("title-input") as HTMLInputElement;
const durationInput = document.getElementById("duration-input") as HTMLInputElement;
const notesList = document.getElementById("notes-list") as HTMLElement;
const addTextBtn = document.getElementById("add-text") as HTMLButtonElement;
const addCheckboxBtn = document.getElementById("add-checkbox") as HTMLButtonElement;
const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
const cancelBtn = document.getElementById("cancel-btn") as HTMLButtonElement;

function uid(): string {
  return "note-" + Math.random().toString(36).slice(2, 9);
}

function renderNotes(): void {
  notesList.innerHTML = "";
  notes.forEach((note, index) => {
    const row = document.createElement("div");
    row.className = "note-row";

    const typeBtn = document.createElement("button");
    typeBtn.className = "type-toggle";
    typeBtn.title = "Click to switch between a text note and a checklist item";
    typeBtn.textContent = note.type === "checkbox" ? "☑" : "¶";
    typeBtn.onclick = () => {
      note.type = note.type === "checkbox" ? "text" : "checkbox";
      renderNotes();
    };

    const text = document.createElement("input");
    text.type = "text";
    text.className = "note-text";
    text.value = note.text;
    text.placeholder = note.type === "checkbox" ? "Something to check off live" : "A reminder to yourself";
    text.oninput = () => (note.text = text.value);

    const removeBtn = document.createElement("button");
    removeBtn.className = "ghost small";
    removeBtn.textContent = "✕";
    removeBtn.onclick = () => {
      notes.splice(index, 1);
      renderNotes();
    };

    row.append(typeBtn, text, removeBtn);
    notesList.appendChild(row);
  });
}

function addNote(type: NoteType): void {
  notes.push({ id: uid(), type, text: "", checked: false });
  renderNotes();
  const inputs = notesList.querySelectorAll<HTMLInputElement>(".note-text");
  inputs[inputs.length - 1]?.focus();
}

addTextBtn.onclick = () => addNote("text");
addCheckboxBtn.onclick = () => addNote("checkbox");

saveBtn.onclick = () => {
  const phase: Phase = {
    id: phaseId || "phase-" + Math.random().toString(36).slice(2, 9),
    title: titleInput.value.trim() || "Untitled phase",
    durationMin: Math.max(1, Number(durationInput.value) || 1),
    notes: notes.filter((n) => n.text.trim().length > 0)
  };
  window.beacon.savePhaseEditor(phase);
};

cancelBtn.onclick = () => {
  window.beacon.cancelPhaseEditor();
};

window.beacon.onPhaseEditorInit((phase: Phase | null) => {
  if (phase) {
    phaseId = phase.id;
    titleInput.value = phase.title;
    durationInput.value = String(phase.durationMin);
    notes = phase.notes.map((n) => ({ ...n }));
  } else {
    phaseId = "";
    titleInput.value = "";
    durationInput.value = "10";
    notes = [];
  }
  renderNotes();
  titleInput.focus();
});
