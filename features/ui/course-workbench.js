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

  function renderTaskNavigation({ course = DEFAULT_COURSE, completedTaskIds = [], activeTaskId = "" }) {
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

  function createCourseWorkbench(deps = {}) {
    const course = deps.course || DEFAULT_COURSE;
    const container = deps.container;
    const navContainer = deps.navContainer;
    const service = deps.service;
    const logger = deps.logger;
    let context = null;
    let activeTaskId = "";
    let bound = false;
    let refreshRun = null;

    function notifyTaskChanged() {
      const task = (course.tasks || []).find((item) => item.id === activeTaskId) || null;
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
      if (!activeTaskId) activeTaskId = nextTask?.id || course.tasks?.[0]?.id || "";
      if (navContainer) {
        navContainer.innerHTML = renderTaskNavigation({
          course,
          completedTaskIds: progress.completedTaskIds,
          activeTaskId
        });
      }
      if (container) {
        container.innerHTML = renderDashboard({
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
      activeTaskId = String(taskId || "");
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
        activeTaskId = "learning-ready";
        await refresh();
        deps.showToast?.(`已加入${context.group?.name || "小组"}`, "success");
      } catch (error) {
        deps.showToast?.(error?.message || "加入小组失败", "error");
      }
    }

    async function handleClick(event) {
      const sceneStudioButton = event.target.closest?.("[data-scene-studio-open]");
      if (sceneStudioButton) {
        const task = (course.tasks || []).find((item) => item.id === activeTaskId) || null;
        await deps.onOpenSceneStudio?.({ task, context });
        return;
      }
      const taskButton = event.target.closest?.("[data-course-task-id]");
      if (taskButton) {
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
        activeTaskId = getNextTask(course, updated.progress)?.id || taskId;
        render();
        deps.showToast?.("任务进度已更新", "success");
        return;
      }
    }

    function init() {
      if (!bound) {
        container?.addEventListener("submit", handleSubmit);
        container?.addEventListener("click", handleClick);
        navContainer?.addEventListener("click", handleClick);
        bound = true;
      }
      return refresh();
    }

    function destroy() {
      if (!bound) return;
      container?.removeEventListener("submit", handleSubmit);
      container?.removeEventListener("click", handleClick);
      navContainer?.removeEventListener("click", handleClick);
      bound = false;
    }

    return {
      init,
      refresh,
      showDashboard,
      showTask,
      destroy,
      getContext: () => context,
      getActiveTaskId: () => activeTaskId
    };
  }

  return {
    escapeHtml,
    getTaskActionState,
    renderTaskNavigation,
    renderDashboard,
    createCourseWorkbench
  };
});
