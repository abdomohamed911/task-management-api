const request = require('supertest');
const app = require('../../src/app');

describe('Index page', () => {
  it('sends the bare root to the workspace', async () => {
    const response = await request(app).get('/').expect(302);
    expect(response.headers.location).toBe('/app/');
  });

  it('serves the task list page at /task-list', async () => {
    const response = await request(app).get('/task-list').expect(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('Task Management API');
  });

  it('should list every endpoint', async () => {
    const response = await request(app).get('/task-list').expect(200);
    const paths = [
      '/health',
      '/api/v1/tasks',
      '/api/v1/tasks/statistics',
      '/api/v1/tasks/:id'
    ];
    paths.forEach((path) => expect(response.text).toContain(path));
    ['POST', 'PUT', 'DELETE'].forEach((method) => expect(response.text).toContain(method));
  });
});

describe('GET /api/v1/tasks/statistics', () => {
  it('should return counts instead of treating statistics as a task id', async () => {
    const response = await request(app).get('/api/v1/tasks/statistics').expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.total).toBeGreaterThanOrEqual(0);
    expect(response.body.data.byStatus).toBeDefined();
    expect(response.body.data.byPriority).toBeDefined();
  });
});
