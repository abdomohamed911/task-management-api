# Task Management API and Workspace

**Live demo:** <https://task-management-api-yc0p.onrender.com/app>

[![CI](https://github.com/abdomohamed911/task-management-api/actions/workflows/ci.yml/badge.svg)](https://github.com/abdomohamed911/task-management-api/actions/workflows/ci.yml)

This repo started as a REST API for tasks. It is now two things in one project:

1. **A Notion style workspace** with pages, blocks, a search box and a to-do list that
   collects every to-do across every page. It is a React and TypeScript front end on
   top of a Node and Express API, and the ranking behind the search box is built by a
   Python tool in this repo.
2. **The original task API**, unchanged and still running. The files you committed are
   preserved byte for byte in `original/` and are mounted at `/original`, so the first
   version of the project answers at its own route next to the new work.

Nothing in `original/` was rewritten, renamed or reformatted, and no commit was removed
from the history.

## Live demo

| What | Where |
|---|---|
| Workspace (pages, blocks, search, to-dos) | <https://task-management-api-yc0p.onrender.com/app> |
| Your original API, running from `original/src/app.js` | <https://task-management-api-yc0p.onrender.com/original> |
| Task list page | <https://task-management-api-yc0p.onrender.com/> |
| Task API | <https://task-management-api-yc0p.onrender.com/api/v1/tasks> |

The instance is on the free plan and sleeps when it is idle, so the first request after a
quiet spell can take up to a minute.

## What the workspace does

- **Pages in a sidebar.** Create a page, rename it, delete it. The sidebar shows the open
  to-do count for each page.
- **Blocks.** Headings, subheadings, paragraphs, bulleted items and to-do items with a
  working checkbox. Enter at the end of a line adds another block below it.
- **Reordering.** Every block has up and down arrows that move it within the page.
- **Saving as you type.** Edits are sent 450 ms after you stop typing, and the header
  shows Saved, Saving or Not saved.
- **Search across pages and blocks.** The sidebar search ranks page titles and block text
  and jumps to the block you pick.
- **All to-dos.** One list of every to-do block across every page, grouped by page, with
  the checkbox working from there too. This is the part that connects the workspace to the
  task manager the project started as.

## How it is built

| Layer | Technology |
|---|---|
| Front end | React 18 and TypeScript, bundled with esbuild into `web/dist` |
| API | Node.js 18+, Express 4 |
| Workspace storage | JSON in memory, written to `data/workspace.state.json` on each change |
| Search index | Python 3 (`tools/build_index.py`), read by `src/workspace/search.js` |
| Task API storage | In-memory Map, as it was |
| Tests | Jest and Supertest (69), Python `unittest` (10) |
| CI | GitHub Actions |
| Hosting | Render, free plan, from `render.yaml` |

### The Python part

`tools/seed_workspace.py` turns `seed/workspace.md` into `data/workspace.json`, and
`tools/build_index.py` measures that content: it tokenises every block and page title,
counts term and document frequencies, and writes the idf table, the average document
length and the tokenizer rules to `data/index.json`.

The API re-scores the live pages against that table on every query, so a block you typed
a second ago is searchable without a rebuild, and a word that did not exist when the index
was built gets its document frequency counted from the live corpus instead. The tokeniser
exists twice, once in Python and once in JavaScript; `tests/unit/tokenizer.test.js`
compares the JavaScript output with the token lists Python wrote, so the two cannot drift
apart without a failing test.

Rebuild both artifacts after editing the seed or the tools:

```bash
npm run build:content      # needs python3
```

### The front end

```bash
npm run build:web          # writes web/dist, which is committed
npm run typecheck          # tsc --noEmit over web/src
```

The bundle is committed so the free deploy needs no build step and no dev dependencies.

## Your original code

`original/` is a byte for byte copy of the project at commit `8ce01f0` (29 March 2026),
the last commit of your own work before the automated refactor commits started.
`original/PROVENANCE.md` records that, and `src/app.js` mounts that copy at `/original`,
so `GET /original/api/v1/tasks` is answered by your original router, controller and store.

The original project had no web page, so there is no original HTML: `/original` is a
signpost page listing the routes the preserved code answers.

## API reference

### Workspace

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/workspace/pages` | List pages with block counts and open to-do counts |
| POST | `/api/workspace/pages` | Create a page (`{ title }`) |
| GET | `/api/workspace/pages/:id` | One page with its blocks |
| PATCH | `/api/workspace/pages/:id` | Rename a page (`{ title }`) |
| DELETE | `/api/workspace/pages/:id` | Delete a page and its blocks |
| POST | `/api/workspace/pages/:id/blocks` | Add a block (`{ type, text, afterBlockId }`) |
| PATCH | `/api/workspace/blocks/:id` | Change text, tick a to-do, change the type |
| DELETE | `/api/workspace/blocks/:id` | Delete a block |
| POST | `/api/workspace/blocks/:id/move` | Move a block (`{ direction: "up" }` or `"down"`) |
| GET | `/api/workspace/search?q=` | Ranked page and block matches |
| GET | `/api/workspace/todos` | Every to-do block with its page and state |

Block types are `heading1`, `heading2`, `paragraph`, `bulleted_list_item` and `to_do`.

### Task API

| Method | Endpoint | Description |
|---|---|---|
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
  app.js                 Express app, mounts the workspace, the original code and the API
  routes/workspace.js    Workspace REST API
  workspace/store.js     Pages and blocks, saved to disk on change
  workspace/search.js    BM25 scoring over the index Python built
  routes/, controllers/, services/, models/   The task API
  views/                 The task list page and the /original signpost
web/src/                 React and TypeScript workspace front end
web/dist/                Built bundle, committed
tools/                   Python: seed conversion, index build, tests
original/                Your original code, untouched
seed/workspace.md        The demo content, in a small readable format
data/                    Seeded workspace and the built index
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

- The workspace keeps its pages in memory and writes them to `data/workspace.state.json`.
  The free instance has no permanent disk, so a redeploy starts again from the seed.
- There is no login and no per-user data. Anyone with the link sees the same workspace, so
  it holds demo content only.
- Reordering uses arrows, not drag and drop.
- The search index is a build step. Pages added after a build are still searchable, but a
  term that is new to the corpus is scored from live counts rather than from the idf table
  measured at build time.
