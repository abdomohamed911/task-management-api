// REST API for the Notion style workspace. Every route belongs to one account:
// requireAuth puts the user on the request and the store scopes by that id.
const express = require('express');
const store = require('../workspace/store');
const search = require('../workspace/search');
const { requireAuth } = require('./auth');

const router = express.Router();

router.use(requireAuth);

function notFound(res, what) {
  res.status(404).json({ error: 'Not Found', message: `No ${what} with that id` });
}

router.get('/', (req, res) => {
  res.json({ pages: store.listPages(req.user.id), stats: store.stats(req.user.id) });
});

router.get('/pages', (req, res) => {
  res.json({ pages: store.listPages(req.user.id) });
});

router.post('/pages', (req, res) => {
  res.status(201).json({ page: store.createPage(req.user.id, req.body || {}) });
});

router.post('/pages/reorder', (req, res) => {
  const pages = store.reorderPages(req.user.id, req.body && req.body.orderedIds);
  if (!pages) return res.status(422).json({ error: 'Invalid input', message: 'orderedIds must be a list of page ids.' });
  res.json({ pages: store.listPages(req.user.id) });
});

router.get('/pages/:id', (req, res) => {
  const page = store.findPage(req.user.id, req.params.id);
  if (!page) return notFound(res, 'page');
  res.json({ page });
});

router.patch('/pages/:id', (req, res) => {
  const page = store.updatePage(req.user.id, req.params.id, req.body || {});
  if (!page) return notFound(res, 'page');
  res.json({ page });
});

router.delete('/pages/:id', (req, res) => {
  if (!store.deletePage(req.user.id, req.params.id)) return notFound(res, 'page');
  res.json({ deleted: true });
});

router.post('/pages/:id/blocks', (req, res) => {
  const created = store.addBlock(req.user.id, req.params.id, req.body || {});
  if (!created) return notFound(res, 'page');
  res.status(201).json(created);
});

router.post('/pages/:id/blocks/reorder', (req, res) => {
  const page = store.reorderBlocks(req.user.id, req.params.id, req.body && req.body.orderedIds);
  if (!page) return res.status(422).json({ error: 'Invalid input', message: 'Send orderedIds for a page that exists.' });
  res.json({ page });
});

router.patch('/blocks/:id', (req, res) => {
  const updated = store.updateBlock(req.user.id, req.params.id, req.body || {});
  if (!updated) return notFound(res, 'block');
  res.json(updated);
});

router.delete('/blocks/:id', (req, res) => {
  if (!store.deleteBlock(req.user.id, req.params.id)) return notFound(res, 'block');
  res.json({ deleted: true });
});

router.post('/blocks/:id/move', (req, res) => {
  const direction = req.body && req.body.direction === 'up' ? 'up' : 'down';
  const moved = store.moveBlock(req.user.id, req.params.id, direction);
  if (!moved) return notFound(res, 'block');
  res.json(moved);
});

router.get('/search', (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q : '';
  res.json(search.search(req.user.id, query));
});

router.get('/todos', (req, res) => {
  const rows = store.allTodos(req.user.id);
  res.json({
    todos: rows,
    counts: { total: rows.length, open: rows.filter((row) => !row.checked).length },
  });
});

module.exports = router;
