// In-memory workspace store, seeded from the JSON that tools/seed_workspace.py
// writes from seed/workspace.md. Every change is written back to disk so a
// restart keeps the workspace, and the file is rebuilt from the seed when it is
// missing. On the free instance the disk is not permanent, so a redeploy starts
// again from the seed.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const SEED_PATH = path.join(DATA_DIR, 'workspace.json');
const STATE_PATH = process.env.WORKSPACE_STATE || path.join(DATA_DIR, 'workspace.state.json');

const BLOCK_TYPES = ['heading1', 'heading2', 'paragraph', 'bulleted_list_item', 'to_do'];
const MAX_TITLE = 120;
const MAX_TEXT = 5000;

let state = null;
let saveTimer = null;

function emptyState() {
  return { pages: [] };
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return null;
  }
}

function normalizePage(page) {
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];
  return {
    id: page.id || randomUUID(),
    title: typeof page.title === 'string' ? page.title : 'Untitled',
    icon: typeof page.icon === 'string' ? page.icon : '',
    createdAt: page.createdAt || new Date().toISOString(),
    updatedAt: page.updatedAt || new Date().toISOString(),
    blocks: blocks
      .filter((block) => BLOCK_TYPES.includes(block.type))
      .map((block) => ({
        id: block.id || randomUUID(),
        type: block.type,
        text: typeof block.text === 'string' ? block.text : '',
        checked: Boolean(block.checked),
      })),
  };
}

function load() {
  if (state) return state;
  const saved = readJson(STATE_PATH);
  const seed = saved && Array.isArray(saved.pages) ? saved : readJson(SEED_PATH);
  const source = seed && Array.isArray(seed.pages) ? seed : emptyState();
  state = { pages: source.pages.map(normalizePage) };
  return state;
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
      fs.writeFileSync(STATE_PATH, JSON.stringify(state));
    } catch (error) {
      // A read-only disk is not a reason to fail a request: the workspace keeps
      // working in memory for the life of the process.
    }
  }, 150);
  if (saveTimer.unref) saveTimer.unref();
}

function resetStore(pages) {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  state = { pages: (pages || []).map(normalizePage) };
  return state;
}

function findPage(id) {
  return load().pages.find((page) => page.id === id) || null;
}

function touch(page) {
  page.updatedAt = new Date().toISOString();
}

function listPages() {
  return load()
    .pages.slice()
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .map((page) => ({
      id: page.id,
      title: page.title,
      icon: page.icon,
      updatedAt: page.updatedAt,
      blockCount: page.blocks.length,
      openTodos: page.blocks.filter((block) => block.type === 'to_do' && !block.checked).length,
    }));
}

function createPage({ title, icon } = {}) {
  const page = normalizePage({
    title: cleanTitle(title) || 'Untitled',
    icon: typeof icon === 'string' ? icon.slice(0, 4) : '',
    blocks: [],
  });
  load().pages.push(page);
  save();
  return page;
}

function cleanTitle(title) {
  if (typeof title !== 'string') return '';
  return title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
}

function updatePage(id, { title, icon } = {}) {
  const page = findPage(id);
  if (!page) return null;
  if (typeof title === 'string') page.title = cleanTitle(title) || 'Untitled';
  if (typeof icon === 'string') page.icon = icon.slice(0, 4);
  touch(page);
  save();
  return page;
}

function deletePage(id) {
  const store = load();
  const index = store.pages.findIndex((page) => page.id === id);
  if (index === -1) return false;
  store.pages.splice(index, 1);
  save();
  return true;
}

function cleanText(text) {
  if (typeof text !== 'string') return '';
  return text.slice(0, MAX_TEXT);
}

function addBlock(pageId, { type, text, afterBlockId } = {}) {
  const page = findPage(pageId);
  if (!page) return null;
  const blockType = BLOCK_TYPES.includes(type) ? type : 'paragraph';
  const block = {
    id: randomUUID(),
    type: blockType,
    text: cleanText(text),
    checked: false,
  };
  const after = afterBlockId ? page.blocks.findIndex((item) => item.id === afterBlockId) : -1;
  if (after === -1) page.blocks.push(block);
  else page.blocks.splice(after + 1, 0, block);
  touch(page);
  save();
  return { page, block };
}

function findBlock(id) {
  const page = load().pages.find((item) => item.blocks.some((block) => block.id === id));
  if (!page) return { page: null, block: null, index: -1 };
  const index = page.blocks.findIndex((block) => block.id === id);
  return { page, block: page.blocks[index], index };
}

function updateBlock(id, { text, checked, type } = {}) {
  const { page, block } = findBlock(id);
  if (!block) return null;
  if (typeof text === 'string') block.text = cleanText(text);
  if (typeof checked === 'boolean' && block.type === 'to_do') block.checked = checked;
  if (typeof type === 'string' && BLOCK_TYPES.includes(type)) {
    block.type = type;
    if (type !== 'to_do') block.checked = false;
  }
  touch(page);
  save();
  return { page, block };
}

function deleteBlock(id) {
  const { page, block, index } = findBlock(id);
  if (!block) return false;
  page.blocks.splice(index, 1);
  touch(page);
  save();
  return true;
}

function moveBlock(id, direction) {
  const { page, index } = findBlock(id);
  if (index === -1) return null;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= page.blocks.length) return { page, moved: false };
  const [block] = page.blocks.splice(index, 1);
  page.blocks.splice(target, 0, block);
  touch(page);
  save();
  return { page, moved: true };
}

function allTodos() {
  const rows = [];
  for (const page of load().pages) {
    for (const block of page.blocks) {
      if (block.type === 'to_do') {
        rows.push({
          blockId: block.id,
          pageId: page.id,
          pageTitle: page.title,
          text: block.text,
          checked: block.checked,
        });
      }
    }
  }
  return rows;
}

function stats() {
  const store = load();
  const blocks = store.pages.reduce((total, page) => total + page.blocks.length, 0);
  const todos = allTodos();
  return {
    pages: store.pages.length,
    blocks,
    todos: todos.length,
    openTodos: todos.filter((row) => !row.checked).length,
  };
}

module.exports = {
  BLOCK_TYPES,
  load,
  resetStore,
  listPages,
  findPage,
  createPage,
  updatePage,
  deletePage,
  addBlock,
  updateBlock,
  deleteBlock,
  moveBlock,
  allTodos,
  stats,
  STATE_PATH,
  SEED_PATH,
};
