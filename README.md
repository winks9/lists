# Tote

A fast list app for the iPhone Home Screen. Plain HTML, CSS and JavaScript with no build step.
Lists are stored only on the device. Use Back up all lists in a list's menu to keep a copy.

`index.html` is the app. Opened in a browser, it sends visitors to the homepage, `about.html`; add `?app` to use it there.
The homepage's phone plays the real app with sample lists (`?demo`, driven by `demo.js`).

Run locally: `python3 -m http.server 8000`, then open http://localhost:8000

Test: `bash tests/run.sh` (it explains the one-time setup). Screenshots land in `tests/out`.
Release: `python3 tests/bump.py X.Y.Z`, run the tests, commit, tag and push. Phones only update when the version changes.
