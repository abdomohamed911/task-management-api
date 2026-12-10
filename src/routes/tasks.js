const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const { validateTask, validateTaskUpdate } = require('../middleware/validateRequest');

router.get('/', taskController.getAllTasks);
// Must come before /:id, otherwise "statistics" is read as a task id.
router.get('/statistics', taskController.getStatistics);
router.get('/:id', taskController.getTaskById);
router.post('/', validateTask, taskController.createTask);
router.put('/:id', validateTaskUpdate, taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

module.exports = router;
