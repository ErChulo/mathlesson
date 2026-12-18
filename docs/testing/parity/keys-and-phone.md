# Keys, phone size and rotation, side by side (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs keys`. It runs the same keys and taps in both apps in Chromium. Phone runs use
an iPhone-sized window (390 x 844) with touch. The Safari engine cannot start on this computer; it runs only in the
online checks (`e2e` on `webkit-mobile`), which use their own tests, not this tool.

Result: the same in both apps for:

- Arrow keys. Right and Down go to the next section, Left and Up to the previous one, and both stop at the ends. The
  same 11 key presses give the same sequence of sections.
- Typing. Arrow keys pressed inside a text box do not change the section.
- Ctrl+Enter in the Calculator runs it.
- Escape closes the lesson editor.
- Enter in a math quiz answer does not submit in the main app. (It submits in the student copy; that is tested in
  `QuizPanel`.)
- Phone side menu: starts closed, opens on the menu button, closes on Escape and on a tap outside.
- Phone math keyboard: tapping a math answer opens it.
- Rotation: all 5 sections of the Demo lesson, upright and sideways, never scroll sideways.

One difference, and the new app is better: on a phone the old menu stays open after you tap a section; the new menu
closes. (The old app only attached its closing code to the entries that existed when it started, and the section list is
built again for each lesson.)

Not in the old app: Shift+T (opens the usage dashboard) exists only in the new app.
