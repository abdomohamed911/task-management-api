// Accounts and their workspaces, held in memory and written to data/store.json on
// every change. A new account starts from the content in data/workspace.json, so
// nobody lands in an empty app, and after that every page belongs to one user.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const TEMPLATE_PATH = path.join(DATA_DIR, 'workspace.json');
const STATE_PATH = process.env.WORKSPACE_STATE || path.join(DATA_DIR, 'store.json');

const BLOCK_TYPES = ['heading1', 'heading2', 'paragraph', 'bulleted_list_item', 'to_do'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_TITLE = 120;
const MAX_TEXT = 5000;

let state = null;
let saveTimer = null;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    return null;
  }
}

function cleanTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((tag) => String(tag).trim().toLowerCase().replace(/^#/, '').slice(0, 24))
    .filter(Boolean)
    .slice(0, 5);
}

function normalizeBlock(block) {
  const type = BLOCK_TYPES.includes(block.type) ? block.type : 'paragraph';
  return {
    id: block.id || randomUUID(),
    type,
    text: typeof block.text === 'string' ? block.text.slice(0, MAX_TEXT) : '',
    checked: Boolean(block.checked),
    priority: PRIORITIES.includes(block.priority) ? block.priority : 'medium',
    dueDate: typeof block.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(block.dueDate) ? block.dueDate : '',
    tags: cleanTags(block.tags),
  };
}

function normalizePage(page) {
  return {
    id: page.id || randomUUID(),
    title: typeof page.title === 'string' ? page.title.slice(0, MAX_TITLE) : 'Untitled',
    icon: typeof page.icon === 'string' ? page.icon : '',
    createdAt: page.createdAt || new Date().toISOString(),
    updatedAt: page.updatedAt || new Date().toISOString(),
    blocks: (Array.isArray(page.blocks) ? page.blocks : []).map(normalizeBlock),
  };
}

function templatePages() {
  const template = readJson(TEMPLATE_PATH);
  const pages = template && Array.isArray(template.pages) ? template.pages : [];
  const today = new Date();
  return pages.map((page) =>
    normalizePage({
      ...page,
      id: randomUUID(),
      blocks: page.blocks.map((block) => {
        const copy = { ...block, id: randomUUID() };
        // The seed carries "due in N days" so a new account always sees dates
        // around today instead of a calendar frozen at the day the seed was built.
        if (typeof copy.dueIn === 'number' && copy.dueIn > -3650 && copy.dueIn < 3650) {
          const due = new Date(today.getTime());
          due.setDate(due.getDate() + Math.round(copy.dueIn));
          copy.dueDate = due.toISOString().slice(0, 10);
        }
        delete copy.dueIn;
        return copy;
      }),
    })
  );
}

function load() {
  if (state) return state;
  const saved = readJson(STATE_PATH);
  state = {
    users: saved && Array.isArray(saved.users) ? saved.users : [],
    workspaces: saved && saved.workspaces ? saved.workspaces : {},
  };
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
      // A read only disk is not a reason to fail a request.
    }
  }, 150);
  if (saveTimer.unref) saveTimer.unref();
}

// Used by the tests and by a clean boot: one user with the given workspace.
function resetStore(pages, user = { id: 'test-user', email: 'test@example.com' }) {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  state = { users: [user], workspaces: { [user.id]: { pages: (pages || []).map(normalizePage) } } };
  return state;
}

function publicUser(user) {
  return user ? { id: user.id, email: user.email, guest: Boolean(user.guest), createdAt: user.createdAt } : null;
}

function createUser({ email, salt, hash, guest = false }) {
  const store = load();
  const user = {
    id: randomUUID(),
    email: guest ? '' : email,
    salt: salt || '',
    hash: hash || '',
    guest: Boolean(guest),
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  store.workspaces[user.id] = { pages: templatePages() };
  save();
  return user;
}

function findUserByEmail(email) {
  const wanted = String(email || '').toLowerCase();
  return load().users.find((user) => user.email && user.email.toLowerCase() === wanted) || null;
}

function findUserById(id) {
  return load().users.find((user) => user.id === id) || null;
}

function workspace(userId) {
  const store = load();
  if (!store.workspaces[userId]) store.workspaces[userId] = { pages: templatePages() };
  return store.workspaces[userId];
}

function cleanTitle(title) {
  return typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) : '';
}

function touch(page) {
  page.updatedAt = new Date().toISOString();
}

function listPages(userId) {
  return workspace(userId).pages.map((page) => ({
    id: page.id,
    title: page.title,
    icon: page.icon,
    updatedAt: page.updatedAt,
    blockCount: page.blocks.length,
    openTodos: page.blocks.filter((block) => block.type === 'to_do' && !block.checked).length,
  }));
}

function findPage(userId, pageId) {
  return workspace(userId).pages.find((page) => page.id === pageId) || null;
}

