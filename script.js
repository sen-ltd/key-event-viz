import {
  describeEvent,
  keyGlyph,
  bindingString,
  isImeComposition,
  keyCodeMismatch,
  MODIFIER_KEYS,
} from "./event.js";

const HISTORY_LIMIT = 12;
const history = [];

const $ = (id) => document.getElementById(id);

const els = {
  capture: $("capture"),
  glyph: $("glyph"),
  binding: $("binding"),
  warnings: $("warnings"),
  modifiers: $("modifiers"),
  historyBody: $("history-body"),
  clearBtn: $("clear-btn"),
  fields: {
    type: $("f-type"),
    key: $("f-key"),
    code: $("f-code"),
    keyCode: $("f-keyCode"),
    which: $("f-which"),
    location: $("f-location"),
    repeat: $("f-repeat"),
    composing: $("f-composing"),
  },
};

function renderModifiers(modState) {
  els.modifiers.innerHTML = "";
  for (const name of MODIFIER_KEYS) {
    const on = modState[name];
    const pill = document.createElement("div");
    pill.className = "mod-pill" + (on ? " on" : "");
    pill.innerHTML = `<span>${name}</span><span class="mod-state">${on ? "on" : "off"}</span>`;
    els.modifiers.appendChild(pill);
  }
}

function renderWarnings(event, info) {
  const warnings = [];
  if (isImeComposition(event)) {
    warnings.push(`<strong>IME composition active</strong> — <code>isComposing</code> or legacy <code>keyCode === 229</code>. Skip these in shortcut handlers.`);
  }
  if (keyCodeMismatch(event)) {
    warnings.push(`<strong>key vs code mismatch</strong> — <code>key="${event.key}"</code> but <code>code="${event.code}"</code>. Non-QWERTY layout? Use <code>code</code> for shortcuts.`);
  }
  if (info.repeat) {
    warnings.push(`<strong>Auto-repeat</strong> — <code>event.repeat === true</code>. Held-key bursts; debounce if you don't want them.`);
  }
  if (event.type === "keypress") {
    warnings.push(`<strong>keypress is deprecated</strong> — use <code>keydown</code> for shortcuts and <code>input</code> for text changes.`);
  }
  els.warnings.innerHTML = warnings.map(w => `<div class="warning">${w}</div>`).join("");
}

function renderEvent(event) {
  const info = describeEvent(event);
  els.glyph.textContent = keyGlyph(event);
  els.capture.classList.add("armed");
  els.binding.textContent = bindingString(event);

  els.fields.type.textContent = info.type;
  els.fields.key.textContent = JSON.stringify(info.key);
  els.fields.code.textContent = JSON.stringify(info.code);
  els.fields.keyCode.textContent = info.keyCode;
  els.fields.which.textContent = info.which;
  els.fields.location.textContent = `${info.location} (${info.locationName})`;
  els.fields.repeat.textContent = info.repeat;
  els.fields.composing.textContent = info.isComposing;

  renderModifiers(info.modifiers);
  renderWarnings(event, info);
  pushHistory(event, info);
}

function pushHistory(event, info) {
  const activeMods = MODIFIER_KEYS.filter(m => info.modifiers[m]).join("+") || "—";
  history.unshift({
    type: event.type,
    key: info.key,
    code: info.code,
    keyCode: info.keyCode,
    mods: activeMods,
    binding: bindingString(event),
  });
  if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;
  els.historyBody.innerHTML = history.map(row => `
    <tr class="row-${row.type}">
      <td>${row.type}</td>
      <td>${escape(row.key)}</td>
      <td>${escape(row.code)}</td>
      <td>${row.keyCode}</td>
      <td>${escape(row.mods)}</td>
      <td>${escape(row.binding)}</td>
    </tr>
  `).join("");
}

function escape(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function attach() {
  for (const evt of ["keydown", "keyup", "keypress"]) {
    els.capture.addEventListener(evt, (e) => {
      e.preventDefault();
      renderEvent(e);
    });
  }
  els.clearBtn.addEventListener("click", () => {
    history.length = 0;
    els.historyBody.innerHTML = "";
  });
  els.capture.focus();
}

attach();
