# Workspace

**Live demo:** <https://task-management-api-yc0p.onrender.com/>

[![CI](https://github.com/abdomohamed911/task-management-api/actions/workflows/ci.yml/badge.svg)](https://github.com/abdomohamed911/task-management-api/actions/workflows/ci.yml)

A Notion style workspace: pages in a sidebar, blocks you write into, a to-do list that
collects every task across every page, a focus timer, a calendar and a search box that
ranks what you wrote. It is a React and TypeScript front end on a Node and Express API,
and the ranking behind the search box is built by a Python tool in this repo.

The instance is on the free plan and sleeps when it is idle, so the first request after a
quiet spell can take up to a minute.

## What it does

**Accounts.** Sign up with an email and a password, log in, or press "Try it without an
account" for a guest workspace. Each account gets its own pages, and nobody sees anyone
else's. Passwords are hashed with scrypt, and the session is a signed token that lasts 30
days. A new account starts with the demo pages already filled in, so it is never an empty
app.

**Pages.** Create, rename, delete and drag pages in the sidebar. Each page shows how many
tasks are still open on it.

**Blocks.** Headings, subheadings, paragraphs, bullets and to-do items with a working
checkbox. Enter at the end of a line adds the block below it, Backspace on an empty block
removes it and puts the cursor back at the end of the block above. Blocks can be dragged by
the grip on their left, or moved with the arrows.

**Tasks.** A to-do block carries a priority, a due date and up to five tags.
- **Priority colours** run through the whole app: the pill on the block, the row in All
  tasks, the dots on the calendar and the sort order. Tap the pill to cycle low, medium,
  high.
- **Due dates** are shown as Today, a short date, or Overdue in red. A task that is past
  its date is styled as overdue everywhere it appears.
- **Tags** are typed on the task. Tapping one filters All tasks to that tag.

**Focus timer.** Every to-do has a play button that starts a 25 minute countdown for that
task. The bar at the bottom shows the clock, a progress line, Pause, Reset and a close
button, and when it reaches zero it offers five more minutes. It counts against a
timestamp rather than ticking a counter, so a phone that sleeps mid session still shows
the real time left.

**All tasks.** Every to-do across every page in one list. Filter by open, done or all, by
priority, and by tag; sort by due date, priority or page. Tick a task off from here, start
its timer, or open it on its page.

**Calendar.** A month grid with a dot per task on its due date, coloured by priority. Pick
a day to see what is due, tick tasks off there, or jump back to today. Tasks with no date
are counted below the grid.

**Search.** One box, Cmd or Ctrl and K to focus it. It ranks page titles and block text
with BM25, and every hit jumps to the block and puts the cursor in it. A word you typed a
second ago is searchable without a rebuild.

**Dark mode.** A toggle in the sidebar, remembered on the device.

**Phone first.** The sidebar slides over the page under 860 px, the block controls are
always visible instead of hover only, and dragging works with a finger because the
reorder code uses pointer events rather than the HTML drag and drop API, which does not
fire on a touch screen.

**Keyboard, on a desktop.** Cmd or Ctrl and K for search, N for a new page, Escape to close
the timer.

## Live demo

The bare domain opens the workspace, because that is the link a profile points at.

| What | Where |
|---|---|
| Workspace | <https://task-management-api-yc0p.onrender.com/> |
| Task list page, no JavaScript | <https://task-management-api-yc0p.onrender.com/task-list> |
| Task API (the project this started as) | <https://task-management-api-yc0p.onrender.com/api/v1/tasks> |

## How it is built

| Layer | Technology |
|---|---|
| Front end | React 18 and TypeScript, bundled with esbuild into `web/dist` |
| API | Node.js 18+, Express 4 |
| Accounts | scrypt password hashes, HMAC signed session tokens, no outside service |
| Workspace storage | JSON in memory, written to `data/store.json` on each change |
| Search index | Python 3 (`tools/build_index.py`), read by `src/workspace/search.js` |
| Tests | Jest and Supertest (69), Python `unittest` (10) |
| CI | GitHub Actions |
| Hosting | Render, free plan, from `render.yaml` |

### The Python part

`tools/seed_workspace.py` turns `seed/workspace.md` into `data/workspace.json`, the
template every new account starts from, and `tools/build_index.py` measures that content:
it tokenises every block and page title, counts term and document frequencies, and writes
the idf table, the average document length and the tokenizer rules to `data/index.json`.

The API re-scores the live pages against that table on every query, so a block you typed
a second ago is searchable without a rebuild, and a word that did not exist when the index
was built gets its document frequency counted from the live corpus instead. The tokeniser
exists twice, once in Python and once in JavaScript; `tests/unit/tokenizer.test.js`
compares the JavaScript output with the token lists Python wrote, so the two cannot drift
apart without a failing test.

The seed format is one block per line, with an optional marker for a task:

```
- [ ] Wire the sidebar {{high due:+2 uni,exam}}
```

`{{priority due:+N tags}}` becomes a priority, a due date counted from the day the account
is created, and a tag list.

```bash
npm run build:content      # rebuild the seed and the index (needs python3)
```

### The front end

```bash
npm run build:web          # writes web/dist, which is committed
npm run typecheck          # tsc --noEmit over web/src
```

The bundle is committed so the free deploy needs no build step and no dev dependencies.

## API reference

### Accounts

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Create an account (`{ email, password }`), returns a token |
| POST | `/api/auth/login` | Log in, returns a token |
| POST | `/api/auth/guest` | Create a guest account, returns a token |
| GET | `/api/auth/me` | The account behind the token |

Send the token as `Authorization: Bearer <token>`. Every workspace route needs it, and an
expired or missing token gets `401` with `{ "message": "Your session expired. Please log
in again." }`.

### Workspace

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/workspace/pages` | List pages with block counts and open to-do counts |
| POST | `/api/workspace/pages` | Create a page (`{ title }`) |
| POST | `/api/workspace/pages/reorder` | Reorder pages (`{ orderedIds }`) |
| GET | `/api/workspace/pages/:id` | One page with its blocks |
| PATCH | `/api/workspace/pages/:id` | Rename a page (`{ title }`) |
| DELETE | `/api/workspace/pages/:id` | Delete a page and its blocks |
| POST | `/api/workspace/pages/:id/blocks` | Add a block (`{ type, text, afterBlockId }`) |
| POST | `/api/workspace/pages/:id/blocks/reorder` | Reorder blocks (`{ orderedIds }`) |
| PATCH | `/api/workspace/blocks/:id` | Change text, tick a to-do, set `priority`, `dueDate` or `tags` |
| DELETE | `/api/workspace/blocks/:id` | Delete a block |
| POST | `/api/workspace/blocks/:id/move` | Move a block (`{ direction: "up" }` or `"down"`) |
| GET | `/api/workspace/search?q=` | Ranked page and block matches |
| GET | `/api/workspace/todos` | Every to-do block with its page, priority, due date and tags |

Block types are `heading1`, `heading2`, `paragraph`, `bulleted_list_item` and `to_do`.
Priority is `low`, `medium` or `high`, a due date is `YYYY-MM-DD`, and tags are up to five
lowercase words.

### Task API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Redirects to the workspace at `/app/` |
| GET | `/task-list` | The plain HTML task list and endpoint list |
| GET | `/health` | Health check (returns `{ ok: true, timestamp }`) |
| POST | `/api/v1/tasks` | Create a new task |
| GET | `/api/v1/tasks` | List tasks with pagination and filters |
| GET | `/api/v1/tasks/statistics` | Task statistics by status and priority |
| GET | `/api/v1/tasks/:id` | One task by id |
| PUT | `/api/v1/tasks/:id` | Update a task |
| DELETE | `/api/v1/tasks/:id` | Delete a task |

Query parameters for `GET /api/v1/tasks`: `page` (default 1), `limit` (default 10, max
100), `status` (pending, in-progress, completed, cancelled), `priority` (low, medium,
high) and `sort` (default `createdAt`).

## Project structure

```
src/
  app.js                 Express app, mounts accounts, the workspace and the task API
  routes/auth.js         Signup, login, guest, me, and the token check
  routes/workspace.js    Workspace REST API, scoped to the signed in account
  workspace/auth.js      scrypt hashes and signed session tokens
  workspace/store.js     Accounts, pages and blocks, saved to disk on change
  workspace/search.js    BM25 scoring over the index Python built
  routes/, controllers/, services/, models/   The task API
web/src/                 React and TypeScript front end
  components/            AuthScreen, Sidebar, BlockRow, TimerBar, TodosView, CalendarView
  lib/sortable.ts        Pointer event drag and drop, for pages and for blocks
web/dist/                Built bundle, committed
tools/                   Python: seed conversion, index build, tests
original/                The first version of this project, untouched
seed/workspace.md        The content every new account starts from
data/                    The seeded template and the built index
tests/                   Jest tests for both APIs and the tokeniser
```

## Running it

```bash
npm install
npm start                  # http://localhost:3000/app
npm test                   # Jest: 69 tests
npm run test:py            # Python: 10 tests
npm run build:content      # rebuild the seed and the search index (needs python3)
npm run build:web          # rebuild the front end bundle
```

## Limits

- The workspace keeps accounts and pages in memory and writes them to `data/store.json`.
  The free instance has no permanent disk, so a redeploy starts again from the seed and
  signs everyone out.
- There is no password reset and no email verification. A forgotten password cannot be
  recovered.
- The search index is a build step. Pages added after a build are still searchable, but a
  term that is new to the corpus is scored from live counts rather than from the idf table
  measured at build time.

## What else is in the repo

`original/` holds the first version of this project, the task management REST API, byte for
byte as it was committed at `8ce01f0`, with `original/PROVENANCE.md` recording that. It
still runs from its own files at `/original/api/v1/tasks`, next to the workspace, and no
file inside `original/` was changed.
