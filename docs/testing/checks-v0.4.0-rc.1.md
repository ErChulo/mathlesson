# What needs a person: v0.4.0-rc.1

The automated tests run Chromium and WebKit in emulation. Nothing below has been checked. Until it is, parity with v4.9.22 is not claimed. For anything that looks wrong, send a screenshot and what you did.

Web app: <https://mathlesson-v4-iphone.vercel.app>

## On a real iPhone, upright and sideways

- [ ] Open the demo lesson. Charts, diagrams and geometry boards draw and respond to touch (ML-001 to ML-009).
- [ ] Open the math keyboard in an exercise. The keys fit, the fraction key works, and the answer box stays visible.
- [ ] Answer the quiz and check the score (MOB-001 to MOB-003).
- [ ] Advanced panels, Print and Exports: download a student copy and open it from Files (EXP-004).
- [ ] Download a slide deck, open it and swipe through it.
- [ ] Prepare the print view and print to PDF from Safari (EXP-006).

## Side by side with the old file

- [ ] Quiz: the same answers are accepted and rejected, with useful feedback.
- [ ] Geometry boards behave the same.
- [ ] A lesson of your own imports and shows completely.
- [ ] Printing and slide breaks put content where you expect.

## On a projector or large screen

- [ ] The slide deck is readable from the back of the room.

## Offline

- [ ] `dist-offline/index.html` opens on a school computer; note how long the first screen takes.
