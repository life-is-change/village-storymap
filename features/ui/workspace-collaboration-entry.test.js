const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('top workspace bar leaves class discussion and problem reporting in settings', () => {
  assert.doesNotMatch(html, /id="reportProblemBtn"/);
  assert.doesNotMatch(html, /id="classDiscussionBtn"/);
  assert.match(app, /data-community-action="report-point"/);
  assert.doesNotMatch(app, /data-community-action="discussion"/);
  assert.match(app, /focusCommunityMessageComposer/);
});

test('problem entry requires a map location while ordinary discussion remains available', () => {
  assert.match(app, /function startCommunityTaskReport\([^)]*requireLocation/);
  assert.match(app, /showCommunityTaskReportDialog\(\{[\s\S]*requireLocation/);
  assert.match(app, /data-community-action="report-point"[\s\S]*startCommunityTaskReport\(\{\s*requireLocation:\s*true\s*\}\)/);
});

test('the settings button above refresh presents a discussion indicator', () => {
  assert.match(html, /id="projectSettingsBtn"[\s\S]*id="projectSettingsUnread"[\s\S]*id="btnRefreshCommunityTask"/);
  assert.match(app, /function updateDiscussionUnread/);
});
