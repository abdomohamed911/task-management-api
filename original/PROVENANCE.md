# Your original code, preserved

Everything in this folder is a byte-for-byte copy of the files you committed at
`8ce01f0` (29 March 2026, "Refine code: remove unnecessary comments and markers").
That is the last commit of your own hand-written work before the automated
"refactor: improvement" commits started on 30 March.

Nothing here has been edited, renamed or reformatted. The full git history of the
project is untouched: every commit you made is still in `git log`, including the
initial commit `3c52b10`.

The original project was an API only. It had no web page, so there is no original
HTML to preserve.

The files run as they were written. `src/app.js` in the project root mounts this
copy under `/original`, so `GET /original/api/v1/tasks` is served by your original
router, controller and in-memory store, not by the newer code.