function createPage(userId, { title, icon } = {}) {
  const page = normalizePage({ title: cleanTitle(title) || 'Untitled', icon: icon || '', blocks: [] });
  workspace(userId).pages.push(page);
  save();
  return page;
}

function updatePage(userId, pageId, { title, icon } = {}) {
  const page = findPage(userId, pageId);
  if (!page) return null;
  if (typeof title === 'string') page.title = cleanTitle(title) || 'Untitled';
  if (typeof icon === 'string') page.icon = icon.slice(0, 4);
  touch(page);
  save();
  return page;
}

function deletePage(userId, pageId) {
  const pages = workspace(userId).pages;
  const index = pages.findIndex((page) => page.id === pageId);
  if (index === -1) return false;
  pages.splice(index, 1);
  save();
  return true;
}

function reorderPages(userId, orderedIds) {
  if (!Array.isArray(orderedIds)) return null;
  const pages = workspace(userId).pages;
  const byId = new Map(pages.map((page) => [page.id, page]));
  const next = orderedIds.map((id) => byId.get(id)).filter(Boolean);
  for (const page of pages) if (!next.includes(page)) next.push(page);
  workspace(userId).pages = next;
  save();
  return next;
}

function addBlock(userId, pageId, { type, text, afterBlockId } = {}) {
  const page = findPage(userId, pageId);
  if (!page) return null;
  const block = normalizeBlock({ type, text, checked: false });
  const after = afterBlockId ? page.blocks.findIndex((item) => item.id === afterBlockId) : -1;
  if (after === -1) page.blocks.push(block);
  else page.blocks.splice(after + 1, 0, block);
  touch(page);
  save();
  return { page, block };
}

function findBlock(userId, blockId) {
  for (const page of workspace(userId).pages) {
    const index = page.blocks.findIndex((block) => block.id === blockId);
    if (index !== -1) return { page, block: page.blocks[index], index };
  }
  return { page: null, block: null, index: -1 };
}

function updateBlock(userId, blockId, { text, checked, type, priority, dueDate, tags } = {}) {
  const { page, block } = findBlock(userId, blockId);
  if (!block) return null;
  if (typeof text === 'string') block.text = text.slice(0, MAX_TEXT);
  if (typeof checked === 'boolean' && block.type === 'to_do') block.checked = checked;
  if (typeof type === 'string' && BLOCK_TYPES.includes(type)) {
    block.type = type;
    if (type !== 'to_do') block.checked = false;
  }
  if (typeof priority === 'string' && PRIORITIES.includes(priority)) block.priority = priority;
  if (typeof dueDate === 'string') block.dueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : '';
  if (Array.isArray(tags)) block.tags = cleanTags(tags);
  touch(page);
  save();
  return { page, block };
}

function deleteBlock(userId, blockId) {
  const { page, index } = findBlock(userId, blockId);
  if (!page) return false;
  page.blocks.splice(index, 1);
  touch(page);
  save();
  return true;
}

function moveBlock(userId, blockId, direction) {
  const { page, index } = findBlock(userId, blockId);
  if (!page) return null;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= page.blocks.length) return { page, moved: false };
  const [block] = page.blocks.splice(index, 1);
  page.blocks.splice(target, 0, block);
  touch(page);
  save();
  return { page, moved: true };
}

function reorderBlocks(userId, pageId, orderedIds) {
  const page = findPage(userId, pageId);
  if (!page || !Array.isArray(orderedIds)) return null;
  const byId = new Map(page.blocks.map((block) => [block.id, block]));
  const next = orderedIds.map((id) => byId.get(id)).filter(Boolean);
  for (const block of page.blocks) if (!next.includes(block)) next.push(block);
  page.blocks = next;
  touch(page);
  save();
  return page;
}

function allTodos(userId) {
  const rows = [];
  for (const page of workspace(userId).pages) {
    for (const block of page.blocks) {
      if (block.type === 'to_do') {
        rows.push({
          blockId: block.id,
          pageId: page.id,
          pageTitle: page.title,
          text: block.text,
          checked: block.checked,
          priority: block.priority,
          dueDate: block.dueDate,
          tags: block.tags,
        });
      }
    }
  }
  return rows;
}

function stats(userId) {
  const pages = workspace(userId).pages;
  const blocks = pages.reduce((total, page) => total + page.blocks.length, 0);
  const todos = allTodos(userId);
  return {
    pages: pages.length,
    blocks,
    todos: todos.length,
    openTodos: todos.filter((row) => !row.checked).length,
  };
}

module.exports = {
  BLOCK_TYPES,
  PRIORITIES,
  load,
  resetStore,
  publicUser,
  createUser,
  findUserByEmail,
  findUserById,
  workspace,
  listPages,
  findPage,
  createPage,
  updatePage,
  deletePage,
  reorderPages,
  addBlock,
  findBlock,
  updateBlock,
  deleteBlock,
  moveBlock,
  reorderBlocks,
  allTodos,
  stats,
  STATE_PATH,
  TEMPLATE_PATH,
};
