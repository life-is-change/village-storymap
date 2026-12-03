const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../..');
const panel = fs.readFileSync(path.join(root, 'features/ui/space-panel.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

test('space tools are presented before problems and discussion', () => {
  assert.ok(panel.indexOf('renderSection("tools"') < panel.indexOf('renderSection("community"'));
});

test('settings keeps problem marking above an inline class discussion composer', () => {
  assert.match(app, /data-community-action="report-point"/);
  assert.doesNotMatch(app, /data-community-action="discussion"/);
  assert.match(panel, /id="communityMessageComposer"/);
  assert.match(panel, /id="communityMessageInput"/);
  assert.match(panel, /id="communityMessageSubmitBtn"/);
  assert.match(app, /communityMessageSubmitBtn[\s\S]*submitCommunityMessage\(\{\s*category:\s*null/);
  assert.match(app, /report-point[\s\S]*startCommunityTaskReport\(\{\s*requireLocation:\s*true\s*\}\)/);
});

test('settings loads discussions when the corresponding section opens', () => {
  assert.match(app, /function setProjectSettingsSection[\s\S]*section === "community"[\s\S]*refreshCommunityMessageBoard/);
});

test('both settings buttons show and clear the same pending discussion count', () => {
  assert.match(panel, /data-settings-section="\$\{key\}"[\s\S]*id="communitySettingsUnread"/);
  const render = app.slice(app.indexOf('function renderDiscussionUnread('), app.indexOf('function updateDiscussionUnread('));
  const createButton = () => ({ setAttribute(key, value) { this[key] = value; } });
  const elements = { projectSettingsUnread: {} };
  const gear = createButton();
  let discussionButton;
  const context = {
    projectSettingsBtn: gear,
    discussionUnreadCount: 0,
    document: { getElementById: id => elements[id] },
    projectSettingsDrawer: { querySelector: () => discussionButton }
  };
  const paint = vm.runInNewContext(render + '\nrenderDiscussionUnread', context);
  paint(105);
  assert.equal(elements.projectSettingsUnread.textContent, '99+');
  assert.equal(context.discussionUnreadCount, 105);
  elements.communitySettingsUnread = {};
  discussionButton = createButton();
  paint(context.discussionUnreadCount);
  assert.equal(elements.communitySettingsUnread.textContent, '99+');
  assert.equal(elements.communitySettingsUnread.hidden, false);
  assert.match(discussionButton['aria-label'], /105 条未读留言/);
  paint(0);
  for (const badge of Object.values(elements)) assert.equal(badge.hidden, true);
  assert.equal(discussionButton['aria-label'], '问题与留言');
  assert.equal(gear['aria-label'], '图层与项目设置');
});

test('project settings drawer uses a compact desktop width', () => {
  const rule = css.match(/\.project-settings-drawer\s*\{[^}]+\}/)?.[0] || '';
  assert.match(rule, /width:\s*min\(320px/);
});
