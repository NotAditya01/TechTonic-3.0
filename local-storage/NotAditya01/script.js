const NOTES_KEY = "qn_notes";
const THEME_KEY = "qn_theme";
const COLORS = {
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
  gray: "Gray",
};

const composer = document.getElementById("composer");
const form = document.getElementById("note-form");
const input = document.getElementById("note-input");
const errorMsg = document.getElementById("error-msg");
const grid = document.getElementById("notes-grid");
const emptyMsg = document.getElementById("empty-msg");
const countEl = document.getElementById("note-count");
const colorName = document.getElementById("color-name");
const dots = document.querySelectorAll(".dot");
const themeBtn = document.getElementById("theme-btn");
const themeText = document.getElementById("theme-text");

let currentColor = "yellow";
let notes = loadNotes();

function loadNotes() {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((n) => n && n.text && COLORS[n.color]);
  } catch (e) {
    return [];
  }
}

function saveNotes() {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch (e) {
    errorMsg.textContent = "Could not save notes in localStorage.";
  }
}

function setTheme(mode) {
  const dark = mode === "dark";
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  themeText.textContent = dark ? "Light" : "Dark";
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch (e) {}
}

function formatDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function render() {
  grid.textContent = "";
  countEl.textContent = notes.length === 1 ? "1 note" : notes.length + " notes";
  emptyMsg.hidden = notes.length > 0;

  for (const note of notes) {
    const card = document.createElement("article");
    card.className = "note";
    card.dataset.color = note.color;

    const body = document.createElement("p");
    body.className = "note-body";
    body.textContent = note.text;

    const foot = document.createElement("div");
    foot.className = "note-foot";

    const info = document.createElement("span");
    const day = formatDate(note.createdAt);
    info.textContent = day ? COLORS[note.color] + " - " + day : COLORS[note.color];

    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "Delete";
    del.addEventListener("click", () => {
      notes = notes.filter((item) => item.id !== note.id);
      saveNotes();
      render();
    });

    foot.appendChild(info);
    foot.appendChild(del);
    card.appendChild(body);
    card.appendChild(foot);
    grid.appendChild(card);
  }
}

function addNote() {
  const text = input.value.trim();
  if (!text) {
    errorMsg.textContent = "Write something first.";
    input.classList.add("invalid");
    input.focus();
    return;
  }

  errorMsg.textContent = "";
  input.classList.remove("invalid");

  notes.unshift({
    id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    text,
    color: currentColor,
    createdAt: Date.now(),
  });

  saveNotes();
  render();
  input.value = "";
  input.focus();
}

for (const dot of dots) {
  dot.addEventListener("click", () => {
    currentColor = dot.dataset.color;
    composer.dataset.color = currentColor;
    colorName.textContent = COLORS[currentColor];
    dots.forEach((d) => d.classList.toggle("active", d === dot));
  });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  addNote();
});

input.addEventListener("input", () => {
  if (errorMsg.textContent) {
    errorMsg.textContent = "";
    input.classList.remove("invalid");
  }
});

input.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    addNote();
  }
});

themeBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  setTheme(current === "dark" ? "light" : "dark");
});

const saved = (() => {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch (e) {
    return null;
  }
})();
setTheme(saved === "dark" ? "dark" : "light");
render();