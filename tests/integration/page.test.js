const request = require('supertest');
const app = require('../../src/app');
const taskService = require('../../src/services/taskService');

describe('Task page', () => {
  beforeEach(() => {
    taskService.resetStore();
  });

  it('should show the empty state before any task exists', async () => {
    const response = await request(app).get('/task-list').expect(200);
    expect(response.text).toContain('Nothing here yet');
  });

  it('should create a task from the form and show it on the page', async () => {
    await request(app)
      .post('/ui/tasks')
      .type('form')
      .send({ title: 'Water the plants', priority: 'high' })
      .expect(302)
      .expect('Location', '/task-list');

    const response = await request(app).get('/task-list').expect(200);
    expect(response.text).toContain('Water the plants');
    expect(response.text).toContain('High priority');
    expect(response.text).toContain('1 task');
  });

  it('should refuse a task with no title', async () => {
    await request(app)
      .post('/ui/tasks')
      .type('form')
      .send({ title: '   ' })
      .expect(302)
      .expect('Location', '/task-list?error=title');

    const response = await request(app).get('/task-list?error=title').expect(200);
    expect(response.text).toContain('A task needs a title.');
  });

  it('should mark a task done and back again', async () => {
    const task = taskService.create({ title: 'Write the notes', priority: 'medium' });

    await request(app).post(`/ui/tasks/${task.id}/toggle`).expect(302);
    expect(taskService.findById(task.id).status).toBe('completed');

    await request(app).post(`/ui/tasks/${task.id}/toggle`).expect(302);
    expect(taskService.findById(task.id).status).toBe('pending');
  });

  it('should delete a task', async () => {
    const task = taskService.create({ title: 'Old task', priority: 'low' });

    await request(app).post(`/ui/tasks/${task.id}/delete`).expect(302);
    expect(taskService.findById(task.id)).toBeNull();

    const response = await request(app).get('/task-list').expect(200);
    expect(response.text).toContain('Nothing here yet');
  });

  it('should escape a title that contains markup', async () => {
    taskService.create({ title: '<script>alert(1)</script>', priority: 'low' });

    const response = await request(app).get('/task-list').expect(200);
    expect(response.text).not.toContain('<script>alert(1)</script>');
    expect(response.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
