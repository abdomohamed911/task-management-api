%%page Getting started | 📘
# A workspace for your week
Pages on the left, blocks on the right. Everything saves as you type, and everything here belongs to your account.
## What to try first
* Drag a page in the sidebar to reorder it, or drag the handle on a block to move it.
* Tap the coloured dot on a to-do to change its priority.
* Set a due date on a to-do and it appears on the calendar.
* Press Focus on a task to start a 25 minute timer you can pause and reset.
[ ] Create a page of your own {{medium due:+0 personal}}
[ ] Add a due date and find it on the calendar {{low due:+3 personal}}
[x] Open the workspace for the first time {{low due:-1 setup}}
## On a computer
* Cmd or Ctrl + K focuses the search box.
* N starts a new page.
* Escape closes the timer bar.
## How it is built
The page list, the blocks, the priorities, the due dates and the tags are stored by the API in this project. Search ranks blocks with weights built from your own content.
%%page Sprint 12 | 🚀
## What this sprint is for
Making the workspace usable on a phone, and keeping the task API that already worked untouched.
## In progress
[ ] Drag free reordering on a phone, without a mouse {{high due:+1 mobile}}
[ ] Empty state for a page with no blocks yet {{medium due:+4 ui}}
[x] Sidebar that folds away on a narrow screen {{medium due:-2 ui}}
[ ] Filter the to-do list by priority and date {{high due:-1 filters}}
## Notes
* A block keeps its own id, so a search result can jump straight to it.
* Deleting a page deletes its blocks with it.
%%page Reading list | 📚
# Things worth reading
* Designing Data-Intensive Applications, for the storage chapters.
* The Express 4 routing guide, for mounting a router at a path.
* The BM25 section of any information retrieval course, for why the weights look the way they do.
[ ] Finish the chapter on replication {{low due:+9 reading}}
%%page Interview prep | 🎯
## Questions I want to answer without notes
[ ] Why a page and its blocks are separate records {{medium due:+6 interview}}
[ ] What happens to a block when its page is deleted {{low due:+8 interview}}
[ ] How the search index is rebuilt after an edit {{medium due:+12 interview}}
[ ] How a signed session is checked on every request {{high due:+2 auth}}
