const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { createBusinessTaskClient } = require('./business-task-client.js');
const { createFacadeQueueClient } = require('../../rural_house_generator/facade-queue-client.js');

test('Aliyun facade queue preserves the selected generation method and purpose in the real task client', async () => {
  const previousCrypto = globalThis.crypto;
  if (!previousCrypto) globalThis.crypto = webcrypto;
  try {
    const sent = [];
    const tasks = createBusinessTaskClient({
      api: { execute: async (action, input) => {
        sent.push({ action, input });
        return { requestId: input.requestId };
      }},
      contextProvider: () => ({ teachingProjectId: 'P', villageId: 'V', spaceId: 'S', courseId: 'C' }),
      storage: null,
      uuid: () => 'a0000000-0000-4000-8000-000000000001'
    });
    const queue = createFacadeQueueClient(null, { services: { tasks } });
    const shared = { courseId: 'C', spaceId: 'S', objectCode: 'H001', photoId: 36 };
    await queue.submit({ ...shared, generationMethod: 'texture', modelPurpose: 'design' });
    await queue.submit({ ...shared, generationMethod: 'texture', modelPurpose: 'existing' });
    await queue.submit({ ...shared, generationMethod: 'components', modelPurpose: 'design',
      buildingWidth: 12, buildingDepth: 8, footprintRectangularity: 0.98 });
    assert.deepEqual(sent.map(({ action, input }) => [action, input.generationMethod, input.modelPurpose]), [
      ['tasks.submitFacade', 'texture', 'design'],
      ['tasks.submitFacade', 'texture', 'existing'],
      ['tasks.submitFacade', 'components', 'design']
    ]);
    assert.equal(sent[2].input.buildingWidth, 12);
    assert.equal(sent[2].input.buildingDepth, 8);
    assert.equal(sent[2].input.footprintRectangularity, 0.98);
    tasks.dispose();
  } finally {
    if (!previousCrypto) delete globalThis.crypto;
  }
});
