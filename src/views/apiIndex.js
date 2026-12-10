// The page served at / so anyone who opens the deployed URL can see what the
// API offers and click the read-only endpoints.

const endpoints = [
  {
    group: 'Health',
    rows: [['GET', '/health', 'Health check, returns { ok, timestamp }']]
  },
  {
    group: 'Tasks',
    rows: [
      ['GET', '/api/v1/tasks', 'List tasks. Query: page, limit, status, priority, sort'],
      ['GET', '/api/v1/tasks/statistics', 'Counts by status and priority'],
      ['GET', '/api/v1/tasks/:id', 'One task by id'],
      ['POST', '/api/v1/tasks', 'Create a task. Body: title (required), description, status, priority'],
      ['PUT', '/api/v1/tasks/:id', 'Update a task. Body: any of the fields above'],
      ['DELETE', '/api/v1/tasks/:id', 'Delete a task']
    ]
  }
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function row([method, path, description]) {
  const shown = escapeHtml(path);
  const link = method === 'GET' && !path.includes(':')
    ? `<a href="${escapeHtml(path)}">${shown}</a>`
    : shown;
  return `<tr><td class="method ${method.toLowerCase()}">${method}</td><td><code>${link}</code></td><td>${escapeHtml(description)}</td></tr>`;
}

function renderApiIndex() {
  const groups = endpoints.map(({ group, rows }) => `
    <h2>${escapeHtml(group)}</h2>
    <table>
      <thead><tr><th>Method</th><th>Path</th><th>What it does</th></tr></thead>
      <tbody>${rows.map(row).join('')}</tbody>
    </table>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Task Management API</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 40px 20px; font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2328; background: #f6f8fa; }
  main { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #d0d7de; border-radius: 8px; padding: 28px 32px; }
  h1 { margin: 0 0 4px; font-size: 26px; }
  p.lead { margin: 0 0 24px; color: #57606a; }
  h2 { font-size: 17px; margin: 28px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #eaeef2; vertical-align: top; font-size: 14px; }
  th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #57606a; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; }
  a { color: #0969da; }
  .method { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; font-weight: 600; width: 70px; }
  .get { color: #1a7f37; } .post { color: #9a6700; } .put { color: #0550ae; } .delete { color: #cf222e; }
  .note { margin-top: 26px; padding: 12px 14px; background: #f6f8fa; border: 1px solid #d0d7de; border-radius: 6px; color: #57606a; font-size: 14px; }
</style>
</head>
<body>
<main>
  <h1>Task Management API</h1>
  <p class="lead">A REST API for tasks with filtering, pagination and statistics. The links below are live on this deployment.</p>
  ${groups}
  <div class="note">Tasks are held in memory, so they reset whenever the service restarts. A cold start on the free plan takes a few seconds.</div>
</main>
</body>
</html>`;
}

module.exports = { renderApiIndex };
