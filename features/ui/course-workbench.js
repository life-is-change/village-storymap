(function (root, factory) {
  const model =
    root?.CourseModelModule ||
    (typeof require === "function" ? require("../course/course-model.js") : null);
  const api = factory(model, root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CourseWorkbenchModule = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (model, root) {
  const DEFAULT_COURSE = model?.DEFAULT_COURSE;
  const getNextTask = model?.getNextTask;

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getStageProgress(course, completedTaskIds) {
    const completed = new Set(completedTaskIds || []);
    return (course?.stages || []).map((stage, index) => {
      const taskIds = stage.taskIds || [];
      return {
        ...stage,
        index,
        complete: taskIds.length > 0 && taskIds.every((taskId) => completed.has(taskId))
      };
    });
  }

  const stageLabels = {
    group_join: "加入小组",
    learning: "学习准备",
    figure_ground: "图底生产",
    survey: "调研校核",
    diagnosis: "现状诊断",
    design: "场景设计",
    submission: "成果提交"
  };

  const practiceTasks = [
    { id: "figure-ground-compose", title: "图底生产", spaces: ["personal"] },
    { id: "survey-collect", title: "调研与校核", spaces: ["personal", "shared"], actionLabel: "打开图层与空间工具" },
    { id: "building-model", title: "建筑建模", spaces: ["personal", "shared", "group"], actionLabel: "进入立体视图" },
    { id: "design-workspace", title: "场景设计", spaces: ["personal", "group"], actionLabel: "开始场景设计" },
    { id: "simulation-workspace", title: "情境模拟", spaces: ["personal", "group"], actionLabel: "打开情境模拟" }
  ].map((task, index) => ({ ...task, number: index + 1 }));

  const practiceGuidance = {
    "figure-ground-compose": {
      personal: {
        steps: [
          "按规划需求确定范围，在二维地图逐点绘制边界，双击结束。",
          "根据用途勾选建筑轮廓、道路与水系或等高线，调整参数并提交个人图底任务。",
          "在地图中预览，检查漏识别、边界错位和图层叠合，再应用到个人空间。"
        ],
        outcome: "覆盖研究范围的个人规划图底，以及所选图层的成果文件。",
        design: "先按覆盖范围、分辨率、时效和完整性比较影像、OSM 与高程数据。写明输入坐标、处理步骤与输出格式，请 AI 编写小范围处理脚本。叠加原图检查遗漏和错位，再调整参数。"
      }
    },
    "survey-collect": {
      personal: {
        steps: [
          "在平面视图选取建筑或道路，用卫星影像和踏勘资料核对位置、形状及属性。",
          "从「图层与空间工具」增删、移动或调整几何，点「保存编辑」。",
          "在右侧对象面板补充属性、照片或访谈。需要标出问题时，从「标记问题」填写类型和说明，再在地图选点。"
        ],
        outcome: "个人校核后的图层，以及与对象或坐标对应的调研资料。",
        design: "明确要素编号、属性字段和照片或访谈的关联规则，用匿名样例请 AI 编写检查工具。验证缺项、重号和错误关联能被识别，再修正规则。"
      },
      shared: {
        steps: [
          "在平面视图选取分工负责的现状要素，对照踏勘资料核对几何和属性。",
          "几何正确时点「确认几何无误」，需要修改时用「编辑几何」，完成后点「保存编辑」。",
          "校核后在右侧补充属性、上传照片或录入访谈。独立问题用「标记问题」填写说明并定位。"
        ],
        outcome: "全班共用的已校核现状要素、对象关联的调查资料和定位的问题记录。",
        design: "列出小组间统一的编号、属性和校核规则，请 AI 编写只读检查工具。用匿名样例核对重复对象、缺少证据和资料挂错的问题，再人工复核。"
      }
    },
    "building-model": {
      personal: {
        steps: [
          "切换到立体视图，选中一个建筑，在右侧试做「从照片生成模型」或上传 GLB。",
          "生成后可预览并点「替换原建筑」，上传的模型点「应用模型」。",
          "回到立体视图检查大小、朝向和落地位置，按需调整。"
        ],
        outcome: "一栋在个人空间完成定位和尺度检查的练习模型。",
        design: "明确立面图、平面尺寸和 GLB 输出要求，请 AI 辅助制作参数化样例。导入个人空间检查单位、朝向和落地，再修正。"
      },
      shared: {
        steps: [
          "切换到立体视图，选中已核对的现状建筑。找到对应的实拍立面及尺寸依据。",
          "从右侧进入「从照片生成模型」，用途选「还原村庄现状」并使用实拍照片。也可上传已有的现状 GLB。",
          "对照实拍核对层数、屋顶和立面，应用模型后检查占地、朝向及落地位置。"
        ],
        outcome: "绑定到全班共享现状建筑的模型，可用实拍照片与测量依据复核。",
        design: "把实拍、轮廓和确认的尺寸写入建模要求，请 AI 生成可调的建模脚本。先在个人空间试验，逐项比对外形和尺度，再应用到共享现状。"
      },
      group: {
        steps: [
          "先确定新建或改建的用途和体量。如需新增建筑，在平面空间工具中画出轮廓并保存。",
          "切到立体视图并选中目标建筑。用构件生成时，选「新建 / 改建农房」并上传设计正立面，或直接上传设计 GLB。",
          "将模型应用到小组方案，检查建筑与道路、邻房及场地的关系，再调整位置和尺度。"
        ],
        outcome: "应用到小组方案的新建或改建模型，可与周边环境一起审查。",
        design: "给出目标用途、占地、层数和风貌约束，请 AI 生成可调模型脚本或设计立面。做出备选模型，在同一场地比较体量和邻里关系。"
      }
    },
    "design-workspace": {
      personal: {
        steps: [
          "进入场景设计，选一处要改造的场地，画出范围和需要补充的连接道路。",
          "从组件库选用或上传 GLB，布置设施并调整位置、方向和尺度。",
          "在平面和立体中检查空间尺度与通行，在「方案版本」中保存一个版本。"
        ],
        outcome: "一份可继续调整的个人方案，包含场地范围、道路和设施布置。",
        design: "选一个明确需求，例如给广场增加停留空间。列出边界和通行净宽等约束，请 AI 生成布置原型，再用场地尺寸检验并迭代。"
      },
      group: {
        steps: [
          "根据调研和小组分工确定改造目标，在小组方案中划定场地、规划连接道路。",
          "布置设施和组件，检查与现有建筑、路网和其他同学设计的衔接。",
          "共同检查平面和立体效果，在「方案版本」中保存关键版本用于比较。"
        ],
        outcome: "一份整合场地、道路和设施的小组方案，以及可回看的关键版本。",
        design: "共同约定组件尺寸、通行要求和布置规则，请 AI 生成布置或检查原型。用典型场地测试越界、重叠和通行，记录修正后采用的规则。"
      }
    },
    "simulation-workspace": {
      personal: {
        steps: [
          "打开情境模拟，选择个人方案中的模拟范围、道路和村口，给场地或建筑设定设施功能。",
          "设定人口、客源与周期，检查入口和路网是否连通，再运行模拟。",
          "在「结果」查看到访、步行时间和活动完成情况，调整一项条件或方案后复跑。"
        ],
        outcome: "个人方案的模拟参数、两次可比较的运行结果和改进理由。",
        design: "选一个可检验的问题，写清人群、目的地、选择规则和比较指标，请 AI 做最小模拟原型。用小路网手算核对，再做单变量对比。"
      },
      group: {
        steps: [
          "从小组方案打开情境模拟，统一范围、路网、村口和设施功能，检查入口能否到达。",
          "约定人口、客源、周期等比较条件，运行基准方案与修改方案。",
          "在「结果」比较到访、步行时间和活动完成情况，解释差异并据此修订设计。"
        ],
        outcome: "小组方案的模拟对比记录，说明假设、结果差异和方案修改依据。",
        design: "商定需要补充的行为规则或评价指标，请 AI 用相同输入做可复跑的原型。先在小场景核对边界情况，再比较不同设计，注明模拟假设。"
      }
    }
  };

  function getPracticeSpaceKind(space) {
    switch (space?.spaceType) {
      case "course_personal":
      case "practice_personal":
      case "formal_personal": return "personal";
      case "course_group":
      case "group_plan": return "group";
      default: return "shared";
    }
  }

  function getPracticeTasks(space) {
    return practiceTasks.filter((task) => task.spaces.includes(getPracticeSpaceKind(space)));
  }

  function renderTaskNavigation({ course = DEFAULT_COURSE, completedTaskIds = [], activeTaskId = "", space }) {
    if (space !== undefined) {
      const buttons = getPracticeTasks(space).map((task) => {
        const active = task.id === activeTaskId;
        const complete = completedTaskIds.includes(task.id);
        return `<button type="button" class="course-task-rail-item${active ? " is-active" : ""}${complete ? " is-complete" : ""}"
          data-course-task-id="${task.id}" aria-label="${task.number}. ${task.title}" ${active ? 'aria-current="step"' : ""}>
          <span class="course-task-rail-number" aria-hidden="true">${task.number}</span>
          <span class="course-task-rail-label">${task.title}</span>
          ${complete ? '<span class="course-task-rail-complete" aria-hidden="true">✓</span>' : ""}
        </button>`;
      }).join("");
      return `<button type="button" class="course-task-rail-item practice-overview-trigger" data-practice-overview
        aria-label="实践任务总览" aria-haspopup="dialog" aria-controls="practiceOverviewDialog">
        <span class="course-task-rail-label">任务总览</span></button>${buttons}`;
    }
    const activeTask = (course.tasks || []).find((task) => task.id === activeTaskId);
    return getStageProgress(course, completedTaskIds)
      .map((stage) => {
        const stageTaskId = stage.taskIds?.[0] || "";
        const isActive = activeTask?.stageKey === stage.key;
        const stateClass = (isActive ? " is-active" : "") + (stage.complete ? " is-complete" : "");
        const stateText = stage.complete ? "已完成" : isActive ? "进行中" : "待完成";
        return `
          <button
            type="button"
            class="course-task-rail-item${stateClass}"
            data-course-task-id="${escapeHtml(stageTaskId)}"
            data-stage-kind="${escapeHtml(stage.kind || "practice")}"
            aria-label="${stage.index + 1}. ${escapeHtml(stage.title)}，${stateText}"
            ${isActive ? 'aria-current="step"' : ""}
            title="${stage.index + 1}. ${escapeHtml(stage.title)}"
          >
            <span class="course-task-rail-number" aria-hidden="true">${stage.index + 1}</span>
            <span class="course-task-rail-label">${escapeHtml(stageLabels[stage.key] || stage.title)}</span>
            ${stage.complete ? '<span class="course-task-rail-complete" aria-hidden="true">✓</span>' : ""}
          </button>
        `;
      })
      .join("");
  }

  function getTaskActionState({ task, context }) {
    if (task?.id === "join-group") return { type: "join_group" };
    if (task?.id === "figure-ground-compose") return { type: "geoprocessing", viewModes: ["2d"] };
    if (task?.id === "design-workspace") {
      return {
        type: "workspace",
        viewModes: ["2d", "3d"],
        spaceId: context?.group?.spaceId || ""
      };
    }
    if (["survey-collect", "diagnosis-list"].includes(task?.id)) {
      return { type: "map_task", viewModes: ["2d"], spaceId: context?.group?.spaceId || "" };
    }
    return { type: "complete_task" };
  }

  function renderTaskActions(task, context, completedTaskIds) {
    const completed = new Set(completedTaskIds || []);
    const isComplete = completed.has(task.id);
    if (task.id === "join-group") return "";
    const sceneStudioAction = task.id === "design-workspace"
      ? '<button type="button" class="course-btn course-btn-primary" data-scene-studio-open>开始场景设计</button>'
      : "";
    return `
      ${sceneStudioAction}
      <button type="button" class="course-btn ${sceneStudioAction ? "course-btn-secondary" : "course-btn-primary"}" data-complete-task="${escapeHtml(task.id)}">
        ${isComplete ? "本阶段已完成" : "记录本阶段完成"}
      </button>
    `;
  }

  function renderTaskGuidance(task, context) {
    if (task.id === "join-group") {
      if (context?.group) {
        return `
          <div class="course-group-status">
            <span>当前小组</span>
            <strong>${escapeHtml(context.group.name || "课程小组")}</strong>
            <small>组码：${escapeHtml(context.group.joinCode || "已加入")}</small>
          </div>
        `;
      }
      return `
        <form class="course-group-join" data-group-join-form>
          <label for="courseGroupCode">输入老师提供的组码</label>
          <input id="courseGroupCode" name="groupCode" maxlength="12" autocomplete="off" placeholder="例如 ABC123" required />
          <button type="submit" class="course-btn course-btn-primary">加入小组</button>
        </form>
      `;
    }

    if (task.id === "figure-ground-compose") {
      return `<div class="course-geoprocessing-slot" data-geoprocessing-panel-mount></div>`;
    }

    const contextSections = [
      { key: "outcomes", title: "阶段成果" },
      { key: "resources", title: "相关资料" },
      { key: "actions", title: "建议操作" }
    ];
    return `
      <div class="course-context-sections">
        ${contextSections.map((section) => `
          <section class="course-context-section" data-context-section="${section.key}">
            <h3>${section.title}</h3>
            <ul>
              ${(task.context?.[section.key] || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
            </ul>
          </section>
        `).join("")}
      </div>
    `;
  }

  function renderDashboard({ course = DEFAULT_COURSE, user = {}, context = {}, nextTask = null, activeTaskId = "" }) {
    const progress = context.progress || { completedTaskIds: [] };
    const completedCount = progress.completedTaskIds?.length || 0;
    const totalCount = course.tasks?.length || 0;
    const percentage = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;
    const activeTask =
      (course.tasks || []).find((task) => task.id === activeTaskId) || nextTask || course.tasks?.[0] || null;
    const group = context.group;
    const actorName = String(user.name || "未登录").trim();
    const activeStageIndex = Math.max(
      0,
      (course.stages || []).findIndex((stage) => stage.key === activeTask?.stageKey)
    );

    return `
      <div class="course-task-drawer-shell">
        <header class="course-task-drawer-header">
          <span class="course-eyebrow">${escapeHtml(course.title)}</span>
          <div class="course-task-drawer-title">
            <span>${activeStageIndex + 1}</span>
            <h2>${escapeHtml(activeTask?.title || "课程任务")}</h2>
          </div>
          <p>${escapeHtml(activeTask?.description || "从左侧选择一个课程阶段。")}</p>
        </header>

        <div class="course-task-progress" aria-label="课程进度 ${percentage}%">
          <div>
            <span>${escapeHtml(actorName)} · ${group ? escapeHtml(group.name) : "未加入小组"}</span>
            <strong>${completedCount}/${totalCount}</strong>
          </div>
          <span><i style="width:${percentage}%"></i></span>
        </div>

        <section class="course-task-drawer-body">
          ${activeTask ? renderTaskGuidance(activeTask, context) : ""}
        </section>

        <footer class="course-task-drawer-actions">
          ${activeTask ? renderTaskActions(activeTask, context, progress.completedTaskIds) : ""}
        </footer>
      </div>
    `;
  }

  const practiceSpaceNames = { personal: "个人空间", shared: "班级共享现状", group: "小组空间" };

  function renderPracticeGuide() {
    return practiceTasks.map((item) => `<button type="button" class="practice-guide-task" data-course-task-id="${item.id}">
      <span class="practice-guide-number" aria-hidden="true">${item.number}</span>
      <span class="practice-guide-copy"><strong>${item.title}</strong><small>${item.spaces.map((key) => practiceSpaceNames[key]).join(" · ")}</small></span>
      <span class="practice-guide-arrow" aria-hidden="true">›</span>
    </button>`).join("");
  }

  function renderPracticeTask(task, kind) {
    const { steps, outcome, design } = practiceGuidance[task.id][kind];
    return `<h3>${task.title}</h3>
      <div class="course-context-sections">
        <section class="course-context-section">
          <h4>操作步骤</h4>
          <ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
        </section>
        <section class="course-context-section">
          <h4>阶段成果</h4>
          <p>${escapeHtml(outcome)}</p>
        </section>
        <details class="course-context-section">
          <summary>用 AI 自建工具</summary>
          <p>${escapeHtml(design)}</p>
        </details>
      </div>
      ${task.id === "figure-ground-compose" ? renderTaskGuidance(task) : ""}`;
  }

  function renderPracticeDashboard(space, activeTaskId, context) {
    const allowed = getPracticeTasks(space);
    const task = allowed.find((item) => item.id === activeTaskId);
    const joining = activeTaskId === "join-group";
    const kind = getPracticeSpaceKind(space);
    return `<div class="course-task-drawer-shell practice-task-shell">
      <header class="course-task-drawer-header">
        <span class="course-eyebrow">当前空间</span>
        <h2 class="practice-current-space">${escapeHtml(space?.title || practiceSpaceNames[kind])}</h2>
      </header>
      <section class="course-task-drawer-body">
        ${task ? renderPracticeTask(task, kind) :
          joining ? `<h3>课程小组</h3>${renderTaskGuidance({ id: "join-group" }, context)}` :
          '<p class="practice-task-description">从左侧选择一项任务开始实践。</p>'}
      </section>
      ${task?.actionLabel ? `<footer class="course-task-drawer-actions">
        <button type="button" class="course-btn course-btn-primary" data-practice-action="${task.id}">${task.actionLabel}</button>
      </footer>` : ""}
    </div>`;
  }

  function createCourseWorkbench(deps = {}) {
    const course = deps.course || DEFAULT_COURSE;
    const container = deps.container;
    const navContainer = deps.navContainer;
    const overviewDialog = deps.overviewDialog || root.document?.getElementById("practiceOverviewDialog");
    const service = deps.service;
    const logger = deps.logger;
    let context = null;
    let activeTaskId = "";
    let bound = false;
    let refreshRun = null;
    let renderedSpaceId;

    function notifyTaskChanged() {
      const task = (course.tasks || []).find((item) => item.id === activeTaskId)
        || practiceTasks.find((item) => item.id === activeTaskId) || null;
      const stage = (course.stages || []).find((item) => item.key === task?.stageKey) || null;
      deps.onTaskChanged?.({ task, stage });
    }

    function getUser() {
      return deps.getUser?.() || {};
    }

    async function logAction(action, target, metadata) {
      if (!logger) return;
      await logger.record(action, target, metadata);
      logger.flush().catch(() => {});
    }

    function render() {
      const user = getUser();
      const progress = context?.progress || { completedTaskIds: [] };
      const nextTask = getNextTask(course, progress);
      const space = deps.getSpace?.() || null;
      renderedSpaceId = space?.id;
      if (deps.getSpace) {
        if (activeTaskId !== "join-group" && !getPracticeTasks(space).some((item) => item.id === activeTaskId)) {
          activeTaskId = "";
        }
      } else if (!activeTaskId) {
        activeTaskId = nextTask?.id || course.tasks?.[0]?.id || "";
      }
      if (navContainer) {
        navContainer.innerHTML = renderTaskNavigation({
          course,
          completedTaskIds: progress.completedTaskIds,
          activeTaskId,
          space: deps.getSpace ? space : undefined
        });
      }
      if (container) {
        container.innerHTML = deps.getSpace ? renderPracticeDashboard(space, activeTaskId, context) : renderDashboard({
          course,
          user,
          context: context || { group: null, progress },
          nextTask,
          activeTaskId
        });
        deps.mountGeoprocessing?.(
          activeTaskId === "figure-ground-compose"
            ? container.querySelector("[data-geoprocessing-panel-mount]")
            : null
        );
      }
      notifyTaskChanged();
    }

    function refresh() {
      const user = getUser();
      const key = JSON.stringify(user);
      if (refreshRun?.key === key) return refreshRun.promise;
      const run = { key, promise: null };
      run.promise = Promise.resolve().then(() => service.loadContext(user)).then((loaded) => {
        if (refreshRun === run) {
          context = loaded;
          render();
        }
        return loaded;
      }).finally(() => { if (refreshRun === run) refreshRun = null; });
      refreshRun = run;
      return run.promise;
    }

    async function showDashboard() {
      await refresh();
      deps.onShow?.();
      return context;
    }

    async function showTask(taskId) {
      const id = String(taskId || "");
      if (deps.getSpace) {
        const task = practiceTasks.find((item) => item.id === id);
        if (task && !getPracticeTasks(deps.getSpace()).includes(task)) {
          if (!await deps.onNavigatePracticeSpace?.(task.spaces)) return;
          if (!getPracticeTasks(deps.getSpace()).includes(task)) return;
        }
        if (id === "figure-ground-compose") await deps.onPrepareFigureGround?.();
      }
      activeTaskId = id;
      render();
      await logAction("task_opened", { type: "task", id: activeTaskId }, {});
    }

    async function handleSubmit(event) {
      const form = event.target.closest?.("[data-group-join-form]");
      if (!form) return;
      event.preventDefault();
      const formData = new FormData(form);
      const groupCode = String(formData.get("groupCode") || "");
      try {
        context = await service.joinGroup(groupCode, getUser());
        await service.setTaskComplete("join-group", true, getUser());
        await logAction("group_joined", { type: "group", id: context.group?.id || "" }, {
          groupName: context.group?.name || ""
        });
        activeTaskId = deps.getSpace ? "" : "learning-ready";
        await refresh();
        await deps.onGroupJoined?.();
        deps.showToast?.(`已加入${context.group?.name || "小组"}`, "success");
      } catch (error) {
        deps.showToast?.(error?.message || "加入小组失败", "error");
      }
    }

    async function handleClick(event) {
      const overviewButton = event.target.closest?.("[data-practice-overview]");
      if (overviewButton) {
        if (overviewDialog && !overviewDialog.open) {
          overviewDialog.querySelector(".practice-guide-list").innerHTML = renderPracticeGuide();
          overviewDialog.showModal();
        }
        return;
      }
      const practiceButton = event.target.closest?.("[data-practice-action]");
      if (practiceButton) {
        const task = getPracticeTasks(deps.getSpace?.()).find((item) => item.id === practiceButton.dataset.practiceAction);
        if (task) await deps.onPracticeAction?.(task.id);
        return;
      }
      const sceneStudioButton = event.target.closest?.("[data-scene-studio-open]");
      if (sceneStudioButton) {
        const task = (course.tasks || []).find((item) => item.id === activeTaskId) || null;
        await deps.onOpenSceneStudio?.({ task, context });
        return;
      }
      const taskButton = event.target.closest?.("[data-course-task-id]");
      if (taskButton) {
        if (overviewDialog?.open) overviewDialog.close();
        deps.onTaskSelected?.();
        await showTask(taskButton.dataset.courseTaskId);
        return;
      }
      const completeButton = event.target.closest?.("[data-complete-task]");
      if (completeButton) {
        const taskId = completeButton.dataset.completeTask;
        await service.setTaskComplete(taskId, true, getUser());
        await logAction("task_completed", { type: "task", id: taskId }, {});
        const updated = await refresh();
        if (!deps.getSpace) {
          activeTaskId = getNextTask(course, updated.progress)?.id || taskId;
          render();
        }
        deps.showToast?.("任务进度已更新", "success");
        return;
      }
    }

    function init() {
      if (!bound) {
        container?.addEventListener("submit", handleSubmit);
        container?.addEventListener("click", handleClick);
        navContainer?.addEventListener("click", handleClick);
        overviewDialog?.addEventListener("click", handleClick);
        bound = true;
      }
      return refresh();
    }

    function destroy() {
      if (!bound) return;
      container?.removeEventListener("submit", handleSubmit);
      container?.removeEventListener("click", handleClick);
      navContainer?.removeEventListener("click", handleClick);
      overviewDialog?.removeEventListener("click", handleClick);
      if (overviewDialog?.open) overviewDialog.close();
      bound = false;
    }

    return {
      init,
      refresh,
      showDashboard,
      showTask,
      syncSpace: () => {
        if (deps.getSpace && renderedSpaceId !== deps.getSpace()?.id) render();
      },
      destroy,
      getContext: () => context,
      getActiveTaskId: () => activeTaskId
    };
  }

  return {
    escapeHtml,
    getTaskActionState,
    getPracticeTasks,
    getPracticeSpaceKind,
    renderTaskNavigation,
    renderDashboard,
    createCourseWorkbench
  };
});
