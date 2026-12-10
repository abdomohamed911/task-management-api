// The page at /original. It is a signpost to the preserved code, not a copy of
// anything: the routes it links to are served by original/src/app.js.
const endpoints = [
  ['/original/api/v1/tasks', 'List tasks, with the filters and pagination the original controller had'],
  ['/original/api/v1/tasks/:id', 'One task by id'],
  ['/original/health', 'The health check the original app defined'],
  ['/app', 'The workspace demo built next to it'],
];

function renderOriginalIndex() {
  const rows = endpoints
    .map(([href, note]) => `<tr><td><a href="${href}">${href}</a></td><td>${note}</td></tr>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your original API, preserved</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
         color: #37352f; background: #fff; line-height: 1.55; }
  main { max-width: 760px; margin: 0 auto; padding: 32px 20px 72px; }
  h1 { font-size: 26px; margin: 0 0 8px; }
  p { margin: 0 0 14px; }
  code { background: #f7f6f3; padding: 1px 5px; border-radius: 4px; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 18px 0 24px; font-size: 14px; }
  td { border-bottom: 1px solid #e9e7e2; padding: 8px 6px; vertical-align: top; }
  td:first-child { white-space: nowrap; }
  a { color: #2383e2; }
  .note { color: #787774; font-size: 14px; }
</style>
</head>
<body>
<main>
  <h1>Your original API, preserved</h1>
  <p>These routes are answered by <code>original/src/app.js</code>, a byte for byte copy of the files you
  committed at <code>8ce01f0</code>. The newer code in <code>src/</code> does not touch it.</p>
  <p class="note">The original project had no web page, so there is no original HTML to show here. What it
  had was this API, and that is what runs below.</p>
  <table>${rows}</table>
  <p class="note">The newer task API is at <code>/api/v1/tasks</code>. The task list page is at
  <a href="/">/</a>.</p>
</main>
</body>
</html>`;
}

module.exports = { renderOriginalIndex };
