const test = require("node:test");
const assert = require("node:assert/strict");
const { createCourseWorkbench, getPracticeTasks, renderTaskNavigation } = require("./course-workbench.js");

test("practice tools follow the active space and retain their Skill numbers", () => {
  const personal = ["figure-ground-compose", "survey-collect", "building-model", "design-workspace", "simulation-workspace"];
  const shared = ["survey-collect", "building-model"];
  const group = ["building-model", "design-workspace", "simulation-workspace"];
  for (const type of ["practice_personal", "formal_personal", "course_personal"]) {
    assert.deepEqual(getPracticeTasks({ spaceType: type }).map(task => task.id), personal);
  }
  for (const type of ["practice_shared", "formal_shared"]) {
    assert.deepEqual(getPracticeTasks({ spaceType: type }).map(task => task.id), shared);
  }
  assert.deepEqual(getPracticeTasks({ spaceType: "group_plan" }).map(task => task.id), group);
  const html = renderTaskNavigation({ space: { spaceType: "formal_shared" } });
  assert.match(html, /aria-label="3\. 建筑建模/);
  assert.match(html, /实践任务总览/);
  assert.doesNotMatch(html, /学习准备|现状诊断|成果提交|场景设计|情境模拟/);
});

test("guide opens figure-ground tools only after entering the personal space", async () => {
  let space = { id: "shared", spaceType: "formal_shared", title: "班级共享现状" };
  const mount = {};
  const mounted = [];
  const overview = {
    open: false,
    list: { innerHTML: "" },
    addEventListener(type, handler) { this[type] = handler; },
    querySelector() { return this.list; },
    showModal() { this.open = true; },
    close() { this.open = false; }
  };
  const navContainer = {
    addEventListener(type, handler) { this[type] = handler; }
  };
  const container = {
    innerHTML: "",
    addEventListener() {},
    querySelector() { return mount; }
  };
  const workbench = createCourseWorkbench({
    container,
    navContainer,
    overviewDialog: overview,
    getSpace: () => space,
    service: { loadContext: async () => ({ progress: { completedTaskIds: [] } }) },
    onNavigatePracticeSpace: async (kinds) => {
      assert.deepEqual(kinds, ["personal"]);
      space = { id: "personal", spaceType: "formal_personal", title: "个人空间" };
      workbench.syncSpace();
      return true;
    },
    onPrepareFigureGround: async () => assert.equal(space.id, "personal"),
    mountGeoprocessing: (target) => mounted.push(target)
  });
  await workbench.init();
  assert.doesNotMatch(container.innerHTML, /practice-guide-list|情境模拟/);
  assert.equal(mounted.at(-1), null);
  await navContainer.click({ target: { closest: (selector) => selector === "[data-practice-overview]" ? {} : null } });
  assert.equal(overview.open, true);
  assert.equal((overview.list.innerHTML.match(/data-course-task-id=/g) || []).length, 5);
  await overview.click({ target: {
    closest: (selector) => selector === "[data-course-task-id]" ? { dataset: { courseTaskId: "figure-ground-compose" } } : null
  } });
  assert.equal(overview.open, false);
  assert.equal(mounted.at(-1), mount);
  assert.match(container.innerHTML, /当前空间[\s\S]*个人空间/);
  space = { id: "shared", spaceType: "formal_shared" };
  workbench.syncSpace();
  assert.equal(workbench.getActiveTaskId(), "");
  assert.equal(mounted.at(-1), null);
});

test("each practice task explains its workspace procedure and includes the full skill", async () => {
  let space;
  const container = { innerHTML: "", addEventListener() {}, querySelector() {} };
  const workbench = createCourseWorkbench({
    container,
    getSpace: () => space,
    service: { loadContext: async () => ({ progress: { completedTaskIds: [] } }) }
  });
  const cases = {
    formal_personal: {
      "figure-ground-compose": /提交个人图底任务/,
      "survey-collect": /个人校核/,
      "building-model": /试做/,
      "design-workspace": /个人方案/,
      "simulation-workspace": /个人方案/
    },
    formal_shared: {
      "survey-collect": /确认几何无误/,
      "building-model": /还原村庄现状/
    },
    group_plan: {
      "building-model": /新建 \/ 改建农房/,
      "design-workspace": /小组方案/,
      "simulation-workspace": /小组方案/
    }
  };
  const skillTitles = {
    "figure-ground-compose": "Skill-1 空间数据获取与规划图底构建",
    "survey-collect": "Skill-2 空间要素校核与调查信息关联",
    "building-model": "Skill-3 建筑三维模型生成与空间表达",
    "design-workspace": "Skill-4 公共空间设施配置与场景构建",
    "simulation-workspace": "Skill-5 村庄活动情景模拟与方案比较"
  };
  await workbench.init();
  for (const [spaceType, examples] of Object.entries(cases)) {
    space = { id: spaceType, spaceType };
    workbench.syncSpace();
    assert.doesNotMatch(container.innerHTML, /去个人空间做图底生产|记录任务完成/);
    for (const { id, actionLabel } of getPracticeTasks(space)) {
      await workbench.showTask(id);
      const html = container.innerHTML;
      assert.match(html, /操作步骤[\s\S]*<ol>[\s\S]*<li>/, id);
      assert.match(html, /阶段成果/, id);
      assert.ok(html.includes(`<summary>${skillTitles[id]}</summary>`), id);
      assert.match(html, /<details[\s\S]*?<p>[^<]+<\/p>\s*<p>[^<]*例如[^<]+<\/p>\s*<\/details>/, id);
      assert.match(html, examples[id], id);
      assert.doesNotMatch(html, /用 AI 自建工具|data-complete-task|去个人空间做图底生产/, id);
      if (actionLabel) assert.ok(html.includes(`data-practice-action="${id}"`), id);
      assert.equal(html.includes("data-geoprocessing-panel-mount"), id === "figure-ground-compose");
    }
  }
});
