// The page served at / : a working task list plus a list of the API endpoints.
// It posts to the small /ui routes, so it works without JavaScript.

const endpoints = [
  { method: 'GET', path: '/health', description: 'Health check' },
  { method: 'GET', path: '/api/v1/tasks', description: 'List tasks. Query: page, limit, status, priority, sort' },
  { method: 'GET', path: '/api/v1/tasks/statistics', description: 'Counts by status and priority' },
  { method: 'GET', path: '/api/v1/tasks/:id', description: 'One task by id' },
  { method: 'POST', path: '/api/v1/tasks', description: 'Create a task. Body: title, description, status, priority' },
  { method: 'PUT', path: '/api/v1/tasks/:id', description: 'Update a task' },
  { method: 'DELETE', path: '/api/v1/tasks/:id', description: 'Delete a task' }
];

const priorityLabel = { low: 'Low', medium: 'Medium', high: 'High' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function renderTask(task) {
  const done = task.status === 'completed';
  const id = escapeHtml(task.id);
  return `
      <li class="task ${done ? 'done' : 'open'}">
        <form method="post" action="/ui/tasks/${id}/toggle" class="toggle-form">
          <button type="submit" class="toggle" aria-label="${done ? 'Mark as not done' : 'Mark as done'}">${done ? '&#10003;' : ''}</button>
        </form>
        <div class="task-body">
          <p class="task-title">${escapeHtml(task.title)}</p>
          <p class="task-meta">${done ? 'Done' : 'Open'} &middot; ${priorityLabel[task.priority] || escapeHtml(task.priority)} priority</p>
        </div>
        <form method="post" action="/ui/tasks/${id}/delete" class="delete-form">
          <button type="submit" class="delete" aria-label="Delete task">&#215;</button>
        </form>
      </li>`;
}

function renderApiIndex({ tasks = [], error = '' } = {}) {
  const open = tasks.filter((t) => t.status !== 'completed').length;
  const taskList = tasks.length
    ? `<ul class="tasks">${tasks.map(renderTask).join('')}</ul>`
    : '<p class="empty">Nothing here yet. Add the first task above.</p>';

  const rows = endpoints.map(({ method, path, description }) => `
      <li class="endpoint">
        <span class="method ${method.toLowerCase()}">${method}</span>
        <code>${escapeHtml(path)}</code>
        <span class="endpoint-desc">${escapeHtml(description)}</span>
      </li>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Task Management API</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px 14px 40px; font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2328; background: #f6f8fa; -webkit-text-size-adjust: 100%; }
  main { max-width: 640px; margin: 0 auto; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  p.lead { margin: 0 0 18px; color: #57606a; font-size: 15px; }
  .panel { background: #fff; border: 1px solid #d0d7de; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
  form.add { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
  form.add input[type="text"] { flex: 1 1 100%; min-width: 0; padding: 12px; font-size: 16px; border: 1px solid #d0d7de; border-radius: 8px; }
  form.add select { flex: 0 0 auto; padding: 12px; font-size: 15px; border: 1px solid #d0d7de; border-radius: 8px; background: #fff; }
  form.add button { flex: 1 1 auto; padding: 12px 18px; font-size: 16px; font-weight: 600; color: #fff; background: #1f883d; border: 0; border-radius: 8px; cursor: pointer; }
  form.add button:hover { background: #1a7f37; }
  .error { margin: 10px 0 0; color: #b42318; font-size: 14px; }
  .count { margin: 0 0 10px; color: #57606a; font-size: 14px; }
  ul.tasks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li.task { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid #d0d7de; border-radius: 8px; background: #fff; }
  li.task.done { background: #f2f8f3; border-color: #b7dfc0; }
  li.task.done .task-title { color: #57606a; text-decoration: line-through; }
  .toggle-form, .delete-form { margin: 0; display: flex; }
  button.toggle { width: 34px; height: 34px; flex: 0 0 34px; border: 1.5px solid #9aa4af; border-radius: 50%; background: #fff; color: #1a7f37; font-size: 17px; line-height: 1; cursor: pointer; padding: 0; }
  li.task.done button.toggle { background: #1f883d; border-color: #1f883d; color: #fff; }
  .task-body { flex: 1 1 auto; min-width: 0; }
  .task-title { margin: 0; font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
  .task-meta { margin: 2px 0 0; font-size: 12.5px; color: #57606a; }
  button.delete { width: 34px; height: 34px; border: 0; background: transparent; color: #6e7781; font-size: 20px; line-height: 1; cursor: pointer; padding: 0; border-radius: 6px; }
  button.delete:hover { color: #b42318; background: #fff0ef; }
  p.empty { margin: 4px 0; color: #57606a; font-size: 15px; }
  h2 { font-size: 15px; margin: 22px 0 8px; color: #1f2328; }
  ul.endpoints { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  li.endpoint { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 8px; padding: 8px 10px; background: #fff; border: 1px solid #d0d7de; border-radius: 8px; font-size: 13.5px; }
  .method { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; font-weight: 700; padding: 1px 6px; border-radius: 4px; background: #eef1f4; }
  .get { color: #1a7f37; } .post { color: #9a6700; } .put { color: #0550ae; } .delete-method { color: #cf222e; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; overflow-wrap: anywhere; }
  .endpoint-desc { flex: 1 1 100%; color: #57606a; }
  .note { margin-top: 14px; color: #57606a; font-size: 13px; }
</style>
</head>
<body>
<main>
  <h1>Tasks</h1>
  <p class="lead">A small task list backed by the REST API below. The free instance sleeps when idle, so the first load can take up to a minute.</p>

  <div class="panel">
    <form class="add" method="post" action="/ui/tasks">
      <input type="text" name="title" placeholder="What needs doing?" aria-label="Task title" maxlength="200" required>
      <select name="priority" aria-label="Priority">
        <option value="medium">Medium</option>
        <option value="high">High</option>
        <option value="low">Low</option>
      </select>
      <button type="submit">Add task</button>
    </form>
    ${error === 'title' ? '<p class="error">A task needs a title.</p>' : ''}
  </div>

  <p class="count">${tasks.length} task${tasks.length === 1 ? '' : 's'}${tasks.length ? `, ${open} still open` : ''}</p>
  ${taskList}

  <h2>API endpoints</h2>
  <ul class="endpoints">${rows}
  </ul>
  <p class="note">Tasks are held in memory, so they reset whenever the service restarts.</p>
</main>
</body>
</html>`;
}

module.exports = { renderApiIndex };
