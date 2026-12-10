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

  const practiceSkills = {
    "figure-ground-compose": {
      title: "Skill-1 空间数据获取与规划图底构建",
      paragraphs: [
        "该项技能面向村庄规划前期基础空间数据生产任务，训练学生根据规划范围及后续调查、分析与设计需要，获取并整合建筑、道路、水系及地形等基础空间数据。学生借助生成式AI了解不同数据的获取渠道和处理方法，结合数据覆盖范围、分辨率、时效性、完整程度及获取条件比较数据源、选择技术路线。随后根据不同要素特点，开展建筑影像识别、道路与水系提取、基于DEM的地形处理，并完成格式转换、坐标统一和图层整合，根据质量检查结果调整处理方法。",
        "学生围绕各阶段任务设计和调整提示词，将任务背景、空间范围、已有资料、数据需求、约束条件和输出要求纳入指令，并通过补充信息、追问依据和反馈结果持续优化提示词。例如：“针对××村规划范围，提出建筑、道路、水系和地形数据的获取、处理与整合方案，比较不同数据源的适用条件，并说明推荐路线与处理步骤。”最终，学生形成坐标基准统一、图层组织规范、数据来源可追溯的村庄基础图底，掌握多源空间数据获取、处理与整合的方法，提升运用生成式AI解决规划基础数据生产问题的能力。"
      ]
    },
    "survey-collect": {
      title: "Skill-2 空间要素校核与调查信息关联",
      paragraphs: [
        "该项技能面向村庄现状调查与空间信息组织任务，训练学生利用二维矢量编辑工具，对建筑、道路及公共空间等空间要素进行校核与修改，并将现场调查获取的照片、建筑属性、访谈记录及空间使用信息与相应空间对象建立关联。学生借助生成式AI了解空间数据的组织方式、属性字段设计及信息关联方法，结合已有矢量数据与现场调查资料，识别空间位置、几何边界和属性信息之间的不一致问题，开展空间要素的新增、删除、移动、形状调整及属性修正，并将调查资料绑定至对应对象，形成结构清晰、信息完整的村庄现状空间数据。",
        "学生围绕空间数据校核、属性组织和调查信息关联等任务设计和调整提示词，将空间对象类型、已有数据、调查信息、属性需求及操作要求纳入指令，并通过补充资料和反馈结果持续优化提示词。例如：“针对××村的现状调查成果，设计建筑、道路及公共空间的属性字段与编码规则，说明如何将建筑照片、调查记录及空间使用信息关联至对应对象，并提出空间要素校核、信息录入和质量检查的具体步骤。”最终，学生形成经过校核的空间矢量数据、结构化属性信息及关联调查资料，掌握空间要素编辑、调查信息组织与现状问题识别的方法，提升运用生成式AI辅助空间数据处理和规划现状认知的能力。"
      ]
    },
    "building-model": {
      title: "Skill-3 建筑三维模型生成与空间表达",
      paragraphs: [
        "该项技能面向村庄建筑现状还原与更新设计任务，训练学生根据建筑照片、现状资料及设计需求，选择适当的数字化建模方法，完成建筑形态的三维表达与模型生成。学生借助生成式AI了解照片贴图、参数化建模及外部模型资源适配等不同技术路线，结合建筑形态特征、表达精度、模型可编辑性及制作成本比较不同方法的适用条件。随后根据建筑照片和已有尺寸资料，开展建筑构件分析、建模参数整理及模型生成，并利用Blender等工具进行几何调整、材质处理和模型优化，完成模型导出及三维场景集成，根据实际效果持续调整建模方式。",
        "学生围绕建筑形态分析、建模方式选择和模型生成等任务设计和调整提示词，将建筑照片、已有尺寸、构件特征、建模要求及输出格式纳入指令，并通过检查模型效果和反馈几何问题持续优化提示词。例如：“根据××村某建筑的现场照片及已有尺寸资料，分析其主要建筑构件和空间形态，比较照片贴图与参数化建模的适用条件，并提出可执行的建模方案，说明构件拆分、参数设置、模型生成及几何校核的具体步骤。”最终，学生形成能够在村庄三维场景中加载和使用的建筑模型，掌握建筑数字化表达、参数化建模及模型资源适配的方法，提升运用生成式AI探索建筑建模技术和解决空间表达问题的能力。"
      ]
    },
    "design-workspace": {
      title: "Skill-4 公共空间设施配置与场景构建",
      paragraphs: [
        "该项技能面向村庄公共空间改造与场景设计任务，训练学生根据场地条件、使用者需求及设计目标，利用数字模型资源开展设施配置与空间布局。学生首先分析场地范围、现状条件、活动类型和使用需求，借助生成式AI梳理空间功能与设施需求，形成设施配置清单和初步布局构想，并比较不同方案的空间组织方式。随后根据设施类型、功能、尺度及场地约束，从已有模型库、课程组件资源或其他可用资源中选择适当的树木、座椅、廊架、路灯及景观设施等组件，通过放置、移动、旋转和尺度调整形成不同的空间布局方案，并从设施功能、空间尺度、通行连续性及周边建筑和道路的关系等方面检查设计合理性。",
        "学生围绕场地范围、使用者、活动需求、现状条件及设计约束设计和调整提示词，将场地边界、现有道路与建筑、设施需求和空间限制纳入指令，并通过比较不同布局方案持续优化提示词。例如：“针对××村公共空间的休憩与活动需求，结合场地边界、现有道路和建筑，提出设施配置与布局建议，说明组件选择、数量、尺度依据及空间关系，并指出需要进一步检查的问题。”学生根据实际场地和布局效果调整组件组合与空间布局，比较不同方案的特点。最终形成公共空间设计场景、设施配置说明及方案比较记录，掌握数字资源选择、空间组合与公共空间数字化设计表达的方法。"
      ]
    },
    "simulation-workspace": {
      title: "Skill-5 村庄活动情景模拟与方案比较",
      paragraphs: [
        "该项技能面向村庄规划方案的空间使用情景模拟与设计检验任务，训练学生根据村庄空间布局和规划方案，设置活动主体、设施功能及空间交互规则，开展情景模拟与方案比较。学生借助生成式AI将初步的活动设想转化为具体的空间对象、人物类型、活动需求及运行规则，了解道路连通、设施功能、人物移动和活动路径等基本实现方法。随后结合模拟目标选择适当的模拟方式，配置活动主体、活动目标、出发位置、设施使用条件及行为规则，构建可运行的活动场景，并通过实际运行检查人物可达性、活动路径及设施使用情况。在此基础上，调整空间配置或活动条件，观察不同情景下的运行差异。",
        "学生围绕情景目标、空间对象、活动主体、规则条件、比较变量及结果要求设计提示词，将模拟任务和约束条件纳入指令，并根据运行反馈持续优化提示词。例如：“在保持人物数量、出发位置和活动需求不变的情况下，比较公共设施位置调整前后的可达情况与活动路径，说明模拟规则、结果差异及其可能的原因。”学生根据模拟结果识别空间布局中存在的问题，调整场景设计并再次运行比较。最终形成情景配置说明、模拟运行结果及方案对比记录，掌握空间活动情景构建、模拟运行与规划方案检验的方法，并进一步探索角色控制、任务互动等游戏化表达。"
      ]
    }
  };

  const practiceGuidance = {
    "figure-ground-compose": {
      personal: {
        steps: [
          "按规划需求确定范围，在二维地图逐点绘制边界，双击结束。",
          "根据用途勾选建筑轮廓、道路与水系或等高线，调整参数并提交个人图底任务。",
          "在地图中预览，检查漏识别、边界错位和图层叠合，再应用到个人空间。"
        ],
        outcome: "覆盖研究范围的个人规划图底，以及所选图层的成果文件。"
      }
    },
    "survey-collect": {
      personal: {
        steps: [
          "在平面视图选取建筑或道路，用卫星影像和踏勘资料核对位置、形状及属性。",
          "从「图层与空间工具」增删、移动或调整几何，点「保存编辑」。",
          "在右侧对象面板补充属性、照片或访谈。需要标出问题时，从「标记问题」填写类型和说明，再在地图选点。"
        ],
        outcome: "个人校核后的图层，以及与对象或坐标对应的调研资料。"
      },
      shared: {
        steps: [
          "在平面视图选取分工负责的现状要素，对照踏勘资料核对几何和属性。",
          "几何正确时点「确认几何无误」，需要修改时用「编辑几何」，完成后点「保存编辑」。",
          "校核后在右侧补充属性、上传照片或录入访谈。独立问题用「标记问题」填写说明并定位。"
        ],
        outcome: "全班共用的已校核现状要素、对象关联的调查资料和定位的问题记录。"
      }
    },
    "building-model": {
      personal: {
        steps: [
          "切换到立体视图，选中一个建筑，在右侧试做「从照片生成模型」或上传 GLB。",
          "生成后可预览并点「替换原建筑」，上传的模型点「应用模型」。",
          "回到立体视图检查大小、朝向和落地位置，按需调整。"
        ],
        outcome: "一栋在个人空间完成定位和尺度检查的练习模型。"
      },
      shared: {
        steps: [
          "切换到立体视图，选中已核对的现状建筑。找到对应的实拍立面及尺寸依据。",
          "从右侧进入「从照片生成模型」，用途选「还原村庄现状」并使用实拍照片。也可上传已有的现状 GLB。",
          "对照实拍核对层数、屋顶和立面，应用模型后检查占地、朝向及落地位置。"
        ],
        outcome: "绑定到全班共享现状建筑的模型，可用实拍照片与测量依据复核。"
      },
      group: {
        steps: [
          "先确定新建或改建的用途和体量。如需新增建筑，在平面空间工具中画出轮廓并保存。",
          "切到立体视图并选中目标建筑。用构件生成时，选「新建 / 改建农房」并上传设计正立面，或直接上传设计 GLB。",
          "将模型应用到小组方案，检查建筑与道路、邻房及场地的关系，再调整位置和尺度。"
        ],
        outcome: "应用到小组方案的新建或改建模型，可与周边环境一起审查。"
      }
    },
    "design-workspace": {
      personal: {
        steps: [
          "进入场景设计，选一处要改造的场地，画出范围和需要补充的连接道路。",
          "从组件库选用或上传 GLB，布置设施并调整位置、方向和尺度。",
          "在平面和立体中检查空间尺度与通行，在「方案版本」中保存一个版本。"
        ],
        outcome: "一份可继续调整的个人方案，包含场地范围、道路和设施布置。"
      },
      group: {
        steps: [
          "根据调研和小组分工确定改造目标，在小组方案中划定场地、规划连接道路。",
          "布置设施和组件，检查与现有建筑、路网和其他同学设计的衔接。",
          "共同检查平面和立体效果，在「方案版本」中保存关键版本用于比较。"
        ],
        outcome: "一份整合场地、道路和设施的小组方案，以及可回看的关键版本。"
      }
    },
    "simulation-workspace": {
      personal: {
        steps: [
          "打开情境模拟，选择个人方案中的模拟范围、道路和村口，给场地或建筑设定设施功能。",
          "设定人口、客源与周期，检查入口和路网是否连通，再运行模拟。",
          "在「结果」查看到访、步行时间和活动完成情况，调整一项条件或方案后复跑。"
        ],
        outcome: "个人方案的模拟参数、两次可比较的运行结果和改进理由。"
      },
      group: {
        steps: [
          "从小组方案打开情境模拟，统一范围、路网、村口和设施功能，检查入口能否到达。",
          "约定人口、客源、周期等比较条件，运行基准方案与修改方案。",
          "在「结果」比较到访、步行时间和活动完成情况，解释差异并据此修订设计。"
        ],
        outcome: "小组方案的模拟对比记录，说明假设、结果差异和方案修改依据。"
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
    const { steps, outcome } = practiceGuidance[task.id][kind];
    const skill = practiceSkills[task.id];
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
          <summary>${escapeHtml(skill.title)}</summary>
          ${skill.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n")}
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
