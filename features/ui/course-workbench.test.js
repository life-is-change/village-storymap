const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { DEFAULT_COURSE } = require("../course/course-model.js");
const {
  createCourseWorkbench,
  renderDashboard,
  renderTaskNavigation,
  getTaskActionState
} = require("./course-workbench.js");

const student = { name: "张三", student_id: "2026001" };

test("3d facade generator remains an authenticated same-origin course workflow", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "..", "..", "app-3d.js"), "utf8");
  assert.match(source, /village-house-generator:facade-context/);
  assert.match(source, /courseId/);
  assert.match(source, /window\.location\.origin/);
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("task drawer renders only the active stage guidance without a standalone platform card", () => {
  const html = renderDashboard({
    course: DEFAULT_COURSE,
    user: student,
    context: { group: { id: "g1", name: "第1小组" }, progress: { completedTaskIds: [] } },
    nextTask: DEFAULT_COURSE.tasks[1],
    activeTaskId: "survey-collect"
  });

  assert.match(html, /调研采集与现状校核/);
  assert.match(html, /调研照片/);
  assert.doesNotMatch(html, /平台入口|进入原有 2D|进入原有 3D/);
  assert.doesNotMatch(html, /最近操作|个人记录/);
});

test("survey context focuses on outcomes, resources and recommended actions", () => {
  const html = renderDashboard({
    course: DEFAULT_COURSE,
    user: student,
    context: { group: null, progress: { completedTaskIds: [] } },
    nextTask: DEFAULT_COURSE.tasks[0],
    activeTaskId: "survey-collect"
  });

  assert.match(html, /阶段成果/);
  assert.match(html, /相关资料/);
  assert.match(html, /建议操作/);
  assert.doesNotMatch(html, /进入原有 2D|进入原有 3D|最近操作/);
});

test("join-group stage shows the join form inside the task drawer", () => {
  const html = renderDashboard({
    course: DEFAULT_COURSE,
    user: student,
    context: { group: null, progress: { completedTaskIds: [] } },
    nextTask: DEFAULT_COURSE.tasks[0],
    activeTaskId: "join-group"
  });

  assert.match(html, /data-group-join-form/);
  assert.match(html, /输入老师提供的组码/);
});

test("student without a group can inspect and complete later tasks without map entry buttons", () => {
  const task = DEFAULT_COURSE.tasks.find((item) => item.id === "diagnosis-list");
  const html = renderDashboard({
    course: DEFAULT_COURSE,
    user: student,
    context: { group: null, progress: { completedTaskIds: [] } },
    nextTask: DEFAULT_COURSE.tasks[0],
    activeTaskId: task.id
  });

  assert.match(html, new RegExp(task.title));
  assert.match(html, new RegExp(task.description));
  assert.match(html, /data-complete-task="diagnosis-list"/);
  assert.doesNotMatch(html, /data-workspace-view/);
  assert.doesNotMatch(html, /加入你的线下小组/);
  assert.doesNotMatch(html, /data-group-join-form/);
});

test("design task exposes 2D and 3D as views of one group workspace", () => {
  const state = getTaskActionState({
    task: DEFAULT_COURSE.tasks.find((task) => task.id === "design-workspace"),
    context: { group: { id: "g1", spaceId: "group-space-g1" } }
  });

  assert.equal(state.type, "workspace");
  assert.deepEqual(state.viewModes, ["2d", "3d"]);
  assert.equal(state.spaceId, "group-space-g1");
});

test("design task provides the module-two scene studio action", () => {
  const html = renderDashboard({
    course: DEFAULT_COURSE,
    user: student,
    context: { group: { id: "g1", spaceId: "group-space-g1" }, progress: { completedTaskIds: [] } },
    activeTaskId: "design-workspace"
  });

  assert.match(html, /data-scene-studio-open/);
  assert.match(html, />开始场景设计</);
});

test("course workbench delegates the scene studio launch", async () => {
  let clickHandler = null;
  const calls = [];
  const container = {
    innerHTML: "",
    addEventListener(type, handler) { if (type === "click") clickHandler = handler; },
    removeEventListener() {},
    querySelector() { return null; }
  };
  const context = { group: { id: "g1", spaceId: "s1" }, progress: { completedTaskIds: [] } };
  const workbench = createCourseWorkbench({
    course: DEFAULT_COURSE,
    container,
    service: { async loadContext() { return context; } },
    getUser: () => student,
    onOpenSceneStudio: (value) => calls.push(value)
  });
  await workbench.init();
  await workbench.showTask("design-workspace");
  await clickHandler({ target: { closest: (selector) => selector === "[data-scene-studio-open]" ? {} : null } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].task.id, "design-workspace");
  assert.equal(calls[0].context, context);
});

test("platform wires admin scene uploads to personal scope", () => {
  const app = fs.readFileSync(path.resolve(__dirname, "..", "..", "app.js"), "utf8");
  assert.match(app, /onOpenSceneStudio:\s*\(\)\s*=>\s*openSceneStudioWorkspace\(\)/);
  assert.match(app, /scope:\s*context\.scopeKind\s*===\s*"admin_sandbox"\s*\?\s*"personal"\s*:\s*"group"/);
  assert.match(app, /groupId:\s*context\.groupId/);
});

