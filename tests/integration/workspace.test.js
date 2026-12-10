const request = require('supertest');
const app = require('../../src/app');
const store = require('../../src/workspace/store');
const search = require('../../src/workspace/search');

const fixture = [
  {
    title: 'Sprint board',
    icon: '🚀',
    blocks: [
      { type: 'heading1', text: 'Sprint board' },
      { type: 'paragraph', text: 'Everything that has to ship this week.' },
      { type: 'to_do', text: 'Wire the sidebar', checked: false },
      { type: 'to_do', text: 'Write the release note', checked: true },
      { type: 'bulleted_list_item', text: 'Keep the original API mounted' },
    ],
  },
  {
    title: 'Notes',
    icon: '',
    blocks: [{ type: 'paragraph', text: 'The zebra crossing is a good place to think.' }],
  },
];

describe('workspace API', () => {
  beforeEach(() => {
    store.resetStore(JSON.parse(JSON.stringify(fixture)));
    search.clearCache();
  });

  it('lists the pages with their open to-do counts', async () => {
    const response = await request(app).get('/api/workspace/pages').expect(200);
    expect(response.body.pages).toHaveLength(2);
    const board = response.body.pages.find((page) => page.title === 'Sprint board');
    expect(board.blockCount).toBe(5);
    expect(board.openTodos).toBe(1);
  });

  it('creates, renames and deletes a page', async () => {
    const created = await request(app).post('/api/workspace/pages').send({ title: '  Ideas  ' }).expect(201);
    expect(created.body.page.title).toBe('Ideas');

    const renamed = await request(app)
      .patch(`/api/workspace/pages/${created.body.page.id}`)
      .send({ title: 'Ideas for next week' })
      .expect(200);
    expect(renamed.body.page.title).toBe('Ideas for next week');

    await request(app).delete(`/api/workspace/pages/${created.body.page.id}`).expect(200);
    const list = await request(app).get('/api/workspace/pages').expect(200);
    expect(list.body.pages).toHaveLength(2);
  });

  it('rejects a page id that does not exist', async () => {
    const response = await request(app).get('/api/workspace/pages/nope').expect(404);
    expect(response.body.error).toBe('Not Found');
  });

  it('adds a block after a given block and edits it', async () => {
    const page = (await request(app).get('/api/workspace/pages').expect(200)).body.pages.find(
      (item) => item.title === 'Sprint board'
    );
    const loaded = await request(app).get(`/api/workspace/pages/${page.id}`).expect(200);
    const firstBlock = loaded.body.page.blocks[0];

    const added = await request(app)
      .post(`/api/workspace/pages/${page.id}/blocks`)
      .send({ type: 'heading2', text: 'Done', afterBlockId: firstBlock.id })
      .expect(201);

    expect(added.body.page.blocks[1].text).toBe('Done');
    expect(added.body.page.blocks[1].type).toBe('heading2');

    const edited = await request(app)
      .patch(`/api/workspace/blocks/${added.body.block.id}`)
      .send({ text: 'Done this week' })
      .expect(200);
    expect(edited.body.block.text).toBe('Done this week');
  });

  it('ticks a to-do and reports it in the rollup', async () => {
    const page = (await request(app).get('/api/workspace/pages').expect(200)).body.pages.find(
      (item) => item.title === 'Sprint board'
    );
    const loaded = await request(app).get(`/api/workspace/pages/${page.id}`).expect(200);
    const todo = loaded.body.page.blocks.find((block) => block.type === 'to_do' && !block.checked);

    await request(app).patch(`/api/workspace/blocks/${todo.id}`).send({ checked: true }).expect(200);

    const todos = await request(app).get('/api/workspace/todos').expect(200);
    expect(todos.body.counts).toEqual({ total: 2, open: 0 });
    expect(todos.body.todos.find((row) => row.blockId === todo.id).checked).toBe(true);
  });

  it('moves a block up and down inside its page', async () => {
    const page = (await request(app).get('/api/workspace/pages').expect(200)).body.pages.find(
      (item) => item.title === 'Sprint board'
    );
    const loaded = await request(app).get(`/api/workspace/pages/${page.id}`).expect(200);
    const second = loaded.body.page.blocks[1];

    const moved = await request(app)
      .post(`/api/workspace/blocks/${second.id}/move`)
      .send({ direction: 'up' })
      .expect(200);
    expect(moved.body.page.blocks[0].id).toBe(second.id);

    const back = await request(app)
      .post(`/api/workspace/blocks/${second.id}/move`)
      .send({ direction: 'down' })
      .expect(200);
    expect(back.body.page.blocks[1].id).toBe(second.id);
  });

  it('deletes a block', async () => {
    const page = (await request(app).get('/api/workspace/pages').expect(200)).body.pages[0];
    const loaded = await request(app).get(`/api/workspace/pages/${page.id}`).expect(200);
    const block = loaded.body.page.blocks[0];

    await request(app).delete(`/api/workspace/blocks/${block.id}`).expect(200);
    const after = await request(app).get(`/api/workspace/pages/${page.id}`).expect(200);
    expect(after.body.page.blocks.find((item) => item.id === block.id)).toBeUndefined();
  });

  it('finds a page and a block by text, including words typed after the index was built', async () => {
    const byTitle = await request(app).get('/api/workspace/search').query({ q: 'sprint' }).expect(200);
    expect(byTitle.body.pages[0].title).toBe('Sprint board');

    const byBlock = await request(app).get('/api/workspace/search').query({ q: 'zebra crossing' }).expect(200);
    expect(byBlock.body.blocks).toHaveLength(1);
    expect(byBlock.body.blocks[0].pageTitle).toBe('Notes');
    expect(byBlock.body.blocks[0].snippet).toContain('zebra');
  });

  it('answers an empty search without ranking anything', async () => {
    const response = await request(app).get('/api/workspace/search').query({ q: '   ' }).expect(200);
    expect(response.body.terms).toEqual([]);
    expect(response.body.blocks).toEqual([]);
  });

  it('serves the workspace bundle', async () => {
    const response = await request(app).get('/app/').expect(200);
    expect(response.text).toContain('id="root"');
  });
});

describe('the original API stays reachable', () => {
  it('serves the signpost page at /original', async () => {
    const response = await request(app).get('/original').expect(200);
    expect(response.text).toContain('Your original API, preserved');
  });

  it('answers from the preserved router and its own store', async () => {
    const created = await request(app)
      .post('/original/api/v1/tasks')
      .send({ title: 'Created by the original controller', priority: 'low' })
      .expect(201);
    expect(created.body.success).toBe(true);
    expect(created.body.data.title).toBe('Created by the original controller');

    const list = await request(app).get('/original/api/v1/tasks').expect(200);
    expect(list.body.pagination).toBeDefined();
    expect(list.body.data.some((task) => task.title === 'Created by the original controller')).toBe(true);

    const health = await request(app).get('/original/health').expect(200);
    expect(health.body.status).toBe('healthy');
  });
});
