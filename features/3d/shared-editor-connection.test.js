const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '../../app.js'), 'utf8');
const connectionFunctions = app.slice(
  app.indexOf('function setSurveyRealtimeState('),
  app.indexOf('async function refreshSurveyReviewState(')
);

test('survey subscription uses the unified business connection when available', async () => {
  const starts = [];
  const sync = vm.runInNewContext(connectionFunctions + ';syncSurveyRealtimeSubscription', {
    window: {VillageBusinessServices: {events: {}}},
    syncBusinessEventSubscription: async () => starts.push('business'),
    getCurrentSpace: () => { throw Error('Legacy subscription was reached'); }
  });
  await sync();
  assert.deepEqual(starts, ['business']);
});

test('only connection readiness changes refresh the selected shared 3D building', async () => {
  const refreshes = [];
  const window = {
    __is3DViewActive: true,
    __active3DEntityCode: 'BUILDING_1',
    Village3D: {refreshEntityInfo: async code => refreshes.push(code)}
  };
  const setState = vm.runInNewContext(connectionFunctions + ';setSurveyRealtimeState', {
    window,
    console,
    surveyRealtimeState: 'disconnected',
    surveyReviewPanelRoot: null,
    ensureBuildingEditorToolbar() {},
    getCurrentSpace: () => ({spaceType: 'formal_shared'})
  });
  setState('connecting');
  setState('connected');
  setState('connected');
  setState('disconnected');
  window.__is3DViewActive = false;
  setState('connected');
  assert.deepEqual(refreshes, ['BUILDING_1', 'BUILDING_1']);
});