test("task navigation shows seven labeled steps with accessible stage names", () => {
  const html = renderTaskNavigation({
    course: DEFAULT_COURSE,
    completedTaskIds: ["join-group", "learning-ready"],
    activeTaskId: "survey-collect"
  });

  assert.match(html, /course-task-rail-item is-complete/);
  assert.match(html, /course-task-rail-item is-active/);
  assert.match(html, /aria-label="3\. 图底生产，待完成"/);
  assert.match(html, /aria-label="4\. 调研采集与现状校核，进行中"/);
  assert.match(html, /class="course-task-rail-label">场景设计</);
  assert.match(html, /aria-current="step"/);
  assert.doesNotMatch(html, /course-task-nav-copy/);
  assert.equal((html.match(/data-stage-kind="preparation"/g) || []).length, 2);
  assert.equal((html.match(/data-stage-kind="practice"/g) || []).length, 5);
});

test("workbench mounts geoprocessing only for the active figure-ground task", async () => {
  const panelMount = { kind: "geoprocessing-panel" };
  const container = {
    innerHTML: "",
    addEventListener() {},
    removeEventListener() {},
    querySelector(selector) {
      return selector === "[data-geoprocessing-panel-mount]" ? panelMount : null;
    }
  };
  const mounted = [];
  const workbench = createCourseWorkbench({
    course: DEFAULT_COURSE,
    container,
    service: {
      async loadContext() {
        return { group: null, progress: { completedTaskIds: [] } };
      }
    },
    getUser: () => student,
    mountGeoprocessing: (target) => mounted.push(target)
  });

  await workbench.init();
  assert.equal(mounted.at(-1), null);

  await workbench.showTask("figure-ground-compose");
  assert.equal(mounted.at(-1), panelMount);
});

test("geoprocessing workbench scripts request their verified cache-busting releases", () => {
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const version = "20260926-aoi-draft-order";

  for (const script of [
    "geoprocessing-client.js",
    "geoprocessing-context.js",
    "geoprocessing-aoi.js",
    "village-preview.js",
    "geoprocessing-result-layers.js",
    "geoprocessing-panel.js",
    "course-workbench.js"
  ]) {
    const expectedVersion = script === "course-workbench.js" ? "20261210-practice-skills-full" : script === "geoprocessing-context.js" ? "20261105-processing-repair" : script === "geoprocessing-panel.js" ? "20261105-processing-repair2" : version;
    assert.match(html, new RegExp(`${script.replace(".", "\\.")}\\?v=${expectedVersion}`));
  }
});

test("map application wires completed artifacts into a temporary preview layer", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  assert.match(app, /GeoprocessingResultLayersModule\.createResultLayerPreview/);
  assert.match(app, /onPreview:\s*async\s*\(artifacts\)/);
  assert.match(app, /createArtifactUrl\(artifact\.storage_path\)/);
  assert.match(app, /geoprocessingResultPreview\.syncVisibleLayers\(getSelectedLayersForCurrentSpace\(\)\)/);
  assert.match(app, /onImported:\s*applyImportedPersonalResults/);
  assert.match(app, /function applyImportedPersonalResults[\s\S]*?geoprocessingResultPreview\.clear\(\)/);
});

