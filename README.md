# key-event-viz

Live inspector for the browser's `KeyboardEvent`. Press a key, see every field — `key`, `code`, `keyCode`, `location`, modifier state, IME composition flag, and the resulting Mousetrap-style binding string. Built to settle the **"`event.key` or `event.code`?"** question that almost every JS shortcut handler gets at least partly wrong.

Browser-only. No build step. No dependencies. ~150 lines of vanilla JS plus a separately-tested 80-line pure module.

## Run locally

```sh
npm run serve        # python3 -m http.server 8080
# open http://localhost:8080
```

Click into the dashed capture area and start pressing keys.

## What it shows

For every event:

- `event.key` — the **character produced** (layout + modifier dependent: Shift+S → `"S"`, Dvorak physical S → `"o"`).
- `event.code` — the **physical key** (always `"KeyS"` for the same key, regardless of layout).
- `event.keyCode` / `event.which` — the **deprecated** numeric codes (still emitted by every browser).
- `event.location` — `STANDARD` / `LEFT` / `RIGHT` / `NUMPAD` (left-Shift vs right-Shift, main `1` vs numpad `1`).
- `event.repeat` — `true` when a held key is firing auto-repeat.
- `event.isComposing` — `true` while an IME is mid-composition.
- `getModifierState()` for all 8 modifiers including `CapsLock`, `NumLock`, `ScrollLock`, `AltGraph` (which the boolean flag fields don't expose).

Plus warnings that fire on the gotchas: IME-composition keydowns, `key`/`code` divergence, auto-repeat, `keypress` events.

## Why two fields exist

`event.key` and `event.code` aren't redundant — they answer different questions:

| Question | Field to use |
|---|---|
| "What character did the user type?" | `event.key` |
| "Which physical key did the user press?" | `event.code` |
| "Save shortcut Ctrl+S that survives Dvorak / AZERTY layouts" | `event.code === "KeyS"` |
| "Filter out arrow keys in a text input" | `event.key.startsWith("Arrow")` |

The deprecated `keyCode` mostly aligns with `code` semantically (it's the physical key) but uses opaque integers and is missing from the spec. **Don't use it in new code.**

## IME (Japanese / Chinese / Korean input)

When an IME is composing — typing romaji that becomes hiragana, etc. — `keydown` fires for every keystroke even though the user hasn't "typed" anything yet. Two markers signal this:

```js
function isImeComposition(e) {
  if (e.isComposing) return true;            // modern, per spec
  if (e.keyCode === 229) return true;        // legacy, still in Chrome
  return false;
}
```

Shortcut handlers that don't filter IME composition will fire mid-word. Text-change handlers usually want `input` instead of `keydown` precisely because of this.

## Pure event helpers

The interesting logic — locating modifier state, building binding strings, detecting `key`/`code` mismatch — lives in [`event.js`](event.js) as plain functions that take any `{ key, code, keyCode, ... }` literal. No DOM dependency, so [`tests/event.test.js`](tests/event.test.js) (11 tests, `node --test`) exercises every branch with synthetic event objects:

```js
test("bindingString matches the Mousetrap / Tinykeys convention", () => {
  assert.equal(
    bindingString(ev({ key: "s", code: "KeyS", ctrlKey: true })),
    "Ctrl+KeyS",
  );
  assert.equal(
    bindingString(ev({ key: "1", code: "Digit1", ctrlKey: true, altKey: true })),
    "Ctrl+Alt+Digit1",
  );
});
```

The DOM script (`script.js`) just wires events into the helpers and renders the result.

## Tests

```sh
npm test
```

11 tests covering: field surfacing, location naming, modifier-state extraction (with and without `getModifierState`), the dead-key sentinel, IME detection (modern + legacy), Mousetrap-style binding generation, `key`/`code` divergence detection.

## License

MIT

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/key-event-viz/
- 📝 dev.to: https://dev.to/sendotltd/a-live-keyboardevent-inspector-settling-the-eventkey-vs-eventcode-question-for-js-shortcuts-3h5o
<!-- /sen-publish:links -->
