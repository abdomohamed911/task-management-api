const request = require('supertest');
const app = require('../../src/app');

describe('Index page', () => {
  it('should serve an HTML page at /', async () => {
    const response = await request(app).get('/').expect(200);
    expect(response.headers['content-type']).toMatch(/text\/html/);
    expect(response.text).toContain('Task Management API');
  });

  it('should list every endpoint', async () => {
    const response = await request(app).get('/').expect(200);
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
