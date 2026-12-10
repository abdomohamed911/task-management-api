// Form routes behind the page at /. They exist so the page can create, finish
// and delete tasks without JavaScript; they are thin wrappers over the service.
const express = require('express');
const taskService = require('../services/taskService');

const router = express.Router();

const PRIORITIES = ['low', 'medium', 'high'];

router.post('/tasks', (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const priority = PRIORITIES.includes(req.body.priority) ? req.body.priority : 'medium';

  if (!title) {
    res.redirect('/task-list?error=title');
    return;
  }

  try {
    taskService.create({ title, priority });
  } catch (error) {
    res.redirect('/task-list?error=title');
    return;
  }

  res.redirect('/task-list');
});

router.post('/tasks/:id/toggle', (req, res) => {
  const task = taskService.findById(req.params.id);
  if (task) {
    taskService.update(task.id, {
      status: task.status === 'completed' ? 'pending' : 'completed'
    });
  }
  res.redirect('/task-list');
});

router.post('/tasks/:id/delete', (req, res) => {
  taskService.remove(req.params.id);
  res.redirect('/task-list');
});

module.exports = router;
