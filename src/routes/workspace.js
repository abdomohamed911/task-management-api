// REST API for the Notion style workspace. The older task API under /api/v1 is
// untouched and still served by its own router.
const express = require('express');
const store = require('../workspace/store');
const search = require('../workspace/search');

const router = express.Router();

function notFound(res, what) {
  res.status(404).json({ error: 'Not Found', message: `No ${what} with that id` });
}

router.get('/', (req, res) => {
  res.json({ pages: store.listPages(), stats: store.stats() });
});

router.get('/pages', (req, res) => {
  res.json({ pages: store.listPages() });
});

router.post('/pages', (req, res) => {
  const page = store.createPage(req.body || {});
  res.status(201).json({ page });
});

router.get('/pages/:id', (req, res) => {
  const page = store.findPage(req.params.id);
  if (!page) return notFound(res, 'page');
  res.json({ page });
});

router.patch('/pages/:id', (req, res) => {
  const page = store.updatePage(req.params.id, req.body || {});
  if (!page) return notFound(res, 'page');
  res.json({ page });
});

router.delete('/pages/:id', (req, res) => {
  if (!store.deletePage(req.params.id)) return notFound(res, 'page');
  res.json({ deleted: true });
});

router.post('/pages/:id/blocks', (req, res) => {
  const created = store.addBlock(req.params.id, req.body || {});
  if (!created) return notFound(res, 'page');
  res.status(201).json(created);
});

router.patch('/blocks/:id', (req, res) => {
  const updated = store.updateBlock(req.params.id, req.body || {});
  if (!updated) return notFound(res, 'block');
  res.json(updated);
});

router.delete('/blocks/:id', (req, res) => {
  if (!store.deleteBlock(req.params.id)) return notFound(res, 'block');
  res.json({ deleted: true });
});

router.post('/blocks/:id/move', (req, res) => {
  const direction = req.body && req.body.direction === 'up' ? 'up' : 'down';
  const moved = store.moveBlock(req.params.id, direction);
  if (!moved) return notFound(res, 'block');
  res.json(moved);
});

router.get('/search', (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q : '';
  res.json(search.search(query));
});

router.get('/todos', (req, res) => {
  const rows = store.allTodos();
  res.json({
    todos: rows,
    counts: { total: rows.length, open: rows.filter((row) => !row.checked).length },
  });
});

module.exports = router;
