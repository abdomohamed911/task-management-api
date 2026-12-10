%%page Getting started | 📘
# A workspace, not a mockup
This page, and the pages in the sidebar, are stored by the API in this repo. Create a page, rename it, delete it, and the change is saved as you type.
## How to use it
* Pick a page in the sidebar, or press New page to start one.
* Press Enter at the end of a line to add another block below it.
* Use the block buttons to turn a line into a heading, a bullet or a to-do.
* Press the arrows on a block to move it up or down.
* The checkbox on a to-do is the same item you see in All to-dos.
[ ] Create a page of your own
[ ] Add a to-do and tick it off
[x] Open the workspace for the first time
## Where the old task API lives
The REST API this project started with is still here. The page at /original shows the original code running from the files you committed, and /api/v1/tasks answers with the newer task API.
%%page Sprint 12 | 🚀
## What this sprint is for
Making the workspace usable on a phone, and keeping the task API that already worked untouched.
## In progress
[ ] Drag free reordering on a phone, without a mouse
[ ] Empty state for a page with no blocks yet
[x] Sidebar that folds away on a narrow screen
## Notes
The search box in the sidebar ranks blocks with BM25 weights built from this content, so a word that appears everywhere counts for less than one that appears once.
* A block keeps its own id, so a search result can jump straight to it.
* Deleting a page deletes its blocks with it.
%%page Reading list | 📚
# Things worth reading
* Designing Data-Intensive Applications, for the storage chapters.
* The Express 4 routing guide, for mounting a router at a path.
* The BM25 section of any information retrieval course, for why the weights look the way they do.
## Open question
When a workspace has hundreds of pages, the sidebar needs a filter that ranks by recency before it ranks by name. Not solved here.
%%page Interview prep | 🎯
## Questions I want to answer without notes
[ ] Why a page and its blocks are separate records
[ ] What happens to a block when its page is deleted
[ ] How the search index is rebuilt after an edit
[ ] Why the original API is mounted at /original instead of copied
## The answer to the last one
Because a copy can drift. The files in original/ are the files you committed, and the project mounts that copy so it keeps answering from the code you wrote.
