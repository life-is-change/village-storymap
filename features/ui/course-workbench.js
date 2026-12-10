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
    { id: "figure-ground-compose", title: "图底生产", description: "划定范围，生成图底并保存到个人空间。", spaces: ["personal"] },
    { id: "survey-collect", title: "调研与校核", description: "核对现状要素，关联照片、访谈和问题依据。", spaces: ["personal", "shared"], actionLabel: "打开图层与空间工具" },
    { id: "building-model", title: "建筑建模", description: "在三维视图中选中建筑，再从对象面板生成或导入模型。", spaces: ["personal", "shared", "group"], actionLabel: "进入立体视图" },
    { id: "design-workspace", title: "场景设计", description: "布置设施，检查场地尺度与通行，并保存方案。", spaces: ["personal", "group"], actionLabel: "开始场景设计" },
    { id: "simulation-workspace", title: "情境模拟", description: "打开场景中的模拟工具，设置活动条件并比较方案。", spaces: ["personal", "group"], actionLabel: "打开情境模拟" }
  ].map((task, index) => ({ ...task, number: index + 1 }));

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

  function renderPracticeDashboard(space, activeTaskId, context, completedTaskIds) {
    const allowed = getPracticeTasks(space);
    const task = allowed.find((item) => item.id === activeTaskId);
    const original = DEFAULT_COURSE.tasks.find((item) => item.id === task?.id);
    const joining = activeTaskId === "join-group";
    const kind = getPracticeSpaceKind(space);
    return `<div class="course-task-drawer-shell practice-task-shell">
      <header class="course-task-drawer-header">
        <span class="course-eyebrow">当前空间</span>
        <h2 class="practice-current-space">${escapeHtml(space?.title || practiceSpaceNames[kind])}</h2>
      </header>
      <section class="course-task-drawer-body">
        ${task ? `<h3>${task.title}</h3><p class="practice-task-description">${task.description}</p>
            ${original ? renderTaskGuidance(original, context) : ""}` :
          joining ? `<h3>课程小组</h3>${renderTaskGuidance({ id: "join-group" }, context)}` :
          '<p class="practice-task-description">从左侧选择一项任务开始实践。</p>'}
      </section>
      <footer class="course-task-drawer-actions">
        ${task?.actionLabel ? `<button type="button" class="course-btn course-btn-primary" data-practice-action="${task.id}">${task.actionLabel}</button>` : ""}
        ${original && !completedTaskIds.includes(task.id) ? `<button type="button" class="course-btn course-btn-secondary" data-complete-task="${task.id}">记录任务完成</button>` : ""}
        ${kind === "shared" && !joining ? '<button type="button" class="course-btn course-btn-secondary" data-course-task-id="figure-ground-compose">去个人空间做图底生产</button>' : ""}
      </footer>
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
        container.innerHTML = deps.getSpace ? renderPracticeDashboard(space, activeTaskId, context, progress.completedTaskIds) : renderDashboard({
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
