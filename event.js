// Pure helpers for inspecting KeyboardEvent.
//
// Kept separate from the DOM so tests can pass synthetic objects
// (any { key, code, keyCode, ... } literal works) under node --test.

export const MODIFIER_KEYS = [
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "NumLock",
  "ScrollLock",
];

const LOCATION_NAMES = {
  0: "STANDARD",
  1: "LEFT",
  2: "RIGHT",
  3: "NUMPAD",
};

export function locationName(location) {
  return LOCATION_NAMES[location] ?? `UNKNOWN(${location})`;
}

// Modifier state map. Falls back to flag fields when getModifierState
// is unavailable (test stubs, old browsers).
export function modifierState(event) {
  const out = {};
  for (const name of MODIFIER_KEYS) {
    if (typeof event.getModifierState === "function") {
      out[name] = event.getModifierState(name);
    } else {
      const flag = ({
        Shift: "shiftKey",
        Control: "ctrlKey",
        Alt: "altKey",
        Meta: "metaKey",
      })[name];
      out[name] = flag ? Boolean(event[flag]) : false;
    }
  }
  return out;
}

// Build the row of fields the UI displays for one event.
export function describeEvent(event) {
  return {
    type: event.type,
    key: event.key,
    code: event.code,
    keyCode: event.keyCode,
    which: event.which,
    location: event.location,
    locationName: locationName(event.location),
    repeat: Boolean(event.repeat),
    isComposing: Boolean(event.isComposing),
    modifiers: modifierState(event),
  };
}

// Plain-text glyph for a key. Unprintable / named keys come back unchanged
// (e.g. "Enter", "ArrowLeft"); printable single chars come back as-is.
// Dead keys collapse to a literal "◌" sentinel because event.key === "Dead"
// during composition before the diacritic is applied.
export function keyGlyph(event) {
  if (event.key === "Dead") return "◌";
  if (event.key === " ") return "Space";
  if (event.key && event.key.length === 1) return event.key;
  return event.key ?? "";
}

// Detect IME composition. Two signals overlap historically:
//   1. event.isComposing === true (modern; per spec)
//   2. event.keyCode === 229          (legacy marker still emitted by Chrome)
// Code that listens for keydown to drive shortcuts must skip both.
export function isImeComposition(event) {
  if (event.isComposing) return true;
  if (event.keyCode === 229) return true;
  return false;
}

// Format a binding in the style most JS shortcut libraries accept.
// Order matches Mousetrap / Tinykeys: ctrl/alt/shift/meta + key.
// Uses event.code for letter-row keys (so "Ctrl+KeyS" stays valid no matter
// the keyboard layout) and event.key otherwise (so arrows / function keys
// come through with their semantic name).
export function bindingString(event) {
  const mods = [];
  if (event.ctrlKey) mods.push("Ctrl");
  if (event.altKey) mods.push("Alt");
  if (event.shiftKey) mods.push("Shift");
  if (event.metaKey) mods.push("Meta");

  let key;
  if (event.code && /^Key[A-Z]$/.test(event.code)) {
    key = event.code; // e.g. "KeyS"
  } else if (event.code && /^Digit\d$/.test(event.code)) {
    key = event.code; // e.g. "Digit1"
  } else {
    key = event.key;
  }
  return [...mods, key].filter(Boolean).join("+");
}

// Are key and code "in sync"? When typing letters on a US-QWERTY layout
// the two normally agree (key="s", code="KeyS"). On other layouts or with
// modifier keys held they can diverge — that divergence is exactly the
// thing the article wants to surface.
export function keyCodeMismatch(event) {
  if (!event.code || !event.key) return false;
  if (event.key.length !== 1) return false;
  const m = event.code.match(/^Key([A-Z])$/);
  if (!m) return false;
  return m[1] !== event.key.toUpperCase();
}
