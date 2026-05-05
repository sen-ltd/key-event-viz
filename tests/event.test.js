import { test } from "node:test";
import assert from "node:assert/strict";

import {
  describeEvent,
  modifierState,
  locationName,
  keyGlyph,
  bindingString,
  isImeComposition,
  keyCodeMismatch,
  MODIFIER_KEYS,
} from "../event.js";

// Convenience: build a synthetic KeyboardEvent-like literal.
function ev(over = {}) {
  return {
    type: "keydown",
    key: "",
    code: "",
    keyCode: 0,
    which: 0,
    location: 0,
    repeat: false,
    isComposing: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...over,
  };
}

test("describeEvent surfaces the canonical fields", () => {
  const got = describeEvent(ev({
    type: "keydown",
    key: "s",
    code: "KeyS",
    keyCode: 83,
    which: 83,
    ctrlKey: true,
  }));
  assert.equal(got.type, "keydown");
  assert.equal(got.key, "s");
  assert.equal(got.code, "KeyS");
  assert.equal(got.keyCode, 83);
  assert.equal(got.which, 83);
  assert.equal(got.locationName, "STANDARD");
  assert.equal(got.repeat, false);
  assert.equal(got.isComposing, false);
  assert.equal(got.modifiers.Control, true);
  assert.equal(got.modifiers.Shift, false);
});

test("locationName covers numpad and left/right modifiers", () => {
  assert.equal(locationName(0), "STANDARD");
  assert.equal(locationName(1), "LEFT");
  assert.equal(locationName(2), "RIGHT");
  assert.equal(locationName(3), "NUMPAD");
  assert.match(locationName(99), /UNKNOWN/);
});

test("modifierState falls back to flag fields when getModifierState is missing", () => {
  const m = modifierState(ev({ shiftKey: true, altKey: true }));
  assert.equal(m.Shift, true);
  assert.equal(m.Alt, true);
  assert.equal(m.Control, false);
  assert.equal(m.Meta, false);
  // Lock-state modifiers can't be inferred from flag fields, so they're false.
  assert.equal(m.CapsLock, false);
  assert.equal(m.NumLock, false);
});

test("modifierState prefers getModifierState when present", () => {
  let lookups = [];
  const e = ev({
    getModifierState(name) {
      lookups.push(name);
      return name === "CapsLock";
    },
  });
  const m = modifierState(e);
  assert.equal(m.CapsLock, true);
  assert.equal(m.Shift, false);
  // Should have queried for every modifier in MODIFIER_KEYS.
  assert.deepEqual(lookups, MODIFIER_KEYS);
});

test("keyGlyph keeps printable chars, names Space, marks Dead", () => {
  assert.equal(keyGlyph(ev({ key: "a" })), "a");
  assert.equal(keyGlyph(ev({ key: " " })), "Space");
  assert.equal(keyGlyph(ev({ key: "Dead" })), "◌");
  assert.equal(keyGlyph(ev({ key: "Enter" })), "Enter");
  assert.equal(keyGlyph(ev({ key: "ArrowLeft" })), "ArrowLeft");
});

test("isImeComposition catches both modern and legacy markers", () => {
  assert.equal(isImeComposition(ev()), false);
  assert.equal(isImeComposition(ev({ isComposing: true })), true);
  // Legacy: Chrome still emits keyCode=229 during IME on keydown.
  assert.equal(isImeComposition(ev({ keyCode: 229 })), true);
  // A real Enter press during IME confirm: keyCode=13 — NOT IME.
  assert.equal(isImeComposition(ev({ key: "Enter", keyCode: 13 })), false);
});

test("bindingString matches the Mousetrap / Tinykeys convention", () => {
  assert.equal(
    bindingString(ev({ key: "s", code: "KeyS", ctrlKey: true })),
    "Ctrl+KeyS",
  );
  assert.equal(
    bindingString(ev({ key: "S", code: "KeyS", ctrlKey: true, shiftKey: true })),
    "Ctrl+Shift+KeyS",
  );
  assert.equal(
    bindingString(ev({ key: "ArrowLeft", code: "ArrowLeft", metaKey: true })),
    "Meta+ArrowLeft",
  );
  assert.equal(
    bindingString(ev({ key: "1", code: "Digit1", ctrlKey: true, altKey: true })),
    "Ctrl+Alt+Digit1",
  );
  // No modifiers: bare key.
  assert.equal(bindingString(ev({ key: "Escape", code: "Escape" })), "Escape");
});

test("keyCodeMismatch detects layout divergence", () => {
  // Standard US-QWERTY: in sync.
  assert.equal(
    keyCodeMismatch(ev({ key: "s", code: "KeyS" })),
    false,
  );
  // Dvorak / AZERTY scenario: physical KeyS produces a different glyph.
  assert.equal(
    keyCodeMismatch(ev({ key: "o", code: "KeyS" })),
    true,
  );
  // Non-letter keys: no mismatch claim.
  assert.equal(
    keyCodeMismatch(ev({ key: "Enter", code: "Enter" })),
    false,
  );
});

test("describeEvent on a numpad key reports NUMPAD location", () => {
  const got = describeEvent(ev({
    key: "1",
    code: "Numpad1",
    keyCode: 97,
    location: 3,
  }));
  assert.equal(got.code, "Numpad1");
  assert.equal(got.locationName, "NUMPAD");
});

test("describeEvent on a held key marks repeat=true", () => {
  const got = describeEvent(ev({ key: "a", code: "KeyA", repeat: true }));
  assert.equal(got.repeat, true);
});

test("describeEvent during IME composition shows isComposing", () => {
  const got = describeEvent(ev({
    type: "keydown",
    key: "Process",
    code: "KeyA",
    keyCode: 229,
    isComposing: true,
  }));
  assert.equal(got.isComposing, true);
  assert.equal(got.keyCode, 229);
  assert.equal(isImeComposition(got), true);
});