test("course entry ensures one personal figure-ground space without mirroring it to legacy planning spaces", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  assert.match(html, /features\/data\/personal-space-client\.js\?v=20260810-platform-fix/);
  assert.match(app, /PersonalSpaceClientModule\.createPersonalSpaceClient/);
  assert.match(app, /const personalSpace = await client\.ensure\(/);
  assert.match(app, /managedSpaceTypes = new Set\(\[/);
  assert.match(app, /"course_personal"/);
  assert.match(app, /!s\.teachingProjectId/);
});

test("workspace initialization waits for auth and reloads account-scoped state after identity changes", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  assert.match(app, /await window\.VillageAuth\?\.ready/);
  assert.match(app, /buildAccountStorageKey/);
  assert.match(app, /reloadWorkspaceForAuthenticatedAccount/);
  assert.match(app, /resultClient\.listSelections\(resultSpace\.id\)/);
});

test("remote space sync treats an empty server result as authoritative and preserves personal workspaces", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  assert.match(app, /if\s*\(!Array\.isArray\(data\)\)\s*return null;[\s\S]*?return data\.map/);
  assert.match(app, /mergeWorkspaceSpaces\(/);
  assert.match(app, /saveSpacesToStorage\(\{\s*syncRemote:\s*false\s*\}\)/);
  assert.match(html, /course-workspace-adapter\.js\?v=[^"\s]+/);
  assert.match(html, /surface-intent-controller\.js\?v=20260921-home-intent-lock/);
  assert.match(html, /platform-entry-controller\.js\?v=[^"\s]+/);
  assert.match(html, /app\.js\?v=[^"\s]+/);
});

test("personal space reliability scripts share a cache-busting release version", () => {
  const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
  const version = "20260810-platform-fix";
  assert.match(html, /space-panel-events\.js\?v=20261203-settings/);

  for (const script of [
    "personal-space-client.js",
    "personal-layer-versions.js",
    "overlay-renderer.js"
  ]) {
    const expectedVersion = script === "overlay-renderer.js" ? "20261030-main-game1" : version;
    assert.match(html, new RegExp(`${script.replace(".", "\\.")}\\?v=${expectedVersion}`));
  }

  assert.match(html, /course-workspace-adapter\.js\?v=[^"\s]+/);
  assert.match(html, /app\.js\?v=[^"\s]+/);
});

test("personal spaces render only current imported versions instead of teacher static vectors", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  const overlay = fs.readFileSync(path.join(__dirname, "../map-editing/overlay-renderer.js"), "utf8");
  assert.match(app, /async function listCurrentPersonalLayerFeatures/);
  assert.match(overlay, /deps\.isCurrentSpacePersonal\(\)/);
  assert.match(overlay, /deps\.listCurrentPersonalLayerFeatures\(currentSpaceId, layerKey\)/);
  assert.match(overlay, /buildRawFeatureFromPersonalRow/);
  assert.match(app, /space\?\.spaceType === "course_personal"[\s\S]+\["figureGround", "building", "road", "water", "contours"\]/);
});

test("manual edits in a personal space stay in the active personal layer version", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  assert.match(app, /resolveCurrentPersonalVersionId/);
  assert.match(app, /personalSpaceClient\.upsertFeature/);
  assert.match(app, /personalSpaceClient\.softDeleteFeature/);
});

test("personal contours expose delete-only editing and an opt-in value label toggle", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  const panel = fs.readFileSync(path.join(__dirname, "space-panel.js"), "utf8");
  const events = fs.readFileSync(path.join(__dirname, "space-panel-events.js"), "utf8");
  const editor = fs.readFileSync(path.join(__dirname, "../map-editing/geometry-editor.js"), "utf8");
  const style = fs.readFileSync(path.join(__dirname, "map-style.js"), "utf8");
  assert.match(app, /EDITABLE_GEOMETRY_LAYERS\s*=\s*\["building",\s*"road",\s*"water",\s*"contours"\]/);
  assert.match(panel, /data-contour-label-toggle/);
  assert.match(panel, />数值</);
  assert.match(events, /contourLabelsVisible/);
  assert.match(editor, /btnTargetContours/);
  assert.match(editor, /isContourMode/);
  assert.match(style, /getContourLabelsVisible\(\)/);
});

test("object selection renders feedback before optional remote details finish", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "..", "app.js"), "utf8");
  const previewRenderer = app.match(/function renderObjectInfoLoadingState\([\s\S]*?\n\}/)?.[0] || "";
  const objectInfoLoader = app.match(/async function showObjectInfo\([\s\S]*?\n\}/)?.[0] || "";

  assert.match(previewRenderer, /buildEditableDetailHtml\([^,]+,\s*layerKey,\s*false\)/);
  assert.match(previewRenderer, /照片与讨论正在加载/);
  assert.match(objectInfoLoader, /renderObjectInfoLoadingState\(layerKey,\s*sourceCode,\s*config,\s*baseRow\)/);
  assert.match(objectInfoLoader, /Promise\.allSettled\(\[\s*surveyReviewPromise,\s*editPromise,\s*photosPromise,\s*commentsPromise,\s*interviewsPromise\s*\]\)/);
});

test("map object selection avoids the built-in single-click recognition delay", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "..", "app.js"), "utf8");
  const mapBinding = app.match(/getMapHoverHandlerModule\(\)\.bindPlanMapHover[\s\S]*?planMap\.on\("moveend"/)?.[0] || "";

  assert.match(mapBinding, /planMap\.on\("click"/);
  assert.doesNotMatch(mapBinding, /planMap\.on\("singleclick"/);
});

test("personal overlay keeps object identity in the right-panel base row", () => {
  const overlay = fs.readFileSync(path.join(__dirname, "..", "map-editing", "overlay-renderer.js"), "utf8");
  assert.match(overlay, /object_code:\s*row\.object_code/);
  assert.match(overlay, /object_name:\s*row\.object_name/);
});

test("personal map refresh invalidates only the active personal layer cache", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../app.js"), "utf8");
  const refreshHandler = app.match(/const refreshBtn = document\.getElementById\("btnRefreshCommunityTask"\);([\s\S]*?)\n  const btn3d/)?.[1] || "";
  assert.match(refreshHandler, /isPersonalLayerVersionSpace\(currentSpace\)/);
  assert.match(refreshHandler, /personalSpaceClient\.refreshCurrentLayers\(currentSpace\.id\)/);
  const personalBranch = refreshHandler.match(/isPersonalLayerVersionSpace\(currentSpace\)([\s\S]*?)return;/)?.[1] || "";
  assert.doesNotMatch(personalBranch, /syncSpacesFromSupabase/);
  assert.doesNotMatch(personalBranch, /refreshCommunityTasksOnMap/);
});
