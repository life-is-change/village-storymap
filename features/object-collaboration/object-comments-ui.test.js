const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.resolve(__dirname, '../../app.js'), 'utf8');

function readFunction(name) {
  return app.match(new RegExp(`^(?:async )?function ${name}\\([\\s\\S]*?^}`, 'm'))[0];
}

async function openRoad({ spaceType = 'planning_copy', user = 'Tester', approved = false } = {}) {
  const buttons = new Map();
  const uploads = [];
  const reads = [];
  const status = {};
  const photo = { id: 1, photo_url: '/road-photo.jpg' };
  const file = new File(['road photo fixture'], 'road.jpg', { type: 'image/jpeg' });
  const infoPanel = { classList: { remove() {} }, querySelector: () => null };
  const context = {
    objectInfoRequestSerial: 0,
    currentSpaceId: 'test-space',
    BASE_SPACE_ID: 'base',
    currentUserName: user,
    currentSelectedObject: null,
    activeVillageContext: null,
    getCurrentSpace: () => ({ spaceType }),
    layerConfigs: { road: { objectType: 'road', label: '道路' } },
    window: {
      ObjectInfoDepsModule: { createObjectCommentDeps() {} },
      ObjectInterviewsModule: { render: () => '' },
      SurveyReviewModelModule: { canUseDownstreamActions: () => approved },
      SurveyReviewPanelModule: { renderObjectReview: () => '' }
    },
    OBJECT_COMMENTS_TABLE: 'comments',
    OBJECT_EDITS_TABLE: 'edits',
    assertSurveyDownstreamReady() {},
    renderObjectInfoLoadingState() {},
    canManageSpace: () => false,
    canEditLayer: () => false,
    canEditCurrentSpace: () => false,
    canDeletePhotoByUploader: () => false,
    getSurveyReviewClient: () => ({ getReview: async () => ({}) }),
    normalizeRoadInfoRow: row => row,
    getRowName: () => '测试道路',
    getRowPhotoValue: () => '',
    update2DStatusText() {},
    refreshBuildingEdgeLabels() {},
    buildEditableDetailHtml: () => '',
    escapeHtml: String,
    bindInlineEdit() {},
    infoPanel,
    document: {
      getElementById(id) {
        if (!infoPanel.innerHTML.includes(`id="${id}"`)) return null;
        if (id === 'uploadStatus') return status;
        return { files: [file], addEventListener: (event, listener) => buttons.set(`${id}:${event}`, listener) };
      },
      querySelectorAll: () => []
    },
    uploadObjectPhoto: async (...args) => uploads.push(args),
    fetchObjectPhotos: async (code, type) => {
      reads.push([code, type]);
      return uploads.length && type === 'road' ? [photo] : [];
    }
  };
  const functions = ['getEditNamespaceObjectType', 'getPhotoNamespaceObjectType', 'mergeObjectRow', 'handlePhotoUpload', 'showObjectInfo'];
  await vm.runInNewContext(`${functions.map(readFunction).join('\n')}\nshowObjectInfo({}, 'road', 'R001');`, context);
  return { infoPanel, buttons, file, uploads, reads };
}

test('road in a planning copy can upload a photo and display it after saving', async () => {
  const { infoPanel, buttons, file, uploads, reads } = await openRoad();
  assert.match(infoPanel.innerHTML, /title="上传照片"/);
  assert.deepEqual(reads, [['R001', 'road'], ['R001', 'road__test-space']]);
  await buttons.get('photoUploadInput:change')();
  assert.deepEqual(uploads, [[file, 'R001', 'road', 'Tester', 'road']]);
  assert.match(infoPanel.innerHTML, /src="\/road-photo\.jpg"/);
});

test('road upload respects login and formal survey review requirements', async () => {
  const guest = await openRoad({ user: '' });
  assert.match(guest.infoPanel.innerHTML, /登录后可上传照片/);
  assert.doesNotMatch(guest.infoPanel.innerHTML, /id="photoUploadInput"/);

  const pending = await openRoad({ spaceType: 'formal_shared' });
  assert.match(pending.infoPanel.innerHTML, /请先完成几何校核，再上传照片/);
  assert.doesNotMatch(pending.infoPanel.innerHTML, /id="photoUploadInput"/);

  const approved = await openRoad({ spaceType: 'formal_shared', approved: true });
  assert.match(approved.infoPanel.innerHTML, /id="photoUploadInput"/);
});

test('selected map objects render comment author time likes and replies', () => {
  assert.match(app, /ObjectCommentsModule\.list/);
  assert.match(app, /objectCommentForm/);
  assert.match(app, /data-object-comment-like/);
  assert.match(app, /data-object-comment-reply/);
  assert.match(app, /formatDateTime\(comment\.created_at\)/);
});
