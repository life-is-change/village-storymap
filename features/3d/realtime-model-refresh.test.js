const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('model-only reload updates models without rebuilding geometry or replacing the editor', async () => {
  const source = fs.readFileSync('app-3d.js', 'utf8');
  const start = source.indexOf('  async function reload(');
  const end = source.indexOf('  async function flyToCurrent3DBuildings(', start);
  let updates = 0;
  const reload = vm.runInNewContext(source.slice(start, end) + ';reload', {
    initialized: true, buildingsDataSource: {}, loadedBuildingsSpaceId: 'current',
    get3DLoadKey: () => 'current', applyCurrent3DSpaceToScene: async (options) => {
      assert.equal(options.modelsOnly, true);
      updates++;
    },
    loadBuildings: () => assert.fail('Rebuilt building geometry'),
    activeEntity: { __sourceCode: 'A' },
  });
  await reload(undefined, { preserveView: true, modelsOnly: true });
  assert.equal(updates, 1);
});
