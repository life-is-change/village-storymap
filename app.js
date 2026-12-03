// 默认开启 Supabase；如需临时切回纯本地模式，可将 village_enable_supabase 设为 "false"。
const ENABLE_SUPABASE_SYNC = (() => {
  try {
    return localStorage.getItem("village_enable_supabase") !== "false";
  } catch (_) {
    return true;
  }
})();

const PHOTO_BUCKET = "house-photos";
const OBJECT_PHOTOS_TABLE = "object_photos";
const OBJECT_EDITS_TABLE = "object_attribute_edits";
const OBJECT_COMMENTS_TABLE = "object_comments";
const COMMUNITY_TASKS_TABLE = "community_tasks";
const POINTS_LEDGER_TABLE = "points_ledger";
const USER_STATS_TABLE = "user_stats";
const COMMUNITY_TASK_PHOTO_OBJECT_TYPE = "community_task";
const COMMUNITY_TASK_REQUIRED_PHOTO_CATEGORIES = new Set(["garbage", "road_damage", "drainage_issue"]);
const COMMUNITY_DAILY_POINTS_CAP = 20;
const BUILDING_EDGE_LABEL_LAYER_KEY = "__buildingEdgeLabel";

const PLANNING_FEATURES_TABLE = "planning_features";
const PLANNING_SPACES_TABLE = "planning_spaces";
const ROAD_DEFAULT_WIDTH = 4;
const EDITABLE_GEOMETRY_LAYERS = ["building", "road", "water", "contours"];
const LAYER_CODE_PREFIX = {
  building: "H",
  road: "R",
  water: "W"
};
const LAYER_CODE_FIELD = {
  building: "房屋编码",
  road: "道路编码",
  cropland: "农田编码",
  openSpace: "公共空间编码"
};
LAYER_CODE_FIELD.water = "水系编码";

const LAYER_NAME_FIELD = {
  building: "房屋名称",
  road: "道路名称",
  cropland: "农田名称",
  openSpace: "公共空间名称"
};

LAYER_NAME_FIELD.water = "水系名称";

const buildingEditState = {
  mode: "idle",
  draw: null,
  modify: null,
  snap: null,
  translate: null,
  drawSketchGeometry: null,
  drawSketchGeometryChangeHandler: null,
  dirtyCodes: new Set(),
  deletedCodes: new Set(),
  pendingDeletedFeatures: [],
  pendingAddedFeatures: [],
  originalGeoms: new Map(),
  activeFeatureLocks: new Map(),
  lockHeartbeatTimer: null,
  isDrawingActive: false,
  editLayerKey: "",
  nextBuildingSerial: null,
  nextBuildingSerialPromise: null
};

const EDITABLE_FIELDS_BY_LAYER = {
  building: [
    { key: "房屋编码", label: "房屋编码", type: "text" },
    { key: "户主信息", label: "户主信息", type: "text" },
    { key: "建成年代", label: "建成年代", type: "text" },
    { key: "房屋结构信息", label: "房屋结构", type: "text" },
    { key: "建筑高度", label: "建筑高度", type: "number", suffix: "m" }
  ],
  road: [
    { key: "道路编码", label: "道路编码", type: "text" },
    { key: "道路名称", label: "道路名称", type: "text" },
    { key: "道路类型", label: "道路类型", type: "text" },
    { key: "道路宽度", label: "道路宽度", type: "number", suffix: "m" },
    { key: "路面材质", label: "路面材质", type: "text" }
  ],
  cropland: [
    { key: "农田编码", label: "农田编码", type: "text" },
    { key: "农田名称", label: "农田名称", type: "text" },
    { key: "用地类型", label: "用地类型", type: "text" },
    { key: "种植情况", label: "种植情况", type: "text" },
    { key: "备注", label: "备注", type: "text" }
  ],
  openSpace: [
    { key: "公共空间编码", label: "公共空间编码", type: "text" },
    { key: "公共空间名称", label: "公共空间名称", type: "text" },
    { key: "空间类型", label: "空间类型", type: "text" },
    { key: "设施情况", label: "设施情况", type: "text" },
    { key: "备注", label: "备注", type: "text" }
  ],
  water: [
    { key: "水体编码", label: "水体编码", type: "text" },
    { key: "水体名称", label: "水体名称", type: "text" },
    { key: "水体类型", label: "水体类型", type: "text" },
    { key: "水质情况", label: "水质情况", type: "text" },
    { key: "备注", label: "备注", type: "text" }
  ]
};

const BASE_SPACE_ID = "current";
const SPACE_STORAGE_KEY = "village_planning_spaces_v3";
const USER_STORAGE_KEY = "village_planning_users_v1";
const ACTIVE_USER_STORAGE_KEY = "village_planning_active_user_v1";
const APP_STATE_KEY = "village_planning_app_state_v2";
const DEFAULT_SELECTED_LAYER_KEYS = ["building", "road", "water"];

const mainLayout = document.getElementById("mainLayout");
const map2dEl = document.getElementById("map2d");
const infoPanel = document.getElementById("infoPanel");
const statusBadge = document.getElementById("statusBadge");
const userGreetingBadge = document.getElementById("userGreetingBadge");
const floatingUserGreetingBadge = document.getElementById("floatingUserGreetingBadge");
const detailSubtitle = document.getElementById("detailSubtitle");
const storyItems = document.querySelectorAll(".story-item");

const overviewView = document.getElementById("overviewView");
const courseTaskSidebar = document.getElementById("courseTaskSidebar");
const courseTaskToggleBtn = document.getElementById("courseTaskToggleBtn");
const courseWorkbenchContent = document.getElementById("courseWorkbenchContent");
const courseTaskNav = document.getElementById("courseTaskNav");
const workspaceVillageLabel = document.getElementById("workspaceVillageLabel");
const workspaceStageLabel = document.getElementById("workspaceStageLabel");
const projectHeaderSelect = document.getElementById("projectHeaderSelect");
const surveyReviewPanelRoot = document.getElementById("surveyReviewPanelRoot");
const workspaceContextBar = document.getElementById("workspaceContextBar");
const sceneStudioMount = document.getElementById("sceneStudioMount");
const projectSettingsBtn = document.getElementById("projectSettingsBtn");
const projectSettingsUnread = document.getElementById("projectSettingsUnread");
const projectSettingsDrawer = document.getElementById("projectSettingsDrawer");
const projectSettingsCloseBtn = document.getElementById("projectSettingsCloseBtn");
const groupBaselinePanelMount = document.getElementById("groupBaselinePanelMount");
const plan2dView = document.getElementById("plan2dView");
const model3dView = document.getElementById("model3dView");
const cesiumContainerEl = document.getElementById("cesiumContainer");
const surfaceIntentController = window.SurfaceIntentControllerModule?.createSurfaceIntentController?.();

if (!surfaceIntentController) {
  throw new Error("页面意图控制模块未加载。");
}

const spaceList = document.getElementById("spaceList");
const floatingHomeBtn = document.getElementById("floatingHomeBtn");
const leftPanelToggleBtn = document.getElementById("leftPanelToggleBtn");
const rightPanelToggleBtn = document.getElementById("rightPanelToggleBtn");
const mapScaleBar = document.getElementById("mapScaleBar");
const mapScaleLabel = document.getElementById("mapScaleLabel");

const basemapToggle = document.getElementById("basemapToggle");
const basemapToggleWrap = document.getElementById("basemapToggleWrap");

const BASEMAP_LABEL_VISIBLE_KEY = "village_planning_basemap_label_visible_v1";
const COURSE_TASK_SIDEBAR_KEY = "village_course_task_sidebar_expanded_v1";
const THEORY_PRACTICE_CONTEXT_KEY = "village_theory_practice_context_v1";
let basemapLabelToggle = null;
let groupBaselinePanel = null;
let groupBaselinePanelSpaceId = "";
let activeAdminGroupPlanContext = null;
let sceneStudioPlatformBridge = null;
let sceneStudioFocusMode = null;
let sceneStudioMapHome = null;
let sceneStudioCesiumHome = null;

const sharedAuthClient = window.VillageSupabaseClient || (
  ENABLE_SUPABASE_SYNC &&
  typeof supabase !== "undefined"
    ? window.DeploymentAuthClientModule.createDeploymentAuthClient({sdk:supabase,config:window.VILLAGE_DEPLOYMENT,origin:window.location?.origin})
    : null
);
const platformServices = window.PlatformServicesModule.createPlatformServices({
  deployment: window.VILLAGE_DEPLOYMENT,
  authClient: sharedAuthClient,
  storage: localStorage,
  contextProvider: () => ({
    userId: window.VillageAuth?.getCurrentUser?.()?.id || null,
    teachingProjectId: activeVillageContext?.teachingProjectId,
    villageId: activeVillageContext?.villageId,
    courseId: window.CourseModelModule?.DEFAULT_COURSE?.id,
    spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
    personalSpaceId: coursePersonalSpace?.id
  })
});
window.VillageBusinessServices = platformServices;
const supabaseClient = platformServices.businessClient || sharedAuthClient;
window.addEventListener('pagehide', () => platformServices.dispose(), {once:true});
const groupPlanLoader = supabaseClient && window.GroupPlanResolverModule
  ? window.GroupPlanResolverModule.createGroupPlanLoader({ client: supabaseClient, services: window.VillageBusinessServices })
  : null;

let planMap = null;
let planVectorSource = null;
let planVectorLayer = null;
let planOnlineLayer = null;
let planLabelLayer = null;
let planHighResLayer = null;
let planVillageTileLayer = null;
let edgeLabelSource = null;
let edgeLabelLayer = null;
let initialBaselineSource = null;
let initialBaselineLayer = null;
let initialBaselineDisplayMode = "";
let activeFeature = null;
let hoverFeature = null;
let olReady = null;
let resizeObserver = null;
let resizeOverlayRaf = 0;
let overlayRefreshController = null;

const layerDataCache = {};
const layerDataLoadPromises = {};
let layerDataGeneration = 0;
let layerDataActorId = null;
let datasetAssetCache = null;
const buildingDbRowsCache = new Map();
const buildingDbHasAnyCache = new Map();
const roadDbRowsCache = new Map();
const roadDbHasAnyCache = new Map();
const croplandDbRowsCache = new Map();
const croplandDbHasAnyCache = new Map();
const openSpaceDbRowsCache = new Map();
const openSpaceDbHasAnyCache = new Map();
const waterDbRowsCache = new Map();
const waterDbHasAnyCache = new Map();
let currentSelectedObject = null;
let messageBoardSortOrder = "time_desc";
let currentInfoMode = "readonly";
const measure2DState = {
  active: false,
  source: null,
  layer: null,
  draw: null
};

let spaces = [];
let currentSpaceId = BASE_SPACE_ID;
let lastPlanningSpaceId = BASE_SPACE_ID;
let lastCollabSpaceId = BASE_SPACE_ID;
let userProfiles = [];
let currentUserName = "";
let activeWorkspaceAccountKey = "";
let courseService = null;
let activityLogger = null;
let courseWorkbench = null;
let platformEntryController = null;
let geoprocessingPanel = null;
let geoprocessingAoiController = null;
let geoprocessingResultPreview = null;
let villagePreviewController = null;
let personalSpaceClient = null;
let coursePersonalSpace = null;
let coursePersonalSpaceReady = null;
let coursePersonalSpaceInitToken = 0;
let villageClient = null;
let surveyReviewClient = null;
let surveyReviewPanel = null;
let surveyReviewRows = [];
let surveyReviewByKey = new Map();
let surveyFocusPending = false;
let surveyActivityByKey = new Map();
let surveyActivityFilter = "all";
let surveyRealtimeController = null;
let surveyRealtimeContextKey = "";
let surveyRealtimeState = "disconnected";
let projectSwitcher = null;
let activeVillageContext = null;
let resolveVillageProjectReady = null;
let villageProjectReadyPromise = new Promise((resolve) => { resolveVillageProjectReady = resolve; });
let objectInfoRequestSerial = 0;
let personalVersionCompareController = null;
let isCreatingSpace = false;
let currentGeometryEditLayer = "";
let communityGameTablesReady = true;
const communityTasksCache = new Map();
const communityTaskEditState = {
  mode: "idle",
  category: null,
  categoryLabel: "",
  promptTitle: "",
  hintText: "",
  pendingPayload: null
};
const COMMUNITY_TASK_TYPE_META = window.CommunityProblemTypes.types;
const communityTaskVisibleCategories = new Set(Object.keys(COMMUNITY_TASK_TYPE_META));

// 统一侧边栏展开状态（默认展开，空间列表常驻显示）
let isSpaceSidebarExpanded = true;
  let isCommunityCompact = true;
  let isTeachingExpanded = false;
let isPlanningMode = false;
let isLeftPanelCollapsed = false;
let isRightPanelCollapsed = false;
let isCourseTaskSidebarExpanded = true;
let isProjectSettingsOpen = false;
let projectSettingsSection = "";
let discussionScope = "";
let discussionRequest = 0;
let pendingDiscussionMessage = null;
const discussionReadByScope = new Map();
let activeCourseTaskContext = null;
let activeTheoryPracticeContext = null;
let shouldApplyInitialPlatformDefaults = false;
window.isSpaceSidebarExpanded = isSpaceSidebarExpanded;

const layerConfigs = {
  building: {
    label: "建筑",
    objectType: "building",
    geojsonUrl: "data/buildings.geojson",
    tableUrl: "data/houses.csv",
    codeFields: ["房屋编码", "编码", "CODE", "code", "Code", "ID", "id"],
    nameFields: ["房屋名称", "名称", "name", "NAME"],
    photoFields: ["照片", "图片", "photo", "PHOTO"]
  },
  road: {
    label: "道路",
    objectType: "road",
    geojsonUrl: "data/roads.geojson",
    tableUrl: "data/roads.csv",
    codeFields: ["道路编码", "编码", "NAME", "Name", "name", "CODE", "code", "Code", "ID", "id", "閬撹矾缂栵拷"],
    nameFields: ["道路名称", "名称", "name", "NAME"],
    photoFields: []
  },
  cropland: {
    label: "农田",
    objectType: "cropland",
    geojsonUrl: "data/croplands.geojson",
    tableUrl: "data/croplands.csv",
    codeFields: ["农田编码", "编码", "CODE", "code", "Code", "ID", "id"],
    nameFields: ["农田名称", "名称", "name", "NAME"],
    photoFields: ["照片", "图片", "photo", "PHOTO"]
  },
  openSpace: {
    label: "公共空间",
    objectType: "open_space",
    geojsonUrl: "data/open_spaces.geojson",
    tableUrl: "data/open_spaces.csv",
    codeFields: ["公共空间编码", "编码", "CODE", "code", "Code", "ID", "id"],
    nameFields: ["公共空间名称", "名称", "name", "NAME"],
    photoFields: ["照片", "图片", "photo", "PHOTO"]
  },
  water: {
    label: "水体",
    objectType: "water",
    geojsonUrl: "data/water.geojson",
    tableUrl: null,
    codeFields: ["水体编码", "编码", "CODE", "code", "Code", "ID", "id"],
    nameFields: ["水体名称", "名称", "name", "NAME"],
    photoFields: ["照片", "图片", "photo", "PHOTO"]
  },
  
  contours: {
    label: "等高线",
    objectType: "contours",
    geojsonUrl: "data/contours_smooth.geojson",
    tableUrl: null,
    codeFields: ["id", "ID", "elev", "ELEV", "Contour", "CONTOUR"],
    nameFields: ["name", "NAME", "elev", "ELEV", "Contour", "CONTOUR"],
    photoFields: []
  },
  elevationBands: {
    label: "高程分带",
    objectType: null,
    geojsonUrl: "data/elevation_bands_smooth.geojson",
    tableUrl: null,
    codeFields: ["ELEV_MIN", "elev_min", "min"],
    nameFields: ["ELEV_MIN", "elev_min", "min"],
    photoFields: []
  },

  figureGround: {
    label: "图底关系",
    objectType: "figure_ground",
    geojsonUrl: null,
    tableUrl: null,
    codeFields: [],
    nameFields: [],
    photoFields: []
  }
};

const BASEMAP_GEOREF = {
  imageUrl: "assets/orthophoto.webp",
  minX: 113.65748461603198,
  minY: 23.674477657916892,
  maxX: 113.67092900422122,
  maxY: 23.68110466469279,
  crs: "EPSG:4326"
};
const DEFAULT_VILLAGE_VIEW_ZOOM = 17.5;
let activeBasemapGeoref = { ...BASEMAP_GEOREF };
let basemapGeorefResolvePromise = null;
window.__BASEMAP_GEOREF = { ...activeBasemapGeoref };

const HIGHRES_SWITCH_ZOOM = 17.2;
const TDT_TOKEN = "a2a034ff8616a35957abf8951339fedb";
const VILLAGE_FILL_LAYER_KEY = "__village_fill";
const VILLAGE_FILL_COLOR = "rgba(220, 226, 218, 0.46)";

function getWorldFileUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") return "";
  return imageUrl.replace(/\.[^.]+$/i, ".pgw");
}

function loadImageSize(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error(`无法读取底图尺寸：${url}`));
    img.src = url;
  });
}

async function tryResolveBasemapGeorefFromWorldFile(imageUrl) {
  const worldUrl = getWorldFileUrl(imageUrl);
  if (!worldUrl) return null;

  try {
    const [worldText, size] = await Promise.all([
      fetch(worldUrl).then((res) => {
        if (!res.ok) throw new Error(`读取 world file 失败：${worldUrl}`);
        return res.text();
      }),
      loadImageSize(imageUrl)
    ]);

    const rows = worldText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rows.length < 6) {
      throw new Error("world file 行数不足（需 6 行）");
    }

    const A = Number(rows[0]); // pixel size X
    const D = Number(rows[1]); // rotation Y
    const B = Number(rows[2]); // rotation X
    const E = Number(rows[3]); // pixel size Y (usually negative)
    const C = Number(rows[4]); // center X of upper-left pixel
    const F = Number(rows[5]); // center Y of upper-left pixel

    if (![A, B, C, D, E, F].every((v) => Number.isFinite(v))) {
      throw new Error("world file 存在非数字参数");
    }

    if (Math.abs(B) > 1e-12 || Math.abs(D) > 1e-12) {
      console.warn("检测到旋转 world file（B/D 非 0），当前仅支持无旋转，已回退固定范围。");
      return null;
    }

    const minX = C - A / 2;
    const maxY = F - E / 2;
    const maxX = minX + A * size.width;
    const minY = maxY + E * size.height;

    return {
      imageUrl,
      minX: Math.min(minX, maxX),
      minY: Math.min(minY, maxY),
      maxX: Math.max(minX, maxX),
      maxY: Math.max(minY, maxY),
      crs: "EPSG:4326"
    };
  } catch (error) {
    console.warn("读取 orthophoto.pgw 失败，已回退固定范围：", error);
    return null;
  }
}

async function resolveBasemapGeoref() {
  if (!basemapGeorefResolvePromise) {
    basemapGeorefResolvePromise = Promise.resolve().then(() => {
      activeBasemapGeoref = { ...BASEMAP_GEOREF };
      window.__BASEMAP_GEOREF = { ...activeBasemapGeoref };
      return activeBasemapGeoref;
    });
  }
  return basemapGeorefResolvePromise;
}

function setPlanMapLoadingState(isLoading, message = "正在加载 2D 地图…") {
  const loading = document.getElementById("map2dLoading");
  if (!loading) return;
  loading.hidden = !isLoading;
  const label = loading.querySelector("strong");
  if (label) label.textContent = message;
}

function loadBasemapLabelVisible() {
  try {
    return localStorage.getItem(BASEMAP_LABEL_VISIBLE_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function saveBasemapLabelVisible(value) {
  try {
    localStorage.setItem(BASEMAP_LABEL_VISIBLE_KEY, value ? "1" : "0");
  } catch (error) {
    console.warn("保存地名开关状态失败：", error);
  }
}

function getDefaultSpaces() {
  return [
    {
      id: BASE_SPACE_ID,
      title: "现状空间",
      creatorName: "系统",
      createdAt: "",
      readonly: false,
      editEnabled: true,
      expanded: true,
      selectedLayers: [...DEFAULT_SELECTED_LAYER_KEYS],
      contourLabelsVisible: false,
      basemapVisible: false,
      viewMode: "2d"
    }
  ];
}

function normalizeSpaceTitleForCompare(title) {
  return String(title || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();
}

function isSpaceTitleDuplicateInList(title, spaceList, ignoreSpaceId = "") {
  const normalizedTitle = normalizeSpaceTitleForCompare(title);
  if (!normalizedTitle) return false;

  return (Array.isArray(spaceList) ? spaceList : []).some((space) => {
    if (!space || space.id === ignoreSpaceId) return false;
    return normalizeSpaceTitleForCompare(space.title) === normalizedTitle;
  });
}

function isSpaceTitleDuplicate(title, ignoreSpaceId = "") {
  return isSpaceTitleDuplicateInList(title, spaces, ignoreSpaceId);
}

function makeUniqueSpaceTitle(baseTitle = "规划空间", spaceList = spaces, ignoreSpaceId = "") {
  const trimmedBase = String(baseTitle || "").trim() || "规划空间";
  if (!isSpaceTitleDuplicateInList(trimmedBase, spaceList, ignoreSpaceId)) {
    return trimmedBase;
  }

  for (let index = 2; index < 1000; index += 1) {
    const nextTitle = `${trimmedBase} ${index}`;
    if (!isSpaceTitleDuplicateInList(nextTitle, spaceList, ignoreSpaceId)) {
      return nextTitle;
    }
  }

  return `${trimmedBase} ${Date.now()}`;
}

function ensureUniqueSpaceTitles(spaceList) {
  const result = [];
  (Array.isArray(spaceList) ? spaceList : []).forEach((space) => {
    if (!space) return;
    if (space.id === BASE_SPACE_ID) {
      result.push(space);
      return;
    }

    result.push({
      ...space,
      title: makeUniqueSpaceTitle(space.title || "规划空间", result, space.id)
    });
  });
  return result;
}

function loadSpacesFromStorage() {
  try {
    const raw = localStorage.getItem(getAccountStorageKey(SPACE_STORAGE_KEY));
    if (!raw) return getDefaultSpaces();

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) return getDefaultSpaces();

    const hasBase = parsed.some((s) => s.id === BASE_SPACE_ID);
    if (!hasBase) {
      parsed.unshift({
        id: BASE_SPACE_ID,
        title: "现状空间",
        creatorName: "系统",
        createdAt: "",
        readonly: true,
        editEnabled: false,
        expanded: true,
        selectedLayers: [...DEFAULT_SELECTED_LAYER_KEYS],
        basemapVisible: false,
        viewMode: "2d"
      });
    }

    const loadedSpaces = parsed.filter(s => window.VillageBusinessServices?.mode !== 'aliyun'
      || !(s?.personalLayerVersionSpace === true || s?.spaceType === 'course_personal')).map((s) => {
      const rawTitle = String(s?.title || "");
      const normalizedTitle =
        s.id === BASE_SPACE_ID
          ? "现状空间"
          : (rawTitle.trim() || "规划空间");

      return {
      id: s.id,
      title: normalizedTitle,
      creatorName: s.id === BASE_SPACE_ID
        ? "系统"
        : String(s?.creatorName || s?.ownerName || s?.createdBy || "").trim(),
      createdAt: String(s?.createdAt || ""),
      readonly: s.id === BASE_SPACE_ID ? false : !!s.readonly,
      editEnabled: s.id === BASE_SPACE_ID ? true : (typeof s.editEnabled === "boolean" ? s.editEnabled : true),
      expanded: typeof s.expanded === "boolean" ? s.expanded : true,
      selectedLayers: Array.isArray(s.selectedLayers)
        ? s.selectedLayers
        : (s.id === BASE_SPACE_ID ? [...DEFAULT_SELECTED_LAYER_KEYS] : ["building"]),
      contourLabelsVisible: s.contourLabelsVisible === true,
      basemapVisible: !!s.basemapVisible,
      viewMode: s.viewMode || "2d",
      courseId: String(s?.courseId || ""),
      courseGroupId: String(s?.courseGroupId || ""),
      spaceType: String(s?.spaceType || ""),
      actualSpaceId: s.actualSpaceId || null,
      personalLayerVersionSpace: s.personalLayerVersionSpace === true,
      appliedResultLayers: Array.isArray(s.appliedResultLayers) ? [...s.appliedResultLayers] : [],
      teachingProjectId: s.teachingProjectId || "",
      villageId: s.villageId || "",
      villageRole: s.villageRole || "",
      ownerId: s.ownerId || null
    };
    });

    return ensureUniqueSpaceTitles(loadedSpaces);
  } catch (error) {
    console.warn("读取空间配置失败，已回退默认值：", error);
    return getDefaultSpaces();
  }
}

function saveSpacesToStorage({ syncRemote = true } = {}) {
  try {
    localStorage.setItem(getAccountStorageKey(SPACE_STORAGE_KEY), JSON.stringify(spaces));
  } catch (error) {
    console.warn("保存空间配置失败：", error);
  }
  // 异步同步到 Supabase（不阻塞）
  if (syncRemote) saveSpacesToSupabase();
}

async function loadSpacesFromSupabase() {
  if (!supabaseClient) return null;
  try {
    const { data, error } = window.VillageBusinessServices?.catalog
      ? {data:(await window.VillageBusinessServices.identity.bootstrap()).spaces}
      : await supabaseClient.from(PLANNING_SPACES_TABLE).select('*').order('created_at',{ascending:true});

    if (error) {
      console.warn("从 Supabase 加载空间列表失败：", error);
      return null;
    }

    if (!Array.isArray(data)) return null;

    return data.map((row) => ({
      id: row.id,
      title: row.title,
      creatorName: row.creator_name || "",
      createdAt: row.created_at,
      readonly: !!row.readonly,
      editEnabled: typeof row.edit_enabled === "boolean" ? row.edit_enabled : true,
      expanded: typeof row.expanded === "boolean" ? row.expanded : true,
      selectedLayers: Array.isArray(row.selected_layers) ? row.selected_layers : ["building"],
      basemapVisible: !!row.basemap_visible,
      viewMode: row.view_mode || "2d",
      courseId: row.course_id || "",
      courseGroupId: row.group_id || "",
      spaceType: row.space_type || "",
      teachingProjectId: row.teaching_project_id || "",
      villageId: row.village_id || "",
      ownerId: row.owner_id || null,
      appliedResultLayers: Object.keys(row.applied_result_versions || {}),
      appliedResultVersions: {...row.applied_result_versions}
    }));
  } catch (err) {
    console.warn("从 Supabase 加载空间列表异常：", err);
    return null;
  }
}

async function saveSpacesToSupabase() {
  if(window.VillageBusinessServices?.catalog)return; // Display preferences stay in this site's localStorage; managed context rows are provisioned by API.
  if (!supabaseClient) return;

  // 只保存规划空间（排除现状空间）
  const managedSpaceTypes = new Set([
    "course_personal",
    "practice_personal",
    "formal_personal",
    "practice_shared",
    "formal_shared",
    "legacy_personal",
    "legacy_unscoped"
  ]);
  const planningSpaces = spaces.filter((s) => (
    s.id !== BASE_SPACE_ID &&
    !s.teachingProjectId &&
    !managedSpaceTypes.has(s.spaceType)
  ));
  if (planningSpaces.length === 0) return;

  try {
    const rows = planningSpaces.map((s) => ({
      id: s.id,
      title: s.title,
      creator_name: s.creatorName,
      created_at: s.createdAt || new Date().toISOString(),
      readonly: !!s.readonly,
      edit_enabled: typeof s.editEnabled === "boolean" ? s.editEnabled : true,
      expanded: typeof s.expanded === "boolean" ? s.expanded : true,
      selected_layers: Array.isArray(s.selectedLayers) ? s.selectedLayers : ["building"],
      basemap_visible: !!s.basemapVisible,
      view_mode: s.viewMode || "2d",
      course_id: s.courseId || null,
      group_id: s.courseGroupId || null,
      space_type: s.spaceType || null
    }));

    const { error } = await supabaseClient
      .from(PLANNING_SPACES_TABLE)
      .upsert(rows, { onConflict: "id" });

    if (error) {
      console.warn("保存空间列表到 Supabase 失败：", error);
    }
  } catch (err) {
    console.warn("保存空间列表到 Supabase 异常：", err);
  }
}

async function deleteSpaceFromSupabase(spaceId) {
  if(window.VillageBusinessServices?.catalog)throw Error('MANAGED_SPACE_DELETE_UNAVAILABLE');
  if (!supabaseClient || !spaceId || spaceId === BASE_SPACE_ID) return;
  try {
    const { error } = await supabaseClient
      .from(PLANNING_SPACES_TABLE)
      .delete()
      .eq("id", spaceId);

    if (error) {
      console.warn("从 Supabase 删除空间失败：", error);
    }
  } catch (err) {
    console.warn("从 Supabase 删除空间异常：", err);
  }
}

async function syncSpacesFromSupabase({application = false} = {}) {
  const scopeKey = () => JSON.stringify([getAccountStorageKey("workspace-account"), activeVillageContext?.teachingProjectId, activeVillageContext?.villageId]);
  const started = scopeKey();
  const remoteSpaces = await loadSpacesFromSupabase();
  if (started !== scopeKey() || hasUnsavedGeometryEdits({ignoreApplication:application})) return;
  if (!remoteSpaces) return;

  const authUser = window.VillageAuth?.getCurrentUser?.() || {};
  const activeGroupId = courseWorkbench?.getContext?.()?.group?.id || "";
  const isStaff = Boolean(window.AccessControlModule?.isStaffUser?.(authUser));
  const hasVillageContext = Boolean(
    activeVillageContext?.teachingProjectId && activeVillageContext?.villageId
  );
  let merged;

  if (hasVillageContext) {
    const context = {
      teachingProjectId: activeVillageContext.teachingProjectId,
      villageId: activeVillageContext.villageId,
      villageRole: activeVillageContext.villageRole
    };
    const actor = {
      ...(activeVillageContext.actor || {}),
      groupId: activeGroupId || null,
      isStaff: false
    };
    const contextSpaces = remoteSpaces.filter((space) => (
      String(space.teachingProjectId || "") === String(context.teachingProjectId) &&
      String(space.villageId || "") === String(context.villageId)
    ));
    merged = window.VillageModelModule
      .filterSpacesForContext({ spaces: contextSpaces, context, actor })
      .map((space) => mapContextSpaceToWorkspace(space, context.villageRole));
    const resultSpace = window.VillageBusinessServices?.mode !== 'aliyun' && spaces.find((space) => space.personalLayerVersionSpace === true
      && String(space.id) === String(coursePersonalSpace?.id)
      && space.teachingProjectId === context.teachingProjectId && space.villageId === context.villageId
      && coursePersonalSpace?.owner_id === actor.userId);
    if (resultSpace && !merged.some(space => space.id === resultSpace.id)) merged.push(resultSpace);
  } else {
    // 兼容尚未绑定村庄项目的旧课程小组空间；迁移归档空间不进入日常选择器。
    merged = window.CourseWorkspaceAdapterModule.mergeWorkspaceSpaces({
      localSpaces: spaces,
      remoteSpaces,
      baseSpaceId: BASE_SPACE_ID,
      actorName: getCourseUser().name,
      isStaff,
      activeGroupId
    });
  }
  if (!hasVillageContext && !merged.some((space) => space.id === BASE_SPACE_ID)) {
    merged.unshift(getDefaultSpaces()[0]);
  }

  spaces = ensureUniqueSpaceTitles(merged);
  try {
    localStorage.setItem(getAccountStorageKey(SPACE_STORAGE_KEY), JSON.stringify(spaces));
  } catch (e) {}

  // Only select a space returned by the authorized catalog (or this owned result space).
  if (!getSpaceById(currentSpaceId)) {
    currentSpaceId = getValidSpaceId(BASE_SPACE_ID, spaces[0]?.id);
    saveAppState();
  }
  renderSpaceList();
}

  function saveAppState() {
  try {
    localStorage.setItem(getAccountStorageKey(APP_STATE_KEY), JSON.stringify({
      isPlanningMode,
      currentSpaceId,
      lastPlanningSpaceId,
      lastCollabSpaceId,
      isCommunityCompact,
      isTeachingExpanded,
      communityTaskCategoryVersion: 2,
      communityTaskVisibleCategories: Array.from(communityTaskVisibleCategories)
    }));
  } catch (error) {
    console.warn("保存应用状态失败：", error);
  }
}

function loadAppState() {
  try {
    const raw = localStorage.getItem(getAccountStorageKey(APP_STATE_KEY));
    if (!raw) return false;
    const state = JSON.parse(raw);
    if (typeof state.isPlanningMode === "boolean") isPlanningMode = state.isPlanningMode;
    if (typeof state.currentSpaceId === "string" && state.currentSpaceId.trim()) {
      currentSpaceId = state.currentSpaceId.trim();
    }
    if (typeof state.lastPlanningSpaceId === "string" && state.lastPlanningSpaceId.trim()) {
      lastPlanningSpaceId = state.lastPlanningSpaceId.trim();
    }
    if (typeof state.lastCollabSpaceId === "string" && state.lastCollabSpaceId.trim()) {
      lastCollabSpaceId = state.lastCollabSpaceId.trim();
    }
    if (typeof state.isCommunityCompact === "boolean") isCommunityCompact = state.isCommunityCompact;
    if (typeof state.isTeachingExpanded === "boolean") isTeachingExpanded = state.isTeachingExpanded;
    if (Array.isArray(state.communityTaskVisibleCategories)) {
      communityTaskVisibleCategories.clear();
      window.CommunityProblemTypes.restoreFilters(state.communityTaskVisibleCategories, state.communityTaskCategoryVersion).forEach((c) => communityTaskVisibleCategories.add(c));
    }
    return true;
  } catch (error) {
    console.warn("读取应用状态失败：", error);
    return false;
  }
}

function getDefaultUsers() {
  return ["管理员"];
}

function loadUsersFromStorage() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return getDefaultUsers();

    const parsed = JSON.parse(raw);
    const next = Array.isArray(parsed)
      ? parsed
          .map((name) => String(name || "").trim())
          .filter((name) => name.length > 0)
      : [];

    if (!next.length) return getDefaultUsers();
    if (!next.includes("管理员")) next.unshift("管理员");
    return Array.from(new Set(next));
  } catch (error) {
    console.warn("读取账号列表失败，已使用默认账号：", error);
    return getDefaultUsers();
  }
}

function saveUsersToStorage() {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userProfiles));
  } catch (error) {
    console.warn("保存账号列表失败：", error);
  }
}

function loadActiveUserFromStorage() {
  try {
    return String(localStorage.getItem(ACTIVE_USER_STORAGE_KEY) || "").trim();
  } catch (error) {
    return "";
  }
}

function saveActiveUserToStorage(name) {
  try {
    if (!name) {
      localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    } else {
      localStorage.setItem(ACTIVE_USER_STORAGE_KEY, name);
    }
  } catch (error) {
    console.warn("保存当前账号失败：", error);
  }
}

function updateUserGreeting(viewKey = null) {
  const activeView =
    viewKey ||
    (overviewView?.classList.contains("active")
      ? "overview"
      : model3dView?.classList.contains("active")
        ? "model3d"
        : "plan2d");

  if (!currentUserName || activeView === "overview") {
    if (userGreetingBadge) {
      userGreetingBadge.textContent = "";
      userGreetingBadge.style.display = "none";
    }
    if (floatingUserGreetingBadge) {
      floatingUserGreetingBadge.textContent = "";
      floatingUserGreetingBadge.style.display = "none";
    }
    return;
  }

  const greetingHtml = `<span class="map-greeting-prefix">你好，</span><span class="map-greeting-name" role="button" tabindex="0" title="进入个人中心">${escapeHtml(currentUserName)}</span>`;
  if (userGreetingBadge) {
    userGreetingBadge.innerHTML = greetingHtml;
    userGreetingBadge.style.display = "";
  }
  if (floatingUserGreetingBadge) {
    floatingUserGreetingBadge.innerHTML = greetingHtml;
    floatingUserGreetingBadge.style.display = "";
  }
}

function setCurrentUser(name) {
  const nextName = String(name || "").trim();
  currentUserName = nextName;
  saveActiveUserToStorage(nextName);
  updateUserGreeting();
  const identityCurrentText = document.getElementById("identityCurrentText");
  if (identityCurrentText) {
    identityCurrentText.textContent = `当前账号：${nextName || "未选择"}`;
  }
  renderHomepageIdentityUi();
  refreshCommunityScoreBadge();
  if (!canManageSpace(currentSpaceId)) {
    clearBuildingInteractions();
  }
  updateBuildingEditorToolbarState();
}

function getUserOptionsHtml(selectedName = "") {
  return userProfiles
    .map((name) => {
      const selected = name === selectedName ? "selected" : "";
      return `<option value="${escapeHtml(name)}" ${selected}>${escapeHtml(name)}</option>`;
    })
    .join("");
}

function bindIdentityPanelEvents() {
  const selectEl = document.getElementById("identitySelect");
  const confirmBtn = document.getElementById("confirmIdentityBtn");
  const createBtn = document.getElementById("createIdentityBtn");
  const deleteBtn = document.getElementById("deleteIdentityBtn");

  if (confirmBtn && selectEl && !confirmBtn.dataset.bound) {
    confirmBtn.dataset.bound = "1";
    confirmBtn.addEventListener("click", () => {
      const pickedName = String(selectEl.value || "").trim();
      if (!pickedName) {
        showToast("请选择账号", "error");
        return;
      }
      setCurrentUser(pickedName);
      showToast(`已切换账号：${pickedName}`, "success");
    });
  }

  if (createBtn && selectEl && !createBtn.dataset.bound) {
    createBtn.dataset.bound = "1";
    createBtn.addEventListener("click", async () => {
      const newName = await customPrompt(
        "请输入新账号名称（1-20个字符）",
        "",
        "创建新账号",
        { maxLength: 20, required: true }
      );
      if (newName === null) return;

      const normalized = String(newName).trim();
      if (!normalized) {
        showToast("请输入账号名称", "error");
        return;
      }

      if (userProfiles.includes(normalized)) {
        showToast("该账号已存在", "error");
        return;
      }

      userProfiles.push(normalized);
      saveUsersToStorage();
      setCurrentUser(normalized);

      selectEl.innerHTML = getUserOptionsHtml(normalized);
      selectEl.value = normalized;
      showToast(`账号创建成功：${normalized}`, "success");
    });
  }

  if (deleteBtn && selectEl && !deleteBtn.dataset.bound) {
    deleteBtn.dataset.bound = "1";
    deleteBtn.addEventListener("click", async () => {
      const selectedName = String(selectEl.value || "").trim();
      if (!selectedName) {
        showToast("请选择要删除的账号", "error");
        return;
      }
      if (selectedName === "管理员") {
        showToast("默认账号“管理员”不可删除", "error");
        return;
      }

      const confirmed = await customConfirm(`确认删除账号“${selectedName}”吗？`, {
        title: "删除账号",
        okText: "删除",
        cancelText: "取消"
      });
      if (!confirmed) return;

      userProfiles = userProfiles.filter((name) => name !== selectedName);
      if (!userProfiles.includes("管理员")) userProfiles.unshift("管理员");
      saveUsersToStorage();

      const nextUser = currentUserName === selectedName ? "管理员" : currentUserName || "管理员";
      setCurrentUser(nextUser);
      selectEl.innerHTML = getUserOptionsHtml(nextUser);
      selectEl.value = nextUser;
      showToast(`已删除账号：${selectedName}`, "success");
    });
  }
}

function normalizeBridgeButtonLabel(label) {
  return String(label || "")
    .replace(/\s+/g, "")
    .trim();
}

function getHomeLandingFrameDoc() {
  const frame = document.getElementById("homeLandingFrame");
  return frame?.contentDocument || null;
}

function getHomepageAuthGroups(frameDoc) {
  if (!frameDoc) return [];
  const loginButtons = Array.from(frameDoc.querySelectorAll("button")).filter(
    (btn) => normalizeBridgeButtonLabel(btn.textContent) === "登录"
  );
  const groups = [];
  const seen = new Set();
  loginButtons.forEach((btn) => {
    const groupEl = btn.parentElement;
    if (!groupEl || seen.has(groupEl)) return;
    seen.add(groupEl);
    groups.push(groupEl);
  });
  return groups;
}

function openProfileCenterPage() {
  const user = window.VillageAuth ? window.VillageAuth.getCurrentUser() : null;
  if (!user) {
    if (window.VillageAuth) {
      window.VillageAuth.openAuthModal("login");
    } else {
      showToast("请先登录后再进入个人中心", "error");
    }
    return;
  }
  window.location.href = "./profile.html";
}

let homepageStatistics = null;
let homepageStatisticsKey = "";
function broadcastHomepageContext(context = activeVillageContext) {
  const frame = document.getElementById("homeLandingFrame");
  if (!window.VillageModelModule || !window.HomepageContextModule) return;
  let cachedSelectedVillageId = "";
  try {
    cachedSelectedVillageId = JSON.parse(localStorage.getItem("village_home_context_v1") || "null")?.selectedVillageId || "";
  } catch (_) { /* invalid cache is ignored */ }
  const payload = window.HomepageContextModule.confirmedHomepageContext(
    context, window.VillageModelModule, cachedSelectedVillageId
  );
  if (!payload) return;
  const statisticsKey = payload.villages.map(v => v.id).sort().join(",");
  if (homepageStatisticsKey !== statisticsKey && window.VillageBusinessServices?.catalog) {
    homepageStatisticsKey = statisticsKey;
    homepageStatistics = null;
    window.VillageBusinessServices.catalog.execute("catalog.homeStats", {})
      .then(stats => { if (homepageStatisticsKey === statisticsKey) { homepageStatistics = stats; broadcastHomepageContext(); } })
      .catch(error => { homepageStatisticsKey = ""; console.warn("首页统计暂未加载", error); });
  }
  payload.statistics = homepageStatistics;
  try {
    localStorage.setItem("village_home_context_v1", JSON.stringify(payload));
  } catch (_) { /* optional fast-start cache */ }
  frame?.contentWindow?.postMessage({
    type: "village-home-context",
    payload
  }, "*");
}

function renderHomepageIdentityUi(frameDoc = getHomeLandingFrameDoc()) {
  if (!frameDoc) return;
  if (window.VillageAuth && typeof window.VillageAuth.broadcastAuthState === "function") {
    window.VillageAuth.broadcastAuthState();
  }
  broadcastHomepageContext();
}

function applyHomepageVisualTweaks(frameDoc) {
  if (!frameDoc) return;

  // 注入一键回顶按钮
  if (!frameDoc.getElementById("homeBackTopBtn")) {
    let backTopStyle = frameDoc.getElementById("homeBackTopStyle");
    if (!backTopStyle) {
      backTopStyle = frameDoc.createElement("style");
      backTopStyle.id = "homeBackTopStyle";
      backTopStyle.textContent = `
        #homeBackTopBtn {
          position: fixed;
          bottom: 24px;
          right: 24px;
          z-index: 9999;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 1px solid rgba(31, 53, 82, 0.12);
          background: rgba(255, 255, 255, 0.92);
          color: #2f7a2a;
          box-shadow: 0 4px 14px rgba(31, 53, 82, 0.12);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          opacity: 0;
          transform: translateY(10px);
          transition: opacity 0.3s ease, transform 0.3s ease, background 0.2s ease;
          pointer-events: none;
        }
        #homeBackTopBtn.visible {
          opacity: 1;
          transform: translateY(0);
          pointer-events: auto;
        }
        #homeBackTopBtn:hover {
          background: #ffffff;
          transform: translateY(-2px);
          box-shadow: 0 8px 22px rgba(31, 53, 82, 0.18);
        }
        #homeBackTopBtn svg {
          width: 20px;
          height: 20px;
        }
      `;
      frameDoc.head?.appendChild(backTopStyle);
    }
    const backTopBtn = frameDoc.createElement("button");
    backTopBtn.id = "homeBackTopBtn";
    backTopBtn.setAttribute("aria-label", "回到顶部");
    backTopBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>`;
    backTopBtn.addEventListener("click", () => {
      frameDoc.defaultView?.scrollTo({ top: 0, behavior: "smooth" });
    });
    frameDoc.body?.appendChild(backTopBtn);

    const toggleBackTop = () => {
      const scrollY = frameDoc.defaultView?.scrollY || 0;
      backTopBtn.classList.toggle("visible", scrollY > 300);
    };
    frameDoc.defaultView?.addEventListener("scroll", toggleBackTop, { passive: true });
    toggleBackTop();
  }

  let styleEl = frameDoc.getElementById("homeBridgeStyleFix");
  if (!styleEl) {
    styleEl = frameDoc.createElement("style");
    styleEl.id = "homeBridgeStyleFix";
    frameDoc.head?.appendChild(styleEl);
  }
  styleEl.textContent = `
    [data-home-more-btn='1'] {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.75rem !important;
      min-width: 10rem !important;
      padding-left: 1.5rem !important;
      padding-right: 1.5rem !important;
      border-radius: 0.75rem !important;
      background: #ffffff !important;
      border: 1px solid rgba(255, 255, 255, 0.96) !important;
      color: #6b7280 !important;
      font-size: 1.125rem !important;
      font-weight: 600 !important;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1) !important;
      transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease !important;
      animation: none !important;
    }
    [data-home-more-btn='1'] * {
      color: currentColor !important;
    }
    [data-home-more-btn='1']:hover {
      background: #f3f4f6 !important;
      color: #374151 !important;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25) !important;
      transform: translateY(-1px) !important;
    }
    [data-home-more-btn='1']:hover * {
      color: currentColor !important;
    }
    [data-home-nav-list='1'] {
      position: absolute !important;
      left: 50% !important;
      top: 50% !important;
      transform: translate(-50%, -50%) !important;
    }
    [data-home-nav-link='1'] {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      min-width: 5rem !important;
      height: 2.5rem !important;
      padding: 0 0.25rem !important;
      line-height: 1 !important;
      text-align: center !important;
      white-space: nowrap !important;
    }
    [data-home-user-wrap='1'] {
      display: inline-flex !important;
      align-items: center !important;
      gap: 0.25rem !important;
      color: #ffffff !important;
    }
    [data-home-user-inline='1'] {
      display: inline-flex !important;
      align-items: center !important;
      gap: 0.15rem !important;
      padding: 0 !important;
      border: 0 !important;
      border-radius: 0 !important;
      background: transparent !important;
      color: #ffffff !important;
      box-shadow: none !important;
      backdrop-filter: none !important;
    }
    [data-home-greeting-text='1'] {
      color: currentColor !important;
      font-size: 0.95rem !important;
      font-weight: 600 !important;
      line-height: 1 !important;
    }
    [data-home-identity-btn='1'] {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0.95rem;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      font-size: 0.95rem;
      font-weight: 600;
      backdrop-filter: blur(8px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
      transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
      cursor: pointer;
    }
    [data-home-identity-btn='1'] svg {
      width: 16px;
      height: 16px;
      flex-shrink: 0;
    }
    [data-home-identity-btn='1'] *,
    [data-home-auth-pill='1'] * {
      color: currentColor !important;
    }
    [data-home-identity-btn='1']:hover {
      background: rgba(255, 255, 255, 0.26);
    }
    [data-home-auth-pill='1'] {
      display: inline-flex !important;
      align-items: center !important;
      gap: 0 !important;
      padding: 0 !important;
      border-radius: 0 !important;
      border: 0 !important;
      appearance: none !important;
      font-family: inherit !important;
      line-height: 1 !important;
      font-size: 0.95rem !important;
      font-weight: 700 !important;
      background: transparent !important;
      color: #60a5fa !important;
      box-shadow: none !important;
      backdrop-filter: none !important;
      text-decoration: underline !important;
      text-underline-offset: 3px !important;
      transition: color 0.2s ease !important;
      cursor: pointer !important;
    }
    [data-home-auth-pill='1'] svg {
      display: none !important;
    }
    [data-home-auth-pill='1']:hover {
      background: transparent !important;
      color: #3b82f6 !important;
      box-shadow: none !important;
      transform: none !important;
    }
    [data-home-auth-pill='1']:focus-visible {
      outline: 2px solid rgba(96, 165, 250, 0.45) !important;
      outline-offset: 2px !important;
    }
    [data-home-profile-name='1'] {
      color: currentColor !important;
      text-decoration: inherit !important;
    }
    [data-home-logout-btn='1'] {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 0.45rem !important;
      padding: 0.5rem 0.85rem !important;
      border-radius: 999px !important;
      border: 1px solid rgba(255, 255, 255, 0.28) !important;
      background: rgba(255, 255, 255, 0.12) !important;
      color: #ffffff !important;
      font-size: 0.9rem !important;
      font-weight: 600 !important;
      backdrop-filter: blur(8px);
      cursor: pointer !important;
      margin-left: 0.8rem !important;
      transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease !important;
    }
    [data-home-logout-btn='1'] svg {
      width: 16px !important;
      height: 16px !important;
      flex-shrink: 0 !important;
    }
    [data-home-logout-btn='1'] * {
      color: currentColor !important;
    }
    [data-home-logout-btn='1']:hover {
      background: rgba(255, 255, 255, 0.22) !important;
      color: #ffffff !important;
    }
    nav.glass [data-home-user-wrap='1'],
    nav.glass [data-home-user-inline='1'] {
      background: transparent !important;
      color: #374151 !important;
      box-shadow: none !important;
    }
    nav.glass [data-home-identity-btn='1'],
    nav.glass [data-home-auth-pill='1'] {
      background: transparent !important;
      border-color: transparent !important;
      color: #2563eb !important;
      box-shadow: none !important;
    }
    nav.glass [data-home-identity-btn='1']:hover,
    nav.glass [data-home-auth-pill='1']:hover {
      background: transparent !important;
      color: #1d4ed8 !important;
    }
    nav.glass [data-home-logout-btn='1'] {
      background: #ffffff !important;
      border-color: rgba(22, 101, 52, 0.16) !important;
      color: #166534 !important;
      box-shadow: 0 8px 20px rgba(22, 101, 52, 0.1) !important;
    }
    nav.glass [data-home-logout-btn='1']:hover {
      background: #ecfdf5 !important;
      color: #14532d !important;
    }
  `;

  const allButtons = Array.from(frameDoc.querySelectorAll("button"));
  const currentAuthUser = window.VillageAuth ? window.VillageAuth.getCurrentUser() : null;
  const bridgeDisplayName = String(currentAuthUser?.name || "").trim();
  allButtons.forEach((btn) => {
    const label = normalizeBridgeButtonLabel(btn.textContent);
    if (label.includes("了解更多")) {
      btn.setAttribute("data-home-more-btn", "1");
    }
    if (
      ["村庄现状", "教学目的", "现状问题", "区位与环境"].includes(label) &&
      btn.parentElement?.classList.contains("md:flex")
    ) {
      btn.setAttribute("data-home-nav-link", "1");
      btn.parentElement.setAttribute("data-home-nav-list", "1");
      btn.parentElement.parentElement?.classList.add("relative");
    }
  });

  const nav = frameDoc.querySelector("nav");
  if (nav) {
    if (!currentAuthUser) {
      nav.querySelectorAll("[data-home-logout-btn='1']").forEach((btn) => btn.remove());
    }
    Array.from(nav.querySelectorAll("div")).forEach((el) => {
      const parent = el.parentElement;
      const isDesktopAuthGroup =
        parent?.classList.contains("md:flex") &&
        parent?.classList.contains("gap-3");
      const looksLikeUserPill =
        el.matches("[data-home-user-inline='1']") ||
        (
          isDesktopAuthGroup &&
          el.classList.contains("rounded-full") &&
          !!el.querySelector("svg") &&
          !!el.querySelector("span")
        );

      if (looksLikeUserPill) {
        el.setAttribute("data-home-user-inline", "1");
        el.removeAttribute("data-home-auth-pill");
        el.removeAttribute("data-home-profile-btn");
        el.removeAttribute("role");
        el.removeAttribute("tabindex");
        el.removeAttribute("title");
        const nameText = bridgeDisplayName || String(el.textContent || "").trim().replace(/^你好，?/, "");
        if (nameText) {
          el.innerHTML = `
            <span data-home-greeting-text="1">你好，</span>
            <button type="button" data-home-auth-pill="1" data-home-profile-btn="1" title="进入个人中心">
              <span data-home-profile-name="1">${escapeHtml(nameText)}</span>
            </button>
          `;
        }

        if (currentAuthUser && parent && !parent.querySelector("[data-home-logout-btn='1']")) {
          const logoutBtn = frameDoc.createElement("button");
          logoutBtn.type = "button";
          logoutBtn.setAttribute("data-home-logout-btn", "1");
          logoutBtn.title = "退出登录";
          logoutBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>退出登录</span>
          `;
          parent.appendChild(logoutBtn);
        }
      }
    });
  }
}

function ensureHomepageLogoutButton(frameDoc) {
  // 新版账号系统已移除注销按钮，不再在homepage iframe中注入注销按钮
  if (!frameDoc) return;
}

function bindHomepageLandingBridge() {
  const frame = document.getElementById("homeLandingFrame");
  if (!frame || frame.dataset.bridgeBound) return;
  frame.dataset.bridgeBound = "1";

  if (!frame.dataset.theoryBridgeBound) {
    frame.dataset.theoryBridgeBound = "1";
    window.addEventListener("message", async (event) => {
      if (event.source !== frame.contentWindow) return;

      if (event.data?.type === "village-home-context-request") {
        broadcastHomepageContext();
        return;
      }

      if (event.data?.type === "village-home-enter") {
        if (window.__homepageEntryBootstrap && !window.__homepageEntryBootstrap.isReady()) return;
        const villageId = String(event.data.payload?.villageId || "");
        try {
          await enterCoursePlatform({
            villageId,
            resolveEntry: async () => {
              if (!projectSwitcher) await villageProjectReadyPromise;
              const entries = window.VillageModelModule?.buildProjectEntries?.(activeVillageContext || {}) || [];
              const command = window.VillageModelModule?.resolveHomepageCommand?.(event.data, {
                isAdmin: window.AccessControlModule?.isAdminUser?.(
                  window.VillageAuth?.getCurrentUser?.()
                ) === true,
                allowedVillageIds: entries.map((entry) => entry.villageId)
              });
              const entry = entries.find((item) => item.villageId === command?.villageId);
              if (command?.type !== "enter_village" || !entry || !projectSwitcher) {
                throw new Error("当前村庄暂时无法进入，请刷新后重试。");
              }
              return entry;
            }
          });
        } catch (_) {
          showVillageOverview();
        }
        return;
      }

      const homepageEntries = window.VillageModelModule?.buildProjectEntries?.(
        activeVillageContext || {}
      ) || [];
      const homepageCommand = window.VillageModelModule?.resolveHomepageCommand?.(
        event.data,
        {
          isAdmin: window.AccessControlModule?.isAdminUser?.(
            window.VillageAuth?.getCurrentUser?.()
          ) === true,
          allowedVillageIds: homepageEntries.map((entry) => entry.villageId)
        }
      );
      if (homepageCommand?.type === "open_admin") {
        window.location.href = "./admin.html";
        return;
      }
      if (homepageCommand?.type === "enter_village") {
        const entry = homepageEntries.find((item) => item.villageId === homepageCommand.villageId);
        if (!entry || !projectSwitcher) return;
        await enterCoursePlatform({ entry });
        return;
      }

      if (event.data?.type === "village-theory-completed") {
        if (activityLogger) {
          await recordCourseActivity("theory_lesson_completed", {
            type: "theory_lesson",
            id: String(event.data.payload?.lessonId || "")
          }, { lessonTitle: String(event.data.payload?.lessonTitle || "") });
        }
        return;
      }

      const theoryModule = window.TheoryPracticeContextModule;
      const theoryContext = theoryModule?.resolveTheoryPracticeMessage?.(event.data);
      if (!theoryContext) return;
      if (!currentUserName) {
        showToast("请先登录，再进入理论实践情境", "error");
        window.VillageAuth?.openAuthModal?.("login");
        return;
      }

      surfaceIntentController.requestWorkspace();
      try {
        const workbench = await ensureCourseWorkbenchInitialized();
        const courseContext = await workbench.showDashboard();
        await theoryModule.executeTheoryPracticeContext(theoryContext, {
          openWorkspace: async (view, spaceMode) => {
            const group = spaceMode === "group" ? courseContext?.group || null : null;
            await openCoursePlanningWorkspace(view === "model3d" ? "3d" : "2d", group);
            if (spaceMode === "group" && !group) {
              showToast("你尚未加入小组，已先打开米埗村公共现状空间", "info");
            }
          },
          applyWorkspace: async ({ layers, basemapVisible }) => {
            const target = getCurrentSpace();
            if (!target) return;
            const available = new Set(getAvailableLayerKeysForSpace(target));
            const nextLayers = (layers || []).filter((layerKey) => available.has(layerKey));
            if (nextLayers.length) setSpaceSelectedLayers(target.id, nextLayers);
            target.basemapVisible = Boolean(basemapVisible);
            target.contourLabelsVisible = nextLayers.includes("contours");
            saveSpacesToStorage();
            saveAppState();
            sync2DSpaceStateTo3D();
            await handleSpaceSelect(target.id);
          },
          openTool: async (tool) => {
            if (tool === "class_discussion") {
              setProjectSettingsOpen(true, "community");
              window.setTimeout(focusCommunityMessageComposer, 0);
              return;
            }
            if (tool === "problem_marker") {
              setProjectSettingsOpen(true, "community");
              window.setTimeout(() => {
                document.querySelector("[data-community-action='report-point']")?.scrollIntoView?.({ block: "center" });
              }, 0);
              return;
            }
            if (tool === "project_settings") {
              setProjectSettingsOpen(true);
              return;
            }
            if (tool === "object_info") {
              isRightPanelCollapsed = false;
              syncMapSidePanelLayout();
              if (plan2dView.classList.contains("active")) showPlan2DOverview();
            }
          },
          setContext: (contextValue) => {
            activeTheoryPracticeContext = contextValue;
            try { sessionStorage.setItem(THEORY_PRACTICE_CONTEXT_KEY, JSON.stringify(contextValue)); } catch (_) { /* optional persistence */ }
            updateWorkspaceContextBar();
          },
          notify: (message) => showToast(message, "info")
        });
        frame.contentWindow?.postMessage({
          type: "village-theory-practice-opened",
          payload: {
            lessonId: theoryContext.lessonId,
            stepId: theoryContext.stepId,
            mapTask: theoryContext.mapTask
          }
        }, window.location.origin === "null" ? "*" : window.location.origin);
        shouldApplyInitialPlatformDefaults = false;
        try {
          await recordCourseActivity("theory_practice_entered", {
            type: "theory_task",
            id: theoryContext.mapTask
          }, {
            lessonId: theoryContext.lessonId,
            stepId: theoryContext.stepId,
            viewMode: theoryContext.view
          });
        } catch (activityError) {
          console.warn("理论实践活动记录失败：", activityError);
        }
      } catch (error) {
        console.error("进入理论实践情境失败：", error);
        showToast(error?.message || "理论实践情境加载失败", "error");
      }
    });
  }

  const scheduleIdentitySync = (frameDoc) => {
    if (!frameDoc) return;
    [0, 80, 250, 600, 1200, 2000].forEach((delay) => {
      setTimeout(() => {
        if (frame.contentDocument !== frameDoc) return;
        renderHomepageIdentityUi(frameDoc);
        ensureHomepageLogoutButton(frameDoc);
      }, delay);
    });
  };

  const bindInFrame = () => {
    const frameDoc = frame.contentDocument;
    if (!frameDoc?.documentElement) return;

    renderHomepageIdentityUi(frameDoc);
    ensureHomepageLogoutButton(frameDoc);
    scheduleIdentitySync(frameDoc);

    if (frameDoc.documentElement.dataset.identityBridgeBound) return;
    frameDoc.documentElement.dataset.identityBridgeBound = "1";

    frameDoc.addEventListener(
      "click",
      (event) => {
        const button = event.target?.closest?.("button, [role='button'], a");
        if (!button) return;

        const label = normalizeBridgeButtonLabel(button.textContent);
        const confirmBtn = document.getElementById("confirmIdentityBtn");
        const createBtn = document.getElementById("createIdentityBtn");
        const deleteBtn = document.getElementById("deleteIdentityBtn");
        const groupEl = button.parentElement;
        const pickedSelect = groupEl?.querySelector?.("[data-identity-picker='1']");
        const pickedName = String(pickedSelect?.value || "").trim();

        if (button.matches?.("[data-home-logout-btn='1']") || label.includes("退出登录")) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          if (window.VillageAuth && typeof window.VillageAuth.logout === "function") {
            (async () => {
              await window.VillageAuth.logout();
            })();
          }
          return;
        }

        if (
          button.matches?.("[data-home-profile-btn='1']") ||
          button.matches?.("[data-home-auth-pill='1']")
        ) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          openProfileCenterPage();
          return;
        }

        if (label.includes("登录") || label.includes("注册")) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          if (window.VillageAuth) {
            window.VillageAuth.openAuthModal("login");
          }
          return;
        }

        if (button.matches?.("[data-home-identity-btn='1']")) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          if (window.VillageAuth) {
            window.VillageAuth.openAuthModal();
          }
          return;
        }

        // Entry buttons belong to the homepage: let React post the selected
        // village to the parent bootstrap, including clicks before auth is ready.
      },
      true
    );
  };

  frame.addEventListener("load", bindInFrame);
  bindInFrame();
}

function shouldShowVillageFillForCurrentSpace() {
  const currentSpace = getCurrentSpace();
  const selectedLayers = Array.isArray(currentSpace?.selectedLayers) ? currentSpace.selectedLayers : [];
  const isFigureGroundMode = selectedLayers.includes("figureGround");
  return !currentSpace?.basemapVisible || isFigureGroundMode;
}

function buildVillageFillRawFeature() {
  const georef = activeBasemapGeoref || BASEMAP_GEOREF;
  const minX = Number(georef?.minX);
  const minY = Number(georef?.minY);
  const maxX = Number(georef?.maxX);
  const maxY = Number(georef?.maxY);
  if (![minX, minY, maxX, maxY].every((v) => Number.isFinite(v))) return null;

  return {
    type: "Feature",
    properties: {
      layerKey: VILLAGE_FILL_LAYER_KEY,
      sourceCode: "village-fill"
    },
    geometry: {
      type: "Polygon",
      coordinates: [[
        [minX, minY],
        [maxX, minY],
        [maxX, maxY],
        [minX, maxY],
        [minX, minY]
      ]]
    }
  };
}

function getBasemapRenderExtent(georef = activeBasemapGeoref || BASEMAP_GEOREF) {
  const minX = Number(georef?.minX);
  const minY = Number(georef?.minY);
  const maxX = Number(georef?.maxX);
  const maxY = Number(georef?.maxY);
  if (![minX, minY, maxX, maxY].every((v) => Number.isFinite(v))) return null;
  return [minX, minY, maxX, maxY];
}

function isNonInteractiveLayerKey(layerKey) {
  return (
    layerKey === VILLAGE_FILL_LAYER_KEY ||
    layerKey === "contours" ||
    layerKey === "elevationBands" ||
    layerKey === BUILDING_EDGE_LABEL_LAYER_KEY ||
    layerKey === "initialBaseline"
  );
}

function getCurrentSpace() {
  return spaces.find((s) => s.id === currentSpaceId) || spaces[0];
}

function getSpaceById(spaceId) {
  return spaces.find((s) => s.id === spaceId) || null;
}

function getCourseUser() {
  const authUser = window.VillageAuth?.getCurrentUser?.() || {};
  return {
    name: String(authUser.name || currentUserName || "").trim(),
    student_id: String(authUser.student_id || authUser.studentId || "").trim()
  };
}

function getAccountStorageKey(baseKey) {
  if(window.VillageBusinessServices?.mode==='aliyun')baseKey+=':'+window.VillageBusinessServices.deployment.instanceId;
  const authUser = window.VillageAuth?.getCurrentUser?.() || {};
  return window.CourseWorkspaceAdapterModule.buildAccountStorageKey(baseKey, authUser);
}

function isDualTrackPersonalSpace(space) {
  return ["course_personal", "practice_personal", "formal_personal"].includes(space?.spaceType);
}

function isPersonalLayerVersionSpace(space) {
  return space?.personalLayerVersionSpace === true
    || space?.spaceType === "course_personal"
    || (window.VillageBusinessServices?.mode !== 'aliyun' && coursePersonalSpace?.id != null && String(space?.id) === String(coursePersonalSpace.id));
}

function mapContextSpaceToWorkspace(space, role) {
  const isShared = ["practice_shared", "formal_shared"].includes(space.spaceType);
  const existing = spaces.find((item) => item.actualSpaceId === space.id || item.id === space.id)
    || (isShared ? getSpaceById(BASE_SPACE_ID) : null);
  return {
    ...(existing || {}),
    personalLayerVersionSpace: false,
    appliedResultLayers: Array.isArray(space.appliedResultLayers) ? [...space.appliedResultLayers] : [],
    appliedResultVersions: {...space.appliedResultVersions},
    id: isShared ? BASE_SPACE_ID : space.id,
    actualSpaceId: space.id,
    title: space.spaceType === "group_plan"
      ? "本小组方案空间"
      : (space.title || (isShared ? "全班共享现状空间" : "我的个人体验空间")),
    creatorName: existing?.creatorName || "",
    readonly: Boolean(space.readonly),
    editEnabled: !space.readonly,
    expanded: true,
    selectedLayers: existing?.selectedLayers || ["building", "road", "water", "contours"],
    contourLabelsVisible: existing?.contourLabelsVisible !== false,
    basemapVisible: existing?.basemapVisible !== false,
    viewMode: existing?.viewMode || "2d",
    teachingProjectId: space.teachingProjectId,
    villageId: space.villageId,
    villageRole: role,
    ownerId: space.ownerId,
    courseGroupId: space.groupId,
    baseSnapshotId: space.baseSnapshotId || null,
    baseSnapshotLabel: space.baseSnapshotLabel || "",
    spaceType: space.spaceType
  };
}

async function prepareVillageContext(entry) {
  const context = {
    teachingProjectId: entry.teachingProjectId,
    villageId: entry.villageId,
    villageRole: entry.villageRole || entry.role
  };
  const village = activeVillageContext?.villages?.find((item) => item.id === context.villageId)
    || { id: context.villageId, name: entry.villageName || "村庄" };
  const datasetPromise = village.publishedDataset && window.VillageDatasetResolverModule
    ? window.VillageDatasetResolverModule.createSignedUrlMap(supabaseClient, village.publishedDataset, {services: window.VillageBusinessServices})
    : Promise.resolve(null);
  let allSpaces = await villageClient.listSpaces(context);
  const personalType = context.villageRole === "practice" ? "practice_personal" : "formal_personal";
  const ownerId = activeVillageContext?.actor?.userId;
  const ownPersonalExists = ownerId && allSpaces.some(space =>
    space.spaceType === personalType && space.ownerId === ownerId);
  if (!ownPersonalExists) {
    await villageClient.ensurePersonalSpace(context);
    allSpaces = await villageClient.listSpaces(context);
  }
  const actor = {
    ...(activeVillageContext?.actor || {}),
    groupId: courseWorkbench?.getContext?.()?.group?.id || null,
    isStaff: false
  };
  const visible = window.VillageModelModule.filterSpacesForContext({ spaces: allSpaces, context, actor });
  const workspaceSpaces = visible.map((space) => mapContextSpaceToWorkspace(space, context.villageRole));
  const sharedType = context.villageRole === "practice" ? "practice_shared" : "formal_shared";
  const preferred = workspaceSpaces.find((space) => space.spaceType === sharedType)
    || workspaceSpaces.find((space) => isDualTrackPersonalSpace(space));
  if (!preferred) throw new Error("CONTEXT_SPACE_REQUIRED");
  let datasetResources = null;
  if (village.publishedDataset && window.VillageDatasetResolverModule) {
    try {
      const signedUrls = await datasetPromise;
      datasetResources = window.VillageDatasetResolverModule.resolveDatasetResources({
        village,
        dataset: village.publishedDataset,
        signedUrls
      });
    } catch (error) {
      throw error;
    }
  }
  return {
    ...context,
    village,
    actor,
    spaces: workspaceSpaces,
    spaceId: preferred.id,
    datasetId: village.publishedDatasetId || null,
    datasetResources
  };
}

async function unloadVillageContext() {
  geoprocessingPanel?.destroy?.();
  geoprocessingAoiController?.destroy?.();
  geoprocessingResultPreview?.destroy?.();
  villagePreviewController?.destroy?.();
  geoprocessingPanel = null;
  geoprocessingAoiController = null;
  geoprocessingResultPreview = null;
  villagePreviewController = null;
  layerDataGeneration++;
  Object.keys(layerDataCache).forEach((key) => delete layerDataCache[key]);
  Object.keys(layerDataLoadPromises).forEach((key) => delete layerDataLoadPromises[key]);
  // A new village must not queue behind the previous village's unfinished render.
  overlayRefreshController = null;
  invalidateBuildingDbCache();
  invalidateRoadDbCache();
  invalidateCroplandDbCache();
  invalidateOpenSpaceDbCache();
  invalidateWaterDbCache();
}

function syncVillageBasemapTiles(XYZ) {
  const tiles = window.VillageBasemapTiles?.forVillage(activeVillageContext.villageId);
  planVillageTileLayer.setExtent(tiles?.bounds);
  planVillageTileLayer.setSource(tiles ? new XYZ({
    url: tiles.url,
    minZoom: tiles.minZoom,
    maxZoom: tiles.maxZoom,
    wrapX: false,
    crossOrigin: "anonymous",
    transition: 0
  }) : null);
}

async function applyVillageDatasetToPlanMap(resources) {
  const resolver = window.VillageDatasetResolverModule;
  activeBasemapGeoref = resolver?.resolveBasemapGeoref
    ? resolver.resolveBasemapGeoref(resources || {}, BASEMAP_GEOREF)
    : { ...BASEMAP_GEOREF };
  window.__BASEMAP_GEOREF = { ...activeBasemapGeoref };
  basemapGeorefResolvePromise = Promise.resolve(activeBasemapGeoref);

  if (!planMap) return;
  const OL = await (olReady || window.__olReady);
  const ImageStatic = OL?.ImageStatic;
  const extent = Array.isArray(resources?.initialExtent)
    ? resources.initialExtent.map(Number)
    : getBasemapRenderExtent(activeBasemapGeoref);

  if (planHighResLayer && ImageStatic) {
    const georef = activeBasemapGeoref;
    planHighResLayer.setSource(new ImageStatic({
      url: georef.imageUrl,
      imageExtent: [georef.minX, georef.minY, georef.maxX, georef.maxY],
      projection: "EPSG:4326",
      crossOrigin: "anonymous"
    }));
  }
  syncVillageBasemapTiles(OL.XYZ);
  planVectorLayer?.setExtent?.(getBasemapRenderExtent(activeBasemapGeoref) || undefined);

  if (extent.length === 4 && extent.every(Number.isFinite)
      && extent[0] < extent[2] && extent[1] < extent[3]) {
    const view = planMap.getView();
    view.fit(extent, {
      size: planMap.getSize?.(),
      padding: [40, 40, 40, 40],
      maxZoom: 18,
      duration: 0
    });
    window.__hasInitialZoomed = true;
  }
  syncBasemapUIBySpace(currentSpaceId);
}

async function commitVillageContext(prepared) {
  activeVillageContext = { ...activeVillageContext, ...prepared };
  window.__activeVillageContext = activeVillageContext;
  broadcastHomepageContext();
  spaces = prepared.spaces;
  currentSpaceId = prepared.spaceId;
  lastPlanningSpaceId = prepared.spaceId;
  try {
    localStorage.setItem(getAccountStorageKey("village_active_context_v1"), JSON.stringify({
      teachingProjectId: prepared.teachingProjectId,
      villageId: prepared.villageId,
      spaceId: prepared.spaceId
    }));
  } catch (_) { /* optional local preference */ }
  await applyVillageDatasetToPlanMap(prepared.datasetResources);
  sync2DSpaceStateTo3D();
  renderSpaceList();
  const readyTasks = [];
  if (courseWorkbench) {
    coursePersonalSpaceReady = initializeCoursePersonalSpace().catch((error) => {
      console.warn("当前村庄的个人图底空间暂时无法初始化：", error);
      return null;
    });
    readyTasks.push(courseWorkbench.refresh());
  }
  if (planMap && plan2dView?.classList.contains("active")
      && !platformEntryController?.isEntering()) {
    readyTasks.push(refresh2DOverlay({ forceFullRebuild: true }));
  }
  if (document.getElementById("model3dView")?.classList.contains("active")
      && window.Village3D?.reload) {
    readyTasks.push(window.Village3D.reload());
  }
  await Promise.all(readyTasks);
}

function startVillageProjectContextLoad() {
  if (!supabaseClient || !window.VillageClientModule) return Promise.resolve(null);
  villageClient = window.VillageClientModule.createVillageClient({ supabaseClient, services: window.VillageBusinessServices });
  return villageClient.getActiveContext({
    includeSpaces: false,
    onCatalog: (catalog) => broadcastHomepageContext(catalog)
  }).then((context) => {
    broadcastHomepageContext(context);
    return context;
  });
}

async function initializeVillageProjectSwitcher(serverContextPromise = null) {
  if (!supabaseClient || !projectHeaderSelect || !window.VillageClientModule
    || !window.VillageModelModule || !window.ProjectSwitcherModule) return null;
  if (!villageClient) villageClient = window.VillageClientModule.createVillageClient({ supabaseClient, services: window.VillageBusinessServices });
  const serverContext = await (serverContextPromise || villageClient.getActiveContext());
  if (!serverContext?.project) return null;
  activeVillageContext = serverContext;
  broadcastHomepageContext(serverContext);
  const entries = window.VillageModelModule.buildProjectEntries(serverContext);
  if (!entries.length) return null;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(getAccountStorageKey("village_active_context_v1")) || "null"); } catch (_) {}
  const initial = entries.find((entry) => entry.villageId === saved?.villageId) || entries[0];
  projectSwitcher = window.ProjectSwitcherModule.createProjectSwitcher({
    mount: projectHeaderSelect,
    getContext: () => activeVillageContext,
    hasUnsavedChanges: () => buildingEditState.dirtyCodes.size > 0 || buildingEditState.pendingDeletedFeatures.length > 0,
    resolveUnsaved: async () => await customConfirm("切换村庄会放弃当前未保存修改，是否继续？", {
      title: "切换村庄", okText: "放弃并切换", cancelText: "继续编辑", isDanger: true
    }) ? "discard" : "cancel",
    loadTarget: prepareVillageContext,
    unloadTarget: unloadVillageContext,
    commitContext: commitVillageContext,
    rollbackContext: (_previous, _entry, error) => showToast(error?.message || "村庄加载失败", "error")
  });
  projectSwitcher.mount({ entries });
  await projectSwitcher.switchTo(initial);
  return activeVillageContext;
}

async function applyAdminGroupPlanContextFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("adminGroupPlan") !== "1") return false;
  if (!supabaseClient) throw new Error("SUPABASE_REQUIRED");
  const request = {
    p_teaching_project_id: String(params.get("project") || "").trim(),
    p_village_id: String(params.get("village") || "").trim(),
    p_group_id: String(params.get("group") || "").trim(),
    p_space_id: String(params.get("space") || "").trim()
  };
  if (Object.values(request).some((value) => !value)) throw new Error("GROUP_PLAN_ADMIN_CONTEXT_REQUIRED");
  const { data, error } = window.VillageBusinessServices?.admin
    ? {data:await window.VillageBusinessServices.admin.execute('admin.groupContext',{teachingProjectId:request.p_teaching_project_id,villageId:request.p_village_id,spaceId:request.p_space_id})}
    : await supabaseClient.rpc("get_group_plan_admin_context", request);
  if (error) throw error;
  if (!data?.space?.id || data.admin_management !== true) throw new Error("GROUP_PLAN_ADMIN_CONTEXT_INVALID");

  const row = data.space;
  const workspace = mapContextSpaceToWorkspace({
    id: row.id,
    teachingProjectId: row.teaching_project_id,
    villageId: row.village_id,
    spaceType: row.space_type,
    groupId: row.group_id,
    title: "本小组方案空间",
    readonly: row.readonly,
    baseSnapshotId: row.base_snapshot_id
  }, "formal");
  activeAdminGroupPlanContext = {
    adminManagement: true,
    teachingProjectId: request.p_teaching_project_id,
    villageId: request.p_village_id,
    groupId: request.p_group_id,
    spaceId: request.p_space_id
  };
  activeVillageContext = {
    project: data.project,
    village: data.village,
    group: data.group,
    villages: [data.village],
    actor: { userId: window.VillageAuth?.getCurrentUser?.()?.id || null, isStaff: true, groupId: null },
    teachingProjectId: request.p_teaching_project_id,
    villageId: request.p_village_id,
    villageRole: "formal",
    spaces: [workspace],
    adminManagement: true
  };
  window.__activeVillageContext = activeVillageContext;
  spaces = [workspace];
  currentSpaceId = workspace.id;
  lastPlanningSpaceId = workspace.id;
  isPlanningMode = true;
  if (projectHeaderSelect) {
    projectHeaderSelect.innerHTML = '<button type="button" class="space-select-dropdown" data-exit-group-plan-admin>退出小组管理</button>';
    projectHeaderSelect.querySelector("[data-exit-group-plan-admin]")?.addEventListener("click", () => {
      window.location.href = "./admin.html#group-plans";
    });
  }
  return true;
}

function ensureCourseGroupSpace(group) {
  if (!group?.id || !group?.spaceId) return { space: null, created: false };
  const existing = getSpaceById(group.spaceId);
  if (existing) {
    existing.courseId = group.courseId || existing.courseId || "";
    existing.courseGroupId = group.id;
    existing.spaceType = "course_group";
    return { space: existing, created: false };
  }
  const baseSpace = getSpaceById(BASE_SPACE_ID) || getCurrentSpace();
  const newSpace = window.CourseWorkspaceAdapterModule.buildGroupPlanningSpace(
    group,
    getCourseUser().name,
    baseSpace
  );
  spaces.push(newSpace);
  saveSpacesToStorage();
  renderSpaceList();
  return { space: newSpace, created: true };
}

async function initializeCourseGroupSpaceData(spaceId) {
  const results = await Promise.allSettled([
    seedBuildingsForCopySpace(spaceId),
    seedRoadsForCopySpace(spaceId),
    seedWaterForCopySpace(spaceId)
  ]);
  const rejected = results.filter((result) => result.status === "rejected");
  if (rejected.length) {
    console.warn("课程小组空间部分基础数据初始化失败：", rejected.map((item) => item.reason));
  }
}

async function openCoursePlanningWorkspace(viewMode, group) {
  if (!group) {
    const baseSpace = getSpaceById(BASE_SPACE_ID) || getCurrentSpace();
    if (!baseSpace) {
      showToast("原有规划空间不存在", "error");
      return;
    }
    baseSpace.viewMode = viewMode === "3d" ? "3d" : "2d";
    setCurrentSpaceIdAndRemember(baseSpace.id);
    saveSpacesToStorage();
    saveAppState();
    sync2DSpaceStateTo3D();
    await handleSpaceSelect(baseSpace.id);
    return;
  }
  const { space, created } = ensureCourseGroupSpace(group);
  if (!space) {
    showToast("当前小组尚未建立规划空间", "error");
    return;
  }
  isPlanningMode = true;
  space.viewMode = viewMode === "3d" ? "3d" : "2d";
  setCurrentSpaceIdAndRemember(space.id);
  saveSpacesToStorage();
  saveAppState();
  sync2DSpaceStateTo3D();
  if (created) {
    showToast("正在初始化小组规划空间…", "info");
    await initializeCourseGroupSpaceData(space.id);
  }
  await handleSpaceSelect(space.id);
}

async function initializeCoursePersonalSpace() {
  if (!supabaseClient) return null;
  const token = ++coursePersonalSpaceInitToken;
  personalSpaceClient = null;
  coursePersonalSpace = null;
  const client = window.PersonalSpaceClientModule.createPersonalSpaceClient({ supabaseClient, services: window.VillageBusinessServices });
  const user = getCourseUser();
  const processingContext = window.GeoprocessingContextModule.resolveGeoprocessingContext(activeVillageContext || {});
  const personalSpace = await client.ensure({
    courseId: window.CourseModelModule.DEFAULT_COURSE.id,
    teachingProjectId: activeVillageContext?.teachingProjectId || window.CourseModelModule.DEFAULT_COURSE.teachingProjectId,
    villageId: processingContext.personalVillageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId,
    spaceType: activeVillageContext?.villageRole === "formal" ? "formal_personal" : "practice_personal",
    title: `${user.name || "学生"} · 个人图底空间`
  });
  const existingPersonalWorkspace = spaces.find((space) => String(space.id) === String(personalSpace.id));
  const selections = await client.listSelections(personalSpace.id);
  if (token !== coursePersonalSpaceInitToken) return null;
  personalSpaceClient = client;
  coursePersonalSpace = personalSpace;
  if (window.VillageBusinessServices?.mode === 'aliyun') {
    // Version storage is internal; the canonical planning space is the only UI entry.
    const legacyIds = new Set(spaces.filter(isPersonalLayerVersionSpace).map(space => space.id));
    spaces = spaces.filter(space => !legacyIds.has(space.id));
    if (legacyIds.has(currentSpaceId)) {
      currentSpaceId = getSpaceById(personalSpace.experience_space_id)?.id || spaces[0]?.id;
    }
    saveSpacesToStorage({syncRemote:false});
    renderSpaceList();
    return personalSpace;
  }
  const workspaceSpace = window.CourseWorkspaceAdapterModule.buildPersonalPlanningSpace({
    personalSpace,
    user,
    existingSpace: existingPersonalWorkspace,
    selections,
    courseId: window.CourseModelModule.DEFAULT_COURSE.id,
    teachingProjectId: activeVillageContext?.teachingProjectId || window.CourseModelModule.DEFAULT_COURSE.teachingProjectId,
    villageId: activeVillageContext?.villageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId,
    spaceType: activeVillageContext?.villageRole === "formal" ? "formal_personal" : "practice_personal"
  });
  const existingIndex = spaces.findIndex((space) => space.id === workspaceSpace.id);
  if (existingIndex >= 0) spaces[existingIndex] = { ...spaces[existingIndex], ...workspaceSpace };
  else spaces.push(workspaceSpace);
  saveSpacesToStorage({ syncRemote: false });
  renderSpaceList();
  return personalSpace;
}

function beginPersonalResultApplication() {
  if (hasUnsavedGeometryEdits()) {
    showToast("请先保存或放弃当前编辑，再应用生成结果。", "info");
    return false;
  }
  buildingEditState.isApplyingResults = true;
  renderSpaceList();
  return () => { buildingEditState.isApplyingResults = false; renderSpaceList(); };
}

async function applyImportedPersonalResults(bundle) {
  const resultSpace = coursePersonalSpace, resultClient = personalSpaceClient;
  const scope = activeVillageContext;
  const current = () => scope === activeVillageContext && resultSpace === coursePersonalSpace && resultClient === personalSpaceClient;
  if (!resultSpace || !resultClient) throw new Error('PERSONAL_SPACE_NOT_READY');
  if (resultSpace && resultClient) {
    resultClient.invalidateCache({ spaceId: resultSpace.id });
    const unified = window.VillageBusinessServices?.mode === 'aliyun';
    if (unified) {
      const bundleId = typeof bundle === 'string' ? bundle : bundle?.bundleId || bundle?.id;
      if (!bundleId) throw new Error('RESULT_BUNDLE_REQUIRED');
      await resultClient.setCurrentVersion(resultSpace.id,'bundle',bundleId);
      if (!current()) throw new Error('CONTEXT_CHANGED');
      await syncSpacesFromSupabase({application:true});
    }
    if (!current()) throw new Error('CONTEXT_CHANGED');
    const selections = await resultClient.listSelections(resultSpace.id);
    if (!current()) throw new Error('CONTEXT_CHANGED');
    geoprocessingResultPreview.clear();
    const personalWorkspace = getSpaceById(String(unified ? resultSpace.experience_space_id : resultSpace.id));
    if (personalWorkspace) {
      personalWorkspace.selectedLayers = [...new Set([...(unified ? personalWorkspace.selectedLayers || [] : []),...(selections || []).map((item) => item.layer_key)])];
      setCurrentSpaceIdAndRemember(personalWorkspace.id);
      saveSpacesToStorage();
      renderSpaceList();
      await handleSpaceSelect(personalWorkspace.id);
    }
  }
  showToast("成果已应用到个人体验空间", "success");
}

async function ensureCourseWorkbenchInitialized() {
  if (courseWorkbench) {
    if (!courseWorkbench.getContext()) await courseWorkbench.refresh();
    return courseWorkbench;
  }
  if (
    !window.CourseModelModule ||
    !window.CourseServiceModule ||
    !window.ActivityLoggerModule ||
    !window.CourseWorkbenchModule ||
    !window.CourseWorkspaceAdapterModule ||
    !window.PersonalSpaceClientModule
  ) {
    throw new Error("课程工作台模块未完整加载。");
  }

  courseService = window.CourseServiceModule.createCourseService({
    storage: localStorage,
    supabaseClient,
    services: window.VillageBusinessServices,
    actorName: getCourseUser().name,
    getTeachingProject: () => activeVillageContext?.project
  });
  activityLogger = window.ActivityLoggerModule.createActivityLogger({
    storage: localStorage,
    supabaseClient,
    services: window.VillageBusinessServices,
    getContext: () => {
      const user = getCourseUser();
      const context = courseWorkbench?.getContext?.() || {};
      return {
        actor: {
          studentKey: window.CourseModelModule.buildStudentKey(user),
          name: user.name
        },
        courseId: window.CourseModelModule.DEFAULT_COURSE.id,
        teachingProjectId: activeVillageContext?.teachingProjectId || window.CourseModelModule.DEFAULT_COURSE.teachingProjectId,
        villageId: activeVillageContext?.villageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId,
        groupId: context.group?.id || "",
        taskId: courseWorkbench?.getActiveTaskId?.() || "",
        spaceId: window.ActivityLoggerModule.resolveActivitySpaceId({
          spaces,
          preferredIds: [context.group?.spaceId, currentSpaceId],
          teachingProjectId: activeVillageContext?.teachingProjectId || window.CourseModelModule.DEFAULT_COURSE.teachingProjectId,
          villageId: activeVillageContext?.villageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId
        }),
        viewMode: model3dView?.classList.contains("active") ? "3d" : "2d"
      };
    }
  });
  coursePersonalSpaceReady = initializeCoursePersonalSpace().catch((error) => {
    console.warn("个人图底空间暂时无法初始化：", error);
    return null;
  });
  courseWorkbench = window.CourseWorkbenchModule.createCourseWorkbench({
    container: courseWorkbenchContent,
    navContainer: courseTaskNav,
    course: window.CourseModelModule.DEFAULT_COURSE,
    service: courseService,
    logger: activityLogger,
    getUser: getCourseUser,
    showToast,
    onOpenSceneStudio: () => openSceneStudioWorkspace(),
    mountGeoprocessing: async (container) => {
      geoprocessingPanel?.destroy?.();
      geoprocessingAoiController?.destroy?.();
      geoprocessingResultPreview?.destroy?.();
      villagePreviewController?.destroy?.();
      geoprocessingPanel = null;
      geoprocessingAoiController = null;
      geoprocessingResultPreview = null;
      villagePreviewController = null;
      if (!container || !planMap || !supabaseClient) return;
      await coursePersonalSpaceReady;
      if (!window.GeoprocessingClientModule || !window.GeoprocessingAoiModule
          || !window.VillagePreviewModule
          || !window.GeoprocessingResultLayersModule || !window.GeoprocessingPanelModule) return;
      const client = window.GeoprocessingClientModule.createGeoprocessingClient({ supabaseClient, services: window.VillageBusinessServices });
      const processingContext = window.GeoprocessingContextModule.resolveGeoprocessingContext(activeVillageContext || {});
      let availability = "offline";
      try { availability = (await client.getAvailability())?.state || "offline"; } catch (_) { /* queue remains usable */ }
      let sourceStatus = null;
      try { sourceStatus = await client.getSourceStatus(processingContext.villageId); } catch (_) {
        sourceStatus = { state: "stale", error_code: "SOURCE_STATUS_STALE" };
      }
      geoprocessingAoiController = window.GeoprocessingAoiModule.createAoiController({
        map: planMap,
        ol: window.__OL__,
        villageBounds: sourceStatus?.bounds || activeVillageContext?.datasetResources?.initialExtent
          || [113.6578225, 23.6739555, 113.6695615, 23.6806181],
        maxAreaSqKm: sourceStatus?.max_aoi_sq_km || 2,
        storage: window.sessionStorage,
        storageKey: window.GeoprocessingAoiModule.buildAoiDraftStorageKey(
          window.VillageAuth?.getCurrentUser?.()?.id,
          processingContext.villageId
        )
      });
      villagePreviewController = window.VillagePreviewModule.createVillagePreviewController({
        map: planMap,
        ol: window.__OL__
      });
      geoprocessingResultPreview = window.GeoprocessingResultLayersModule.createResultLayerPreview({
        map: planMap,
        ol: window.__OL__,
        fetchJson: async (artifact) => {
          const signed = await client.createArtifactUrl(artifact.storage_path);
          const url = signed?.signedUrl || signed?.signedURL;
          if (!url) throw new Error("ARTIFACT_SIGNED_URL_REQUIRED");
          const response = await fetch(url);
          if (!response.ok) throw new Error(`ARTIFACT_DOWNLOAD_${response.status}`);
          return response.json();
        }
      });
      geoprocessingPanel = window.GeoprocessingPanelModule.createGeoprocessingPanel({
        container,
        client,
        aoiController: geoprocessingAoiController,
        courseId: window.CourseModelModule.DEFAULT_COURSE.id,
        teachingProjectId: processingContext.teachingProjectId,
        villageId: processingContext.villageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId,
        spaceId: coursePersonalSpace?.experience_space_id || null,
        datasetId: processingContext.datasetId,
        availability,
        sourceStatus,
        onStartAoi: async () => {
          await window.GeoprocessingContextModule.enterPersonalGeoprocessingSpace({
            personalSpace: coursePersonalSpace,
            spaces,
            villageId: activeVillageContext?.villageId,
            teachingProjectId: activeVillageContext?.teachingProjectId,
            getSpaceById,
            getCurrentSpaceId: () => currentSpaceId,
            selectSpace: handleSpaceSelect,
            switchTo2D: switchTo2DView
          });
          try {
            await villagePreviewController.show(
              processingContext.previewVillageId || window.CourseModelModule.DEFAULT_COURSE.practiceVillageId,
              processingContext.previewResources
            );
          } catch (_) { /* The existing map remains drawable without a published preview. */ }
          if (sourceStatus?.bounds) geoprocessingAoiController.setVillageBounds(sourceStatus.bounds);
        },
        onCompleted: () => showToast("个人图底生产完成，可加载成果预览", "success"),
        onBeforeImport: beginPersonalResultApplication,
        onDiscard: () => geoprocessingResultPreview.clear(),
        onPreview: async (artifacts) => {
          await geoprocessingResultPreview.show(artifacts);
          geoprocessingResultPreview.syncVisibleLayers(getSelectedLayersForCurrentSpace());
          showToast("成果已临时加载到地图", "success");
        },
        onImported: applyImportedPersonalResults
      });
      geoprocessingPanel.mount();
    },
    onTaskSelected: () => {
      activeTheoryPracticeContext = null;
      try { sessionStorage.removeItem(THEORY_PRACTICE_CONTEXT_KEY); } catch (_) { /* optional persistence */ }
      setCourseTaskSidebarExpanded(true);
    },
    onTaskChanged: (context) => {
      activeCourseTaskContext = context;
      updateWorkspaceContextBar(context);
    }
  });
  await courseWorkbench.init();
  return courseWorkbench;
}

async function recordCourseActivity(action, target = {}, metadata = {}) {
  if (!activityLogger || !String(currentUserName || "").trim()) return null;
  const event = await activityLogger.record(action, target, metadata);
  activityLogger.flush().catch(() => {});
  return event;
}

function getValidSpaceId(spaceId, fallback = BASE_SPACE_ID) {
  if (getSpaceById(spaceId)) return spaceId;
  if (getSpaceById(fallback)) return fallback;
  return spaces[0]?.id || BASE_SPACE_ID;
}

function rememberCurrentSpaceForActiveMode() {
  const validSpaceId = getValidSpaceId(currentSpaceId);
  if (isPlanningMode) {
    lastPlanningSpaceId = validSpaceId;
  } else {
    lastCollabSpaceId = validSpaceId;
  }
  saveAppState();
}

function setCurrentSpaceIdAndRemember(spaceId) {
  const nextSpaceId = getValidSpaceId(spaceId);
  if (currentSpaceId !== nextSpaceId) closeSceneStudioWorkspace();
  // 离开现状空间时释放编辑锁
  if (isBaseSpace(currentSpaceId) && currentSpaceId !== nextSpaceId) {
    releaseCurrentSpaceEditLock();
  }
  currentSpaceId = nextSpaceId;
  rememberCurrentSpaceForActiveMode();
}

function normalizeIdentityName(name) {
  const raw = String(name || "").trim();
  if (!raw) return "";
  return raw
    .replace(/^上传者[:：]\s*/i, "")
    .replace(/\s*[（(]你[)）]\s*$/i, "")
    .trim();
}

function isAdminIdentity(name) {
  const user = window.VillageAuth?.getCurrentUser?.() || null;
  if (!user || normalizeIdentityName(name) !== normalizeIdentityName(user.name)) return false;
  return Boolean(window.AccessControlModule?.isAdminUser(user));
}

function getSpaceCreatorName(spaceOrId) {
  const space = typeof spaceOrId === "string" ? getSpaceById(spaceOrId) : spaceOrId;
  if (!space) return "";
  if (space.id === BASE_SPACE_ID) return "系统";
  return normalizeIdentityName(space.creatorName);
}

function canManageSpace(spaceOrId, actorName = currentUserName) {
  if (buildingEditState.isApplyingResults) return false;
  const space = typeof spaceOrId === "string" ? getSpaceById(spaceOrId) : spaceOrId;
  if (!space) return false;
  if (space.spaceType === "formal_shared" && surveyRealtimeState !== "connected") return false;
  const actor = normalizeIdentityName(actorName);
  if (space.id !== BASE_SPACE_ID && isAdminIdentity(actor)) return true;
  if (space.readonly) return false;
  // Personal spaces are already owner-scoped by Supabase RLS. Display-name
  // differences must not disable the owner's attribute editing controls.
  if (space.spaceType === "course_personal") return !!actor;
  if (space.courseGroupId && window.CourseWorkspaceAdapterModule) {
    return window.CourseWorkspaceAdapterModule.canActorAccessGroupSpace(
      space,
      courseWorkbench?.getContext?.() || null,
      isAdminIdentity(actor)
    );
  }
  if (space.id === BASE_SPACE_ID) {
    return !!actor; // 现状空间：登录用户即可编辑
  }
  const creator = getSpaceCreatorName(space);
  if (!creator) return !!actor; // 兼容历史数据：旧空间未记录创建者时，对已登录账号开放编辑
  return !!actor && actor === creator;
}

function canEditCurrentSpace() {
  return canManageSpace(getCurrentSpace());
}

function sync2DSpaceStateTo3D() {
  window.__active2DSpaceId = currentSpaceId || BASE_SPACE_ID;
  window.__get2DSpaces = () => spaces.map((s) => ({ ...s }));
  window.__canManageActive3DSpace = () => canManageSpace(getCurrentSpace());
  window.__isAdmin3DActor = () => isAdminIdentity(currentUserName);
  window.__saveObjectEdits = saveObjectEdits;
  window.__fetchObjectEdits = fetchObjectEdits;
  window.__active2DSelectedCode = currentSelectedObject?.sourceCode || null;
  window.__renameBuildingCodeInDb = renameBuildingCodeInDb;
  window.__loadResolvedGroupPlan = async (context = {}, options = {}) => {
    if (!groupPlanLoader) throw new Error("GROUP_PLAN_LOADER_UNAVAILABLE");
    return groupPlanLoader.load({
      teachingProjectId: context.teachingProjectId || activeVillageContext?.teachingProjectId,
      villageId: context.villageId || activeVillageContext?.villageId,
      spaceId: context.spaceId || getCurrentSpace()?.actualSpaceId || currentSpaceId
    }, options);
  };
  void syncGroupPlanRealtimeSubscription();
  window.__refresh2DBuildingInfo = async (sourceCode) => {
    if (!sourceCode) return;
    if (!plan2dView.classList.contains("active")) return;
    if (!currentSelectedObject || normalizeCode(currentSelectedObject.sourceCode) !== normalizeCode(sourceCode)) return;
    const feature = activeFeature;
    const baseRow = feature?.get("baseRow") || buildFallbackObjectRow(sourceCode, "building", feature?.get("rawFeature"));
    await showObjectInfo(baseRow, "building", sourceCode);
  };
}

function setSpaceSelectedLayers(spaceId, nextLayers) {
  const target = getSpaceById(spaceId);
  if (!target) return;
  target.selectedLayers = [...nextLayers];
  if (String(spaceId) === String(currentSpaceId) && geoprocessingResultPreview?.hasPreview?.()) {
    geoprocessingResultPreview.syncVisibleLayers(nextLayers);
  }
  saveSpacesToStorage({ syncRemote: target.spaceType !== "course_personal" });
}

function getSelectedLayersForCurrentSpace() {
  const space = getCurrentSpace();
  if (!Array.isArray(space?.selectedLayers)) return [];
  const available = new Set(getAvailableLayerKeysForSpace(space));
  return space.selectedLayers.filter((layerKey) => available.has(layerKey));
}

function isBaseSpace(spaceId) {
  return spaceId === BASE_SPACE_ID;
}

function getAvailableLayerKeysForSpace(space) {
  if (!space) return [];
  if (space?.spaceType === "course_personal") {
    return ["figureGround", "building", "road", "water", "contours"];
  }
  return ["figureGround", "building", "road", "water", "contours"];
}

function syncBasemapUIBySpace(spaceId) {
  const currentSpace = getSpaceById(spaceId);
  const selectedLayers = currentSpace?.selectedLayers || [];
  const isFigureGroundMode = selectedLayers.includes("figureGround");
  const basemapVisible = !!currentSpace?.basemapVisible;
  const labelVisible = loadBasemapLabelVisible();

  if (!planOnlineLayer && !planHighResLayer && !planLabelLayer) return;

  const shouldShow = basemapVisible && !isFigureGroundMode;

  if (!shouldShow) {
    if (planOnlineLayer) planOnlineLayer.setVisible(false);
    if (planHighResLayer) planHighResLayer.setVisible(false);
    planVillageTileLayer?.setVisible(false);
    if (planLabelLayer) planLabelLayer.setVisible(false);
    return;
  }

  const zoom = planMap?.getView()?.getZoom?.() ?? 0;
  const useHighRes = zoom >= HIGHRES_SWITCH_ZOOM;

  if (planOnlineLayer) {
    planOnlineLayer.setVisible(true);
  }

  if (planHighResLayer) {
    planHighResLayer.setVisible(useHighRes);
  }
  planVillageTileLayer?.setVisible(useHighRes && !!planVillageTileLayer.getSource());

  if (planLabelLayer) {
    planLabelLayer.setVisible(labelVisible);
  }
}

async function createCopySpace() {
  if (isCreatingSpace) {
    showToast("正在创建空间，请稍候...", "info");
    return;
  }
  if (!currentUserName) {
    showToast("请先登录后再新建空间", "error");
    return;
  }
  isCreatingSpace = true;

  const baseSpace = getSpaceById(BASE_SPACE_ID) || getCurrentSpace();
  const creatorName = normalizeIdentityName(currentUserName);
  const newSpaceTitle = makeUniqueSpaceTitle("规划空间");

  const filtered = (baseSpace?.selectedLayers || []).filter(
    (key) => !["figureGround"].includes(key)
  );

  const newSpace = {
    id: `copy_${Date.now()}`,
    title: newSpaceTitle,
    creatorName,
    createdAt: new Date().toISOString(),
    readonly: false,
    editEnabled: true,
    expanded: true,
    selectedLayers: filtered.length ? Array.from(new Set([...filtered, "road"])) : ["building", "road"],
    basemapVisible: !!baseSpace?.basemapVisible,
    viewMode: "2d"
  };

  try {
    spaces.push(newSpace);
    setCurrentSpaceIdAndRemember(newSpace.id);
    currentSelectedObject = null;
    currentInfoMode = "readonly";
    isCommunityCompact = true;
    buildingEditState.dirtyCodes.clear();
    buildingEditState.deletedCodes.clear();

    saveSpacesToStorage();
    saveAppState();
    sync2DSpaceStateTo3D();

    renderSpaceList();
    syncBasemapUIBySpace(newSpace.id);

    await switchTo2DView();
    showPlan2DOverview();
    showToast("空间已创建，正在初始化建筑/道路数据...", "info");

    const targetSpaceId = newSpace.id;
    Promise.resolve().then(async () => {
      try {
        await seedBuildingsForCopySpace(targetSpaceId);
        try {
          await seedRoadsForCopySpace(targetSpaceId);
        } catch (roadError) {
          console.warn("复制空间道路初始化失败（已跳过，不影响空间创建）：", roadError);
          showToast("道路初始化失败，已跳过；可继续编辑建筑。", "info");
        }
        try { await seedWaterForCopySpace(targetSpaceId); } catch (e) { console.warn("水体初始化失败（已跳过）：", e); }

        if (currentSpaceId === targetSpaceId) {
          await refresh2DOverlay({ forceFullRebuild: true });
        }

        if (
          model3dView.classList.contains("active") &&
          window.Village3D &&
          typeof window.Village3D.reload === "function"
        ) {
          await window.Village3D.reload();
        }

        showToast("空间初始化完成。", "success");
      } catch (seedError) {
        console.error("后台初始化复制空间失败：", seedError);
        showToast(`空间已创建，但初始化失败：${seedError?.message || seedError}`, "error");
      }
    });
  } catch (error) {
    console.error(error);
    alert(`复制空间创建失败：${error?.message || "建筑初始化入库未成功，请查看控制台。"}`);
  } finally {
    isCreatingSpace = false;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function isCommunityTaskPhotoRequired(category) {
  return COMMUNITY_TASK_REQUIRED_PHOTO_CATEGORIES.has(String(category || "").trim());
}

function getCommunityTaskPhotoObjectCode(taskId) {
  return `TASK_${taskId}`;
}

function getTodayTimeRangeIso() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function pickImageFile() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";
    let done = false;

    const cleanup = () => {
      input.removeEventListener("change", onChange);
      window.removeEventListener("focus", onWindowFocus);
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    const finish = (file) => {
      if (done) return;
      done = true;
      cleanup();
      resolve(file || null);
    };

    const onChange = () => {
      finish(input.files?.[0] || null);
    };

    const onWindowFocus = () => {
      setTimeout(() => {
        if (!done && (!input.files || input.files.length === 0)) {
          finish(null);
        }
      }, 1200);
    };

    input.addEventListener("change", onChange, { once: true });
    window.addEventListener("focus", onWindowFocus, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

function getCommunityTasksModule() {
  if (!window.CommunityTasksModule) {
    throw new Error("community-tasks.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.CommunityTasksModule;
}

function buildCommunityTaskDeps() {
  return {
    COMMUNITY_TASKS_TABLE,
    POINTS_LEDGER_TABLE,
    USER_STATS_TABLE,
    OBJECT_EDITS_TABLE,
    COMMUNITY_TASK_PHOTO_OBJECT_TYPE,
    COMMUNITY_DAILY_POINTS_CAP,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    getContext: () => ({
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
      spaceType: getCurrentSpace()?.spaceType || ""
    }),
    assertSurveyDownstreamReady,
    getCommunityGameTablesReady: () => communityGameTablesReady,
    setCommunityGameTablesReady: (next) => {
      communityGameTablesReady = !!next;
    },
    getCurrentUserName: () => currentUserName,
    getCurrentSpaceId: () => currentSpaceId,
    getCommunityTasksCache: () => communityTasksCache,
    getTodayTimeRangeIso,
    getBuildingSpaceCacheKey,
    isCommunityGameTableMissingError,
    invalidateCommunityTaskCache,
    fetchObjectPhotos,
    uploadObjectPhoto,
    deleteObjectPhoto,
    getCommunityTaskPhotoObjectCode,
    getCommunityTaskTypeMeta,
    pickImageFile,
    customConfirm,
    customPrompt,
    showToast,
    refresh2DOverlay,
    refreshCommunityScoreBadge,
    refreshCommunityMessageBoard,
    formatDateTime,
    escapeHtml
  };
}

function getMapStyleModule() {
  if (!window.MapStyleModule) {
    throw new Error("map-style.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.MapStyleModule;
}

function buildMapStyleDeps() {
  return {
    VILLAGE_FILL_LAYER_KEY,
    VILLAGE_FILL_COLOR,
    getOL: () => window.__OL__,
    isActiveFeature: (feature) => activeFeature === feature,
    isHoveredFeature: (feature) => hoverFeature === feature,
    getSelectedLayersForCurrentSpace,
    getContourLabelsVisible: () => getCurrentSpace()?.contourLabelsVisible === true,
    getRoadDisplayStrokeWidth,
    getSmoothedRoadLineGeometry,
    getIsPlanningMode: () => isPlanningMode
  };
}

function getSpacePanelModule() {
  if (!window.SpacePanelModule) {
    throw new Error("space-panel.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.SpacePanelModule;
}

function buildSpacePanelDeps() {
  return {
    BASE_SPACE_ID,
    getSpaceListEl: () => spaceList,
    getIsSpaceSidebarExpanded: () => isSpaceSidebarExpanded,
    getSpaces: () => spaces,
    getCurrentSpace: () => getCurrentSpace(),
    getCurrentSpaceId: () => currentSpaceId,
    getAvailableLayerKeysForSpace,
    getLayerConfigs: () => layerConfigs,
    getProjectSettingsSection: () => projectSettingsSection,
    getIsCommunityCompact: () => isCommunityCompact,
    getIsPlanningMode: () => isPlanningMode,
    getCurrentUserName: () => currentUserName,
    getSpaceCreatorName,
    canManageSpace,
    escapeHtml,
    loadBasemapLabelVisible,
    resolveGeometryEditLayer,
    setCurrentGeometryEditLayer: (layerKey) => {
      currentGeometryEditLayer = layerKey;
    },
    bindSpaceListEvents,
    ensureBuildingEditorToolbar,
    ensureCommunityBuildPanel,
    updateBuildingEditorToolbarState,
    refreshCommunityScoreBadge,
    canFreezeSnapshot: canFreezeCurrentSnapshot,
    refreshVersionManagerPanel
  };
}

function getSpacePanelEventsModule() {
  if (!window.SpacePanelEventsModule) {
    throw new Error("space-panel-events.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.SpacePanelEventsModule;
}

function buildSpacePanelEventsDeps() {
  return {
    BASE_SPACE_ID,
    getCurrentSpaceId: () => currentSpaceId,
    onManualContextChange: clearTheoryPracticeContext,
    setCurrentSpaceId: (spaceId) => {
      setCurrentSpaceIdAndRemember(spaceId);
    },
    getLastPlanningSpaceId: () => getValidSpaceId(lastPlanningSpaceId),
    getLastCollabSpaceId: () => getValidSpaceId(lastCollabSpaceId),
    rememberCurrentSpaceForActiveMode,
    getCurrentSpace: () => getCurrentSpace(),
    getSpaces: () => spaces,
    setSpaces: (nextSpaces) => {
      spaces = Array.isArray(nextSpaces) ? nextSpaces : spaces;
    },
    getSpaceById,
    canManageSpace,
    isSpaceTitleDuplicate,
    getDefaultSpaces,
    getPlan2dViewEl: () => plan2dView,
    getAvailableLayerKeysForSpace,
    getCurrentGeometryEditLayer: () => currentGeometryEditLayer,
    setCurrentGeometryEditLayer: (layerKey) => {
      currentGeometryEditLayer = layerKey;
    },
    getBuildingEditState: () => buildingEditState,
    setCurrentSelectedObject: (obj) => {
      currentSelectedObject = obj;
    },
    setCurrentInfoMode: (mode) => {
      currentInfoMode = mode;
    },
    getIsCommunityCompact: () => isCommunityCompact,
    setIsCommunityCompact: (next) => {
      isCommunityCompact = !!next;
      saveAppState();
    },
    getIsTeachingExpanded: () => isTeachingExpanded,
    setIsTeachingExpanded: (next) => {
      isTeachingExpanded = !!next;
      saveAppState();
    },
    getIsPlanningMode: () => isPlanningMode,
    setIsPlanningMode: (next) => {
      isPlanningMode = !!next;
      saveAppState();
    },
    handleSpaceSelect,
    renderSpaceList,
    saveSpacesToStorage,
    sync2DSpaceStateTo3D,
    clearBuildingInteractions,
    switchTo2DView,
    switchTo3DView,
    setSpaceSelectedLayers,
    resolveGeometryEditLayer,
    ensureSelectedLayersLoaded,
    syncBasemapUIBySpace,
    refresh2DOverlay,
    getPlanVectorLayer: () => planVectorLayer,
    showPlan2DOverview,
    customPrompt,
    customConfirm,
    showToast,
    isBaseSpace,
    deleteSpaceFromSupabase,
    refreshVersionManagerPanel,
    toggleInitialBaseline,
    freezeCurrentSnapshot
  };
}

function getViewSwitcherModule() {
  if (!window.ViewSwitcherModule) {
    throw new Error("view-switcher.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.ViewSwitcherModule;
}

let village3DLoadPromise = null;

function loadScriptOnce(src, id) {
  return new Promise((resolve, reject) => {
    if (id && document.getElementById(id)) {
      const existing = document.getElementById(id);
      if (existing.dataset.loaded === "1") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`脚本加载失败：${src}`)), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    if (id) script.id = id;
    script.onload = () => {
      script.dataset.loaded = "1";
      resolve();
    };
    script.onerror = () => {
      script.remove();
      reject(new Error(`脚本加载失败：${src}`));
    };
    document.body.appendChild(script);
  });
}

function loadStyleOnce(href, id) {
  if (id && document.getElementById(id)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  if (id) link.id = id;
  document.head.appendChild(link);
}

async function ensureVillage3DLoaded() {
  if (window.Village3D && typeof window.Village3D.enter === "function") {
    return window.Village3D;
  }
  if (village3DLoadPromise) return village3DLoadPromise;

  village3DLoadPromise = (async () => {
    window.CESIUM_BASE_URL = "assets/vendor/cesium-1.118.0/";
    loadStyleOnce(
      "assets/vendor/cesium-1.118.0/Widgets/widgets.css",
      "cesium-widgets-css"
    );

    if (!window.Cesium) {
      await loadScriptOnce("assets/vendor/cesium-1.118.0/Cesium.js", "cesium-runtime-script");
    }

    await loadScriptOnce("features/3d/reality-inset.js?v=20261029-object-details", "reality-inset-script");
    await loadScriptOnce("features/models/group-model-library.js?v=20261020-unified-routing", "group-model-library-script");
    await loadScriptOnce("app-3d.js?v=20261125-shenjing-tiles", "village-3d-script");

    if (!window.Village3D || typeof window.Village3D.enter !== "function") {
      throw new Error("3D 模块加载完成但未找到 Village3D.enter。");
    }
    return window.Village3D;
  })().catch((error) => {
    village3DLoadPromise = null;
    throw error;
  });

  return village3DLoadPromise;
}

function getSceneStudioActiveView() {
  if (overviewView?.classList.contains("active")) return "overview";
  return model3dView?.classList.contains("active") ? "model3d" : "plan2d";
}

function getSceneStudioVillageBoundary() {
  const georef = activeBasemapGeoref || BASEMAP_GEOREF;
  if (![georef?.minX, georef?.minY, georef?.maxX, georef?.maxY].every(Number.isFinite)) return null;
  return {
    type: "Polygon",
    coordinates: [[
      [georef.minX, georef.minY], [georef.maxX, georef.minY],
      [georef.maxX, georef.maxY], [georef.minX, georef.maxY], [georef.minX, georef.minY]
    ]]
  };
}

function serializeSceneStudioBaselineFeature(feature) {
  const format = new window.ol.format.GeoJSON();
  const projection = planMap?.getView?.().getProjection?.();
  return format.writeFeatureObject(feature, {
    featureProjection: projection || "EPSG:4326",
    dataProjection: "EPSG:4326"
  });
}

function readSceneStudioPlatformState() {
  const authUser = window.VillageAuth?.getCurrentUser?.() || null;
  const courseContext = courseWorkbench?.getContext?.() || {};
  const role = isAdminIdentity(authUser?.name) ? "admin" : String(authUser?.role || authUser?.profile_role || "student").toLowerCase();
  const group = role === "admin" ? null : (courseContext.group || (activeAdminGroupPlanContext?.groupId ? { id: activeAdminGroupPlanContext.groupId } : null));
  const space = getCurrentSpace() || null;
  const course = window.CourseModelModule?.DEFAULT_COURSE || {};
  return {
    activeView: getSceneStudioActiveView(),
    user: authUser,
    role,
    teachingProjectId: activeVillageContext?.teachingProjectId || space?.teachingProjectId || course.teachingProjectId,
    courseId: activeVillageContext?.project?.courseId || space?.courseId || course.id,
    villageId: activeVillageContext?.villageId || space?.villageId || course.practiceVillageId,
    group,
    space: space ? { ...space, baselineRevision: Number(space.baselineRevision ?? space.revision ?? window.__buildingGeometryRevision ?? 0) || 0 } : null,
    baselineRevision: Number(window.__buildingGeometryRevision || 0),
    baselineFeatures: planVectorSource?.getFeatures?.() || [],
    serializeFeature: serializeSceneStudioBaselineFeature,
    villageBoundary: getSceneStudioVillageBoundary()
  };
}

function chooseSceneStudioFile() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".glb,model/gltf-binary";
    input.multiple = false;
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      resolve(file ? { file } : null);
    }, { once: true });
    input.addEventListener("cancel", () => resolve(null), {once:true});
    input.click();
  });
}

let sceneStudioTopViewThumbnailer = null;

function getSceneStudioTopViewThumbnailer() {
  if (!sceneStudioTopViewThumbnailer && window.ModelTopViewThumbnailModule?.createModelTopViewThumbnailer && window.Cesium) {
    sceneStudioTopViewThumbnailer = window.ModelTopViewThumbnailModule.createModelTopViewThumbnailer({
      Cesium: window.Cesium,
      document,
      size: 256
    });
  }
  return sceneStudioTopViewThumbnailer;
}

async function resolveSceneStudioAssetUrl(asset, options = {}) {
  if (options.variant === 'top' && (asset?.topViewPath || asset?.metadata?.topViewPath)) {
    const {data,error}=await supabaseClient.storage.from('scene-assets').createSignedUrl(asset.topViewPath || asset.metadata.topViewPath,3600);
    if(error)throw error;return data.signedUrl;
  }
  if (options.variant === 'low' && asset?.metadata?.lowStoragePath) {
    const {data,error}=await supabaseClient.storage.from('scene-assets').createSignedUrl(asset.metadata.lowStoragePath,3600);
    if(error)throw error;return data.signedUrl;
  }
  if (asset?.url) return asset.url;
  if (!asset?.storagePath) throw new Error("素材缺少本地地址或存储路径");
  const { data, error } = await supabaseClient.storage.from("scene-assets").createSignedUrl(asset.storagePath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

async function generateSceneStudioTopView(assetOrFile, services = null) {
  const thumbnailer = getSceneStudioTopViewThumbnailer();
  if (!thumbnailer) return { ok: false, code: "TOP_VIEW_RENDERER_UNAVAILABLE", message: "俯视图渲染器不可用" };
  if (typeof assetOrFile?.arrayBuffer === "function") return thumbnailer.generate(assetOrFile);
  return thumbnailer.generateFromUrl(await (services ? services.resolveAssetUrl(assetOrFile) : resolveSceneStudioAssetUrl(assetOrFile)));
}

async function uploadSceneStudioAsset({ assetLibrary, client, context, services = null }) {
  if (!services && !supabaseClient?.storage) return { ok: false, code: "STORAGE_UNAVAILABLE", message: "素材存储服务不可用" };
  const selectedFiles = await chooseSceneStudioFile();
  const file = selectedFiles?.file;
  if (!file) return { ok: false, code: "CANCELLED" };
  const displayName = await customPrompt("请输入素材名称", file.name.replace(/\.glb$/i, ""), "上传 3D 素材", { maxLength: 100 });
  if (displayName === null) return { ok: false, code: "CANCELLED" };
  const allowed = ["tree", "shrub", "bench", "table", "light", "bin", "sign", "sculpture", "fitness", "pavilion", "pergola", "bus-stop", "stall", "stage", "play-equipment"];
  const category = await customPrompt(`输入素材类别：${allowed.join(" / ")}`, "sculpture", "设置素材类别", {
    maxLength: 40,
    validate: (value) => allowed.includes(String(value).trim()) ? "" : "请输入列表中的英文类别"
  });
  if (category === null) return { ok: false, code: "CANCELLED" };
  const storageBucket = services ? null : supabaseClient.storage.from("scene-assets");
  const library = services ? {upload:(file,input)=>services.uploadAsset({file,...input})} : assetLibrary.createAssetLibrary({
    dataClient: client,
    storage: {
      upload: (path, data, options) => storageBucket.upload(path, data, options),
      remove: (paths) => storageBucket.remove(paths),
      createSignedUrl: (path, expiresIn) => storageBucket.createSignedUrl(path, expiresIn)
    }
  });
  const placementKind = ["pavilion", "pergola", "bus-stop", "stall", "stage", "play-equipment"].includes(category) ? "structure" : "asset";
  showToast("正在自动准备轻量模型并保留原文件，请稍候…", "info");
  const topView = await generateSceneStudioTopView(file);
  if (!topView.ok) console.warn("上传模型的二维俯视图生成失败，将使用分类符号：", topView.message);
  const result = await library.upload(file, {
    kind: "model", scope: context.scopeKind === "admin_sandbox" ? "personal" : "group", ownerId: context.scopeKind === "admin_sandbox" ? context.userId : context.groupId, courseId: context.courseId,
    groupId: context.groupId, ownerUserId: context.userId, displayName,
    topViewBlob: topView.ok ? topView.blob : null,
    metadata: { category, placementKind, ...(!topView.ok ? { topViewStatus: "fallback" } : {}) }, license: "student-provided"
  });
  if (!result.ok) {
    showToast(result.message || "素材上传失败", "error");
    return result;
  }
  const asset = assetLibrary.toCatalogAsset(result.data);
  if (asset.topViewPath) {
    try {
      asset.topViewUrl = services ? await services.resolveAssetUrl(asset,{variant:'top'}) : await resolveSceneStudioAssetUrl({ storagePath: asset.topViewPath });
    } catch (error) {
      console.warn("读取已上传的二维俯视图失败，将暂时使用本地预览：", error);
      if (topView.ok) asset.topViewUrl = services ? services.createObjectURL(topView.blob) : URL.createObjectURL(topView.blob);
    }
  }
  showToast(context.scopeKind === "admin_sandbox" ? "轻量版本已自动准备，素材已加入你的个人素材库，可在场景中放置" : "轻量版本已自动准备，素材已加入本小组素材库，可在场景中放置", "success");
  return { ...result, asset };
}

async function captureSceneStudioPreview(context, projectId) {
  const canvas = sceneStudioMount?.querySelector?.("canvas");
  if (!canvas?.toBlob || !supabaseClient?.storage) return null;
  sceneStudioMount.classList.add("is-capturing");
  try {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png", .86));
    if (!blob) return null;
    const path = context.scopeKind === "admin_sandbox"
      ? `personal/${context.userId}/${projectId}/${Date.now()}.png`
      : `group/${context.groupId}/${projectId}/${Date.now()}.png`;
    const { error } = await supabaseClient.storage.from("scene-version-previews").upload(path, blob, { contentType: "image/png", upsert: false });
    if (error) throw error;
    return path;
  } catch (error) {
    console.warn("场景里程碑预览生成失败，将继续保存无预览版本：", error);
    return null;
  } finally {
    sceneStudioMount.classList.remove("is-capturing");
  }
}

async function createSceneStudioMilestone({ document: sceneDocument, client, context, services = null }) {
  const label = await customPrompt("为当前阶段命名（1–40 个字符）", "方案里程碑", "创建里程碑", {
    maxLength: 40,
    validate: (value) => String(value).trim().length >= 1 ? "" : "里程碑名称不能为空"
  });
  if (label === null) return { ok: false, code: "CANCELLED" };
  const description = await customPrompt("可选：说明本阶段的设计意图或主要变化", "", "里程碑说明", { maxLength: 500, required: false });
  if (description === null) return { ok: false, code: "CANCELLED" };
  let result;
  if (services) {
    let previewBlob = null;
    sceneStudioMount?.classList?.add('is-capturing');
    try { const canvas = sceneStudioMount?.querySelector?.('canvas');if(canvas?.toBlob)previewBlob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png',.86)); }
    catch { previewBlob = null; }
    finally { sceneStudioMount?.classList?.remove('is-capturing'); }
    result=await services.createMilestone({document:sceneDocument,label:label.trim(),description:description.trim(),previewBlob});
  } else {
    const previewPath = await captureSceneStudioPreview(context, sceneDocument.projectId);
    result = await client.createVersion({ document: sceneDocument, label: label.trim(), description: description.trim(), previewPath });
  }
  showToast(result.ok ? "里程碑已保存" : (result.message || "里程碑保存失败"), result.ok ? "success" : "error");
  return result;
}

function downloadSceneStudioLocalCopy(sceneDocument) {
  const blob = new Blob([JSON.stringify(sceneDocument, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `scene-local-copy-${sceneDocument.projectId || Date.now()}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function restoreSceneStudioViewportTargets() {
  if (map2dEl && sceneStudioMapHome && map2dEl.parentNode !== sceneStudioMapHome) sceneStudioMapHome.appendChild(map2dEl);
  if (cesiumContainerEl && sceneStudioCesiumHome && cesiumContainerEl.parentNode !== sceneStudioCesiumHome) sceneStudioCesiumHome.appendChild(cesiumContainerEl);
  planMap?.setTarget?.(map2dEl);
  planMap?.updateSize?.();
  window.Village3D?.getViewer?.()?.resize?.();
}

function syncSceneStudioPlatformView(viewKey) {
  if (switchMainView(viewKey) === false) return;
  const space = getCurrentSpace();
  if (space && (viewKey === "plan2d" || viewKey === "model3d")) {
    space.viewMode = viewKey === "model3d" ? "3d" : "2d";
  }
  renderSpaceList();
}

function closeSceneStudioWorkspace() {
  restoreSceneStudioViewportTargets();
  sceneStudioPlatformBridge?.close?.();
  sceneStudioFocusMode?.exit?.();
  syncSceneStudioPlatformView("plan2d");
  planMap?.setTarget?.(map2dEl);
  planMap?.updateSize?.();
  requestAnimationFrame(() => {
    planMap?.setTarget?.(map2dEl);
    planMap?.updateSize?.();
  });
}

function ensureSceneStudioFocusMode() {
  if (sceneStudioFocusMode || !window.SceneStudioFocusModeModule) return sceneStudioFocusMode;
  sceneStudioFocusMode = window.SceneStudioFocusModeModule.createSceneStudioFocusMode({
    body: document.body,
    chromeElements: [
      document.querySelector(".detail-panel"),
      rightPanelToggleBtn,
      workspaceContextBar,
      projectSettingsDrawer
    ],
    getRealityVisible: () => window.Village3D?.isRealityInsetVisible?.() ?? !document.getElementById("reality3dPanel")?.classList.contains("is-hidden"),
    setRealityVisible: (visible) => window.Village3D?.setRealityInsetVisible?.(visible)
  });
  return sceneStudioFocusMode;
}

function renderSceneStudioViewport(model, root) {
  const canvas = root.querySelector?.(".scene-studio-canvas");
  if (!canvas) return;
  if (model.mode === "3d" && cesiumContainerEl) {
    if (cesiumContainerEl.parentNode !== canvas) canvas.appendChild(cesiumContainerEl);
    window.Village3D?.getViewer?.()?.resize?.();
    window.Village3D?.getViewer?.()?.scene?.requestRender?.();
  } else if (map2dEl) {
    if (map2dEl.parentNode !== canvas) canvas.appendChild(map2dEl);
    planMap?.setTarget?.(map2dEl);
    planMap?.updateSize?.();
  }
}

function buildSceneStudioOpenOptions(context, runtimeOptions = {}) {
  const sceneServices = window.VillageBusinessServices?.scene?.createServices({context,storage:localStorage});
  const ensureScene3D = window.SceneStudioStartupModule.create3DReadiness({
    load: ensureVillage3DLoaded,
    preparedApi: runtimeOptions.prepared3D || null
  });
  return {
    root: sceneStudioMount,
    context,
    services: sceneServices,
    supabaseClient,
    map: planMap,
    ol: window.ol,
    storage: localStorage,
    onPanelRender: renderSceneStudioViewport,
    onModeChange: async (mode) => {
      syncSceneStudioPlatformView(mode === "3d" ? "model3d" : "plan2d");
      if (mode === "3d") {
        await ensureScene3D();
      } else {
        await ensurePlanMap();
        planMap?.updateSize?.();
      }
    },
    onClose: closeSceneStudioWorkspace,
    onUploadAsset: sceneServices ? args=>uploadSceneStudioAsset({...args,services:sceneServices}) : uploadSceneStudioAsset,
    onMilestone: sceneServices ? args=>createSceneStudioMilestone({...args,services:sceneServices}) : createSceneStudioMilestone,
    onKeepLocalCopy: downloadSceneStudioLocalCopy,
    confirmAction: (message) => customConfirm(message),
    confirmBaselineUpgrade: () => customConfirm("平台现状数据已更新。是否保留旧方案，并基于新版现状另建一个方案分支？"),
    onProjectRestored: () => {
      closeSceneStudioWorkspace();
      window.setTimeout(() => void openSceneStudioWorkspace(), 0);
    },
    onStatus: (status) => showToast(status?.message || status?.code || "公共空间设计状态已更新", status?.level === "error" ? "error" : "info"),
    assetResolver: sceneServices ? (asset,options)=>sceneServices.resolveAssetUrl(asset,options) : resolveSceneStudioAssetUrl,
    topViewGenerator: async (asset) => {
      const result = await generateSceneStudioTopView(asset,sceneServices);
      if (!result.ok) console.warn("二维素材俯视图生成失败：", asset?.id, result.code, result.message, result.stack || "");
      return result.ok ? (sceneServices ? sceneServices.createObjectURL(result.blob) : URL.createObjectURL(result.blob)) : null;
    },
    ensure3D: async () => {
      const api = await ensureScene3D();
      syncSceneStudioPlatformView("model3d");
      return { Cesium: window.Cesium, viewer: api.getViewer() };
    }
  };
}

function ensureSceneStudioPlatformBridge() {
  if (sceneStudioPlatformBridge || !sceneStudioMount || !window.ScenePlatformBridgeModule || !window.SceneEditStudio) return sceneStudioPlatformBridge;
  sceneStudioPlatformBridge = window.ScenePlatformBridgeModule.createPlatformBridge({
    studioApi: window.SceneEditStudio,
    mount: sceneStudioMount,
    readState: readSceneStudioPlatformState,
    buildOptions: (context, runtimeOptions) => buildSceneStudioOpenOptions(context, runtimeOptions),
    onFocusChange: (active) => active ? ensureSceneStudioFocusMode()?.enter() : ensureSceneStudioFocusMode()?.exit()
  });
  return sceneStudioPlatformBridge;
}

async function openSceneStudioWorkspace() {
  const user = window.VillageAuth?.getCurrentUser?.();
  if (user?.id && !isAdminIdentity(user.name)) {
    const inContext = space => space.teachingProjectId === activeVillageContext?.teachingProjectId
      && space.villageId === activeVillageContext?.villageId;
    const isPractice = activeVillageContext?.villageRole === "practice";
    const groupId = courseWorkbench?.getContext?.()?.group?.id;
    if (!isPractice && !groupId) return showToast("请先加入本学期小组，再进入正式村庄场景设计。", "info");
    const target = isPractice
      ? spaces.find(space => inContext(space) && space.spaceType === "practice_personal" && space.ownerId === user.id)
      : spaces.find(space => inContext(space) && space.spaceType === "group_plan" && space.courseGroupId === groupId)
        || spaces.find(space => inContext(space) && space.spaceType === "formal_shared");
    if (!target) return showToast(isPractice ? "请先创建个人体验空间，再进入场景设计。" : "当前村庄缺少可用的方案基底，请刷新村庄后重试。", "info");
    if (getCurrentSpace()?.id !== target.id) {
      if (hasUnsavedGeometryEdits()) return showToast("请先处理当前地图草稿，再进入场景设计。", "info");
      await handleSpaceSelect(target.id);
    }
    if (getCurrentSpace()?.id !== target.id) return;
  }
  const previousView = getSceneStudioActiveView();
  sceneStudioMapHome ||= map2dEl?.parentNode || null;
  sceneStudioCesiumHome ||= cesiumContainerEl?.parentNode || null;
  const focusMode = ensureSceneStudioFocusMode();
  focusMode?.enter?.();
  if (sceneStudioMount) {
    sceneStudioMount.hidden = false;
    sceneStudioMount.innerHTML = `
      <div class="scene-studio-loading" role="status" aria-live="polite">
        <span class="scene-studio-loading-spinner" aria-hidden="true"></span>
        <strong>正在准备公共空间设计工作室</strong>
        <span>正在并行加载二维现状与三维场景…</span>
      </div>
    `;
  }
  const restoreOpeningView = () => {
    restoreSceneStudioViewportTargets();
    if (sceneStudioMount) sceneStudioMount.hidden = true;
    focusMode?.exit?.();
    syncSceneStudioPlatformView(previousView);
  };
  try {
    syncSceneStudioPlatformView("model3d");
    const startup = window.SceneStudioStartupModule;
    let prepared3D;
    if (startup?.startSceneStudioPreparation) {
      const preparation = startup.startSceneStudioPreparation({
        ensurePlanMap, ensureSelectedLayersLoaded, refresh2DOverlay, ensureVillage3DLoaded
      });
      await preparation.baselineReady;
      prepared3D = preparation.threeDReady;
    } else {
      const api = startup?.prepareSceneStudio
        ? await startup.prepareSceneStudio({ ensurePlanMap, ensureSelectedLayersLoaded, refresh2DOverlay, ensureVillage3DLoaded })
        : await ensureVillage3DLoaded();
      if (!startup?.prepareSceneStudio) await api.enter();
      prepared3D = api;
    }
    const bridge = ensureSceneStudioPlatformBridge();
    if (!bridge) {
      restoreOpeningView();
      return showToast("公共空间设计模块尚未加载", "error");
    }
    const result = await bridge.open(undefined, { prepared3D });
    if (!result.ok) {
      restoreOpeningView();
      showToast(result.message || "公共空间设计工作台启动失败", "error");
      return result;
    }
    showToast("已进入公共空间设计工作室", "success");
    return result;
  } catch (error) {
    restoreOpeningView();
    throw error;
  }
}

function buildViewSwitcherDeps() {
  return {
    BASEMAP_GEOREF,
    DEFAULT_VILLAGE_VIEW_ZOOM,
    getCurrentSpaceId: () => currentSpaceId,
    setCurrentSpaceId: (spaceId) => {
      setCurrentSpaceIdAndRemember(spaceId);
    },
    getCurrentSpace: () => getCurrentSpace(),
    getCurrentSelectedObject: () => currentSelectedObject,
    setCurrentSelectedObject: (obj) => {
      currentSelectedObject = obj;
    },
    setCurrentInfoMode: (mode) => {
      currentInfoMode = mode;
    },
    setCurrentGeometryEditLayer: (layerKey) => {
      currentGeometryEditLayer = layerKey;
    },
    getSelectedLayersForCurrentSpace,
    resolveGeometryEditLayer,
    saveSpacesToStorage,
    sync2DSpaceStateTo3D,
    renderSpaceList,
    ensureBuildingEditorToolbar,
    ensureCommunityBuildPanel,
    updateBuildingEditorToolbarState,
    clearBuildingInteractions,
    syncBasemapUIBySpace,
    setActiveStoryItem,
    switchMainView,
    update2DStatusText,
    setPlanMapLoadingState,
    ensurePlanMap,
    getInfoPanel: () => infoPanel,
    ensureSelectedLayersLoaded,
    refresh2DOverlay,
    refreshCommunityScoreBadge,
    refreshCommunityMessageBoard,
    getIsPlanningMode: () => isPlanningMode,
    findFeatureBySourceCode,
    setActiveFeature: doSetActiveFeature,
    getPlanVectorLayer: () => planVectorLayer,
    buildFallbackObjectRow,
    showObjectInfo,
    getStatusBadge: () => statusBadge,
    getDetailSubtitle: () => detailSubtitle,
    getActiveBasemapGeoref: () => activeBasemapGeoref,
    escapeHtml,
    ensureVillage3DLoaded
  };
}

function getDataServiceModule() {
  if (!window.DataServiceModule) {
    throw new Error("data-service.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.DataServiceModule;
}

async function acquireCurrentSpaceEditLock() {
  const spaceId = currentSpaceId || BASE_SPACE_ID;
  if (!isBaseSpace(spaceId)) return { success: true };
  if (!currentUserName) return { success: false, reason: "未登录" };
  return getDataServiceModule().acquireSpaceEditLock(buildDataServiceDeps(), spaceId, currentUserName);
}

async function releaseCurrentSpaceEditLock() {
  const spaceId = currentSpaceId || BASE_SPACE_ID;
  if (!isBaseSpace(spaceId)) return;
  return getDataServiceModule().releaseSpaceEditLock(buildDataServiceDeps(), spaceId);
}

function buildDataServiceDeps() {
  return {
    OBJECT_EDITS_TABLE,
    OBJECT_PHOTOS_TABLE,
    PHOTO_BUCKET,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    getContext: () => ({
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
      spaceType: getCurrentSpace()?.spaceType || ""
    }),
    getSurveyReview: (layerKey, objectCode) => getSurveyReviewClient().getReview(layerKey, objectCode),
    canUseSurveyDownstreamActions: (review) => window.SurveyReviewModelModule.canUseDownstreamActions(review),
    assertSurveyDownstreamReady,
    normalizeIdentityName,
    normalizeCode
  };
}

function getSurveyReviewClient() {
  if (!window.SurveyReviewClientModule || !window.SurveyReviewModelModule) {
    throw new Error("SURVEY_REVIEW_MODULE_REQUIRED");
  }
  if (!surveyReviewClient) {
    surveyReviewClient = window.SurveyReviewClientModule.createSurveyReviewClient({
      supabaseClient,
    services: window.VillageBusinessServices,
      getContext: () => ({
        teachingProjectId: activeVillageContext?.teachingProjectId,
        villageId: activeVillageContext?.villageId,
        spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
        spaceType: getCurrentSpace()?.spaceType || ""
      })
    });
  }
  return surveyReviewClient;
}

function surveyReviewKey(layerKey, objectCode) {
  return `${String(layerKey || "").trim()}:${String(objectCode || "").trim()}`;
}

function usesSharedSurveyGeometryWorkflow(layerKey) {
  return ["practice_shared", "formal_shared"].includes(getCurrentSpace()?.spaceType)
    && ["building", "road", "water"].includes(String(layerKey || ""));
}

async function getSurveyGeometryEvidence(layerKey, objectCode, action) {
  if (!usesSharedSurveyGeometryWorkflow(layerKey)) return {};
  const lockKey = buildDirtyFeatureKey(layerKey, objectCode);
  const lock = buildingEditState.activeFeatureLocks.get(lockKey);
  if (!lock?.lockToken) throw new Error("FEATURE_LOCK_REQUIRED");
  const review = action === "add" ? null : (
    surveyReviewByKey.get(surveyReviewKey(layerKey, objectCode))
    || await getSurveyReviewClient().getReview(layerKey, objectCode)
  );
  if (buildingEditState.activeFeatureLocks.get(lockKey) !== lock) throw new Error("FEATURE_LOCK_REQUIRED");
  if (action !== "add" && !review) throw new Error("SURVEY_FEATURE_NOT_FOUND");
  return {
    expectedGeometryRevision: action === "add"
      ? 0
      : window.SurveyReviewModelModule.normalizeReviewRow(review).geometryRevision,
    lockToken: lock.lockToken
  };
}

function applyCurrentSurveyReviewOverlay() {
  if (!window.SurveyReviewOverlayModule || !planVectorLayer) return;
  const locks = new Map();
  for (const [key, lock] of buildingEditState.activeFeatureLocks.entries()) {
    locks.set(key.replace("::", ":"), lock);
  }
  window.SurveyReviewOverlayModule.applySurveyReviewVisuals({
    layers: [planVectorLayer],
    reviews: surveyReviewByKey,
    locks,
    issues: new Map(),
    activities: surveyActivityByKey,
    focusPending: surveyFocusPending,
    activityFilter: surveyActivityFilter,
    showGeometryStatus: ["practice_shared", "formal_shared"].includes(getCurrentSpace()?.spaceType)
  });
}

function ensureSurveyReviewPanel() {
  if (surveyReviewPanel || !surveyReviewPanelRoot || !window.SurveyReviewPanelModule) {
    return surveyReviewPanel;
  }
  surveyReviewPanel = window.SurveyReviewPanelModule.createSurveyReviewPanel({
    root: surveyReviewPanelRoot,
    onToggleFocus: async (focusPending) => {
      surveyFocusPending = focusPending;
      applyCurrentSurveyReviewOverlay();
    },
    onFilterChange: async (filter) => {
      surveyActivityFilter = filter || "all";
      applyCurrentSurveyReviewOverlay();
    },
    onEditGeometry: async () => {
      await startSelectedSurveyGeometryEdit();
    }
  });
  return surveyReviewPanel;
}

async function startSelectedSurveyGeometryEdit() {
  const feature = activeFeature;
  const layerKey = feature?.get?.("layerKey") || currentSelectedObject?.layerKey;
  if (!feature || !["building", "road", "water"].includes(layerKey)) {
    showToast("请先在地图上选择一个可编辑要素", "info");
    return false;
  }
  if (!canEditCurrentSpace()) {
    showToast("当前空间没有几何编辑权限", "error");
    return false;
  }

  focusGeometryWorkspace();
  showToast("已打开几何修改界面，请自行选择编辑工具。", "success");
  return true;
}

function focusGeometryWorkspace() {
  setProjectSettingsOpen(true, "tools");
  requestAnimationFrame(() => document.querySelector('[data-settings-section="tools"]')?.focus());
}

function setSurveyRealtimeState(state, detail) {
  surveyRealtimeState = state;
  if (surveyReviewPanelRoot) {
    surveyReviewPanelRoot.dataset.connectionState = state;
    if (state !== "disconnected") surveyReviewPanelRoot.title = "";
    else if (detail || !surveyReviewPanelRoot.title) {
      const reason = detail?.status === 403 ? "当前账号没有此空间的订阅权限"
        : detail?.status === 401 ? "登录凭证正在更新，系统会自动重连"
        : "实时连接中断，系统会自动重连并重新读取共享数据";
      surveyReviewPanelRoot.title = `共享数据暂时不同步：${reason}`;
    }
  }
  ensureBuildingEditorToolbar?.();
}

function isSharedSurveyConnectionReady() {
  return !["practice_shared", "formal_shared"].includes(getCurrentSpace()?.spaceType)
    || surveyRealtimeState === "connected";
}

async function syncSurveyRealtimeSubscription() {
  const space = getCurrentSpace();
  const isSharedSurvey = ["practice_shared", "formal_shared"].includes(space?.spaceType);
  if (!isSharedSurvey || !supabaseClient || !window.SurveyRealtimeControllerModule) {
    surveyRealtimeContextKey = "";
    await surveyRealtimeController?.stop?.();
    setSurveyRealtimeState(isSharedSurvey ? "disconnected" : "connected");
    return;
  }
  const context = {
    teachingProjectId: activeVillageContext?.teachingProjectId,
    villageId: activeVillageContext?.villageId,
    spaceId: space.actualSpaceId || currentSpaceId
  };
  const key = `${context.teachingProjectId}:${context.villageId}:${context.spaceId}`;
  if (!context.teachingProjectId || !context.villageId || surveyRealtimeContextKey === key) return;
  surveyRealtimeContextKey = key;
  surveyRealtimeController ||= window.SurveyRealtimeControllerModule.createSurveyRealtimeController({
    client: supabaseClient,
    services: window.VillageBusinessServices,
    loadLatest: async () => {
      if (await refreshSurveyReviewState() === false) throw new Error("SHARED_REFRESH_FAILED");
    },
    onConnectionChange: setSurveyRealtimeState
  });
  await surveyRealtimeController.start(context);
}

async function refreshSurveyReviewState() {
  const space = getCurrentSpace();
  const panel = ensureSurveyReviewPanel();
  const isShared = ["formal_shared", "practice_shared"].includes(space?.spaceType);
  if (!isShared) {
    panel?.hide();
    surveyReviewRows = [];
    surveyReviewByKey = new Map();
    surveyActivityByKey = new Map();
    surveyFocusPending = false;
    surveyActivityFilter = "all";
    applyCurrentSurveyReviewOverlay();
    return;
  }
  try {
    const context = {
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: space.actualSpaceId || currentSpaceId
    };
    const scoped = (table, columns) => supabaseClient
      .from(table).select(columns)
      .eq("teaching_project_id", context.teachingProjectId)
      .eq("village_id", context.villageId)
      .eq("space_id", context.spaceId);
    const activityQueries = window.VillageBusinessServices?.survey
      ? window.VillageBusinessServices.survey.execute('survey.activity',context).then(rows=>rows.map(value=>({status:'fulfilled',value:{data:value}})))
      : supabaseClient && window.SurveyActivityModelModule
      ? Promise.allSettled([
          scoped(OBJECT_EDITS_TABLE, "survey_layer_key,object_type,object_code"),
          scoped(OBJECT_PHOTOS_TABLE, "survey_layer_key,object_type,object_code"),
          scoped(OBJECT_COMMENTS_TABLE, "survey_layer_key,object_type,object_code"),
          scoped(COMMUNITY_TASKS_TABLE, "target_layer_key,target_object_code,status")
        ])
      : Promise.resolve([]);
    let [reviews, activityResults] = await Promise.all([
      getSurveyReviewClient().listReviews(),
      activityQueries
    ]);
    if (
      ["practice_shared", "formal_shared"].includes(space.spaceType)
      && reviews.length === 0
      && ["teacher", "admin"].includes(getCurrentUserRole())
    ) {
      const datasetId = activeVillageContext?.datasetId || space.baseDatasetId || space.base_dataset_id;
      const caches = await Promise.all(["building", "road", "water"].map(async (layerKey) => ({
        layerKey,
        cache: await ensureLayerLoaded(layerKey)
      })));
      const items = caches.flatMap(({ layerKey, cache }) => (cache?.features || [])
        .map((feature) => ({ layerKey, objectCode: String(getFeatureCode(feature, layerKey) || "").trim() }))
        .filter((item) => item.objectCode));
      if (datasetId && items.length > 0) {
        await getSurveyReviewClient().initializeReviews(datasetId, items);
        reviews = await getSurveyReviewClient().listReviews();
      }
    }
    surveyReviewRows = reviews;
    surveyReviewByKey = new Map(surveyReviewRows.map((row) => [
      surveyReviewKey(row.layer_key, row.object_code), row
    ]));
    const rows = activityResults.map((result) => result.status === "fulfilled" && !result.value?.error
      ? (result.value?.data || [])
      : []);
    surveyActivityByKey = window.SurveyActivityModelModule?.buildActivityFlags({
      reviews: surveyReviewRows,
      edits: rows[0],
      photos: rows[1],
      comments: rows[2],
      tasks: rows[3]
    }) || new Map();
    const progress = window.SurveyReviewModelModule.buildSurveyProgress(surveyReviewRows);
    progress.photoCount = rows[1]?.length || 0;
    progress.discussionCount = rows[2]?.length || 0;
    progress.unresolvedIssueCount = (rows[3] || []).filter((row) => row?.status === "pending").length;
    panel?.setProgress(progress, surveyFocusPending);
    applyCurrentSurveyReviewOverlay();
    return true;
  } catch (error) {
    console.warn(
      `刷新几何校核进度失败：${error?.message || error?.code || "UNKNOWN_ERROR"}`,
      error?.code || "",
      error?.details || "",
      error?.hint || ""
    );
    panel?.hide();
    return false;
  }
}

async function confirmSurveyGeometry(review, layerKey, objectCode, baseRow) {
  const normalized = window.SurveyReviewModelModule.normalizeReviewRow(review);
  const lock = await acquireFeatureEditLock(layerKey, objectCode);
  if (!lock?.success || !lock.lockToken) {
    showToast(lock?.editorName ? `该对象正在由 ${lock.editorName} 编辑` : "暂时无法取得对象编辑锁", "error");
    return false;
  }
  try {
    await getSurveyReviewClient().confirmGeometry({
      layerKey,
      objectCode,
      expectedRevision: normalized.geometryRevision,
      lockToken: lock.lockToken
    });
    showToast("几何已确认无误", "success");
    await refreshSurveyReviewState();
    await showObjectInfo(baseRow, layerKey, objectCode);
    return true;
  } catch (error) {
    if (String(error?.message || error).includes("GEOMETRY_REVISION_CONFLICT")) {
      showToast("对象已被其他同学更新，已刷新到最新版", "error");
      await refreshSurveyReviewState();
      await showObjectInfo(baseRow, layerKey, objectCode);
      return false;
    }
    throw error;
  } finally {
    await releaseFeatureEditLock(layerKey, objectCode);
  }
}

async function assertSurveyDownstreamReady({ objectCode, layerKey } = {}) {
  const space = getCurrentSpace();
  if (space?.spaceType !== "formal_shared") return true;
  if (!["building", "road", "water"].includes(String(layerKey || ""))) return true;
  if (!isSharedSurveyConnectionReady()) throw new Error("SHARED_DATA_NOT_SYNCHRONIZED");
  const review = await getSurveyReviewClient().getReview(layerKey, objectCode);
  if (!window.SurveyReviewModelModule.canUseDownstreamActions(review)) {
    throw new Error("GEOMETRY_REVIEW_REQUIRED");
  }
  return true;
}

function getFeatureDbModule() {
  if (!window.FeatureDbModule) {
    throw new Error("feature-db.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.FeatureDbModule;
}

function buildFeatureDbDeps() {
  return {
    PLANNING_FEATURES_TABLE,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    getContext: () => ({
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId
    }),
    getBuildingSpaceCacheKey,
    getLayerLabel,
    getLayerCodeField,
    getLayerNameField,
    getRowsCache: (layerKey) => {
      if (layerKey === "building") return buildingDbRowsCache;
      if (layerKey === "road") return roadDbRowsCache;
      if (layerKey === "cropland") return croplandDbRowsCache;
      if (layerKey === "openSpace") return openSpaceDbRowsCache;
      if (layerKey === "water") return waterDbRowsCache;
      return null;
    },
    getHasAnyCache: (layerKey) => {
      if (layerKey === "building") return buildingDbHasAnyCache;
      if (layerKey === "road") return roadDbHasAnyCache;
      if (layerKey === "cropland") return croplandDbHasAnyCache;
      if (layerKey === "openSpace") return openSpaceDbHasAnyCache;
      if (layerKey === "water") return waterDbHasAnyCache;
      return null;
    }
  };
}

function getCopySpaceSeedModule() {
  if (!window.CopySpaceSeedModule) {
    throw new Error("copy-space-seed.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.CopySpaceSeedModule;
}

function buildCopySpaceSeedDeps() {
  return {
    getContext: () => ({teachingProjectId:activeVillageContext?.teachingProjectId,villageId:activeVillageContext?.villageId,spaceId:getCurrentSpace()?.actualSpaceId||currentSpaceId}),
    PLANNING_FEATURES_TABLE,
    ROAD_DEFAULT_WIDTH,
    BASE_SPACE_ID,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    normalizeCode,
    cloneJson,
    getFeatureCode,
    getFeatureProperties,
    getFeatureGeometry,
    isBaseSpace,
    ensureLayerLoaded,
    hasAnyBuildingFeaturesInDb,
    hasAnyRoadFeaturesInDb,
    hasAnyCroplandFeaturesInDb,
    hasAnyOpenSpaceFeaturesInDb,
    hasAnyWaterFeaturesInDb,
    invalidateRoadDbCache,
    invalidateCroplandDbCache,
    invalidateOpenSpaceDbCache,
    invalidateWaterDbCache,
    getLayerConfigs: () => layerConfigs
  };
}

function getGeometryEditorModule() {
  if (!window.GeometryEditorModule) {
    throw new Error("geometry-editor.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.GeometryEditorModule;
}

function getFeatureEditSessionModule() {
  if (!window.FeatureEditSessionModule) {
    throw new Error("feature-edit-session.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.FeatureEditSessionModule;
}

function buildFeatureEditSessionDeps() {
  return {
    services: window.VillageBusinessServices,
    getSupabaseClient: () => (
      isPersonalLayerVersionSpace(getCurrentSpace()) ? null : supabaseClient
    ),
    getContext: () => ({
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
      spaceType: getCurrentSpace()?.spaceType || ""
    })
  };
}

function getCurrentUserRole() {
  const user = window.VillageAuth?.getCurrentUser?.() || null;
  if (isAdminIdentity(currentUserName)) return "admin";
  return String(user?.role || "student").trim().toLowerCase();
}

async function acquireFeatureEditLock(layerKey, objectCode) {
  if (!currentUserName) return { success: false, reason: "未登录" };
  if (usesSharedSurveyGeometryWorkflow(layerKey) && !isSharedSurveyConnectionReady()) {
    return { success: false, reason: "SHARED_DATA_NOT_SYNCHRONIZED" };
  }
  const module = getFeatureEditSessionModule();
  const target = module.buildLockTarget(currentSpaceId || BASE_SPACE_ID, layerKey, objectCode);
  if (!target) return { success: false, reason: "invalid_target" };
  try {
    const result = await module.acquireFeatureEditLock(buildFeatureEditSessionDeps(), target, currentUserName);
    if (result?.success) {
      const lockKey = buildDirtyFeatureKey(layerKey, objectCode);
      buildingEditState.activeFeatureLocks.set(lockKey, {
        ...target,
        editorName: currentUserName,
        lockToken: result.lockToken || null,
        offline: !!result.offline
      });
      startFeatureLockHeartbeat();
    }
    return result;
  } catch (error) {
    console.error("取得要素编辑锁失败：", error);
    return { success: false, reason: "database_error", error };
  }
}

async function releaseFeatureEditLock(layerKey, objectCode) {
  const lockKey = buildDirtyFeatureKey(layerKey, objectCode);
  const lock = buildingEditState.activeFeatureLocks.get(lockKey);
  if (!lock) return;
  buildingEditState.activeFeatureLocks.delete(lockKey);
  try {
    await getFeatureEditSessionModule().releaseFeatureEditLock(buildFeatureEditSessionDeps(), lock);
  } catch (error) {
    console.warn("释放要素编辑锁失败，等待租约自动过期：", error);
  }
  stopFeatureLockHeartbeatIfIdle();
}

async function releaseAllFeatureEditLocks() {
  const locks = [...buildingEditState.activeFeatureLocks.values()];
  buildingEditState.activeFeatureLocks.clear();
  stopFeatureLockHeartbeatIfIdle();
  await Promise.allSettled(
    locks.map((lock) => getFeatureEditSessionModule().releaseFeatureEditLock(buildFeatureEditSessionDeps(), lock))
  );
}

function startFeatureLockHeartbeat() {
  if (buildingEditState.lockHeartbeatTimer) return;
  const delay = getFeatureEditSessionModule().LOCK_HEARTBEAT_MS;
  buildingEditState.lockHeartbeatTimer = setInterval(async () => {
    const module = getFeatureEditSessionModule();
    for (const [key, lock] of buildingEditState.activeFeatureLocks.entries()) {
      try {
        const result = await module.heartbeatFeatureEditLock(buildFeatureEditSessionDeps(), lock);
        if (!result?.success) {
          buildingEditState.activeFeatureLocks.delete(key);
          showToast(`${lock.editorName || "当前用户"}的要素编辑锁已失效，请重新选择该要素。`, "error");
        }
      } catch (error) {
        console.warn("续期要素编辑锁失败：", error);
      }
    }
    stopFeatureLockHeartbeatIfIdle();
  }, delay);
}

function stopFeatureLockHeartbeatIfIdle() {
  if (buildingEditState.activeFeatureLocks.size || !buildingEditState.lockHeartbeatTimer) return;
  clearInterval(buildingEditState.lockHeartbeatTimer);
  buildingEditState.lockHeartbeatTimer = null;
}

async function saveFeatureEditBatch(payload) {
  const workspaceSpace = getSpaceById(payload?.spaceId)
    || spaces.find((space) => space.actualSpaceId === payload?.spaceId)
    || getCurrentSpace();
  if (isPersonalLayerVersionSpace(workspaceSpace)) {
    if (!personalSpaceClient) throw new Error("PERSONAL_SPACE_CLIENT_REQUIRED");
    await personalSpaceClient.saveEdits(payload.spaceId, payload.changes || []);
    return { success: true };
  }
  if (workspaceSpace?.spaceType === "group_plan") {
    const changes = (payload.changes || []).map((change) => {
      const lock = buildingEditState.activeFeatureLocks.get(
        buildDirtyFeatureKey(change.layerKey, change.objectCode)
      );
      return {
        ...change,
        expectedRevision: Number(change.expectedRevision || 0),
        lockToken: change.lockToken || lock?.lockToken || null,
        baseObjectCode: change.baseObjectCode || (change.action === "add" ? null : change.objectCode)
      };
    });
    const actualSpaceId = workspaceSpace.actualSpaceId || workspaceSpace.id;
    return getFeatureEditSessionModule().saveGroupPlanEditBatch(buildFeatureEditSessionDeps(), {
      ...payload,
      spaceId: actualSpaceId,
      context: {
        teachingProjectId: activeVillageContext?.teachingProjectId,
        villageId: activeVillageContext?.villageId,
        spaceId: actualSpaceId,
        spaceType: "group_plan"
      },
      changes
    });
  }
  return getFeatureEditSessionModule().saveFeatureEditBatch(buildFeatureEditSessionDeps(), payload);
}

function summarizeFeatureChanges(changes) {
  return getFeatureEditSessionModule().summarizeChanges(changes);
}

async function requestFeatureSaveNote(summary) {
  return customPrompt(
    `本次将保存：${summary}\n可补充调研依据或修改原因，也可以直接确认。`,
    "",
    "保存编辑",
    { required: false, maxLength: 200, placeholder: "补充说明（选填）" }
  );
}

function canFreezeCurrentSnapshot() {
  return getCurrentSpace()?.spaceType === "formal_shared"
    && getFeatureEditSessionModule().canFreezeSnapshot(getCurrentUserRole());
}

async function refreshVersionManagerPanel(options = {}) {
  const statusEl = document.getElementById("versionManagerStatus");
  if (!statusEl) return;
  const currentSpace = getCurrentSpace();
  if (window.VillageBusinessServices?.mode === 'aliyun'
      && ['practice_personal','formal_personal'].includes(currentSpace?.spaceType)) {
    const source = coursePersonalSpace, client = personalSpaceClient;
    if (!source || !client || source.experience_space_id !== (currentSpace.actualSpaceId || currentSpace.id)) {
      statusEl.textContent = "个人成果服务尚在初始化。";
      return;
    }
    const current = () => getCurrentSpace() === currentSpace && source === coursePersonalSpace && client === personalSpaceClient;
    try {
      const versions = await client.listVersions(source.id);
      if (!current()) return;
      const applied = currentSpace.appliedResultVersions || {};
      statusEl.innerHTML = window.PersonalLayerVersionsModule.renderPersonalResultHistory(versions,applied);
      statusEl.querySelectorAll('[data-personal-bundle-apply]').forEach(button => {
        button.addEventListener('click',async () => {
          if (!current()) return;
          const release = beginPersonalResultApplication();
          if (!release) return;
          try { await applyImportedPersonalResults(button.dataset.personalBundleApply); }
          catch (error) { showToast("成果应用未完成，请稍后重试。", "error"); }
          finally { release(); }
        });
      });
    } catch (error) {
      if (current()) statusEl.textContent = "成果历史暂时无法读取，请稍后重试。";
    }
    return;
  }
  if (isPersonalLayerVersionSpace(currentSpace)) {
    if (!supabaseClient || !personalSpaceClient || !window.PersonalLayerVersionsModule) {
      statusEl.textContent = "个人图层版本服务尚未初始化。";
      return;
    }
    if (!options.quiet) statusEl.textContent = "正在加载个人图层版本……";
    try {
      const [versions, selections] = await Promise.all([
        personalSpaceClient.listVersions(currentSpace.id),
        personalSpaceClient.listSelections(currentSpace.id)
      ]);
      statusEl.innerHTML = window.PersonalLayerVersionsModule.renderPersonalVersionManager({ versions, selections });
      bindPersonalVersionManagerEvents(statusEl, currentSpace.id);
    } catch (error) {
      console.warn("读取个人图层版本失败：", error);
      statusEl.textContent = "个人图层版本读取失败，请确认已执行个人图底空间 SQL。";
    }
    return;
  }
  if (!supabaseClient) {
    statusEl.textContent = "当前未连接 Supabase，无法读取版本记录。";
    return;
  }
  if (!options.quiet) statusEl.textContent = "正在加载版本记录……";
  try {
    const module = getFeatureEditSessionModule();
    const [snapshots, batches] = await Promise.all([
      module.listSnapshots(buildFeatureEditSessionDeps(), BASE_SPACE_ID),
      module.listRecentVersions(buildFeatureEditSessionDeps(), BASE_SPACE_ID, 8)
    ]);
    const snapshotHtml = snapshots.length
      ? snapshots.map((item) => `
          <div class="version-record-card">
            <strong>${escapeHtml(item.version_name)}</strong>
            <span>${escapeHtml(item.version_type === "initial" ? "永久只读基线" : "正式校核版本")} · ${escapeHtml(formatDateTime(item.created_at))}</span>
          </div>
        `).join("")
      : '<div class="version-manager-empty">尚未建立 V0，请先执行版本与锁定数据库脚本。</div>';
    const batchHtml = batches.length
      ? batches.map((item) => `
          <div class="version-history-row">
            <span>${escapeHtml(item.summary)}</span>
            <small>${escapeHtml(item.editor_name)} · ${escapeHtml(formatDateTime(item.created_at))}</small>
          </div>
        `).join("")
      : '<div class="version-manager-empty">暂无已保存的校核修改</div>';
    statusEl.innerHTML = `
      <div class="version-manager-subtitle">正式版本</div>
      ${snapshotHtml}
      <div class="version-manager-subtitle">最近保存</div>
      ${batchHtml}
    `;
  } catch (error) {
    console.warn("读取版本记录失败：", error);
    statusEl.textContent = "版本表尚未建立或读取失败，请执行 Supabase 版本与锁定脚本。";
  }
}

async function ensurePersonalVersionCompareController() {
  if (personalVersionCompareController) return personalVersionCompareController;
  await ensurePlanMap();
  personalVersionCompareController = window.PersonalLayerVersionsModule.createPersonalVersionCompare({
    map: planMap,
    ol: window.__OL__
  });
  return personalVersionCompareController;
}

function bindPersonalVersionManagerEvents(container, spaceId) {
  container.querySelectorAll("[data-personal-version-select]").forEach((select) => {
    select.addEventListener("change", async () => {
      const layerKey = select.dataset.personalVersionSelect;
      try {
        clearBuildingInteractions();
        await personalSpaceClient.setCurrentVersion(spaceId, layerKey, select.value);
        if (layerKey === "building") {
          window.__buildingGeometryRevision = Number(window.__buildingGeometryRevision || 0) + 1;
        }
        personalVersionCompareController?.clear?.();
        await refresh2DOverlay({ forceFullRebuild: true });
        if (
          layerKey === "building" &&
          model3dView?.classList.contains("active") &&
          window.Village3D &&
          typeof window.Village3D.reload === "function"
        ) {
          await window.Village3D.reload();
        }
        await refreshVersionManagerPanel();
        showToast(`${getLayerLabel(layerKey)}已切换到所选版本。`, "success");
      } catch (error) {
        console.warn("切换个人图层版本失败：", error);
        showToast("版本切换失败，请稍后重试。", "error");
        await refreshVersionManagerPanel();
      }
    });
  });
  container.querySelectorAll("[data-personal-version-compare]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        const rows = await personalSpaceClient.listFeatures(button.dataset.personalVersionCompare);
        const controller = await ensurePersonalVersionCompareController();
        controller.show(rows);
        showToast(`${getLayerLabel(button.dataset.layerKey)}旧版本已半透明叠加，可与当前版本对比。`, "info");
      } catch (error) {
        console.warn("加载对比版本失败：", error);
        showToast("对比版本加载失败，请稍后重试。", "error");
      }
    });
  });
  container.querySelectorAll("[data-personal-version-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const confirmed = await customConfirm("确认删除这个旧版本吗？当前版本不会被删除。", {
        title: "删除旧版本",
        isDanger: true
      });
      if (!confirmed) return;
      try {
        await personalSpaceClient.deleteVersion(button.dataset.personalVersionDelete);
        personalVersionCompareController?.clear?.();
        await refreshVersionManagerPanel();
        showToast("旧版本已删除。", "success");
      } catch (error) {
        console.warn("删除个人图层版本失败：", error);
        showToast("删除失败；当前版本或已提交版本不能删除。", "error");
      }
    });
  });
  container.querySelector("[data-personal-version-compare-clear]")?.addEventListener("click", () => {
    personalVersionCompareController?.clear?.();
    showToast("已结束版本对比。", "info");
  });
}

function clearInitialBaselineOverlay() {
  if (initialBaselineLayer && planMap) planMap.removeLayer(initialBaselineLayer);
  initialBaselineLayer = null;
  initialBaselineSource = null;
  initialBaselineDisplayMode = "";
  planVectorLayer?.setVisible(true);
  planVectorLayer?.changed();
}

async function toggleInitialBaseline(mode = "compare") {
  if (initialBaselineDisplayMode === mode) {
    clearInitialBaselineOverlay();
    showToast("已退出初始版本查看", "info");
    return;
  }
  try {
    await ensurePlanMap();
    const module = getFeatureEditSessionModule();
    const snapshots = await module.listSnapshots(buildFeatureEditSessionDeps(), BASE_SPACE_ID);
    const initial = snapshots.find((item) => item.version_type === "initial");
    if (!initial) {
      showToast("尚未建立初始现状 V0，请先执行版本与锁定数据库脚本。", "error");
      return;
    }
    const OL = await (olReady || window.__olReady || window.__loadOpenLayers?.());
    if (!OL) throw new Error("OpenLayers 尚未加载");
    const format = new OL.GeoJSON();
    initialBaselineSource = new OL.VectorSource();
    // 初始底稿来自仓库内教师提供的静态矢量；planning_features 只保存覆盖项，
    // 不能单独用它还原完整 V0。这里始终加载原始可编辑图层，保证 V0 不受学生校核结果影响。
    await Promise.all(EDITABLE_GEOMETRY_LAYERS.map((layerKey) => ensureLayerLoaded(layerKey)));
    EDITABLE_GEOMETRY_LAYERS.forEach((layerKey) => {
      const cached = layerDataCache[layerKey];
      (cached?.features || []).forEach((rawFeature) => {
        if (!isRenderableGeometry(rawFeature?.geometry)) return;
        const feature = format.readFeature(rawFeature, {
          dataProjection: "EPSG:4326",
          featureProjection: "EPSG:4326"
        });
        feature.set("layerKey", "initialBaseline");
        feature.set("sourceLayerKey", layerKey);
        feature.set("sourceCode", getFeatureCode(rawFeature, layerKey));
        initialBaselineSource.addFeature(feature);
      });
    });
    const compare = mode === "compare";
    initialBaselineLayer = new OL.VectorLayer({
      source: initialBaselineSource,
      style: new OL.Style({
        stroke: new OL.Stroke({
          color: compare ? "#7c3aed" : "#475569",
          width: compare ? 3 : 2,
          lineDash: compare ? [8, 6] : undefined
        }),
        fill: new OL.Fill({ color: compare ? "rgba(124, 58, 237, 0.08)" : "rgba(71, 85, 105, 0.18)" })
      })
    });
    initialBaselineLayer.setZIndex(20);
    if (planMap) planMap.addLayer(initialBaselineLayer);
    planVectorLayer?.setVisible(compare);
    initialBaselineDisplayMode = mode;
    showToast(compare
      ? "已叠加 V0 紫色虚线，可与当前校核成果对比；再次点击可退出。"
      : "当前仅显示只读的初始现状 V0；再次点击可退出。", "success");
  } catch (error) {
    console.error("查看初始版本失败：", error);
    showToast("初始版本加载失败，请确认数据库脚本已经执行。", "error");
  }
}

async function freezeCurrentSnapshot() {
  if (!canFreezeCurrentSnapshot()) {
    showToast("仅管理员或教师可以冻结正式版本。", "error");
    return;
  }
  const versionName = await customPrompt(
    "例如：V1 第一次现场调研校核版",
    "",
    "冻结正式版本",
    { maxLength: 40, emptyError: "请输入版本名称" }
  );
  if (versionName === null) return;
  const description = await customPrompt(
    "可填写本版本的课堂阶段、调研批次或用途。",
    "",
    "版本说明",
    { required: false, maxLength: 200, placeholder: "版本说明（选填）" }
  );
  if (description === null) return;
  try {
    await getFeatureEditSessionModule().freezeSurveySnapshot(buildFeatureEditSessionDeps(), {
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
      versionName,
      description,
      recommendedForGroups: true
    });
    showToast(`已冻结正式版本“${versionName.trim()}”`, "success");
    await refreshVersionManagerPanel();
  } catch (error) {
    console.error("冻结正式版本失败：", error);
    showToast("冻结失败，请确认版本与锁定数据库脚本已经执行。", "error");
  }
}

async function collectCompleteCurrentVersionItems() {
  const rowsByLayer = {
    building: listBuildingFeaturesFromDbCached,
    road: listRoadFeaturesFromDbCached,
    cropland: listCroplandFeaturesFromDbCached,
    openSpace: listOpenSpaceFeaturesFromDbCached
  };
  const items = [];

  for (const layerKey of EDITABLE_GEOMETRY_LAYERS) {
    const cached = await ensureLayerLoaded(layerKey);
    const merged = new Map();
    (cached?.features || []).forEach((rawFeature) => {
      if (!isRenderableGeometry(rawFeature?.geometry)) return;
      const objectCode = normalizeCode(getFeatureCode(rawFeature, layerKey));
      if (!objectCode) return;
      const sourceProps = getFeatureProperties(rawFeature);
      const rowProps = cached.rowIndex?.get(objectCode) || {};
      merged.set(objectCode, {
        layerKey,
        objectCode,
        objectName: getFirstMatchingField(
          { ...sourceProps, ...rowProps },
          layerConfigs[layerKey]?.nameFields || []
        ) || objectCode,
        geom: cloneJson(rawFeature.geometry),
        props: cloneJson({ ...sourceProps, ...rowProps }),
        isDeleted: false
      });
    });

    const dbRows = await rowsByLayer[layerKey](BASE_SPACE_ID, { force: true });
    dbRows.forEach((row) => {
      const objectCode = normalizeCode(row.object_code);
      if (!objectCode || !isRenderableGeometry(row.geom)) return;
      merged.set(objectCode, {
        layerKey,
        objectCode,
        objectName: row.object_name || objectCode,
        geom: cloneJson(row.geom),
        props: cloneJson(row.props || {}),
        isDeleted: false
      });
    });

    const deletedCodes = await listDeletedLayerFeatureCodesFromDb(BASE_SPACE_ID, layerKey);
    (deletedCodes || []).forEach((code) => merged.delete(normalizeCode(code)));
    items.push(...merged.values());
  }

  return items;
}

function buildGeometryEditorDeps() {
  return {
    ROAD_DEFAULT_WIDTH,
    getDocument: () => document,
    getOlReady: () => (olReady || window.__olReady),
    getVillage3D: () => window.Village3D,
    getBuildingEditState: () => buildingEditState,
    getPlanMap: () => planMap,
    getPlanVectorSource: () => planVectorSource,
    setPlanVectorSource: (source) => {
      planVectorSource = source;
    },
    getPlanVectorLayer: () => planVectorLayer,
    getCurrentGeometryEditLayer: () => currentGeometryEditLayer,
    setCurrentGeometryEditLayer: (layerKey) => {
      currentGeometryEditLayer = layerKey;
    },
    setActiveFeature: doSetActiveFeature,
    normalizeCode,
    buildDirtyFeatureKey,
    getLayerLabel,
    getLayerCodeField,
    getLayerNameField,
    getLayerPrefix,
    getDrawTypeForLayer,
    isEditableSpace,
    canEditCurrentSpace,
    isEditableGeometryLayer,
    getSelectedLayersForCurrentSpace,
    resolveGeometryEditLayer,
    ensurePlanMap,
    getCurrent2DBuildingSpaceId,
    isBaseSpace,
    getCurrentUserName: () => currentUserName,
    acquireFeatureEditLock,
    requiresFeatureEditLock: (layerKey) => (
      usesSharedSurveyGeometryWorkflow(layerKey)
      || (getCurrentSpace()?.spaceType === "group_plan" && ["building", "road", "water"].includes(layerKey))
    ),
    getFeatureEditLockToken: (layerKey, objectCode) => (
      buildingEditState.activeFeatureLocks.get(buildDirtyFeatureKey(layerKey, objectCode))?.lockToken || null
    ),
    usesSharedSurveyGeometryWorkflow,
    getSurveyGeometryEvidence,
    releaseAllFeatureEditLocks,
    listBuildingFeaturesFromDbCached,
    listRoadFeaturesFromDbCached,
    listCroplandFeaturesFromDbCached,
    listOpenSpaceFeaturesFromDbCached,
    cloneJson,
    olFeatureToDbGeometry,
    upsertLayerFeatureToDb,
    softDeleteLayerFeatureInDb,
    saveFeatureEditBatch,
    summarizeFeatureChanges,
    requestFeatureSaveNote,
    refresh2DOverlay,
    refreshSurveyReviewState,
    sync2DSpaceStateTo3D,
    refreshBuildingEdgeLabels,
    refreshDrawingEdgeLengthPreview,
    refreshCommunityScoreBadge,
    showToast
  };
}

function getMcBridgeModule() {
  if (!window.McBridgeModule) {
    throw new Error("mc-bridge.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.McBridgeModule;
}

function buildMcBridgeDeps() {
  return {
    getContext: () => ({teachingProjectId:activeVillageContext?.teachingProjectId,villageId:activeVillageContext?.villageId,spaceId:getCurrentSpace()?.actualSpaceId||currentSpaceId}),
    MC_SYNC_CONFIG_TABLE,
    MC_BUILDING_STATE_TABLE,
    MC_VILLAGE_ID,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    getCurrentSpaceId: () => currentSpaceId || BASE_SPACE_ID,
    listBuildingFeaturesFromDb,
    invalidateBuildingDbCache,
    getSpaceList: () => spaceList,
    alert: (message) => alert(message)
  };
}

function getMapClickHandlerModule() {
  if (!window.MapClickHandlerModule) {
    throw new Error("map-click-handler.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.MapClickHandlerModule;
}

function highlightDiscussionMessage(messageId) {
  const listEl = document.getElementById("communityMessageList");
  const card = Array.from(listEl?.querySelectorAll(".community-message-card") || [])
    .find((item) => item.dataset.messageId === String(messageId));
  if (!card) return false;
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.classList.add("is-highlighted");
  setTimeout(() => card.classList.remove("is-highlighted"), 2000);
  return true;
}

function scrollToAndHighlightMessage(messageId) {
  if (isProjectSettingsOpen && projectSettingsSection === "community" && highlightDiscussionMessage(messageId)) return;
  pendingDiscussionMessage = { scope: getDiscussionScope(), id: messageId };
  setProjectSettingsOpen(true, "community");
}

function buildMapClickHandlerDeps() {
  return {
    async canDeleteFeature(layerKey, objectCode) {
      try {
        const space = getCurrentSpace();
        const state = await window.VillageBusinessServices.survey.execute("survey.featurePhotoState", {
          teachingProjectId: activeVillageContext.teachingProjectId, villageId: activeVillageContext.villageId,
          spaceId: space.actualSpaceId || space.id, layerKey, objectCode
        });
        if (state.hasPhotos) {
          showToast("该要素已有上传照片，不能直接删除；可以继续编辑顶点。", "info");
          return false;
        }
        return true;
      } catch (error) {
        showToast("暂时无法核对照片，未删除要素。请稍后重试。", "error");
        return false;
      }
    },
    COMMUNITY_TASKS_TABLE,
    COMMUNITY_TASK_PHOTO_OBJECT_TYPE,
    services: window.VillageBusinessServices,
    getSupabaseClient: () => supabaseClient,
    getIsPlanningMode: () => isPlanningMode,
    getOlReady: () => (olReady || window.__olReady),
    getPlanMap: () => planMap,
    getPlanVectorLayer: () => planVectorLayer,
    getPlanVectorSource: () => planVectorSource,
    getBuildingEditState: () => buildingEditState,
    getCommunityTaskEditState: () => communityTaskEditState,
    getCurrentUserName: () => currentUserName,
    getCurrentSpaceId: () => currentSpaceId,
    getCurrentGeometryEditLayer: () => currentGeometryEditLayer,
    acquireFeatureEditLock,
    usesSharedSurveyGeometryWorkflow,
    releaseFeatureEditLock,
    is2DMeasureActive: () => measure2DState.active,
    getActiveFeature: () => activeFeature,
    setActiveFeature: doSetActiveFeature,
    setCurrentSelectedObject: (obj) => {
      currentSelectedObject = obj;
    },
    setCurrentInfoMode: (mode) => {
      currentInfoMode = mode;
    },
    setActive2DSelectedCode: (code) => {
      window.__active2DSelectedCode = code;
    },
    isNonInteractiveLayerKey,
    getCommunityTaskTypeMeta,
    customPrompt,
    isCommunityTaskPhotoRequired,
    pickImageFile,
    createCommunityTask,
    uploadObjectPhoto,
    getCommunityTaskPhotoObjectCode,
    addCommunityTaskFeatureToMap,
    invalidateCommunityTaskCache,
    refreshCommunityScoreBadge,
    syncCommunityTaskUiState,
    scrollToAndHighlightMessage,
    showToast,
    submitCommunityMessage,
    refreshCommunityMessageBoard,
    normalizeCode,
    buildDirtyFeatureKey,
    getLayerLabel,
    clearBuildingInteractions,
    markBuildingDirty,
    updateBuildingEditorToolbarState,
    update2DStatusText,
    showPlan2DOverview,
    showFigureGroundInfo,
    buildFallbackObjectRow,
    showObjectInfo,
    refreshBuildingEdgeLabels,
    showCommunityTaskReportDialog
  };
}

function getMapHoverHandlerModule() {
  if (!window.MapHoverHandlerModule) {
    throw new Error("map-hover-handler.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.MapHoverHandlerModule;
}

function buildMapHoverHandlerDeps() {
  return {
    getPlanMap: () => planMap,
    getPlanVectorLayer: () => planVectorLayer,
    getBuildingEditState: () => buildingEditState,
    getHoverFeature: () => hoverFeature,
    setHoverFeature: (feature) => {
      hoverFeature = feature;
    },
    isNonInteractiveLayerKey,
    getIsPlanningMode: () => isPlanningMode
  };
}

function getOverlayRendererModule() {
  if (!window.OverlayRendererModule) {
    throw new Error("overlay-renderer.js 未加载，请检查 index.html 脚本顺序。");
  }
  return window.OverlayRendererModule;
}

function buildOverlayRendererDeps() {
  return {
    BASE_SPACE_ID,
    VILLAGE_FILL_LAYER_KEY,
    getPlan2DView: () => plan2dView,
    getCurrentSpaceId: () => currentSpaceId,
    setActive2DSpaceId: (spaceId) => {
      window.__active2DSpaceId = spaceId;
    },
    ensurePlanMap,
    getOlReady: () => (olReady || window.__olReady),
    getPlanVectorSource: () => planVectorSource,
    setPlanVectorSource: (source) => {
      planVectorSource = source;
    },
    getPlanVectorLayer: () => planVectorLayer,
    setActiveFeature: doSetActiveFeature,
    getSelectedLayersForCurrentSpace,
    isCurrentSpacePersonal: () => isPersonalLayerVersionSpace(getCurrentSpace()),
    getPersonalFigureGroundLayerKeys: () => (
      window.PersonalLayerVersionsModule.resolveFigureGroundLayerKeys()
    ),
    listCurrentPersonalLayerFeatures,
    isAppliedResultLayer: key => window.VillageBusinessServices?.mode === 'aliyun'
      && ['practice_personal','formal_personal'].includes(getCurrentSpace()?.spaceType)
      && getCurrentSpace()?.appliedResultLayers?.includes(key),
    listAppliedPersonalLayerFeatures: async (spaceId,layerKey) => window.VillageBusinessServices.planning.execute('planning.listFeatures',{
      teachingProjectId:activeVillageContext.teachingProjectId,villageId:activeVillageContext.villageId,
      spaceId:getSpaceById(spaceId)?.actualSpaceId || spaceId,layerKey
    }),
    buildRawFeatureFromPersonalRow: (row) => (
      window.PersonalLayerVersionsModule.buildRawFeatureFromPersonalRow(row)
    ),
    shouldShowVillageFillForCurrentSpace,
    buildVillageFillRawFeature,
    listBuildingFeaturesFromDbCached,
    hasAnyBuildingFeaturesInDbCached,
    listRoadFeaturesFromDbCached,
    hasAnyRoadFeaturesInDbCached,
    listCroplandFeaturesFromDbCached,
    listOpenSpaceFeaturesFromDbCached,
    listWaterFeaturesFromDbCached,
    listDeletedLayerFeatureCodesFromDb,
    hasAnyCroplandFeaturesInDbCached,
    hasAnyOpenSpaceFeaturesInDbCached,
    hasAnyWaterFeaturesInDbCached,
    makeBuildingDbRowToRawFeature,
    isRenderableGeometry,
    normalizeCode,
    getFeatureCode,
    getFeatureProperties,
    getFirstMatchingField,
    getLayerLabel,
    getLayerCodeField,
    getLayerNameField,
    buildRoadBaseRow,
    getLayerDataCache: () => layerDataCache,
    ensureLayerLoaded,
    getLayerConfigs: () => layerConfigs,
    getIsPlanningMode: () => isPlanningMode,
    refreshCommunityTasksOnMap,
    syncBasemapUIBySpace
  };
}

async function listCurrentPersonalLayerFeatures(spaceId, layerKey) {
  if (!personalSpaceClient) return [];
  const selections = await personalSpaceClient.listSelections(spaceId);
  const selected = (selections || []).find((item) => item.layer_key === layerKey);
  if (!selected?.current_version_id) return [];
  return personalSpaceClient.listFeatures(selected.current_version_id);
}

function syncSidebarExpansionUI() {
  window.isSpaceSidebarExpanded = isSpaceSidebarExpanded;

  if (spaceList) {
    spaceList.classList.toggle("active", isSpaceSidebarExpanded);
  }
}

function getLayerIconSvg(layerKey) {
  return getSpacePanelModule().getLayerIconSvg(layerKey);
}

function renderSpaceList() {
  const result = getSpacePanelModule().renderSpaceList(buildSpacePanelDeps());
  updateWorkspaceContextBar();
  void refreshGroupBaselinePanel();
  if (isProjectSettingsOpen && projectSettingsSection === "community") void refreshCommunityMessageBoard();
  return result;
}

async function refreshGroupBaselinePanel() {
  if (!groupBaselinePanelMount) return;
  const section = groupBaselinePanelMount.closest("[data-settings-group]");
  const space = getCurrentSpace();
  if (space?.spaceType !== "group_plan" || !supabaseClient
      || !window.GroupBaselineClientModule || !window.GroupBaselinePanelModule) {
    groupBaselinePanelMount.hidden = true;
    if (section) section.hidden = true;
    if (projectSettingsSection === "baseline") setProjectSettingsSection("");
    groupBaselinePanelMount.innerHTML = "";
    groupBaselinePanel = null;
    groupBaselinePanelSpaceId = "";
    return;
  }

  groupBaselinePanelMount.hidden = false;
  if (section) section.hidden = false;
  const remoteSpaceId = space.actualSpaceId || space.id;
  if (!groupBaselinePanel || groupBaselinePanelSpaceId !== remoteSpaceId) {
    const client = window.GroupBaselineClientModule.createGroupBaselineClient({
      supabaseClient,
    services: window.VillageBusinessServices,
      getContext: () => ({
        teachingProjectId: activeVillageContext?.teachingProjectId || space.teachingProjectId,
        villageId: activeVillageContext?.villageId || space.villageId,
        spaceId: remoteSpaceId,
        spaceType: "group_plan"
      })
    });
    groupBaselinePanel = window.GroupBaselinePanelModule.createGroupBaselinePanel({
      root: groupBaselinePanelMount,
      client,
      confirm: (message) => customConfirm(message, {
        title: "更新小组方案底图",
        okText: "确认更新",
        cancelText: "暂不更新"
      }),
      notify: (message) => showToast(message, "info"),
      onReload: async () => {
        if (planMap && plan2dView?.classList.contains("active")) {
          await refresh2DOverlay({ forceFullRebuild: true });
        }
        if (model3dView?.classList.contains("active") && window.Village3D?.reload) {
          await window.Village3D.reload();
        }
      },
      onLocate: (detail) => window.dispatchEvent(new CustomEvent("group-baseline-locate", { detail }))
    });
    groupBaselinePanelSpaceId = remoteSpaceId;
  }
  const state = await groupBaselinePanel.refresh();
  if (state?.current) {
    space.baseSnapshotLabel = state.current.version_name || state.current.versionName || "";
  }
}

function bindSpaceListEvents() {
  return getSpacePanelEventsModule().bindSpaceListEvents(buildSpacePanelEventsDeps());
}

async function handleSpaceSelect(spaceId) {
  const result = await getViewSwitcherModule().handleSpaceSelect(buildViewSwitcherDeps(), spaceId);
  saveAppState();
  return result;
}

async function switchTo2DView() {
  return getViewSwitcherModule().switchTo2DView(buildViewSwitcherDeps());
}

async function switchTo3DView() {
  return getViewSwitcherModule().switchTo3DView(buildViewSwitcherDeps());
}

function hasRequiredNewLayout() {
  return !!(
    mainLayout &&
    overviewView &&
    courseTaskSidebar &&
    courseTaskToggleBtn &&
    courseWorkbenchContent &&
    courseTaskNav &&
    plan2dView &&
    model3dView &&
    map2dEl &&
    infoPanel &&
    statusBadge &&
    detailSubtitle &&
    spaceList
  );
}

function normalizeCode(value) {
  return String(value || "")
    .trim()
    .replace(/\uFEFF/g, "")
    .replace(/\s+/g, "")
    .replace(/-/g, "")
    .toUpperCase();
}

function findFeatureBySourceCode(sourceCode) {
  if (!planVectorSource || !sourceCode) return null;
  
  const features = planVectorSource.getFeatures();
  return features.find(f => {
    const code = f.get("sourceCode");
    return code === sourceCode || normalizeCode(code) === normalizeCode(sourceCode);
  });
}

const BUILDING_INFO_FIELDS = [
  { key: "户主信息", label: "户主信息" },
  { key: "建成年代", label: "建成年代" },
  { key: "房屋结构信息", label: "房屋结构" },
  { key: "占地面积", label: "占地面积", suffix: "㎡", readonly: true },
  { key: "建筑高度", label: "建筑高度", suffix: "m" }
];

const ROAD_INFO_FIELDS = [
  { key: "道路名称", label: "道路名称" },
  { key: "道路类型", label: "道路类型" },
  { key: "道路宽度", label: "道路宽度", suffix: "m" },
  { key: "路面材质", label: "路面材质" }
];

function lonLatToWebMercator(lon, lat) {
  const x = lon * 20037508.34 / 180;
  let y = Math.log(Math.tan((90 + lat) * Math.PI / 360)) / (Math.PI / 180);
  y = y * 20037508.34 / 180;
  return [x, y];
}

function getRingAreaSqMeters(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0;

  const pts = ring.map(([lon, lat]) => lonLatToWebMercator(Number(lon), Number(lat)));
  let sum = 0;

  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    sum += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  }

  return Math.abs(sum / 2);
}

function getGeometryAreaSqMeters(geometry) {
  if (!geometry) return 0;

  if (typeof geometry.getType === "function" && typeof geometry.getCoordinates === "function") {
    const type = geometry.getType();
    const coords = geometry.getCoordinates();

    if (type === "Polygon") {
      if (!Array.isArray(coords) || !coords.length) return 0;
      let area = getRingAreaSqMeters(coords[0]);
      for (let i = 1; i < coords.length; i += 1) {
        area -= getRingAreaSqMeters(coords[i]);
      }
      return Math.max(0, area);
    }

    if (type === "MultiPolygon") {
      return coords.reduce((sum, polygon) => {
        if (!Array.isArray(polygon) || !polygon.length) return sum;
        let area = getRingAreaSqMeters(polygon[0]);
        for (let i = 1; i < polygon.length; i += 1) {
          area -= getRingAreaSqMeters(polygon[i]);
        }
        return sum + Math.max(0, area);
      }, 0);
    }

    return 0;
  }

  if (geometry.type === "Polygon") {
    if (!Array.isArray(geometry.coordinates) || !geometry.coordinates.length) return 0;
    let area = getRingAreaSqMeters(geometry.coordinates[0]);
    for (let i = 1; i < geometry.coordinates.length; i += 1) {
      area -= getRingAreaSqMeters(geometry.coordinates[i]);
    }
    return Math.max(0, area);
  }

  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.reduce((sum, polygon) => {
      if (!Array.isArray(polygon) || !polygon.length) return sum;
      let area = getRingAreaSqMeters(polygon[0]);
      for (let i = 1; i < polygon.length; i += 1) {
        area -= getRingAreaSqMeters(polygon[i]);
      }
      return sum + Math.max(0, area);
    }, 0);
  }

  return 0;
}

function getFeatureAreaSqMeters(featureLike) {
  if (!featureLike) return 0;

  if (typeof featureLike.getGeometry === "function") {
    return getGeometryAreaSqMeters(featureLike.getGeometry());
  }

  if (featureLike.geometry) {
    return getGeometryAreaSqMeters(featureLike.geometry);
  }

  return 0;
}

function getCurrentBuildingAreaText(sourceCode, fallback = "") {
  const matched =
    currentSelectedObject &&
    normalizeCode(currentSelectedObject.sourceCode) === normalizeCode(sourceCode)
      ? currentSelectedObject.rawFeature
      : null;

  const area = getFeatureAreaSqMeters(matched);
  if (area > 0) return String(Math.round(area));

  const num = Number(fallback);
  if (Number.isFinite(num) && num > 0) return String(Math.round(num));

  return "";
}

function normalizeBuildingInfoRow(row, sourceCode = "") {
  return {
    "房屋编码": row?.["房屋编码"] ?? "",
    "户主信息": row?.["户主信息"] ?? row?.["户主濮撳悕"] ?? "",
    "建成年代": row?.["建成年代"] ?? "",
    "房屋功能信息": row?.["房屋功能信息"] ?? row?.["房屋功能"] ?? "",
    "房屋结构信息": row?.["房屋结构信息"] ?? row?.["房屋结构"] ?? "",
    "占地面积": getCurrentBuildingAreaText(sourceCode, row?.["占地面积"] ?? ""),
    "建筑高度": row?.["建筑高度"] ?? ""
  };
}

function normalizeRoadInfoRow(row, sourceCode = "") {
  const pickRoadWidth = (...vals) => {
    for (const val of vals) {
      const text = String(val ?? "").trim();
      if (!text) continue;
      const n = Number(text.match(/-?\d+(\.\d+)?/)?.[0]);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return NaN;
  };
  const widthNum = pickRoadWidth(
    row?.["道路宽度"], // edited width should win
    row?.["width"],   // then local GeoJSON width
    row?.["宽度"],
    row?.["road_width"],
    row?.["WIDTH"]
  );
  const widthText = Number.isFinite(widthNum) ? String(widthNum) : String(ROAD_DEFAULT_WIDTH);

  return {
    "道路编码":
      row?.["道路编码"] ??
      row?.["编码"] ??
      row?.["id"] ??
      row?.["NAME"] ??
      row?.["name"] ??
      sourceCode,
    "道路名称":
      row?.["道路名称"] ??
      row?.["名称"] ??
      row?.["NAME"] ??
      row?.["name"] ??
      sourceCode,
    "道路类型": row?.["道路类型"] ?? row?.["road_type"] ?? row?.["类型"] ?? "",
    "道路宽度": widthText,
    "路面材质": row?.["路面材质"] ?? row?.["材质"] ?? row?.["surface"] ?? ""
  };
}

function buildRoadBaseRow(row, props) {
  const merged = {
    ...(row || {}),
    ...(props || {})
  };

  // Default should come from local centerline width field.
  // Keep "道路宽度/宽度" for explicit edits (object edits), not for local fallback merge.
  const hasLocalWidth =
    String(merged?.width ?? "").trim() !== "" ||
    String(merged?.road_width ?? "").trim() !== "" ||
    String(merged?.WIDTH ?? "").trim() !== "";
  if (hasLocalWidth) {
    delete merged["道路宽度"];
    delete merged["宽度"];
  }

  return merged;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const filteredRows = rows.filter((r) => r.some((item) => String(item).trim() !== ""));
  if (!filteredRows.length) return [];

  const headers = filteredRows[0].map((h) => String(h || "").trim().replace(/^\uFEFF/, ""));
  return filteredRows.slice(1).map((values) => {
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = String(values[index] ?? "").trim();
    });
    return obj;
  });
}

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`加载失败：${url}`);
  }
  return response.text();
}

async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`加载失败：${url}`);
  }
  return response.json();
}

function isEditableSpace(spaceId = currentSpaceId) {
  return canManageSpace(spaceId);
}

function getCurrent2DBuildingSpaceId() {
  return currentSpaceId || BASE_SPACE_ID;
}

function getBuildingSpaceCacheKey(spaceId) {
  const context = activeVillageContext || {};
  const prefix=window.VillageBusinessServices?.mode==='aliyun'?[window.VillageBusinessServices.deployment.instanceId,window.VillageAuth?.getCurrentUser?.()?.id||'anonymous']:[];
  return [...prefix,context.teachingProjectId || "legacy", context.villageId || "legacy", spaceId || BASE_SPACE_ID].join("::");
}

function getLayerLabel(layerKey) {
  return layerConfigs[layerKey]?.label || "对象";
}

function getLayerCodeField(layerKey) {
  return LAYER_CODE_FIELD[layerKey] || "编码";
}

function getLayerNameField(layerKey) {
  return LAYER_NAME_FIELD[layerKey] || "名称";
}

function getLayerPrefix(layerKey) {
  return LAYER_CODE_PREFIX[layerKey] || "X";
}

function getDrawTypeForLayer(layerKey) {
  return layerKey === "road" ? "LineString" : "Polygon";
}

function isEditableGeometryLayer(layerKey) {
  if (getCurrentSpace()?.spaceType === "group_plan") {
    return Boolean(window.GroupPlanResolverModule?.canEditGroupLayer(layerKey));
  }
  return EDITABLE_GEOMETRY_LAYERS.includes(layerKey);
}

function resolveGeometryEditLayer(selectedLayers = getSelectedLayersForCurrentSpace()) {
  const preferred = isEditableGeometryLayer(currentGeometryEditLayer) ? currentGeometryEditLayer : "";
  return preferred && selectedLayers.includes(preferred) ? preferred : "";
}

function invalidateBuildingDbCache(spaceId = null) {
  return getFeatureDbModule().invalidateBuildingDbCache(buildFeatureDbDeps(), spaceId);
}

function invalidateRoadDbCache(spaceId = null) {
  return getFeatureDbModule().invalidateRoadDbCache(buildFeatureDbDeps(), spaceId);
}

function invalidateCroplandDbCache(spaceId = null) {
  return getFeatureDbModule().invalidateCroplandDbCache(buildFeatureDbDeps(), spaceId);
}

function invalidateOpenSpaceDbCache(spaceId = null) {
  return getFeatureDbModule().invalidateOpenSpaceDbCache(buildFeatureDbDeps(), spaceId);
}

function invalidateWaterDbCache(spaceId = null) {
  return getFeatureDbModule().invalidateWaterDbCache(buildFeatureDbDeps(), spaceId);
}

function getGroupPlanWorkspaceSpace(spaceId) {
  return spaces.find((space) => (
    space.spaceType === "group_plan"
    && (String(space.id) === String(spaceId) || String(space.actualSpaceId) === String(spaceId))
  )) || null;
}

function isGroupPlanSpaceId(spaceId) {
  return Boolean(getGroupPlanWorkspaceSpace(spaceId));
}

async function listResolvedGroupPlanLayer(spaceId, layerKey, options = {}) {
  const space = getGroupPlanWorkspaceSpace(spaceId);
  if (!space || !groupPlanLoader) return [];
  const rows = await groupPlanLoader.load({
    teachingProjectId: space.teachingProjectId || activeVillageContext?.teachingProjectId,
    villageId: space.villageId || activeVillageContext?.villageId,
    spaceId: space.actualSpaceId || space.id
  }, { force: Boolean(options.force) });
  return groupPlanLoader.forLayer(rows, layerKey).map((row) => ({
    ...row,
    props: {
      ...(row.props || {}),
      __featureRevision: Number(row.feature_revision || 0),
      __groupPlanSource: row.source || "baseline"
    }
  }));
}

function buildDirtyFeatureKey(layerKey, sourceCode) {
  const code = normalizeCode(sourceCode);
  if (!layerKey || !code) return "";
  return `${layerKey}::${code}`;
}

function makeBuildingDbRowToRawFeature(row) {
  return {
    type: "Feature",
    properties: {
      房屋编码: row.object_code,
      房屋名称: row.object_name || row.object_code,
      ...(row.props || {})
    },
    geometry: row.geom
  };
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function olFeatureToDbGeometry(feature) {
  if (!feature) return null;
  const OL = window.__OL__ || {};
  const GeoJSON = OL.GeoJSON;
  if (!GeoJSON) return null;

  const format = new GeoJSON();
  const raw = format.writeFeatureObject(feature, {
    dataProjection: "EPSG:4326",
    featureProjection: "EPSG:4326"
  });

  return raw?.geometry || null;
}

async function listBuildingFeaturesFromDb(spaceId) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "building");
  return getFeatureDbModule().listBuildingFeaturesFromDb(buildFeatureDbDeps(), spaceId);
}

async function listBuildingFeaturesFromDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "building", options);
  return getFeatureDbModule().listBuildingFeaturesFromDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function listRoadFeaturesFromDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "road", options);
  return getFeatureDbModule().listRoadFeaturesFromDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function listCroplandFeaturesFromDb(spaceId) {
  return getFeatureDbModule().listCroplandFeaturesFromDb(buildFeatureDbDeps(), spaceId);
}

async function listCroplandFeaturesFromDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "cropland", options);
  return getFeatureDbModule().listCroplandFeaturesFromDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function listOpenSpaceFeaturesFromDb(spaceId) {
  return getFeatureDbModule().listOpenSpaceFeaturesFromDb(buildFeatureDbDeps(), spaceId);
}

async function listOpenSpaceFeaturesFromDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "openSpace", options);
  return getFeatureDbModule().listOpenSpaceFeaturesFromDbCached(buildFeatureDbDeps(), spaceId, options);
}
const MC_SYNC_CONFIG_TABLE = "mc_sync_config";
const MC_BUILDING_STATE_TABLE = "mc_building_state";
const MC_VILLAGE_ID = "village_demo_01";

function getPolygonOuterRing(geom) {
  return getMcBridgeModule().getPolygonOuterRing(geom);
}

function lonLatToMcXZ(lon, lat, config) {
  return getMcBridgeModule().lonLatToMcXZ(lon, lat, config);
}

function polygonRingToMcFootprintBlocks(ring, config) {
  return getMcBridgeModule().polygonRingToMcFootprintBlocks(ring, config);
}

function isPointInPolygon2D(point, polygon) {
  return getMcBridgeModule().isPointInPolygon2D(point, polygon);
}

function inferHeightBlocksFromProps(props = {}) {
  return getMcBridgeModule().inferHeightBlocksFromProps(props);
}

async function loadMcSyncConfig(villageId = MC_VILLAGE_ID) {
  return getMcBridgeModule().loadMcSyncConfig(buildMcBridgeDeps(), villageId);
}

async function exportCurrentSpaceBuildingsToMc() {
  return getMcBridgeModule().exportCurrentSpaceBuildingsToMc(buildMcBridgeDeps());
}

function bindMcExportButton() {
  return getMcBridgeModule().bindMcExportButton(buildMcBridgeDeps());
}

async function upsertBuildingFeatureToDb({
  spaceId,
  objectCode,
  objectName,
  geom,
  props = {}
}) {
  return getFeatureDbModule().upsertBuildingFeatureToDb(buildFeatureDbDeps(), {
    spaceId,
    objectCode,
    objectName,
    geom,
    props
  });
}

async function upsertRoadFeatureToDb({
  spaceId,
  objectCode,
  objectName,
  geom,
  props = {}
}) {
  return getFeatureDbModule().upsertRoadFeatureToDb(buildFeatureDbDeps(), {
    spaceId,
    objectCode,
    objectName,
    geom,
    props
  });
}

function invalidateLayerDbCache(layerKey, spaceId) {
  return getFeatureDbModule().invalidateLayerDbCache(buildFeatureDbDeps(), layerKey, spaceId);
}

async function upsertLayerFeatureToDb({
  spaceId,
  layerKey,
  objectCode,
  objectName,
  geom,
  props = {}
}) {
  if (isPersonalLayerVersionSpace(getSpaceById(spaceId))) {
    const versionId = await resolveCurrentPersonalVersionId(spaceId, layerKey);
    if (!versionId) throw new Error("PERSONAL_LAYER_VERSION_REQUIRED");
    return personalSpaceClient.upsertFeature({
      spaceId,
      versionId,
      layerKey,
      objectCode,
      objectName,
      geom,
      props
    });
  }
  return getFeatureDbModule().upsertLayerFeatureToDb(buildFeatureDbDeps(), {
    spaceId,
    layerKey,
    objectCode,
    objectName,
    geom,
    props
  });
}

async function softDeleteBuildingFeatureInDb(spaceId, objectCode) {
  return getFeatureDbModule().softDeleteBuildingFeatureInDb(buildFeatureDbDeps(), spaceId, objectCode);
}

async function softDeleteRoadFeatureInDb(spaceId, objectCode) {
  return getFeatureDbModule().softDeleteRoadFeatureInDb(buildFeatureDbDeps(), spaceId, objectCode);
}

async function softDeleteLayerFeatureInDb(spaceId, layerKey, objectCode) {
  if (isPersonalLayerVersionSpace(getSpaceById(spaceId))) {
    const versionId = await resolveCurrentPersonalVersionId(spaceId, layerKey);
    if (!versionId) throw new Error("PERSONAL_LAYER_VERSION_REQUIRED");
    return personalSpaceClient.softDeleteFeature(versionId, objectCode);
  }
  return getFeatureDbModule().softDeleteLayerFeatureInDb(buildFeatureDbDeps(), spaceId, layerKey, objectCode);
}

async function resolveCurrentPersonalVersionId(spaceId, layerKey) {
  if (!personalSpaceClient) return null;
  const selections = await personalSpaceClient.listSelections(spaceId);
  return (selections || []).find((item) => item.layer_key === layerKey)?.current_version_id || null;
}

async function listDeletedLayerFeatureCodesFromDb(spaceId, layerKey) {
  if (isGroupPlanSpaceId(spaceId)) return [];
  return getFeatureDbModule().listDeletedLayerFeatureCodesFromDb(buildFeatureDbDeps(), spaceId, layerKey);
}

async function hasAnyBuildingFeaturesInDb(spaceId) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "building")).length > 0;
  return getFeatureDbModule().hasAnyBuildingFeaturesInDb(buildFeatureDbDeps(), spaceId);
}

async function hasAnyRoadFeaturesInDb(spaceId) {
  return getFeatureDbModule().hasAnyRoadFeaturesInDb(buildFeatureDbDeps(), spaceId);
}

async function hasAnyCroplandFeaturesInDb(spaceId) {
  return getFeatureDbModule().hasAnyCroplandFeaturesInDb(buildFeatureDbDeps(), spaceId);
}

async function hasAnyOpenSpaceFeaturesInDb(spaceId) {
  return getFeatureDbModule().hasAnyOpenSpaceFeaturesInDb(buildFeatureDbDeps(), spaceId);
}

async function hasAnyBuildingFeaturesInDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "building", options)).length > 0;
  return getFeatureDbModule().hasAnyBuildingFeaturesInDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function hasAnyRoadFeaturesInDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "road", options)).length > 0;
  return getFeatureDbModule().hasAnyRoadFeaturesInDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function hasAnyCroplandFeaturesInDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "cropland", options)).length > 0;
  return getFeatureDbModule().hasAnyCroplandFeaturesInDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function hasAnyOpenSpaceFeaturesInDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "openSpace", options)).length > 0;
  return getFeatureDbModule().hasAnyOpenSpaceFeaturesInDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function listWaterFeaturesFromDb(spaceId) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "water");
  return getFeatureDbModule().listWaterFeaturesFromDb(buildFeatureDbDeps(), spaceId);
}

async function listWaterFeaturesFromDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return listResolvedGroupPlanLayer(spaceId, "water", options);
  return getFeatureDbModule().listWaterFeaturesFromDbCached(buildFeatureDbDeps(), spaceId, options);
}

async function hasAnyWaterFeaturesInDb(spaceId) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "water")).length > 0;
  return getFeatureDbModule().hasAnyWaterFeaturesInDb(buildFeatureDbDeps(), spaceId);
}

async function hasAnyWaterFeaturesInDbCached(spaceId, options = {}) {
  if (isGroupPlanSpaceId(spaceId)) return (await listResolvedGroupPlanLayer(spaceId, "water", options)).length > 0;
  return getFeatureDbModule().hasAnyWaterFeaturesInDbCached(buildFeatureDbDeps(), spaceId, options);
}

function makeBuildingRawFeatureToDbPayload(rawFeature, row, spaceId) {
  return getCopySpaceSeedModule().makeBuildingRawFeatureToDbPayload(buildCopySpaceSeedDeps(), rawFeature, row, spaceId);
}

function makeRoadRawFeatureToDbPayload(rawFeature, row, spaceId) {
  return getCopySpaceSeedModule().makeRoadRawFeatureToDbPayload(buildCopySpaceSeedDeps(), rawFeature, row, spaceId);
}

async function seedBuildingsForCopySpace(spaceId) {
  return getCopySpaceSeedModule().seedBuildingsForCopySpace(buildCopySpaceSeedDeps(), spaceId);
}

async function seedRoadsForCopySpace(spaceId) {
  return getCopySpaceSeedModule().seedRoadsForCopySpace(buildCopySpaceSeedDeps(), spaceId);
}

async function seedCroplandsForCopySpace(spaceId) {
  return getCopySpaceSeedModule().seedCroplandsForCopySpace(buildCopySpaceSeedDeps(), spaceId);
}

async function seedOpenSpacesForCopySpace(spaceId) {
  return getCopySpaceSeedModule().seedOpenSpacesForCopySpace(buildCopySpaceSeedDeps(), spaceId);
}

async function seedWaterForCopySpace(spaceId) {
  return getCopySpaceSeedModule().seedWaterForCopySpace(buildCopySpaceSeedDeps(), spaceId);
}

function getBuildingFeaturesOnMap() {
  return getGeometryEditorModule().getBuildingFeaturesOnMap(buildGeometryEditorDeps());
}

function getRoadFeaturesOnMap() {
  return getGeometryEditorModule().getRoadFeaturesOnMap(buildGeometryEditorDeps());
}

function getFeaturesOnMapByLayer(layerKey) {
  return getGeometryEditorModule().getFeaturesOnMapByLayer(buildGeometryEditorDeps(), layerKey);
}

async function generateNextBuildingCode(spaceId) {
  return getGeometryEditorModule().generateNextBuildingCode(buildGeometryEditorDeps(), spaceId);
}

async function generateNextRoadCode(spaceId) {
  return getGeometryEditorModule().generateNextRoadCode(buildGeometryEditorDeps(), spaceId);
}

async function generateNextGenericLayerCode(layerKey, spaceId) {
  return getGeometryEditorModule().generateNextGenericLayerCode(buildGeometryEditorDeps(), layerKey, spaceId);
}

function markBuildingDirty(feature) {
  return getGeometryEditorModule().markBuildingDirty(buildGeometryEditorDeps(), feature);
}

function clearBuildingInteractions(options = {}) {
  return getGeometryEditorModule().clearBuildingInteractions(buildGeometryEditorDeps(), options);
}

function updateBuildingEditorToolbarState() {
  return getGeometryEditorModule().updateBuildingEditorToolbarState(buildGeometryEditorDeps());
}

function setGeometryEditLayer(layerKey) {
  return getGeometryEditorModule().setGeometryEditLayer(buildGeometryEditorDeps(), layerKey);
}

function ensureBuildingEditorToolbar() {
  return getGeometryEditorModule().ensureBuildingEditorToolbar(buildGeometryEditorDeps());
}

function getCommunityTaskTypeMeta(category) {
  return window.CommunityProblemTypes.meta(category);
}

function syncCommunityTaskUiState() {
  const mount = document.getElementById("communityBuildMount");
  if (mount) {
    // 同步类型开关按钮状态
    const typeButtons = mount.querySelectorAll("[data-community-task-type]");
    typeButtons.forEach((btn) => {
      const category = btn.dataset.communityTaskType;
      btn.classList.toggle("is-active", communityTaskVisibleCategories.has(category));
    });
  }

  // 同步发布留言按钮状态（可能在 infoPanel 的留言板 header 中）
  document.querySelectorAll("[data-community-action=\"report-point\"]").forEach((btn) => {
    btn.classList.toggle("is-active", communityTaskEditState.mode === "report");
  });
}

function startCommunityTaskReport({ requireLocation = false } = {}) {
  if (!currentUserName) {
    showToast("请先登录后再发布留言", "error");
    communityTaskEditState.mode = "idle";
    return false;
  }

  showCommunityTaskReportDialog({
    requireLocation,
    onSubmit: async ({ category, description, photoFile }) => {
      if (category) {
        // 选择了类型，需要地图选点
        communityTaskEditState.mode = "report";
        communityTaskEditState.category = category;
        communityTaskEditState.pendingPayload = { category, description, photoFile };
        const meta = getCommunityTaskTypeMeta(category);
        showToast(`请在地图上点击选择【${meta?.label || category}】位置`, "info");
        syncCommunityTaskUiState();
      } else {
        // 普通留言，直接发布（无坐标）
        await submitCommunityMessage({ category: null, description, photoFile, lng: null, lat: null });
      }
    },
    onCancel: () => {
      communityTaskEditState.mode = "idle";
      communityTaskEditState.pendingPayload = null;
      syncCommunityTaskUiState();
    }
  });
  return true;
}

async function submitCommunityMessage({ category, description, photoFile, lng, lat }) {
  const taskMeta = category ? getCommunityTaskTypeMeta(category) : null;
  try {
    const createdTask = await createCommunityTask({
      spaceId: currentSpaceId,
      reporterName: currentUserName,
      lng,
      lat,
      category,
      description
    });

    if (photoFile) {
      try {
        await uploadObjectPhoto(
          photoFile,
          getCommunityTaskPhotoObjectCode(createdTask.id),
          COMMUNITY_TASK_PHOTO_OBJECT_TYPE,
          currentUserName
        );
      } catch (photoError) {
        if(window.VillageBusinessServices?.community){await window.VillageBusinessServices.community.execute('community.deleteTask',{teachingProjectId:activeVillageContext.teachingProjectId,villageId:activeVillageContext.villageId,spaceId:getCurrentSpace()?.actualSpaceId||currentSpaceId,id:Number(createdTask.id),requestId:crypto.randomUUID()});throw new Error('照片上传失败，请重新发布');}
        const client = getSupabaseClient();
        await client.from(COMMUNITY_TASKS_TABLE)
          .delete()
          .eq("id", createdTask.id)
          .eq("teaching_project_id", activeVillageContext?.teachingProjectId)
          .eq("village_id", activeVillageContext?.villageId)
          .eq("space_id", getCurrentSpace()?.actualSpaceId || currentSpaceId);
        throw new Error("照片上传失败，请重新发布");
      }
    }

    communityTaskEditState.mode = "idle";
    communityTaskEditState.pendingPayload = null;
    syncCommunityTaskUiState();

    if (category) {
      try {
        const OL = await (olReady || window.__olReady);
        const format = new OL.GeoJSON();
        // 如果 Supabase 返回的数据缺少坐标字段，用传入的参数补充
        const safeLng = Number(lng);
        const safeLat = Number(lat);
        if (!getCommunityTaskPosition(createdTask) && Number.isFinite(safeLng) && Number.isFinite(safeLat)) {
          createdTask.lng = safeLng;
          createdTask.lat = safeLat;
          createdTask.geom = { type: "Point", coordinates: [safeLng, safeLat] };
        }
        const added = addCommunityTaskFeatureToMap(createdTask, format);
        if (!added) {
          console.warn("[submitCommunityMessage] addCommunityTaskFeatureToMap 返回 null，taskRow:", createdTask);
        }
        planVectorLayer?.changed();
      } catch (e) {
        console.error("[submitCommunityMessage] 添加任务标记到地图失败:", e);
      }
    }

    invalidateCommunityTaskCache(currentSpaceId);
    await refreshCommunityScoreBadge();
    await refreshCommunityMessageBoard();
    showToast(taskMeta ? `【${taskMeta.label}】留言发布成功` : "留言发布成功", "success");
    return true;
  } catch (error) {
    communityTaskEditState.mode = "idle";
    communityTaskEditState.pendingPayload = null;
    syncCommunityTaskUiState();
    showToast(error?.message || "发布失败，请查看控制台。", "error");
    console.error(error);
    return false;
  }
}

function focusCommunityMessageComposer() {
  const board = document.getElementById("communityMessageBoard");
  const input = document.getElementById("communityMessageInput");
  board?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => input?.focus(), 120);
}

function showCommunityTaskReportDialog({ onSubmit, onCancel, requireLocation = false }) {
  const typeMeta = COMMUNITY_TASK_TYPE_META;
  const typeEntries = Object.entries(typeMeta);
  const initialCategory = requireLocation ? (typeEntries[0]?.[0] || "") : "";
  const typeColors = Object.fromEntries(Object.entries(COMMUNITY_TASK_TYPE_META).map(([key, meta]) => [key, meta.color]));

  const overlay = document.createElement("div");
  overlay.className = "community-report-dialog-overlay";
  overlay.innerHTML = `
    <div class="community-report-dialog">
      <h3 class="dialog-title">${requireLocation ? "标记问题" : "发布留言"}</h3>
      <div class="dialog-body">
        <div class="dialog-field">
          <label class="dialog-label">留言内容<span id="reportDescError" class="dialog-field-error" style="display:none">请输入留言内容</span></label>
          <textarea id="reportDescInput" class="dialog-textarea" rows="3" maxlength="200" placeholder="写下你想说的话（最多200字）"></textarea>
        </div>
        <div class="dialog-field">
          <label class="dialog-label">${requireLocation ? "问题类型（选择后在地图上标记位置）" : "问题类型（可选，选择后在地图上标记位置）"}</label>
          <div class="dialog-type-grid">
            ${requireLocation ? "" : `
              <label class="dialog-type-option is-selected" data-type="">
                <input type="radio" name="reportType" value="" checked>
                <span class="type-dot" style="background:#9e9e9e"></span>
                <span class="type-name">普通留言</span>
              </label>
            `}
            ${typeEntries.map(([key, meta], index) => `
              <label class="dialog-type-option ${requireLocation && index === 0 ? "is-selected" : ""}" data-type="${key}">
                <input type="radio" name="reportType" value="${key}" ${requireLocation && index === 0 ? "checked" : ""}>
                <span class="type-dot" style="background:${typeColors[key] || '#999'}"></span>
                <span class="type-name">${escapeHtml(meta.label)}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="dialog-field" id="reportOtherTypeField" hidden>
          <label class="dialog-label" for="reportOtherTypeInput">问题类型名称<span id="reportOtherTypeError" class="dialog-field-error" style="display:none">请填写问题类型</span></label>
          <input type="text" id="reportOtherTypeInput" class="dialog-custom-type" maxlength="40" placeholder="例如：噪声扰民（最多40字）" autocomplete="off">
        </div>
        <div class="dialog-field">
          <label class="dialog-label">现场照片（可选）</label>
          <div class="dialog-photo-row">
            <button type="button" id="reportPhotoBtn" class="dialog-photo-btn">选择照片</button>
            <span id="reportPhotoName" class="dialog-photo-name">未选择</span>
          </div>
          <input type="file" id="reportPhotoInput" accept="image/*" style="display:none">
        </div>
      </div>
      <div class="dialog-footer">
        <button type="button" id="reportCancelBtn" class="dialog-btn dialog-btn-secondary">取消</button>
        <button type="button" id="reportSubmitBtn" class="dialog-btn dialog-btn-primary">${requireLocation ? "下一步：地图选点" : "发布留言"}</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  let selectedPhotoFile = null;
  let selectedCategory = initialCategory;

  const otherField = overlay.querySelector("#reportOtherTypeField");
  const otherInput = overlay.querySelector("#reportOtherTypeInput");
  const otherError = overlay.querySelector("#reportOtherTypeError");
  otherInput.addEventListener("input", () => { otherError.style.display = "none"; otherInput.removeAttribute("aria-invalid"); });
  const typeOptions = overlay.querySelectorAll(".dialog-type-option");
  typeOptions.forEach((opt) => {
    opt.addEventListener("click", () => {
      typeOptions.forEach((o) => o.classList.remove("is-selected"));
      opt.classList.add("is-selected");
      selectedCategory = opt.dataset.type;
      otherField.hidden = selectedCategory !== "other";
      otherInput.required = selectedCategory === "other";
      otherError.style.display = "none";
      if (selectedCategory === "other") otherInput.focus();
      const radio = opt.querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
    });
  });

  const photoInput = overlay.querySelector("#reportPhotoInput");
  const photoBtn = overlay.querySelector("#reportPhotoBtn");
  const photoName = overlay.querySelector("#reportPhotoName");

  photoBtn.addEventListener("click", () => photoInput.click());
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];
    if (file) {
      selectedPhotoFile = file;
      photoName.textContent = file.name;
    } else {
      selectedPhotoFile = null;
      photoName.textContent = "未选择";
    }
  });

  const descInput = overlay.querySelector("#reportDescInput");

  function cleanup() {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  overlay.querySelector("#reportCancelBtn").addEventListener("click", () => {
    cleanup();
    if (onCancel) onCancel();
  });

  const descError = overlay.querySelector("#reportDescError");

  descInput.addEventListener("input", () => {
    if (descError) descError.style.display = "none";
  });

  overlay.querySelector("#reportSubmitBtn").addEventListener("click", async () => {
    const desc = String(descInput.value || "").trim();
    if (!desc) {
      if (descError) descError.style.display = "";
      return;
    }

    let category;
    try { category = window.CommunityProblemTypes.categoryFor(selectedCategory, otherInput.value); }
    catch (error) {
      otherError.textContent = error.message === "PROBLEM_TYPE_TOO_LONG" ? "问题类型最多40字" : "请填写问题类型";
      otherError.style.display = "";
      otherInput.setAttribute("aria-invalid", "true");
      otherInput.focus();
      return;
    }
    overlay.querySelector("#reportSubmitBtn").disabled = true;
    overlay.querySelector("#reportSubmitBtn").textContent = "发布中...";

    try {
      await onSubmit({ category, description: desc, photoFile: selectedPhotoFile });
      cleanup();
    } catch (error) {
      overlay.querySelector("#reportSubmitBtn").disabled = false;
      overlay.querySelector("#reportSubmitBtn").textContent = "发布留言";
      showToast(error?.message || "发布失败", "error");
    }
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      cleanup();
      if (onCancel) onCancel();
    }
  });
}

function ensureCommunityBuildPanel() {
  const mount = document.getElementById("communityBuildMount");
  if (!mount) return;

  const typeMeta = COMMUNITY_TASK_TYPE_META;
  const typeColors = Object.fromEntries(Object.entries(COMMUNITY_TASK_TYPE_META).map(([key, meta]) => [key, meta.color]));

  mount.innerHTML = `
    <div id="communityBuildPanel" class="community-build-panel">
      <div class="community-panel-actions">
        <button type="button" class="community-report-btn" data-community-action="report-point">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
          <span>标记问题</span>
        </button>
      </div>
      <div class="community-type-section">
        <div class="community-type-list" data-community-type-body>
          ${Object.entries(typeMeta).map(([key, meta]) => `
            <button type="button" class="community-type-btn ${communityTaskVisibleCategories.has(key) ? "is-active" : ""}" data-community-task-type="${key}">
              <span class="type-dot" style="background:${typeColors[key] || '#999'}"></span>
              <span class="type-label">${escapeHtml(meta.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  mount.querySelectorAll('[data-community-action="report-point"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      if (communityTaskEditState.mode === "report") {
        communityTaskEditState.mode = "idle";
        communityTaskEditState.pendingPayload = null;
        showToast("已取消问题标记", "info");
      } else {
        startCommunityTaskReport({ requireLocation: true });
      }
      syncCommunityTaskUiState();
    });
  });

  const communityMessageSubmitBtn = document.getElementById("communityMessageSubmitBtn");
  if (communityMessageSubmitBtn && !communityMessageSubmitBtn.dataset.bound) {
    communityMessageSubmitBtn.dataset.bound = "1";
    communityMessageSubmitBtn.addEventListener("click", async () => {
      const input = document.getElementById("communityMessageInput");
      const description = String(input?.value || "").trim();
      if (!currentUserName) {
        showToast("请先登录后再发表留言", "error");
        return;
      }
      if (!description) {
        showToast("请先填写留言内容", "error");
        input?.focus();
        return;
      }
      communityMessageSubmitBtn.disabled = true;
      const published = await submitCommunityMessage({ category: null, description, photoFile: null, lng: null, lat: null });
      communityMessageSubmitBtn.disabled = false;
      if (published && input) input.value = "";
    });
  }

  mount.querySelectorAll("[data-community-task-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const category = btn.dataset.communityTaskType;
      if (communityTaskVisibleCategories.has(category)) {
        communityTaskVisibleCategories.delete(category);
      } else {
        communityTaskVisibleCategories.add(category);
      }
      syncCommunityTaskUiState();
      refreshCommunityTasksOnMapAsync();
      saveAppState();
    });
  });

  refreshCommunityScoreBadge();
  syncCommunityTaskUiState();
}


async function refreshCommunityTasksOnMapAsync() {
  if (!planVectorSource) return;
  const OL = await (olReady || window.__olReady);
  if (!OL) return;
  const format = new OL.GeoJSON();
  const existing = planVectorSource.getFeatures().filter((f) => f.get("layerKey") === "communityTask");
  existing.forEach((f) => planVectorSource.removeFeature(f));
  await refreshCommunityTasksOnMap(format);
  planVectorLayer?.changed();
}

function getDiscussionScope() {
  const spaceId = getCurrentSpace()?.actualSpaceId || currentSpaceId;
  const projectId = activeVillageContext?.teachingProjectId;
  const villageId = activeVillageContext?.villageId;
  if (!currentUserName || !projectId || !villageId || !spaceId || !mainLayout?.classList.contains("mode-map")) return "";
  return getAccountStorageKey(`discussion-read:${projectId}:${villageId}:${spaceId}`);
}

function renderDiscussionUnread(count) {
  if (!projectSettingsUnread || !projectSettingsBtn) return;
  projectSettingsUnread.hidden = count === 0;
  projectSettingsUnread.textContent = count > 99 ? "99+" : count || "";
  projectSettingsBtn.setAttribute("aria-label", count ? `图层与项目设置，${count} 条未读留言` : "图层与项目设置");
}

function updateDiscussionUnread(rows, replies, scope, markRead = false) {
  if (!scope || scope !== getDiscussionScope()) return;
  if (!discussionReadByScope.has(scope)) {
    let stored = 0;
    try { stored = Number(localStorage.getItem(scope)) || 0; } catch (_) { /* memory fallback */ }
    discussionReadByScope.set(scope, stored);
  }
  const previousRead = discussionReadByScope.get(scope);
  const reader = normalizeIdentityName(currentUserName);
  const dates = [...rows, ...replies]
    .filter((row) => normalizeIdentityName(row.reporter_name ?? row.author) !== reader)
    .map((row) => Date.parse(row.created_at || "") || 0);
  if (markRead) {
    const read = Math.max(previousRead, ...dates);
    if (read > previousRead) {
      discussionReadByScope.set(scope, read);
      try { localStorage.setItem(scope, String(read)); } catch (_) { /* memory fallback */ }
    }
  }
  const read = discussionReadByScope.get(scope);
  renderDiscussionUnread(dates.filter((date) => date > read).length);
}

function syncDiscussionScope() {
  const scope = getDiscussionScope();
  if (scope === discussionScope) return;
  discussionScope = scope;
  pendingDiscussionMessage = null;
  renderDiscussionUnread(0);
  if (scope) void refreshCommunityMessageBoard();
}

async function refreshCommunityMessageBoard() {
  const scope = getDiscussionScope();
  if (!scope) return;
  const request = ++discussionRequest;
  const boardSpaceId = currentSpaceId;
  const boardVillageContext = activeVillageContext;
  const isCurrentRequest = () => request === discussionRequest && scope === getDiscussionScope();
  const isDiscussionOpen = () => isProjectSettingsOpen && projectSettingsSection === "community";
  const listEl = document.getElementById("communityMessageList");
  const boardEl = document.getElementById("communityMessageBoard");

  // 如果已有留言板但没有排序下拉框，补一个
  if (isDiscussionOpen() && boardEl && !boardEl.querySelector("#communityMessageSortSelect")) {
    const sortRow = document.createElement("div");
    sortRow.className = "community-message-sort-row";
    sortRow.innerHTML = `
      <select id="communityMessageSortSelect" class="community-message-sort-select">
        <option value="time_desc">时间晚→早</option>
        <option value="time_asc">时间早→晚</option>
        <option value="likes_desc">点赞多→少</option>
        <option value="likes_asc">点赞少→多</option>
        <option value="replies_desc">评论多→少</option>
        <option value="replies_asc">评论少→多</option>
      </select>
    `;
    listEl?.parentNode?.insertBefore(sortRow, listEl);
    const sortSelect = document.getElementById("communityMessageSortSelect");
    if (sortSelect) {
      sortSelect.value = messageBoardSortOrder;
      sortSelect.addEventListener("change", (e) => {
        messageBoardSortOrder = e.target.value;
        refreshCommunityMessageBoard();
      });
    }
  }

  if (listEl && isDiscussionOpen() && !listEl.childElementCount) {
    listEl.innerHTML = '<div class="community-message-loading">加载中...</div>';
  }

  try {
    const module = getCommunityTasksModule();
    const deps = buildCommunityTaskDeps();
    const rows = await module.listCommunityTasksCached(deps, boardSpaceId, { force: true }) || [];
    if (!isCurrentRequest()) return;
    const repliesByMessage = new Map();
    const batchSize = 12;
    for (let index = 0; index < rows.length && isCurrentRequest(); index += batchSize) {
      await Promise.all(rows.slice(index, index + batchSize).map(async (row) => {
        repliesByMessage.set(row.id, await module.fetchMessageReplies(deps, row.id));
      }));
    }
    if (!isCurrentRequest()) return;
    const replies = Array.from(repliesByMessage.values()).flat();
    updateDiscussionUnread(rows, replies, scope);
    if (!listEl?.isConnected || !isDiscussionOpen()) return;

    const messageMeta = await Promise.all(
      rows.map(async (msg) => {
        const replies = repliesByMessage.get(msg.id);
        const likers = await module.fetchMessageLikes(deps, msg.id);
        return {
          msg,
          likers,
          replies,
          likeCount: likers.length,
          replyCount: replies.length,
          createdAt: Date.parse(msg.created_at || "") || 0
        };
      })
    );

    // 主评论排序
    messageMeta.sort((a, b) => {
      switch (messageBoardSortOrder) {
        case "time_desc": return b.createdAt - a.createdAt;
        case "time_asc": return a.createdAt - b.createdAt;
        case "likes_desc":
          if (a.likeCount !== b.likeCount) return b.likeCount - a.likeCount;
          return b.createdAt - a.createdAt;
        case "likes_asc":
          if (a.likeCount !== b.likeCount) return a.likeCount - b.likeCount;
          return b.createdAt - a.createdAt;
        case "replies_desc":
          if (a.replyCount !== b.replyCount) return b.replyCount - a.replyCount;
          return b.createdAt - a.createdAt;
        case "replies_asc":
          if (a.replyCount !== b.replyCount) return a.replyCount - b.replyCount;
          return b.createdAt - a.createdAt;
        default: return b.createdAt - a.createdAt;
      }
    });

    // 追评始终按时间晚→早排序
    messageMeta.forEach((meta) => {
      meta.replies.sort((a, b) => {
        const ta = Date.parse(a.created_at || "") || 0;
        const tb = Date.parse(b.created_at || "") || 0;
        return tb - ta;
      });
    });

    const messages = messageMeta.map((m) => m.msg);

    if (!isCurrentRequest() || !listEl.isConnected || !isDiscussionOpen()) return;
    if (messages.length === 0) {
      listEl.innerHTML = '<div class="community-message-empty">暂无留言</div>';
      return;
    }

    const typeMeta = COMMUNITY_TASK_TYPE_META;
    const typeColors = Object.fromEntries(Object.entries(COMMUNITY_TASK_TYPE_META).map(([key, meta]) => [key, meta.color]));

    const cardsHtml = await Promise.all(
      messageMeta.map(async (meta) => {
        const msg = meta.msg;
        const photos = await module.fetchCommunityTaskPhotos(deps, msg.id);
        const likers = meta.likers;
        const replies = meta.replies;
        const likeCount = meta.likeCount;
        const hasLiked = currentUserName ? likers.includes(currentUserName) : false;
        const isOwner = currentUserName && currentUserName === msg.reporter_name;
        const categoryLabel = msg.category ? getCommunityTaskTypeMeta(msg.category).label : null;
        const categoryColor = msg.category ? getCommunityTaskTypeMeta(msg.category).color : null;

        const photoHtml = photos.length
          ? `<div class="community-message-photos">${photos.map((p) => `<img src="${escapeHtml(p.photo_url || "")}" alt="照片" onclick="window.open('${escapeHtml(p.photo_url || "")}','_blank')">`).join("")}</div>`
          : "";

        const categoryBadge = categoryLabel
          ? `<span class="community-message-category" style="color:${categoryColor};background:${categoryColor}11;border:1px solid ${categoryColor}22;">${escapeHtml(categoryLabel)}</span>`
          : "";

        const replyItemsHtml = replies.length
          ? replies.map((r) => {
              const rLikers = Array.isArray(r.likers) ? r.likers : [];
              const rLikeCount = rLikers.length;
              const rHasLiked = currentUserName ? rLikers.includes(currentUserName) : false;
              const rIsOwner = currentUserName && currentUserName === r.author;
              return `
            <div class="community-reply-item" data-reply-id="${r.id}">
              <div class="community-reply-header">
                <div>
                  <span class="community-reply-author">${escapeHtml(r.author || "未知")}</span>
                  <span class="community-reply-time">${escapeHtml(formatDateTime(r.created_at))}</span>
                </div>
                <div style="display:flex;align-items:center;gap:4px;">
                  <button class="community-reply-like-btn ${rHasLiked ? "is-liked" : ""}" data-reply-like="${msg.id}" data-reply-id="${r.id}" type="button">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="${rHasLiked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                    <span>${rLikeCount}</span>
                  </button>
                  ${rIsOwner ? `<button class="community-reply-like-btn danger" data-reply-delete="${msg.id}" data-reply-id="${r.id}" type="button" title="删除"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>` : ""}
                </div>
              </div>
              <div class="community-reply-content">${escapeHtml(r.content || "")}</div>
            </div>
          `;
            }).join("")
          : "";

        const replySectionHtml = `
          <div class="community-replies ${replies.length ? "has-replies" : "is-empty"}" id="msgReplies_${msg.id}">
            ${currentUserName ? `
              <div class="community-reply-input-row" style="display:none;">
                <textarea class="community-reply-input" id="replyInput_${msg.id}" rows="1" placeholder="写下追评..."></textarea>
                <button class="community-reply-submit" data-msg-reply="${msg.id}">发送</button>
              </div>
            ` : ""}
            <div class="community-reply-list">${replyItemsHtml}</div>
          </div>
        `;

        return `
          <div class="community-message-card" data-message-id="${msg.id}">
            <div class="community-message-header">
              <span class="community-message-author">${escapeHtml(msg.reporter_name || "未知")}</span>
              <span class="community-message-time">${escapeHtml(formatDateTime(msg.created_at))}</span>
            </div>
            ${categoryBadge}
            <div class="community-message-content">${escapeHtml(msg.description || "")}</div>
            ${photoHtml}
            <div class="community-message-actions">
              <button class="community-message-action-btn ${hasLiked ? "is-liked" : ""}" data-msg-like="${msg.id}" type="button">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="${hasLiked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                <span>${likeCount}</span>
              </button>
              <button class="community-message-action-btn" data-msg-reply-toggle="${msg.id}" type="button" title="追评 ${replies.length}">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
              </button>
              ${isOwner ? `<button class="community-message-action-btn danger" data-msg-delete="${msg.id}" type="button" title="删除"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>` : ""}
              ${getCommunityTaskPosition(msg) ? `<button class="community-message-action-btn" data-msg-locate="${msg.id}" type="button" title="定位"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg></button>` : ""}
            </div>
            ${replySectionHtml}
          </div>
        `;
      })
    );

    if (!isCurrentRequest() || !listEl.isConnected || !isDiscussionOpen()) return;
    listEl.innerHTML = cardsHtml.join("");
    updateDiscussionUnread(rows, replies, scope, true);
    if (pendingDiscussionMessage?.scope === scope) {
      highlightDiscussionMessage(pendingDiscussionMessage.id);
      pendingDiscussionMessage = null;
    }

    // 绑定事件
    listEl.querySelectorAll("[data-msg-like]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!currentUserName) {
          showToast("请先登录", "error");
          return;
        }
        const msgId = Number(btn.dataset.msgLike);
        try {
          const module = getCommunityTasksModule();
          const deps = buildCommunityTaskDeps();
          const result = await module.toggleMessageLike(deps, { messageId: msgId, likerName: currentUserName });
          showToast(result.liked ? "已点赞" : "已取消点赞", "success");
          // 局部更新 DOM
          const card = btn.closest(".community-message-card");
          if (card) {
            const likeBtn = card.querySelector(`[data-msg-like="${msgId}"]`);
            if (likeBtn) {
              likeBtn.classList.toggle("is-liked", result.liked);
              const svg = likeBtn.querySelector("svg");
              if (svg) svg.setAttribute("fill", result.liked ? "currentColor" : "none");
              const countSpan = likeBtn.querySelector("span");
              if (countSpan) countSpan.textContent = result.count;
            }
          }
        } catch (e) {
          showToast(e?.message || "操作失败", "error");
        }
      });
    });

    listEl.querySelectorAll("[data-msg-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const msgId = Number(btn.dataset.msgDelete);
        const ok = await customConfirm("确认删除这条留言吗？", { title: "删除留言", okText: "删除", cancelText: "取消", isDanger: true });
        if (!ok) return;
        try {
          const module = getCommunityTasksModule();
          const deps = buildCommunityTaskDeps();
          await module.deleteCommunityMessage(deps, msgId);
          showToast("已删除", "success");
          // 局部移除 DOM
          const card = btn.closest(".community-message-card");
          if (card) {
            card.remove();
            if (listEl.children.length === 0) {
              listEl.innerHTML = '<div class="community-message-empty">暂无留言</div>';
            }
          }
          await refreshCommunityTasksOnMapAsync();
        } catch (e) {
          showToast(e?.message || "删除失败", "error");
        }
      });
    });

    listEl.querySelectorAll("[data-msg-reply-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const msgId = btn.dataset.msgReplyToggle;
        const el = document.getElementById(`msgReplies_${msgId}`);
        if (!el) return;
        const inputRow = el.querySelector(".community-reply-input-row");
        if (inputRow) {
          const shouldOpen = !el.classList.contains("is-open");
          el.classList.toggle("is-open", shouldOpen);
          inputRow.style.display = shouldOpen ? "" : "none";
          if (shouldOpen) inputRow.querySelector(".community-reply-input")?.focus();
        }
      });
    });

    listEl.querySelectorAll("[data-msg-locate]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const message = messages.find((row) => String(row.id) === btn.dataset.msgLocate);
        const isCurrent = () => boardSpaceId === currentSpaceId && boardVillageContext === activeVillageContext;
        if (!message || !isCurrent()) return;
        try {
          if (!plan2dView?.classList.contains("active")) await switchTo2DView();
          const OL = await (olReady || window.__olReady);
          if (!isCurrent()) return;
          if (!planMap || !planVectorSource || !OL) throw new Error("2D 地图尚未就绪");
          const feature = planVectorSource.getFeatures().find((f) => f.get("sourceCode") === `TASK_${message.id}`)
            || addCommunityTaskFeatureToMap(message, new OL.GeoJSON());
          if (!feature) throw new Error("该留言没有可用的地图坐标");
          const category = window.CommunityProblemTypes.filterKey(message.category);
          if (category && !communityTaskVisibleCategories.has(category)) {
            communityTaskVisibleCategories.add(category);
            syncCommunityTaskUiState();
            saveAppState();
          }
          doSetActiveFeature(feature);
          planVectorLayer?.changed();
          planMap.getView().setCenter(feature.getGeometry().getCoordinates());
          planMap.getView().setZoom(19);
        } catch (error) {
          if (isCurrent()) showToast(error?.message || "无法定位该留言", "error");
        }
      });
    });

    listEl.querySelectorAll("[data-msg-reply]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const msgId = Number(btn.dataset.msgReply);
        const input = document.getElementById(`replyInput_${msgId}`);
        const content = String(input?.value || "").trim();
        if (!content) {
          showToast("请输入追评内容", "error");
          return;
        }
        try {
          const module = getCommunityTasksModule();
          const deps = buildCommunityTaskDeps();
          const nextReplies = await module.addMessageReply(deps, { messageId: msgId, authorName: currentUserName, content });
          showToast("追评已发布", "success");
          if (input) input.value = "";
          // 收起输入框
          const replySection = document.getElementById(`msgReplies_${msgId}`);
          if (replySection) {
            const inputRow = replySection.querySelector(".community-reply-input-row");
            if (inputRow) inputRow.style.display = "none";
            replySection.classList.remove("is-open", "is-empty");
            replySection.classList.add("has-replies");
          }
          // 局部更新 DOM
          const card = btn.closest(".community-message-card");
          if (card) {
            const replyList = card.querySelector(".community-reply-list");
            if (replyList && Array.isArray(nextReplies) && nextReplies.length > 0) {
              const newReply = nextReplies[nextReplies.length - 1];
              const replyHtml = `
                <div class="community-reply-item" data-reply-id="${newReply.id}">
                  <div class="community-reply-header">
                    <div>
                      <span class="community-reply-author">${escapeHtml(newReply.author || "未知")}</span>
                      <span class="community-reply-time">${escapeHtml(formatDateTime(newReply.created_at))}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:4px;">
                      <button class="community-reply-like-btn" data-reply-like="${msgId}" data-reply-id="${newReply.id}" type="button">
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                        <span>0</span>
                      </button>
                      <button class="community-reply-like-btn danger" data-reply-delete="${msgId}" data-reply-id="${newReply.id}" type="button" title="删除"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>
                    </div>
                  </div>
                  <div class="community-reply-content">${escapeHtml(newReply.content || "")}</div>
                </div>
              `;
              replyList.insertAdjacentHTML("beforeend", replyHtml);
              bindReplyLikeEvent(card);
              bindReplyDeleteEvent(card);
            }
            const replyToggleBtn = card.querySelector(`[data-msg-reply-toggle="${msgId}"]`);
            if (replyToggleBtn) {
              replyToggleBtn.title = `追评 ${nextReplies.length}`;
            }
          }
        } catch (e) {
          showToast(e?.message || "发布失败", "error");
        }
      });
    });

    function bindReplyLikeEvent(root) {
      root.querySelectorAll("[data-reply-like]").forEach((btn) => {
        if (btn.__replyLikeBound) return;
        btn.__replyLikeBound = true;
        btn.addEventListener("click", async () => {
          if (!currentUserName) {
            showToast("请先登录", "error");
            return;
          }
          const msgId = Number(btn.dataset.replyLike);
          const replyId = btn.dataset.replyId;
          try {
            const module = getCommunityTasksModule();
            const deps = buildCommunityTaskDeps();
            const result = await module.toggleReplyLike(deps, { messageId: msgId, replyId, likerName: currentUserName });
            showToast(result.liked ? "已点赞" : "已取消点赞", "success");
            btn.classList.toggle("is-liked", result.liked);
            const svg = btn.querySelector("svg");
            if (svg) svg.setAttribute("fill", result.liked ? "currentColor" : "none");
            const countSpan = btn.querySelector("span");
            if (countSpan) countSpan.textContent = result.count;
          } catch (e) {
            showToast(e?.message || "操作失败", "error");
          }
        });
      });
    }

    function bindReplyDeleteEvent(root) {
      root.querySelectorAll("[data-reply-delete]").forEach((btn) => {
        if (btn.__replyDeleteBound) return;
        btn.__replyDeleteBound = true;
        btn.addEventListener("click", async () => {
          const msgId = Number(btn.dataset.replyDelete);
          const replyId = btn.dataset.replyId;
          const ok = await customConfirm("确认删除这条追评吗？", { title: "删除追评", okText: "删除", cancelText: "取消", isDanger: true });
          if (!ok) return;
          try {
            const module = getCommunityTasksModule();
            const deps = buildCommunityTaskDeps();
            await module.deleteMessageReply(deps, { messageId: msgId, replyId });
            showToast("已删除", "success");
            const replyItem = btn.closest(".community-reply-item");
            if (replyItem) replyItem.remove();
          } catch (e) {
            showToast(e?.message || "删除失败", "error");
          }
        });
      });
    }

    listEl.querySelectorAll("[data-reply-like]").forEach((btn) => {
      if (btn.__replyLikeBound) return;
      btn.__replyLikeBound = true;
      btn.addEventListener("click", async () => {
        if (!currentUserName) {
          showToast("请先登录", "error");
          return;
        }
        const msgId = Number(btn.dataset.replyLike);
        const replyId = btn.dataset.replyId;
        try {
          const module = getCommunityTasksModule();
          const deps = buildCommunityTaskDeps();
          const result = await module.toggleReplyLike(deps, { messageId: msgId, replyId, likerName: currentUserName });
          showToast(result.liked ? "已点赞" : "已取消点赞", "success");
          btn.classList.toggle("is-liked", result.liked);
          const svg = btn.querySelector("svg");
          if (svg) svg.setAttribute("fill", result.liked ? "currentColor" : "none");
          const countSpan = btn.querySelector("span");
          if (countSpan) countSpan.textContent = result.count;
        } catch (e) {
          showToast(e?.message || "操作失败", "error");
        }
      });
    });

    listEl.querySelectorAll("[data-reply-delete]").forEach((btn) => {
      if (btn.__replyDeleteBound) return;
      btn.__replyDeleteBound = true;
      btn.addEventListener("click", async () => {
        const msgId = Number(btn.dataset.replyDelete);
        const replyId = btn.dataset.replyId;
        const ok = await customConfirm("确认删除这条追评吗？", { title: "删除追评", okText: "删除", cancelText: "取消", isDanger: true });
        if (!ok) return;
        try {
          const module = getCommunityTasksModule();
          const deps = buildCommunityTaskDeps();
          await module.deleteMessageReply(deps, { messageId: msgId, replyId });
          showToast("已删除", "success");
          const replyItem = btn.closest(".community-reply-item");
          if (replyItem) replyItem.remove();
        } catch (e) {
          showToast(e?.message || "删除失败", "error");
        }
      });
    });
  } catch (e) {
    console.error(e);
    if (isCurrentRequest() && listEl?.isConnected && isDiscussionOpen()) {
      listEl.innerHTML = '<div class="community-message-empty">加载失败</div>';
    }
  }
}

async function startAddBuildingMode(layerKey = "building") {
  return getGeometryEditorModule().startAddBuildingMode(buildGeometryEditorDeps(), layerKey);
}

async function startModifyBuildingMode(layerKey = "building") {
  return getGeometryEditorModule().startModifyBuildingMode(buildGeometryEditorDeps(), layerKey);
}

async function startTranslateBuildingMode(layerKey = "building") {
  return getGeometryEditorModule().startTranslateBuildingMode(buildGeometryEditorDeps(), layerKey);
}

async function startRotateBuildingMode(layerKey = "building") {
  return getGeometryEditorModule().startRotateBuildingMode(buildGeometryEditorDeps(), layerKey);
}

async function startDeleteBuildingMode(layerKey = "building") {
  return getGeometryEditorModule().startDeleteBuildingMode(buildGeometryEditorDeps(), layerKey);
}

async function saveDirtyBuildings(layerKey = "building") {
  const result = await getGeometryEditorModule().saveDirtyBuildings(buildGeometryEditorDeps(), layerKey);
  if (result?.success) {
    await recordCourseActivity(
      "feature_geometry_saved",
      { type: layerKey, id: currentSpaceId },
      { layerKey, batchId: result.batchId || null }
    );
  }
  return result;
}

function getGeoJSONFeatures(data) {
  if (!data) return [];
  if (Array.isArray(data.features)) return data.features;
  if (Array.isArray(data)) return data;
  return [];
}

function getFeatureProperties(feature) {
  return feature?.properties || {};
}

function getFeatureGeometry(feature) {
  return feature?.geometry || null;
}

function flattenCoordinates(coords) {
  if (!Array.isArray(coords)) return [];
  if (typeof coords[0] === "number") return [coords];
  return coords.flatMap((item) => flattenCoordinates(item));
}

function getFirstMatchingField(obj, fields = []) {
  if (!obj || !fields.length) return "";
  for (const field of fields) {
    if (obj[field] !== undefined && obj[field] !== null && String(obj[field]).trim() !== "") {
      return obj[field];
    }
  }
  return "";
}

function getFeatureCode(feature, layerKey) {
  const config = layerConfigs[layerKey];
  const props = getFeatureProperties(feature);
  return String(getFirstMatchingField(props, config?.codeFields || []) ?? "").trim();
}

function getRowCode(row, layerKey) {
  const config = layerConfigs[layerKey];
  return getFirstMatchingField(row, config?.codeFields || []);
}

function getRowName(row, layerKey) {
  const config = layerConfigs[layerKey];
  return getFirstMatchingField(row, config?.nameFields || []);
}

function getRowPhotoValue(row, layerKey) {
  const config = layerConfigs[layerKey];
  return getFirstMatchingField(row, config?.photoFields || []);
}

function buildRowIndex(rows, layerKey) {
  const map = new Map();
  rows.forEach((row) => {
    const code = normalizeCode(getRowCode(row, layerKey));
    if (code) {
      map.set(code, row);
    }
  });
  return map;
}

function getEditableFields(layerKey) {
  return EDITABLE_FIELDS_BY_LAYER[layerKey] || [];
}

function canEditLayer(layerKey, editableByIdentity) {
  return !!editableByIdentity && getEditableFields(layerKey).length > 0;
}

function canDeletePhotoByUploader(
  uploadedBy,
  actorName = currentUserName,
  uploadedByUserId = "",
  actorUserId = ""
) {
  const uploader = normalizeIdentityName(uploadedBy);
  const actor = normalizeIdentityName(actorName);
  if (!actor) return false;
  if (isAdminIdentity(actor)) return true;
  const currentAuthUser = typeof window !== "undefined"
    ? window.VillageAuth?.getCurrentUser?.()
    : null;
  const effectiveActorUserId = String(
    actorUserId || currentAuthUser?.authUserId || currentAuthUser?.id || ""
  ).trim();
  const ownerUserId = String(uploadedByUserId || "").trim();
  if (ownerUserId) return Boolean(effectiveActorUserId) && ownerUserId === effectiveActorUserId;
  const isUnknownUploader = !uploader || uploader === "未知" || uploader.toLowerCase() === "unknown";
  if (isUnknownUploader) return false;
  return uploader === actor;
}

function getPhotoDeleteErrorMessage(error) {
  const message = String(error?.message || error || "");
  if (message.includes("FACADE_PHOTO_PROCESSING")) {
    return "该照片正在用于 3D 立面处理，请等待任务完成或取消任务后再删除。";
  }
  if (message.includes("FACADE_PHOTO_IN_USE")) {
    return "数据库仍在使用旧版照片删除规则，请先执行最新迁移后重试。";
  }
  if (message.includes("SNAPSHOT_PHOTO_IMMUTABLE")) {
    return "该照片已进入冻结版本，不能直接删除。";
  }
  if (message.includes("PHOTO_DELETE_FORBIDDEN")) {
    return "仅照片上传者本人或管理员可以删除。";
  }
  return message || "删除照片失败。";
}

function isCommunityGameTableMissingError(error) {
  if (!error) return false;
  const message = String(error.message || "").toLowerCase();
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    message.includes("does not exist")
  );
}

function invalidateCommunityTaskCache(spaceId = null) {
  if (spaceId === null || spaceId === undefined) {
    communityTasksCache.clear();
    return;
  }
  const key = getBuildingSpaceCacheKey(spaceId);
  communityTasksCache.delete(key);
}

function getRoadWidthMeters(feature) {
  const baseRow = feature?.get("baseRow") || {};
  const rawFeatureProps = getFeatureProperties(feature?.get("rawFeature")) || {};
  const pickRoadWidth = (...vals) => {
    for (const val of vals) {
      const text = String(val ?? "").trim();
      if (!text) continue;
      const n = Number(text.match(/-?\d+(\.\d+)?/)?.[0]);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return NaN;
  };
  const raw =
    pickRoadWidth(
      baseRow["道路宽度"], // edited width should win
      baseRow["width"],   // then local width
      baseRow["宽度"],
      baseRow["road_width"],
      baseRow["WIDTH"],
      rawFeatureProps["width"],
      rawFeatureProps["道路宽度"],
      rawFeatureProps["宽度"],
      rawFeatureProps["road_width"],
      rawFeatureProps["WIDTH"],
      baseRow["閬撹矾瀹斤拷"],
      rawFeatureProps["閬撹矾瀹斤拷"]
    );
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(1, Math.min(20, n)) : ROAD_DEFAULT_WIDTH;
}

function getRoadMetersPerPixel(feature, resolution) {
  const view = planMap?.getView?.();
  const fallbackResolution = view?.getResolution?.();
  const res = Number.isFinite(resolution) && resolution > 0 ? resolution : fallbackResolution;
  if (!Number.isFinite(res) || res <= 0) return 1;

  const projection = view?.getProjection?.();
  const projectionCode = projection?.getCode?.() || "";

  if (projectionCode === "EPSG:4326") {
    const geom = feature?.getGeometry?.();
    let latDeg = null;
    if (geom?.getType?.()?.includes("Line") && typeof geom.getCoordinateAt === "function") {
      const mid = geom.getCoordinateAt(0.5);
      latDeg = Array.isArray(mid) ? Number(mid[1]) : null;
    }
    if (!Number.isFinite(latDeg)) {
      const center = view?.getCenter?.();
      latDeg = Array.isArray(center) ? Number(center[1]) : 0;
    }
    const cosLat = Math.max(0.2, Math.cos((latDeg * Math.PI) / 180));
    return Math.max(0.001, res * 111320 * cosLat);
  }

  const metersPerUnit = projection?.getMetersPerUnit?.();
  if (Number.isFinite(metersPerUnit) && metersPerUnit > 0) {
    return Math.max(0.001, res * metersPerUnit);
  }
  return Math.max(0.001, res);
}

function getRoadDisplayStrokeWidth(feature, resolution) {
  const widthMeters = getRoadWidthMeters(feature);
  const metersPerPixel = getRoadMetersPerPixel(feature, resolution);
  const pixels = widthMeters / metersPerPixel;
  return Math.max(1.8, Math.min(60, pixels));
}

function isRenderableGeometry(geometry) {
  if (!geometry || typeof geometry !== "object") return false;
  const type = geometry.type;
  const coords = geometry.coordinates;
  if (!type || !Array.isArray(coords)) return false;

  if (type === "LineString") {
    return coords.length >= 2;
  }
  if (type === "MultiLineString") {
    return coords.some((line) => Array.isArray(line) && line.length >= 2);
  }
  if (type === "Polygon") {
    return coords.some((ring) => Array.isArray(ring) && ring.length >= 4);
  }
  if (type === "MultiPolygon") {
    return coords.some((poly) => Array.isArray(poly) && poly.some((ring) => Array.isArray(ring) && ring.length >= 4));
  }
  return false;
}

function smoothLineCoords(coords, iterations = 2) {
  if (!Array.isArray(coords) || coords.length < 3) return coords;

  let current = coords.map((pt) => [Number(pt[0]), Number(pt[1])]);
  for (let k = 0; k < iterations; k += 1) {
    if (current.length < 3) break;
    const next = [current[0]];
    for (let i = 0; i < current.length - 1; i += 1) {
      const p0 = current[i];
      const p1 = current[i + 1];
      const q = [0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]];
      const r = [0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]];
      next.push(q, r);
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

function getSmoothedRoadLineGeometry(feature) {
  if (!feature || typeof feature.getGeometry !== "function") return null;

  const geom = feature.getGeometry();
  if (!geom || geom.getType?.() !== "LineString") return geom || null;

  const revision = typeof feature.getRevision === "function" ? feature.getRevision() : 0;
  const cachedRevision = feature.get("__roadSmoothRevision");
  const cachedGeom = feature.get("__roadSmoothGeometry");
  if (cachedGeom && cachedRevision === revision) {
    return cachedGeom;
  }

  const coords = geom.getCoordinates();
  if (!Array.isArray(coords) || coords.length < 3) return geom;

  const smoothed = smoothLineCoords(coords, 2);
  const smoothGeom = geom.clone();
  if (typeof smoothGeom.setCoordinates === "function") {
    smoothGeom.setCoordinates(smoothed);
  } else {
    return geom;
  }
  feature.set("__roadSmoothRevision", revision, true);
  feature.set("__roadSmoothGeometry", smoothGeom, true);
  return smoothGeom;
}

async function loadDatasetText(url) {
  const resolver = window.VillageDatasetResolverModule;
  if (!resolver?.createDatasetAssetCache) return fetchText(url);
  datasetAssetCache ||= resolver.createDatasetAssetCache();
  const key = resolver.datasetAssetKey({
    userId: window.VillageAuth?.getCurrentUser?.()?.id || '',
    villageId: activeVillageContext?.villageId || '',
    datasetId: activeVillageContext?.datasetId || '',
    url, baseUrl: window.location.href
  });
  return datasetAssetCache.read(key, () => fetchText(url));
}
window.__loadDatasetText = loadDatasetText;

async function ensureLayerLoaded(layerKey) {
  const actorId = window.VillageAuth?.getCurrentUser?.()?.id || '';
  if (actorId !== layerDataActorId) {
    layerDataActorId = actorId;
    layerDataGeneration++;
    Object.keys(layerDataCache).forEach(key => delete layerDataCache[key]);
    Object.keys(layerDataLoadPromises).forEach(key => delete layerDataLoadPromises[key]);
    datasetAssetCache?.clear();
  }
  if (layerDataCache[layerKey]) return layerDataCache[layerKey];
  if (layerDataLoadPromises[layerKey]) return layerDataLoadPromises[layerKey];

  const generation = layerDataGeneration;
  const canPublish = () => generation === layerDataGeneration
    && actorId === (window.VillageAuth?.getCurrentUser?.()?.id || '');
  const loading = (async () => {

    if (layerKey === "figureGround") {
      const result = { features: [], rows: [], rowIndex: new Map() };
      if (canPublish()) layerDataCache[layerKey] = result;
      return result;
    }

    const config = layerConfigs[layerKey];
    if (!config) {
      throw new Error(`未找到图层配置：${layerKey}`);
    }

    const dynamicResources = activeVillageContext?.datasetResources;
    const usesDynamicDataset = Boolean(dynamicResources?.storageBacked);
    const dynamicGeojsonUrl = dynamicResources?.layers?.[layerKey] || null;
    if (usesDynamicDataset && !dynamicGeojsonUrl) {
      const result = { features: [], rows: [], rowIndex: new Map() };
      if (canPublish()) layerDataCache[layerKey] = result;
      return result;
    }
    const geojsonUrl = dynamicGeojsonUrl || config.geojsonUrl;
    const tableUrl = dynamicGeojsonUrl ? null : config.tableUrl;
    const [geojson, csvText] = await Promise.all([
      loadDatasetText(geojsonUrl).then(JSON.parse),
      tableUrl ? loadDatasetText(tableUrl).catch(() => "") : Promise.resolve("")
    ]);

    const normalizedGeojson = window.VillageDatasetResolverModule?.normalizeFeatureCollection
      ? window.VillageDatasetResolverModule.normalizeFeatureCollection(geojson, layerKey)
      : geojson;
    const features = getGeoJSONFeatures(normalizedGeojson);
    const rows = csvText ? parseCSV(csvText) : [];
    const rowIndex = buildRowIndex(rows, layerKey);

    const result = { features, rows, rowIndex };
    if (canPublish()) layerDataCache[layerKey] = result;
    return result;
  })();
  layerDataLoadPromises[layerKey] = loading;
  try {
    return await loading;
  } finally {
    if (layerDataLoadPromises[layerKey] === loading) delete layerDataLoadPromises[layerKey];
  }
}

async function ensureSelectedLayersLoaded() {
  // Personal workspaces render their current version rows from Supabase. The
  // static teacher GeoJSON files are unrelated and can be several MB, so do
  // not download them merely because a personal layer button was toggled.
  if (getCurrentSpace()?.spaceType === "course_personal") return;
  const selectedLayers = getSelectedLayersForCurrentSpace();

  const effective = selectedLayers.includes("figureGround")
    ? Array.from(new Set([...selectedLayers, "elevationBands", "contours", "building", "road", "water"]))
    : [...selectedLayers];

  await Promise.all(effective.map((layerKey) => ensureLayerLoaded(layerKey)));
}

function getOlFeatureStyle(feature, resolution) {
  return getMapStyleModule().getOlFeatureStyle(buildMapStyleDeps(), feature, resolution);
}

function getNiceScaleDistance(targetMeters) {
  const value = Number(targetMeters);
  if (!Number.isFinite(value) || value <= 0) return 0;

  const exponent = Math.floor(Math.log10(value));
  const base = Math.pow(10, exponent);
  const candidates = [1, 2, 5, 10].map((factor) => factor * base);
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    if (candidates[i] <= value) return candidates[i];
  }
  return candidates[0];
}

function formatScaleDistance(meters) {
  const value = Number(meters);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value >= 1000) {
    const km = value / 1000;
    return `${Number.isInteger(km) ? km.toFixed(0) : km.toFixed(1)} km`;
  }
  return `${Math.round(value)} m`;
}

function updateMapScaleBar() {
  if (!mapScaleBar || !mapScaleLabel || !planMap) return;

  const view = planMap.getView();
  const resolution = Number(view?.getResolution?.());
  const center = view?.getCenter?.();
  const latitude = Array.isArray(center) ? Number(center[1]) : 0;
  if (!Number.isFinite(resolution) || resolution <= 0) return;

  const metersPerDegreeAtLat = 111320 * Math.max(0.08, Math.cos((latitude * Math.PI) / 180));
  const metersPerPixel = resolution * metersPerDegreeAtLat;
  const targetPixels = 112;
  const niceMeters = getNiceScaleDistance(metersPerPixel * targetPixels);
  if (!niceMeters) return;

  const widthPx = Math.max(44, Math.min(130, Math.round(niceMeters / metersPerPixel)));
  mapScaleBar.style.setProperty("--scale-width", `${widthPx}px`);
  mapScaleLabel.textContent = formatScaleDistance(niceMeters);
}

function scheduleMapScaleBarUpdate() {
  if (scheduleMapScaleBarUpdate.raf) return;
  scheduleMapScaleBarUpdate.raf = requestAnimationFrame(() => {
    scheduleMapScaleBarUpdate.raf = 0;
    updateMapScaleBar();
  });
}

async function ensurePlanMap() {
  if (planMap) return planMap;

  if (!window.__olReady && typeof window.__loadOpenLayers === "function") {
    window.__loadOpenLayers();
  }
  olReady = olReady || window.__olReady;
  if (!olReady) {
    throw new Error("OpenLayers 模块尚未加载，请检查 index.html 中的 window.__loadOpenLayers。");
  }
  const OL = await olReady;
  const georef = await resolveBasemapGeoref();

  const {
    Map,
    View,
    TileLayer,
    ImageLayer,
    VectorLayer,
    XYZ,
    ImageStatic,
    VectorSource
  } = OL;

  planVectorSource = new VectorSource();

  planVectorLayer = new VectorLayer({
    source: planVectorSource,
    extent: getBasemapRenderExtent(georef) || undefined,
    style: (feature, resolution) => getOlFeatureStyle(feature, resolution)
  });

  planOnlineLayer = new TileLayer({
    source: new XYZ({
      url: `https://t0.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${TDT_TOKEN}`,
      crossOrigin: "anonymous",
      maxZoom: 18
    }),
    visible: false,
    zIndex: 1
  });
  
  planLabelLayer = new TileLayer({
    source: new XYZ({
      url: `https://t0.tianditu.gov.cn/cia_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cia&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${TDT_TOKEN}`,
      crossOrigin: "anonymous",
      maxZoom: 18
    }),
    visible: false,
    zIndex: 300
  });

  planHighResLayer = new ImageLayer({
    source: new ImageStatic({
      url: georef.imageUrl,
      imageExtent: [
        georef.minX,
        georef.minY,
        georef.maxX,
        georef.maxY
      ],
      projection: "EPSG:4326",
      crossOrigin: "anonymous"
    }),
    visible: false,
    opacity: 0.96,
    zIndex: 2
  });

  planVectorLayer.setZIndex(4);
  planVillageTileLayer = new TileLayer({ visible: false, zIndex: 3 });
  syncVillageBasemapTiles(XYZ);

  edgeLabelSource = new VectorSource();
  edgeLabelLayer = new VectorLayer({
    source: edgeLabelSource,
    style: null
  });
  edgeLabelLayer.setZIndex(50);

  planMap = new Map({
    target: "map2d",
    layers: [planOnlineLayer, planLabelLayer, planHighResLayer, planVillageTileLayer, planVectorLayer, edgeLabelLayer],
    view: new View({
      center: [
        (georef.minX + georef.maxX) / 2,
        (georef.minY + georef.maxY) / 2
      ],
      zoom: DEFAULT_VILLAGE_VIEW_ZOOM,
      minZoom: 5,
      maxZoom: 22,
      projection: "EPSG:4326"
    })
  });
  
  const view = planMap.getView();
  view.setCenter([
    (georef.minX + georef.maxX) / 2,
    (georef.minY + georef.maxY) / 2
  ]);
  view.setZoom(DEFAULT_VILLAGE_VIEW_ZOOM);

  syncBasemapUIBySpace(currentSpaceId);

  view.on("change:resolution", () => {
    syncBasemapUIBySpace(currentSpaceId);
    // OpenLayers already schedules vector rendering for a view resolution change.
    // Avoid invalidating the whole source on every animated zoom step.
    refreshBuildingEdgeLabels();
    scheduleMapScaleBarUpdate();
  });

  view.on("change:center", scheduleMapScaleBarUpdate);

  getMapHoverHandlerModule().bindPlanMapHover(buildMapHoverHandlerDeps());

  planMap.on("click", async (evt) => {
    await getMapClickHandlerModule().handlePlanMapSingleClick(buildMapClickHandlerDeps(), evt);
  });

  planMap.on("moveend", updateMapScaleBar);
  updateMapScaleBar();

  return planMap;
}

async function refresh2DOverlay(options = {}) {
  if (!overlayRefreshController) {
    const renderer = getOverlayRendererModule();
    overlayRefreshController = renderer.createLatestOverlayRefreshController({
      render: (request) => {
        const account = getAccountStorageKey("workspace-account");
        const context = activeVillageContext;
        return renderer.refresh2DOverlay(buildOverlayRendererDeps(), {
          ...request,
          isCurrent: () => request.isCurrent()
            && account === getAccountStorageKey("workspace-account")
            && context === activeVillageContext
            && (!request.payload?.preserveGeometryDraft || !hasUnsavedGeometryEdits())
        }, request.payload || {});
      }
    });
  }
  const result = await overlayRefreshController.request(options);
  applyCurrentSurveyReviewOverlay();
  return result;
}

function getCommunityTaskPosition(taskRow) {
  if (Number.isFinite(taskRow?.lng) && Number.isFinite(taskRow?.lat)) {
    return [Number(taskRow.lng), Number(taskRow.lat)];
  }
  let geom = taskRow?.geom;
  // Supabase 可能将 geometry 返回为 JSON 字符串
  if (typeof geom === "string") {
    try { geom = JSON.parse(geom); } catch (_) {}
  }
  if (geom?.type === "Point" && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
    const lng = Number(geom.coordinates[0]);
    const lat = Number(geom.coordinates[1]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
  }
  return null;
}

function makeCommunityTaskRawFeature(taskRow) {
  const coords = getCommunityTaskPosition(taskRow);
  if (!coords) return null;
  return {
    type: "Feature",
    properties: {
      taskId: taskRow.id,
      status: taskRow.status,
      reporterName: taskRow.reporter_name
    },
    geometry: {
      type: "Point",
      coordinates: coords
    }
  };
}

function addCommunityTaskFeatureToMap(taskRow, format) {
  if (!planVectorSource || !format || !taskRow) return null;
  const rawFeature = makeCommunityTaskRawFeature(taskRow);
  if (!rawFeature) return null;

  const feature = format.readFeature(rawFeature, {
    dataProjection: "EPSG:4326",
    featureProjection: "EPSG:4326"
  });
  feature.set("layerKey", "communityTask");
  feature.set("sourceCode", `TASK_${taskRow.id}`);
  const taskMeta = getCommunityTaskTypeMeta(taskRow.category);
  feature.set("displayName", `${taskMeta.label}`);
  feature.set("taskRow", taskRow);
  feature.set("baseRow", taskRow);
  planVectorSource.addFeature(feature);
  return feature;
}

async function refreshCommunityTasksOnMap(format) {
  if (!planVectorSource || !format) return;
  if (!supabaseClient || !communityGameTablesReady) return;
  const rows = await listCommunityTasksCached(currentSpaceId, { force: true });
  rows.forEach((row) => {
    try {
      if (!communityTaskVisibleCategories.has(window.CommunityProblemTypes.filterKey(row.category))) return;
      addCommunityTaskFeatureToMap(row, format);
    } catch (taskError) {
      console.warn("渲染社区留言失败（已跳过单条）：", taskError, row);
    }
  });
}

function showFigureGroundInfo() {
  currentSelectedObject = null;
  currentInfoMode = "readonly";
  update2DStatusText();

  infoPanel.classList.remove("empty");
  infoPanel.innerHTML = `
    <div class="info-card">
      <h3 class="house-title">图底关系图层</h3>
      <div class="house-row">当前显示图底关系模式：建筑为黑色、道路为灰色、水体为蓝色；关闭底图时显示浅绿色底块。</div>
      <div class="house-row">图底关系中已叠加高程分带（按 ELEV_MIN 分级着色）与等高线数值标注。</div>
      <div class="house-row">该模式主要用于识别村庄空间肌理、道路骨架与水系关系。</div>
      <div class="house-row">可通过左侧图层按钮继续叠加建筑、道路、水体等图层。</div>
    </div>
  `;
}

function buildFallbackObjectRow(sourceCode, layerKey, feature = null) {
  const config = layerConfigs[layerKey] || {};
  const props = feature ? getFeatureProperties(feature) : {};

  const displayName =
    getFirstMatchingField(props, config.nameFields || []) ||
    sourceCode ||
    "未命名对象";

  if (layerKey === "building") {
    return {
      "房屋编码": sourceCode || "",
      "房屋名称": displayName,
      "建成年代": "",
      "房屋结构信息": "",
      "占地面积": "",
      "建筑高度": "",
      "房屋功能信息": "",
      "户主信息": ""
    };
  }

  if (layerKey === "road") {
    return {
      "道路编码": sourceCode || "",
      "道路名称": displayName,
      "道路类型": "",
      "道路宽度": ROAD_DEFAULT_WIDTH,
      "路面材质": ""
    };
  }

  if (layerKey === "cropland") {
    return {
      "农田编码": sourceCode || "",
      "农田名称": displayName,
      "用地类型": "",
      "面积": "",
      "种植情况": "",
      "备注": ""
    };
  }

  if (layerKey === "openSpace") {
    return {
      "公共空间编码": sourceCode || "",
      "公共空间名称": displayName,
      "空间类型": "",
      "面积": "",
      "设施情况": "",
      "备注": ""
    };
  }

  if (layerKey === "water") {
    return {
      "水体编码": sourceCode || "",
      "水体名称": displayName,
      "水体类型": "",
      "面积": "",
      "水质情况": "",
      "备注": ""
    };
  }

  return {
    "对象编码": sourceCode || "",
    "对象名称": displayName
  };
}

function setActiveStoryItem(viewKey) {
  storyItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.view === viewKey);
  });
}

function switchMainView(viewKey) {
  if (!surfaceIntentController.canShow(viewKey)) return false;
  if (viewKey === "overview" && sceneStudioPlatformBridge?.getInstance?.()) closeSceneStudioWorkspace();
  window.__is3DViewActive = viewKey === "model3d";
  window.Village3D?.setRenderActive?.(window.__is3DViewActive);
  const isOverview = viewKey === "overview";
  const isMapView = viewKey === "plan2d" || viewKey === "model3d";
  const isEnteringMapFromOverview =
    isMapView &&
    mainLayout &&
    (mainLayout.classList.contains("mode-overview") || document.body.classList.contains("landing-only-mode"));

  if (isEnteringMapFromOverview) {
    mainLayout.classList.add("is-view-switching");
  }

  document.body.classList.toggle("landing-only-mode", isOverview);
  document.body.classList.toggle("map-view-active", isMapView);
  document.body.classList.toggle("model3d-view-active", viewKey === "model3d");
  document.body.classList.remove("course-workbench-active");

  overviewView.classList.remove("active");
  plan2dView.classList.remove("active");
  model3dView.classList.remove("active");

  mainLayout.classList.remove("mode-overview", "mode-map");

  if (viewKey === "overview") {
    setProjectSettingsOpen(false);
    overviewView.classList.add("active");
    mainLayout.classList.add("mode-overview");
  } else if (viewKey === "plan2d") {
    plan2dView.classList.add("active");
    mainLayout.classList.add("mode-map");
  } else if (viewKey === "model3d") {
    model3dView.classList.add("active");
    mainLayout.classList.add("mode-map");
  }

  const storyPanelTitle = document.querySelector(".story-panel > .panel-header h2");
  if (storyPanelTitle) {
    storyPanelTitle.textContent = "菜单";
  }

  if (statusBadge) {
    statusBadge.classList.remove("is-enter-btn");
    statusBadge.style.display = "none";
  }
  updateUserGreeting(viewKey);
  syncMapSidePanelLayout();
  syncDiscussionScope();

  if (isEnteringMapFromOverview) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        mainLayout.classList.remove("is-view-switching");
      });
    });
  }
  return true;
}

function clearTheoryPracticeContext() {
  if (!activeTheoryPracticeContext) return;
  activeTheoryPracticeContext = null;
  try { sessionStorage.removeItem(THEORY_PRACTICE_CONTEXT_KEY); } catch (_) { /* optional persistence */ }
  updateWorkspaceContextBar();
}

function updateWorkspaceContextBar(context = activeCourseTaskContext) {
  if (context) activeCourseTaskContext = context;
  const course = window.CourseModelModule?.DEFAULT_COURSE;
  const currentSpace = getCurrentSpace();
  const stageTitle = activeTheoryPracticeContext?.stageLabel || context?.stage?.title || context?.task?.title || "课程实践";

  if (workspaceVillageLabel) {
    workspaceVillageLabel.textContent = activeVillageContext?.village?.name || course?.villageName || "米埗村";
  }
  if (workspaceStageLabel) {
    workspaceStageLabel.textContent = stageTitle;
    workspaceStageLabel.title = currentSpace?.title
      ? `${stageTitle} · ${currentSpace.title}${activeTheoryPracticeContext?.instruction ? ` · ${activeTheoryPracticeContext.instruction}` : ""}`
      : stageTitle;
  }
  void refreshSurveyReviewState();
  void syncSurveyRealtimeSubscription();
  syncDiscussionScope();
}

function setProjectSettingsSection(section, { refresh = true } = {}) {
  projectSettingsSection = section;
  projectSettingsDrawer?.querySelectorAll("[data-settings-section]").forEach((button) => {
    const expanded = button.dataset.settingsSection === section;
    button.setAttribute("aria-expanded", String(expanded));
    button.querySelector(".toggle-triangle")?.classList.toggle("expanded", expanded);
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    panel?.classList.toggle("is-expanded", expanded);
    panel?.toggleAttribute("inert", !expanded);
  });
  if (!refresh) return;
  if (section === "community") void refreshCommunityMessageBoard();
  if (section === "versions") void refreshVersionManagerPanel();
}

function setProjectSettingsOpen(open, section = "") {
  isProjectSettingsOpen = Boolean(open);
  projectSettingsDrawer?.classList.toggle("is-open", isProjectSettingsOpen);
  projectSettingsDrawer?.setAttribute("aria-hidden", String(!isProjectSettingsOpen));
  projectSettingsBtn?.setAttribute("aria-expanded", String(isProjectSettingsOpen));
  if (!isProjectSettingsOpen) pendingDiscussionMessage = null;
  setProjectSettingsSection(open ? section : "", { refresh: false });
  if (isProjectSettingsOpen) renderSpaceList();
}

function bindProjectSettingsDrawer() {
  if (projectSettingsDrawer && !projectSettingsDrawer.dataset.bound) {
    projectSettingsDrawer.dataset.bound = "1";
    projectSettingsDrawer.addEventListener("click", (event) => {
      const section = event.target.closest("[data-settings-section]")?.dataset.settingsSection;
      if (section) setProjectSettingsSection(section === projectSettingsSection ? "" : section);
    });
  }
  if (projectSettingsBtn && !projectSettingsBtn.dataset.bound) {
    projectSettingsBtn.dataset.bound = "1";
    projectSettingsBtn.addEventListener("click", () => {
      setProjectSettingsOpen(!isProjectSettingsOpen);
      if (isProjectSettingsOpen) projectSettingsCloseBtn?.focus();
    });
  }
  if (projectSettingsCloseBtn && !projectSettingsCloseBtn.dataset.bound) {
    projectSettingsCloseBtn.dataset.bound = "1";
    projectSettingsCloseBtn.addEventListener("click", () => {
      setProjectSettingsOpen(false);
      projectSettingsBtn?.focus();
    });
  }
  if (!document.body.dataset.projectSettingsEscapeBound) {
    document.body.dataset.projectSettingsEscapeBound = "1";
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isProjectSettingsOpen) {
        setProjectSettingsOpen(false);
        projectSettingsBtn?.focus();
      }
    });
  }
}

function syncRightPanelTogglePosition() {
  if (!rightPanelToggleBtn) return;
  const rect = document.querySelector(".detail-panel")?.getBoundingClientRect();
  const edge = rect?.width > 0 ? Math.max(0, window.innerWidth - rect.left) : 0;
  rightPanelToggleBtn.style.setProperty("--right-panel-edge", `${edge}px`);
  rightPanelToggleBtn.dataset.panelAnchored = "true";
}

function syncMapSidePanelLayout() {
  if (!mainLayout) return;
  mainLayout.classList.toggle("mode-map-left-collapsed", !!isLeftPanelCollapsed);
  mainLayout.classList.toggle("mode-map-right-collapsed", !!isRightPanelCollapsed);
  mainLayout.classList.toggle("course-task-expanded", !!isCourseTaskSidebarExpanded);
  courseTaskSidebar?.classList.toggle("is-expanded", !!isCourseTaskSidebarExpanded);

  if (courseTaskToggleBtn) {
    courseTaskToggleBtn.setAttribute("aria-expanded", String(isCourseTaskSidebarExpanded));
    courseTaskToggleBtn.title = isCourseTaskSidebarExpanded ? "收起课程任务" : "展开课程任务";
  }

  if (leftPanelToggleBtn) {
    leftPanelToggleBtn.textContent = isLeftPanelCollapsed ? "▶" : "◀";
    leftPanelToggleBtn.title = isLeftPanelCollapsed ? "展开左栏" : "收起左栏";
  }

  if (rightPanelToggleBtn) {
    rightPanelToggleBtn.textContent = isRightPanelCollapsed ? "◀" : "▶";
    rightPanelToggleBtn.title = isRightPanelCollapsed ? "展开右栏" : "收起右栏";
  }

  requestAnimationFrame(() => {
    syncRightPanelTogglePosition();
    if (plan2dView.classList.contains("active")) {
      planMap?.updateSize();
    }
  });
}

function setCourseTaskSidebarExpanded(expanded, { persist = true } = {}) {
  isCourseTaskSidebarExpanded = Boolean(expanded);
  if (persist) {
    try {
      localStorage.setItem(COURSE_TASK_SIDEBAR_KEY, String(isCourseTaskSidebarExpanded));
    } catch (error) {
      console.warn("保存课程任务栏状态失败：", error);
    }
  }
  syncMapSidePanelLayout();
}

function bindCourseTaskSidebarToggle() {
  try {
    isCourseTaskSidebarExpanded = localStorage.getItem(COURSE_TASK_SIDEBAR_KEY) !== "false";
  } catch (error) {
    isCourseTaskSidebarExpanded = true;
  }
  if (courseTaskToggleBtn && !courseTaskToggleBtn.dataset.bound) {
    courseTaskToggleBtn.dataset.bound = "1";
    courseTaskToggleBtn.addEventListener("click", () => {
      setCourseTaskSidebarExpanded(!isCourseTaskSidebarExpanded);
    });
  }
  syncMapSidePanelLayout();
}

function bindMapSidePanelToggleButtons() {
  if (rightPanelToggleBtn && !rightPanelToggleBtn.dataset.anchorBound) {
    rightPanelToggleBtn.dataset.anchorBound = "true";
    const syncOverlays = syncRightPanelTogglePosition;
    const panel = document.querySelector(".detail-panel");
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(syncOverlays);
      if (panel) observer.observe(panel);
      if (workspaceContextBar) observer.observe(workspaceContextBar);
    }
    mainLayout?.addEventListener("transitionend", (event) => {
      if (event.target === mainLayout && event.propertyName === "grid-template-columns") syncOverlays();
    });
    window.addEventListener("resize", syncOverlays);
    syncOverlays();
  }
  if (leftPanelToggleBtn && !leftPanelToggleBtn.dataset.bound) {
    leftPanelToggleBtn.dataset.bound = "1";
    leftPanelToggleBtn.addEventListener("click", () => {
      isLeftPanelCollapsed = !isLeftPanelCollapsed;
      syncMapSidePanelLayout();
    });
  }

  if (rightPanelToggleBtn && !rightPanelToggleBtn.dataset.bound) {
    rightPanelToggleBtn.dataset.bound = "1";
    rightPanelToggleBtn.addEventListener("click", () => {
      isRightPanelCollapsed = !isRightPanelCollapsed;
      syncMapSidePanelLayout();
    });
  }
}

function update2DStatusText() {
  if (!statusBadge) return;
  statusBadge.textContent = "";
  statusBadge.style.display = "none";
}

function showVillageOverview() {
  surfaceIntentController.requestOverview();
  platformEntryController?.cancel?.();
  clearTheoryPracticeContext();
  setActiveStoryItem("overview");
  switchMainView("overview");

  if (statusBadge) {
    statusBadge.textContent = "进入互动平台";
    statusBadge.classList.add("is-enter-btn");
    statusBadge.style.display = "";
  }

  if (detailSubtitle) {
    detailSubtitle.textContent = "当前模式为整合展示";
  }

  const identitySelect = document.getElementById("identitySelect");
  if (identitySelect) {
    identitySelect.innerHTML = getUserOptionsHtml(currentUserName || "管理员");
    identitySelect.value = currentUserName || "管理员";
  }
  const identityCurrentText = document.getElementById("identityCurrentText");
  if (identityCurrentText) {
    identityCurrentText.textContent = `当前账号：${currentUserName || "未选择"}`;
  }

  infoPanel.classList.add("empty");
  infoPanel.innerHTML = `
    <div class="placeholder-block">
      <h3>欢迎使用</h3>
      <p>请先在首页完成账号选择，再点击右上角“进入互动平台”。</p>
    </div>
  `;
  bindIdentityPanelEvents();
  bindHomepageLandingBridge();
  updateUserGreeting("overview");
}
function showPlan2DOverview() {
  update2DStatusText();

  const selectedLayers = getSelectedLayersForCurrentSpace();

  if (!currentSelectedObject) {
    objectInfoRequestSerial += 1;
    infoPanel.classList.remove("empty");

    if (!selectedLayers.length) {
      infoPanel.innerHTML = `
        <div class="placeholder-block">
          <h3>当前未显示任何图层</h3>
          <p>你已将当前空间中的所有图层关闭。</p>
          <p>可在左侧重新点击任意图层按钮，恢复显示。</p>
        </div>
      `;
    } else {
      infoPanel.innerHTML = `
        <div class="placeholder-block">
          <h3>村庄 2D 图层</h3>
          <p>可在左侧空间中切换不同图层组合，并点击地图中的对象查看详细信息。</p>

        </div>
      `;
    }
  }
}

function getEditNamespaceObjectType(baseObjectType, spaceId) {
  if (!baseObjectType) return "";
  return spaceId === BASE_SPACE_ID ? baseObjectType : `${baseObjectType}__${spaceId}`;
}

function getPhotoNamespaceObjectType(baseObjectType, spaceId) {
  if (!baseObjectType) return "";
  return baseObjectType; // 照片全空间共享：现状空间与所有复制空间共用同一命名空间
}

function mergeObjectRow(baseRow, editData) {
  return {
    ...(baseRow || {}),
    ...(editData || {})
  };
}

async function fetchObjectEdits(sourceCode, objectType) {
  return getDataServiceModule().fetchObjectEdits(buildDataServiceDeps(), sourceCode, objectType);
}

async function saveObjectEdits(sourceCode, objectType, payload, layerKey = null) {
  const result = await getDataServiceModule().saveObjectEdits(
    buildDataServiceDeps(), sourceCode, objectType, payload, layerKey
  );
  await recordCourseActivity("object_attributes_updated", { type: objectType, id: sourceCode }, {
    fields: Object.keys(payload || {})
  });
  return result;
}

async function migrateObjectEdits(oldCode, newCode, objectType) {
  if (!supabaseClient || !objectType) return;
  const context = activeVillageContext && {
    teaching_project_id: activeVillageContext.teachingProjectId,
    village_id: activeVillageContext.villageId,
    space_id: getCurrentSpace()?.actualSpaceId || currentSpaceId
  };
  if (!context?.teaching_project_id || !context?.village_id || !context?.space_id) {
    throw new Error("PROJECT_CONTEXT_REQUIRED");
  }

  const { data: oldEdit, error: fetchError } = await supabaseClient
    .from(OBJECT_EDITS_TABLE)
    .select("data")
    .eq("object_code", oldCode)
    .eq("object_type", objectType)
    .eq("teaching_project_id", context.teaching_project_id)
    .eq("village_id", context.village_id)
    .eq("space_id", context.space_id)
    .maybeSingle();

  if (fetchError || !oldEdit) return;

  await supabaseClient
    .from(OBJECT_EDITS_TABLE)
    .delete()
    .eq("object_code", oldCode)
    .eq("object_type", objectType)
    .eq("teaching_project_id", context.teaching_project_id)
    .eq("village_id", context.village_id)
    .eq("space_id", context.space_id);

  await supabaseClient
    .from(OBJECT_EDITS_TABLE)
    .upsert(
      {
        object_code: newCode,
        object_type: objectType,
        data: { ...oldEdit.data, "房屋编码": newCode },
        ...context,
        updated_at: new Date().toISOString()
      },
      { onConflict: "teaching_project_id,village_id,space_id,object_code,object_type" }
    );
}

async function refreshCommunityScoreBadge() {
  // Gamification UI was retired; retain a no-op hook for older modules.
}

async function renameBuildingCodeInDb(spaceId, oldCode, newCode) {
  if(window.VillageBusinessServices?.planning){
    if(!oldCode||!String(newCode||'').trim()||oldCode===newCode)return;
    const service=window.VillageBusinessServices.planning,c={teachingProjectId:activeVillageContext?.teachingProjectId,villageId:activeVillageContext?.villageId,spaceId},leases=[];
    try{
      const rows=await service.execute('planning.listFeatures',{...c,layerKey:'building'}),row=rows.find(row=>row.object_code===oldCode);
      if(!row)throw Error('NOT_FOUND');
      for(const objectCode of [oldCode,newCode.trim()].sort()){
        const target={...c,layerKey:'building',objectCode},lease=await service.execute('planning.acquireLock',target);
        if(!lease?.success||!lease.lockToken)throw Error('LOCK_UNAVAILABLE');leases.push({...target,lockToken:lease.lockToken});
      }
      return await service.execute('planning.renameBuilding',{...c,objectCode:oldCode,newCode:newCode.trim(),expectedRevision:Number(row.feature_revision??row.geometry_revision??0),lockToken:leases.find(l=>l.objectCode===oldCode).lockToken,newLockToken:leases.find(l=>l.objectCode===newCode.trim()).lockToken,requestId:crypto.randomUUID()});
    }finally{await Promise.allSettled(leases.map(lease=>service.execute('planning.releaseLock',lease)));}
  }
  if (!supabaseClient) throw new Error("当前未配置 Supabase。");
  if (!oldCode || !newCode || oldCode === newCode) return;

  const trimmedNewCode = newCode.trim();
  if (!trimmedNewCode) throw new Error("请输入房屋编码");

  const { error: pfError } = await supabaseClient
    .from(PLANNING_FEATURES_TABLE)
    .update({ object_code: trimmedNewCode, object_name: trimmedNewCode })
    .eq("space_id", spaceId)
    .eq("layer_key", "building")
    .eq("object_code", oldCode);

  if (pfError) throw pfError;

  const objectType2D = getEditNamespaceObjectType("building", spaceId);
  await migrateObjectEdits(oldCode, trimmedNewCode, objectType2D);

  const objectType3D = spaceId === BASE_SPACE_ID ? null : `building_3d__${spaceId}`;
  if (objectType3D) {
    await migrateObjectEdits(oldCode, trimmedNewCode, objectType3D);
  }
}

async function listRoadFeaturesFromDb(spaceId) {
  return getFeatureDbModule().listRoadFeaturesFromDb(buildFeatureDbDeps(), spaceId);
}

async function listCommunityTasks(spaceId) {
  return getCommunityTasksModule().listCommunityTasks(buildCommunityTaskDeps(), spaceId);
}

async function listCommunityTasksCached(spaceId, options = {}) {
  return getCommunityTasksModule().listCommunityTasksCached(buildCommunityTaskDeps(), spaceId, options);
}

async function fetchCommunityTaskPhotos(taskId) {
  return getCommunityTasksModule().fetchCommunityTaskPhotos(buildCommunityTaskDeps(), taskId);
}

async function createCommunityTask({
  spaceId,
  reporterName,
  lng,
  lat,
  category = "garbage",
  description = "",
  targetLayerKey = null,
  targetObjectCode = null
}) {
  const result = await getCommunityTasksModule().createCommunityTask(buildCommunityTaskDeps(), {
    spaceId,
    reporterName,
    lng,
    lat,
    category,
    description,
    targetLayerKey,
    targetObjectCode
  });
  await recordCourseActivity(category ? "diagnosis_created" : "comment_created", {
    type: "community_task",
    id: result?.id || ""
  }, { category: category || "comment", hasLocation: Number.isFinite(Number(lng)) && Number.isFinite(Number(lat)) });
  return result;
}

async function awardCommunityPoints({ userName, delta, reason, taskId, spaceId }) {
  return getCommunityTasksModule().awardCommunityPoints(buildCommunityTaskDeps(), {
    userName,
    delta,
    reason,
    taskId,
    spaceId
  });
}

async function transitionCommunityTaskStatus({ taskRow, operatorName, nextStatus }) {
  return getCommunityTasksModule().transitionCommunityTaskStatus(buildCommunityTaskDeps(), {
    taskRow,
    operatorName,
    nextStatus
  });
}

async function fetchObjectPhotos(sourceCode, objectType) {
  return getDataServiceModule().fetchObjectPhotos(buildDataServiceDeps(), sourceCode, objectType);
}

async function uploadObjectPhoto(file, sourceCode, objectType, uploadedBy, layerKey = null) {
  const result = await getDataServiceModule().uploadObjectPhoto(
    buildDataServiceDeps(), file, sourceCode, objectType, uploadedBy, layerKey
  );
  await recordCourseActivity("photo_uploaded", { type: objectType, id: sourceCode }, {
    fileName: file?.name || "",
    fileSize: Number(file?.size || 0)
  });
  return result;
}

async function deleteObjectPhoto(photoRecord) {
  return getDataServiceModule().deleteObjectPhoto(buildDataServiceDeps(), photoRecord);
}

function buildEditableDetailHtml(row, layerKey, allowEdit) {
  if (layerKey === 'water') {
    return [['id', row?.id ?? row?.osm_id ?? currentSelectedObject?.sourceCode ?? '—'],
      ['name', row?.name || '—'], ['source', row?.source || '—']]
      .map(([key,value]) => `<div class="house-row" data-field-key="${key}"><span class="house-label">${key}：</span><span class="house-value">${escapeHtml(String(value))}</span></div>`).join('');
  }
  if (layerKey === "building") {
    const displayRow = normalizeBuildingInfoRow(row, currentSelectedObject?.sourceCode || "");
    const fields = getEditableFields(layerKey);

    return BUILDING_INFO_FIELDS.map((field) => {
      const divider = field.key === "占地面积" ? '<div class="field-divider"></div>' : "";
      const rawValue = displayRow?.[field.key] ?? "";
      const value = rawValue === "" ? "" : rawValue;
      const suffix = field.suffix && rawValue !== "" ? field.suffix : "";
      const isEditable = allowEdit && fields.some((f) => f.key === field.key);
      const displayValue = value === "" ? "—" : value;
      const heightInfoIcon = field.key === "建筑高度"
        ? `<span class="toolbox-info-icon" title="修改建筑高度，将同步到立体空间">i</span>`
        : "";

      if (!isEditable) {
        return divider + `
          <div class="house-row" data-field-key="${escapeHtml(field.key)}">
            <span class="house-label">${escapeHtml(field.label)}：${heightInfoIcon}</span>
            <span class="house-value">${escapeHtml(String(displayValue))}${suffix}</span>
          </div>
        `;
      }

      return divider + `
        <div class="house-row editable-row" data-field-key="${escapeHtml(field.key)}" data-field-label="${escapeHtml(field.label)}">
          <span class="house-label">${escapeHtml(field.label)}：${heightInfoIcon}</span>
          <span class="house-value">${escapeHtml(String(displayValue))}${suffix}</span>
          <button class="edit-field-btn" type="button" title="编辑" data-field-key="${escapeHtml(field.key)}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
        </div>
      `;
    }).join("");
  }

  if (layerKey === "road") {
    const displayRow = normalizeRoadInfoRow(row, currentSelectedObject?.sourceCode || "");
    const fields = getEditableFields(layerKey);

    return ROAD_INFO_FIELDS.map((field) => {
      const rawValue = displayRow?.[field.key] ?? "";
      const value = rawValue === "" ? "" : rawValue;
      const suffix = field.suffix && rawValue !== "" ? field.suffix : "";
      const isEditable = allowEdit && fields.some((f) => f.key === field.key);
      const displayValue = value === "" ? "—" : value;

      if (!isEditable) {
        return `
          <div class="house-row" data-field-key="${escapeHtml(field.key)}">
            <span class="house-label">${escapeHtml(field.label)}：</span>
            <span class="house-value">${escapeHtml(String(displayValue))}${suffix}</span>
          </div>
        `;
      }

      return `
        <div class="house-row editable-row" data-field-key="${escapeHtml(field.key)}" data-field-label="${escapeHtml(field.label)}">
          <span class="house-label">${escapeHtml(field.label)}：</span>
          <span class="house-value">${escapeHtml(String(displayValue))}${suffix}</span>
          <button class="edit-field-btn" type="button" title="编辑" data-field-key="${escapeHtml(field.key)}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
        </div>
      `;
    }).join("");
  }

  const entries = Object.entries(row || {}).filter(([key, value]) => {
    return !/^(?:_|id$|fid$|uuid$|sourceCode$|object_code$|space_id$|village_id$|teaching_project_id$)|编码$/i.test(key) && String(value ?? "").trim() !== "";
  });

  if (!entries.length) {
    return `<div class="house-row">暂无详细信息。</div>`;
  }

  const editableKeys = allowEdit ? getEditableFields(layerKey).map((f) => f.key) : [];

  return entries.map(([key, value]) => {
    const isEditable = editableKeys.includes(key);

    if (!isEditable) {
      return `
        <div class="house-row" data-field-key="${escapeHtml(key)}">
          <span class="house-label">${escapeHtml(key)}：</span>
          <span class="house-value">${escapeHtml(String(value))}</span>
        </div>
      `;
    }

    return `
      <div class="house-row editable-row" data-field-key="${escapeHtml(key)}" data-field-label="${escapeHtml(key)}">
        <span class="house-label">${escapeHtml(key)}：</span>
        <span class="house-value">${escapeHtml(String(value))}</span>
        <button class="edit-field-btn" type="button" title="编辑" data-field-key="${escapeHtml(key)}">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
      </div>
    `;
  }).join("");
}

async function handlePhotoUpload(context) {
  const uploadInput = document.getElementById("photoUploadInput");
  const uploadStatus = document.getElementById("uploadStatus");
  if (!currentUserName) {
    if (uploadStatus) uploadStatus.textContent = "请先登录后再上传";
    return;
  }
  if (!uploadInput || !uploadInput.files?.length) {
    if (uploadStatus) uploadStatus.textContent = "请选择要上传的图片";
    return;
  }

  const file = uploadInput.files[0];

  if (uploadStatus) uploadStatus.textContent = "正在上传...";
  try {
    const authName =
      window.VillageAuth && typeof window.VillageAuth.getCurrentDisplayName === "function"
        ? window.VillageAuth.getCurrentDisplayName()
        : "";
    const uploader = String(authName || currentUserName || "").trim();
    await uploadObjectPhoto(file, context.sourceCode, context.photoObjectType, uploader, context.layerKey);
    if (uploadStatus) uploadStatus.textContent = "上传成功。";
    await showObjectInfo(context.baseRow, context.layerKey, context.sourceCode);
  } catch (error) {
    console.error("上传照片失败：", error);
    if (uploadStatus) uploadStatus.textContent = `上传失败：${error.message}`;
  }
}

async function handlePhotoDelete(photoRecord, context) {
  if (!canDeletePhotoByUploader(
    photoRecord?.uploaded_by,
    currentUserName,
    photoRecord?.uploaded_by_user_id
  )) {
    showToast("仅上传者可删除该照片。", "error");
    return;
  }

  const confirmMessage = photoRecord?.used_for_facade_generation
    ? "该照片已用于 3D 立面生成。删除照片不会删除已生成的 3D 模型与生成记录，确定继续吗？"
    : "确定要删除这张照片吗？";
  const confirmed = await customConfirm(confirmMessage, {
    title: "删除照片",
    isDanger: true
  });
  if (!confirmed) return;

  try {
    await deleteObjectPhoto(photoRecord);
    await showObjectInfo(context.baseRow, context.layerKey, context.sourceCode);
  } catch (error) {
    console.error("删除照片失败：", error);
    window.alert(`删除失败：${getPhotoDeleteErrorMessage(error)}`);
  }
}

function parseRoadWidthEdit(value) {
  const text = value.trim();
  return /^\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) && Number(text) > 0 ? text : null;
}

async function handleFieldSave(context, fieldKey, newValue) {
  if (!context?.allowEdit) {
    showToast("仅空间创建者可修改该空间要素。", "error");
    return false;
  }

  const saveStatus = document.getElementById("saveStatus");
  if (context.layerKey === "road" && fieldKey === "道路宽度" && parseRoadWidthEdit(newValue) === null) {
    if (saveStatus) saveStatus.textContent = "请输入大于 0 的道路宽度，单位为米，例如 4.5。";
    return false;
  }
  if (saveStatus) saveStatus.textContent = "正在保存...";

  try {
    await assertSurveyDownstreamReady({
      objectCode: context.sourceCode,
      layerKey: context.layerKey
    });
    // Special handling for building code rename
    if (fieldKey === "房屋编码" && newValue.trim() !== context.sourceCode) {
      const previousCode = context.sourceCode;
      await renameBuildingCodeInDb(context.spaceId, context.sourceCode, newValue.trim());

      if (activeFeature && activeFeature.get("sourceCode") === context.sourceCode) {
        activeFeature.set("sourceCode", newValue.trim());
        activeFeature.set("displayName", newValue.trim());
        const oldBaseRow = activeFeature.get("baseRow") || {};
        activeFeature.set("baseRow", { ...oldBaseRow, "房屋编码": newValue.trim(), "房屋名称": newValue.trim() });
      }

      if (currentSelectedObject && currentSelectedObject.sourceCode === context.sourceCode) {
        currentSelectedObject.sourceCode = newValue.trim();
        currentSelectedObject.displayName = newValue.trim();
      }

      if (window.Village3D && typeof window.Village3D.reload === "function") {
        await window.Village3D.reload(newValue.trim());
      }

      const refreshedBaseRow = activeFeature?.get("baseRow") || context.baseRow || buildFallbackObjectRow(newValue.trim(), context.layerKey, activeFeature?.get("rawFeature"));
      await showObjectInfo(refreshedBaseRow, context.layerKey, newValue.trim(), { flashSaved: true });

      if (saveStatus) saveStatus.textContent = "保存成功。";
      await recordCourseActivity("object_attributes_updated", { type: context.editObjectType, id: newValue.trim() }, {
        fields: [fieldKey],
        previousCode
      });
      setTimeout(() => { if (saveStatus) saveStatus.textContent = ""; }, 2000);
      return true;
    }

    const payload = { [fieldKey]: newValue.trim() };
    await saveObjectEdits(context.sourceCode, context.editObjectType, payload, context.layerKey);

    if (activeFeature && activeFeature.get("sourceCode") === context.sourceCode) {
      const oldBaseRow = activeFeature.get("baseRow") || {};
      activeFeature.set("baseRow", { ...oldBaseRow, [fieldKey]: newValue.trim() });
      planVectorLayer?.changed();
    }

    const rowEl = document.querySelector(`[data-field-key="${fieldKey}"]`);
    if (rowEl) {
      const valueEl = rowEl.querySelector(".house-value");
      const editableFields = getEditableFields(context.layerKey);
      const fieldConfig = editableFields.find((f) => f.key === fieldKey);
      const suffix = fieldConfig?.suffix && newValue.trim() !== "" ? fieldConfig.suffix : "";
      const displayValue = newValue.trim() === "" ? "—" : newValue.trim();
      if (valueEl) {
        valueEl.textContent = displayValue + suffix;
      }
    }

    if (saveStatus) saveStatus.textContent = "保存成功。";
    setTimeout(() => {
      if (saveStatus) saveStatus.textContent = "";
    }, 2000);

    // Notify 3D to refresh if same building is selected
    if (context.layerKey === "building" && window.Village3D && typeof window.Village3D.refreshEntityInfo === "function") {
      await window.Village3D.refreshEntityInfo(context.sourceCode);
    }

    // Sync building height geometry in 3D immediately
    if (context.layerKey === "building" && fieldKey === "建筑高度" && window.Village3D && typeof window.Village3D.refreshBuildingHeight === "function") {
      window.Village3D.refreshBuildingHeight(context.sourceCode, newValue.trim());
    }

    return true;
  } catch (error) {
    console.error("保存字段失败：", error);
    if (saveStatus) saveStatus.textContent = `保存失败：${error.message}`;
    return false;
  }
}

function bindInlineEdit(context) {
  if (!context.allowEdit) return;

  const editButtons = document.querySelectorAll(".edit-field-btn");
  editButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const rowEl = btn.closest(".editable-row");
      if (!rowEl) return;

      const fieldKey = rowEl.dataset.fieldKey;
      const fieldLabel = rowEl.dataset.fieldLabel;
      const valueEl = rowEl.querySelector(".house-value");
      if (!valueEl || rowEl.querySelector(".inline-edit-input")) return;

      const isRoadWidth = context.layerKey === "road" && fieldKey === "道路宽度";
      const currentText = isRoadWidth ? valueEl.textContent.replace(/m$/, "") : valueEl.textContent;
      const currentValue = currentText === "—" ? "" : currentText;

      const input = document.createElement("input");
      input.type = "text";
      if (isRoadWidth) {
        input.inputMode = "decimal";
        input.setAttribute("aria-label", "道路宽度（米）");
      }
      input.className = "inline-edit-input";
      input.value = currentValue;
      input.style.cssText = "flex:1;padding:4px 8px;border:1px solid #1976d2;border-radius:4px;font-size:14px;outline:none;";

      valueEl.style.display = "none";
      btn.style.display = "none";
      rowEl.insertBefore(input, btn);
      input.focus();
      input.select();

      const saveEdit = async () => {
        if (!input.isConnected || input.disabled) return;
        input.disabled = true;
        const newValue = input.value;
        if (newValue !== currentValue) {
          const success = await handleFieldSave(context, fieldKey, newValue);
          if (!success) {
            valueEl.style.display = "";
            btn.style.display = "";
            input.remove();
            return;
          }
        }

        const editableFields = getEditableFields(context.layerKey);
        const fieldConfig = editableFields.find((f) => f.key === fieldKey);
        const suffix = fieldConfig?.suffix && newValue.trim() !== "" ? fieldConfig.suffix : "";
        const displayValue = newValue.trim() === "" ? "—" : newValue.trim();
        valueEl.textContent = displayValue + suffix;
        valueEl.style.display = "";
        btn.style.display = "";
        input.remove();
      };

      const cancelEdit = () => {
        valueEl.style.display = "";
        btn.style.display = "";
        input.remove();
      };

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveEdit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          cancelEdit();
        }
      });

      input.addEventListener("blur", () => {
        setTimeout(() => {
          if (document.activeElement !== input) {
            saveEdit();
          }
        }, 200);
      });
    });
  });
}

function renderObjectInfoLoadingState(layerKey, sourceCode, config = layerConfigs[layerKey], baseRow = null) {
  let previewRow = baseRow || buildFallbackObjectRow(sourceCode, layerKey, null);
  if (layerKey === "building") {
    previewRow = normalizeBuildingInfoRow(previewRow, sourceCode);
  } else if (layerKey === "road") {
    previewRow = normalizeRoadInfoRow(previewRow, sourceCode);
  }
  const detailHtml = buildEditableDetailHtml(previewRow, layerKey, false);
  infoPanel.classList.remove("empty");
  infoPanel.innerHTML = `
    <div class="info-card object-info-loading" aria-live="polite">
      <h3 class="house-title">${escapeHtml(config?.label || "对象")}信息</h3>
      ${detailHtml}
      <div class="house-row">照片与讨论正在加载…</div>
    </div>
  `;
}

async function showObjectInfo(baseRow, layerKey, sourceCode, options = {}) {
  const requestSerial = ++objectInfoRequestSerial;
  const currentSpace = getCurrentSpace();
  const config = layerConfigs[layerKey];
  const baseObjectType = config?.objectType || "";

  renderObjectInfoLoadingState(layerKey, sourceCode, config, baseRow);

  const surveyReviewApplies = ["practice_shared", "formal_shared"].includes(currentSpace?.spaceType)
    && ["building", "road", "water"].includes(layerKey);
  const surveyGateApplies = currentSpace?.spaceType === "formal_shared"
    && ["building", "road", "water"].includes(layerKey);
  const showPhotoBlock = layerKey !== "road";
  const editableByIdentity = canManageSpace(currentSpace);
  const potentiallyEditable = canEditLayer(layerKey, editableByIdentity);

  const editObjectType = getEditNamespaceObjectType(baseObjectType, currentSpaceId);
  const photoObjectType = getPhotoNamespaceObjectType(baseObjectType, currentSpaceId);
  const objectCommentDeps = window.ObjectInfoDepsModule.createObjectCommentDeps({
    services: window.VillageBusinessServices,
    getClient: () => supabaseClient,
    getContext: () => ({
      teachingProjectId: activeVillageContext?.teachingProjectId,
      villageId: activeVillageContext?.villageId,
      spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId
    }),
    commentsTable: OBJECT_COMMENTS_TABLE,
    editsTable: OBJECT_EDITS_TABLE,
    assertSurveyDownstreamReady
  });

  const surveyReviewPromise = surveyReviewApplies
    ? getSurveyReviewClient().getReview(layerKey, sourceCode)
    : Promise.resolve(null);
  const editPromise = potentiallyEditable
    ? fetchObjectEdits(sourceCode, editObjectType)
    : Promise.resolve(null);
  const photosPromise = (async () => {
    if (!showPhotoBlock || !sourceCode || !photoObjectType) return [];
    const legacyPhotoType = currentSpaceId === BASE_SPACE_ID ? "" : `${baseObjectType}__${currentSpaceId}`;
    const [primaryPhotos, legacyPhotos] = await Promise.all([
      fetchObjectPhotos(sourceCode, photoObjectType),
      legacyPhotoType ? fetchObjectPhotos(sourceCode, legacyPhotoType) : Promise.resolve([])
    ]);
    const mergedPhotos = [...(primaryPhotos || [])];
    const idSet = new Set(mergedPhotos.map((item) => Number(item.id)));
    (legacyPhotos || []).forEach((item) => {
      const id = Number(item.id);
      if (!idSet.has(id)) {
        mergedPhotos.push(item);
        idSet.add(id);
      }
    });
    return mergedPhotos;
  })();
  const commentsPromise = window.ObjectCommentsModule && sourceCode && editObjectType
    ? window.ObjectCommentsModule.list(objectCommentDeps, sourceCode, editObjectType)
    : Promise.resolve([]);

  const interviewTarget = {
    teachingProjectId: activeVillageContext?.teachingProjectId,
    villageId: activeVillageContext?.villageId,
    spaceId: getCurrentSpace()?.actualSpaceId || currentSpaceId,
    layerKey, objectCode: sourceCode
  };
  const interviewsPromise = sourceCode && window.VillageBusinessServices?.survey
    ? window.VillageBusinessServices.survey.execute("survey.listInterviews", interviewTarget)
    : Promise.resolve([]);
  const [surveyReviewResult, editResult, photosResult, commentsResult, interviewsResult] = await Promise.allSettled([
    surveyReviewPromise,
    editPromise,
    photosPromise,
    commentsPromise,
    interviewsPromise
  ]);
  if (requestSerial !== objectInfoRequestSerial) return;
  if (surveyReviewResult.status === "rejected") console.warn("读取几何校核状态失败：", surveyReviewResult.reason);
  if (editResult.status === "rejected") console.warn("读取对象编辑失败：", editResult.reason);
  if (photosResult.status === "rejected") console.warn("读取对象照片失败：", photosResult.reason);
  if (commentsResult.status === "rejected") console.warn("读取对象留言失败：", commentsResult.reason);

  const surveyReview = surveyReviewResult.status === "fulfilled" ? surveyReviewResult.value : null;
  const surveyDownstreamReady = surveyReviewResult.status === "rejected"
    ? !surveyGateApplies
    : surveyGateApplies
      ? window.SurveyReviewModelModule.canUseDownstreamActions(surveyReview)
      : true;
  const allowLayerEdit = potentiallyEditable && surveyDownstreamReady;
  const allowPhotoUpload = showPhotoBlock && !!currentUserName && surveyDownstreamReady;

  const editData = editResult.status === "fulfilled" ? editResult.value : null;

  let mergedRow = mergeObjectRow(baseRow, editData);

  if (layerKey === "building") {
    mergedRow = normalizeBuildingInfoRow(mergedRow, sourceCode);
  } else if (layerKey === "road") {
    mergedRow = normalizeRoadInfoRow(mergedRow, sourceCode);
  }

  const objectName = getRowName(mergedRow, layerKey) || sourceCode || config?.label || "对象";

  const context = {
    sourceCode,
    layerKey,
    baseObjectType,
    editObjectType,
    photoObjectType,
    config,
    baseRow,
    mergedRow,
    allowEdit: allowLayerEdit,
    allowPhotoUpload,
    spaceId: currentSpaceId
  };

  currentSelectedObject = {
    sourceCode,
    displayName: objectName,
    layerKey,
    layerLabel: config?.label || "对象",
    spaceId: currentSpaceId
  };
  update2DStatusText();
  try {
    refreshBuildingEdgeLabels();
  } catch (error) {
    console.warn("showObjectInfo refreshBuildingEdgeLabels failed:", error);
  }

  const dbPhotos = photosResult.status === "fulfilled" ? photosResult.value : [];

  const csvPhotoList = showPhotoBlock
    ? getRowPhotoValue(baseRow, layerKey)
        .split("|")
        .map((item) => item.trim())
        .filter((item) => item !== "")
    : [];

  const objectComments = commentsResult.status === "fulfilled" ? commentsResult.value : [];

  const mergedPhotos = [
    ...csvPhotoList.map((src) => ({ src, source: "csv" })),
    ...dbPhotos.map((item) => ({
      id: item.id,
      src: item.photo_url,
      photo_path: item.photo_path,
      uploaded_by: item.uploaded_by || "",
      uploaded_by_user_id: item.uploaded_by_user_id || "",
      uploaded_at: item.uploaded_at || "",
      used_for_facade_generation: Boolean(item.used_for_facade_generation),
      source: "db"
    }))
  ];

  const roadWidthHint = layerKey === "road" && !allowLayerEdit
    ? `<div class="save-status">${potentiallyEditable ? "完成上方几何校核后，可在此编辑道路宽度。" : "当前空间只读，无法编辑道路宽度。"}</div>`
    : "";
  const detailHtml = buildEditableDetailHtml(mergedRow, layerKey, allowLayerEdit) + roadWidthHint;
  const saveStatusHtml = options.flashSaved
    ? `<div id="saveStatus" class="save-status success-inline">保存成功。</div>`
    : `<div id="saveStatus" class="save-status"></div>`;
  const surveyReviewHtml = surveyReviewApplies && surveyReview
    ? window.SurveyReviewPanelModule.renderObjectReview(surveyReview)
    : "";

  const photosHtml = mergedPhotos.length
    ? `
      <div class="photo-card">
        <div class="photo-slider-wrapper">
          <div class="photo-slider">
            ${mergedPhotos.map((item, index) => `
              <div class="photo-slide">
                <img
                  class="house-photo"
                  src="${item.src}"
                  alt="${escapeHtml(objectName)}-${index + 1}"
                  onerror="this.style.display='none'; this.insertAdjacentHTML('afterend', '<div class=&quot;img-error&quot;>原图文件已丢失，请联系管理员在后台修复</div>')"
                >
                <div class="photo-actions">
                  <a class="download-photo-btn" href="${item.src}" download title="下载原图" data-photo-src="${item.src}">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                      <polyline points="7 10 12 15 17 10"></polyline>
                      <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                  </a>
                  ${
                    item.source === "db" && canDeletePhotoByUploader(
                      item.uploaded_by,
                      currentUserName,
                      item.uploaded_by_user_id
                    )
                      ? `<button class="delete-photo-btn space-icon-btn space-delete-icon-btn" type="button" data-photo-id="${item.id}" title="删除照片">
                           <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                             <polyline points="3 6 5 6 21 6"></polyline>
                             <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                           </svg>
                         </button>`
                      : ""
                  }
                </div>
                ${
                  item.source === "db" && item.used_for_facade_generation
                    ? `<div class="photo-facade-usage-badge">已用于 3D 立面生成</div>`
                    : ""
                }
                ${
                  item.source === "db" && item.uploaded_by
                    ? `<div class="photo-uploader-info">上传者：${escapeHtml(item.uploaded_by)}</div>`
                    : item.source === "csv"
                      ? `<div class="photo-source-tag">本地预置照片</div>`
                      : `<div class="photo-uploader-info">上传者：未知</div>`
                }
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `
    : `<div class="no-photo">暂无照片</div>`;

  const uploadBlockHtml = !showPhotoBlock
    ? ""
    : allowPhotoUpload
      ? `
      <div class="info-card">
        <div class="photo-header-row">
          <h3 class="house-title">照片</h3>
          <button class="space-icon-btn space-add-icon-btn" type="button" id="photoUploadTrigger" title="上传照片">+</button>
        </div>
        <input type="file" id="photoUploadInput" accept="image/*" style="display:none" />
        <div class="house-row" id="uploadStatus">提示：照片会在现状空间和所有复制空间同步展示。</div>
        ${photosHtml}
      </div>
    `
      : `
      <div class="info-card">
        <h3 class="house-title">照片说明</h3>
        <div class="house-row">${surveyGateApplies && !surveyDownstreamReady
          ? "请先完成几何校核，再上传照片。"
          : "登录后可上传照片，上传后全空间可见；仅上传者本人可删除。"}</div>
        ${photosHtml}
      </div>
    `;

  const objectCommentsHtml = objectComments.length
    ? objectComments.map((comment) => {
        const interaction = window.ObjectCommentsModule.normalizeInteractionData(comment.interaction);
        const hasLiked = interaction.likes.includes(currentUserName);
        const repliesHtml = interaction.replies.length
          ? `<div class="object-comment-replies">${interaction.replies.map((reply) => `
              <div class="community-reply-item">
                <div class="community-reply-header">
                  <span class="community-reply-author">${escapeHtml(reply.author || "未知")}</span>
                  <span class="community-reply-time">${escapeHtml(formatDateTime(reply.created_at))}</span>
                </div>
                <div class="community-reply-content">${escapeHtml(reply.content || "")}</div>
              </div>
            `).join("")}</div>`
          : "";
        return `
          <article class="community-message-card object-comment-card">
            <div class="community-message-header">
              <span class="community-message-author">${escapeHtml(comment.author_name || "未知")}</span>
              <span class="community-message-time">${escapeHtml(formatDateTime(comment.created_at))}</span>
            </div>
            <div class="community-message-content">${escapeHtml(comment.content || "")}</div>
            <div class="community-message-actions">
              <button type="button" class="community-message-like-btn ${hasLiked ? "is-liked" : ""}" data-object-comment-like="${comment.id}">赞 ${interaction.likes.length}</button>
              <button type="button" class="community-message-reply-btn" data-object-comment-reply="${comment.id}">回复 ${interaction.replies.length}</button>
            </div>
            ${repliesHtml}
          </article>
        `;
      }).join("")
    : `<div class="object-comment-empty">暂无针对该要素的留言。</div>`;

  const interviewsHtml = window.ObjectInterviewsModule.render({
    records: interviewsResult.status === "fulfilled" ? interviewsResult.value : [],
    loadFailed: interviewsResult.status === "rejected",
    canSubmit: Boolean(currentUserName && canEditCurrentSpace() && surveyDownstreamReady),
    blockedMessage: surveyGateApplies && !surveyDownstreamReady
      ? "请先完成几何校核，再记录访谈。"
      : "登录并取得当前空间编辑权限后可提交访谈。"
  });
  const objectDiscussionHtml = `
    <div class="info-card object-discussion-card">
      <div class="photo-header-row">
        <h3 class="house-title">要素讨论</h3>
      </div>
      ${currentUserName && surveyDownstreamReady ? `
        <form id="objectCommentForm" class="object-comment-form">
          <textarea id="objectCommentInput" maxlength="200" rows="2" placeholder="围绕这个${escapeHtml(config?.label || "要素")}发表留言……"></textarea>
          <button type="submit">发表</button>
        </form>
      ` : `<div class="object-comment-empty">${surveyGateApplies && !surveyDownstreamReady
        ? "请先完成几何校核，再讨论或报告该对象的问题。"
        : "登录后可留言、点赞和回复。"}</div>`}
      <div class="object-comment-list">${objectCommentsHtml}</div>
    </div>
  `;



  infoPanel.classList.remove("empty");
  infoPanel.innerHTML = `
    ${surveyReviewHtml}
    <div class="info-card">
      <h3 class="house-title">${layerKey === "building" ? "建筑信息" : `${escapeHtml(config?.label || "对象")}信息`}</h3>
      ${detailHtml}
      ${saveStatusHtml}
    </div>

    ${uploadBlockHtml}
    ${interviewsHtml}
    ${objectDiscussionHtml}
  `;

  bindInlineEdit(context);
  const interviewForm = infoPanel.querySelector("#objectInterviewForm");
  let pendingInterview = null;
  interviewForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = interviewForm.querySelector('button[type="submit"]');
    const status = interviewForm.querySelector("[data-interview-status]");
    button.disabled = true;
    try {
      const fields = Object.fromEntries(new FormData(interviewForm));
      const input = window.ObjectInterviewsModule.validate({ ...interviewTarget, ...fields });
      const fingerprint = JSON.stringify(input);
      if (pendingInterview?.fingerprint !== fingerprint) pendingInterview = { fingerprint, requestId: crypto.randomUUID() };
      status.textContent = "正在提交…";
      await window.VillageBusinessServices.survey.execute("survey.addInterview", { ...input, requestId: pendingInterview.requestId });
      status.textContent = "访谈已保存";
      if (requestSerial === objectInfoRequestSerial) await showObjectInfo(baseRow, layerKey, sourceCode);
    } catch (error) {
      status.textContent = error.message === "FORBIDDEN" ? "当前对象或空间暂不可提交，请核对几何校核和编辑权限。" : "提交失败，请检查填写内容后重试。";
      console.warn("提交访谈失败", error);
    } finally {
      button.disabled = false;
    }
  });

  const confirmSurveyButton = infoPanel.querySelector("[data-survey-confirm]");
  confirmSurveyButton?.addEventListener("click", async () => {
    confirmSurveyButton.disabled = true;
    try {
      await confirmSurveyGeometry(surveyReview, layerKey, sourceCode, baseRow);
    } catch (error) {
      console.error("确认几何校核失败：", error);
      showToast(error?.message || "确认几何校核失败", "error");
      confirmSurveyButton.disabled = false;
    }
  });

  const editSurveyGeometryButton = infoPanel.querySelector("[data-survey-edit-geometry]");
  editSurveyGeometryButton?.addEventListener("click", async () => {
    editSurveyGeometryButton.disabled = true;
    try {
      await startSelectedSurveyGeometryEdit();
    } finally {
      editSurveyGeometryButton.disabled = false;
    }
  });

  const uploadInput = document.getElementById("photoUploadInput");
  if (uploadInput) {
    uploadInput.addEventListener("change", async () => {
      await handlePhotoUpload(context);
      uploadInput.value = "";
    });
  }

  const uploadTrigger = document.getElementById("photoUploadTrigger");
  if (uploadTrigger && uploadInput) {
    uploadTrigger.addEventListener("click", () => {
      uploadInput.click();
    });
  }

  const deleteButtons = document.querySelectorAll(".delete-photo-btn");
  deleteButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const photoId = Number(btn.dataset.photoId);
      const targetPhoto = dbPhotos.find((item) => item.id === photoId);
      if (targetPhoto) {
        await handlePhotoDelete(targetPhoto, context);
      }
    });
  });

  const objectCommentForm = document.getElementById("objectCommentForm");
  objectCommentForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.getElementById("objectCommentInput");
    const content = String(input?.value || "").trim();
    if (!content) return;
    try {
      await window.ObjectCommentsModule.create(objectCommentDeps, {
        objectCode: sourceCode,
        objectType: editObjectType,
        layerKey: context.layerKey,
        authorName: currentUserName,
        content
      });
      await recordCourseActivity("object_comment_created", { type: editObjectType, id: sourceCode });
      await showObjectInfo(baseRow, layerKey, sourceCode);
      showToast("要素留言已发表", "success");
    } catch (error) {
      console.error(error);
      showToast(error?.message || "要素留言发表失败", "error");
    }
  });

  document.querySelectorAll("[data-object-comment-like]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!currentUserName) return showToast("请先登录", "error");
      await window.ObjectCommentsModule.like(objectCommentDeps, button.dataset.objectCommentLike, currentUserName);
      await recordCourseActivity("object_comment_liked", { type: editObjectType, id: sourceCode });
      await showObjectInfo(baseRow, layerKey, sourceCode);
    });
  });

  document.querySelectorAll("[data-object-comment-reply]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!currentUserName) return showToast("请先登录", "error");
      const content = await customPrompt("请输入回复内容", "", "回复要素留言", { maxLength: 200 });
      if (!content) return;
      await window.ObjectCommentsModule.reply(objectCommentDeps, button.dataset.objectCommentReply, currentUserName, content);
      await recordCourseActivity("object_comment_replied", { type: editObjectType, id: sourceCode });
      await showObjectInfo(baseRow, layerKey, sourceCode);
    });
  });

  const downloadLinks = document.querySelectorAll(".download-photo-btn");
  downloadLinks.forEach((link) => {
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      const url = link.dataset.photoSrc || link.href;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("下载失败");
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(blobUrl);
      } catch (err) {
        console.warn("照片下载失败：", err);
        window.open(url, "_blank");
      }
    });
  });


}

function bindAuthLoginButton() {
  const btn = document.getElementById("authLoginBtn");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";
  btn.addEventListener("click", () => {
    if (window.VillageAuth) {
      window.VillageAuth.openAuthModal();
    }
  });
}

function bindProfileCenterEntrypoints() {
  [userGreetingBadge, floatingUserGreetingBadge].forEach((entry) => {
    if (!entry || entry.dataset.profileBound) return;
    entry.dataset.profileBound = "1";
    entry.addEventListener("click", (event) => {
      if (event.target.closest(".map-greeting-name")) {
        openProfileCenterPage();
      }
    });
    entry.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest(".map-greeting-name")) {
        event.preventDefault();
        openProfileCenterPage();
      }
    });
  });
}

function updateAuthButtonUI() {
  if (window.VillageAuth) {
    window.VillageAuth.updateAuthFloatingButton();
  }
}

function bindHomeButton() {
  const homeBtn = document.getElementById("homeBtn");
  if (homeBtn && !homeBtn.dataset.bound) {
    homeBtn.dataset.bound = "1";
    homeBtn.addEventListener("click", () => {
      showVillageOverview();
    });
  }

  if (floatingHomeBtn && !floatingHomeBtn.dataset.bound) {
    floatingHomeBtn.dataset.bound = "1";
    floatingHomeBtn.addEventListener("click", () => {
      showVillageOverview();
    });
  }
}

function ensurePlatformEntryController() {
  if (platformEntryController) return platformEntryController;
  if (!window.PlatformEntryControllerModule) {
    throw new Error("平台入口控制模块未加载。");
  }

  platformEntryController = window.PlatformEntryControllerModule.createPlatformEntryController({
    showShell: () => {
      clearTheoryPracticeContext();
      switchMainView("plan2d");
    },
    setLoading: (isLoading, message) => setPlanMapLoadingState(isLoading, message),
    beforePrepare: () => new Promise((resolve) => {
      if (typeof requestAnimationFrame !== "function") return resolve();
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }),
    prewarm: () => window.__loadOpenLayers?.(),
    onPrewarmError: (error) => console.warn("平台优先图层预热失败：", error),
    prepare: async ({ entry, resolveEntry } = {}, { isCurrent } = {}) => {
      await villageProjectReadyPromise;
      if (isCurrent && !isCurrent()) return null;
      if (resolveEntry) entry = await resolveEntry();
      if (isCurrent && !isCurrent()) return null;
      if (entry && projectSwitcher) {
        await projectSwitcher.switchTo(entry);
      }
      if (isCurrent && !isCurrent()) return null;
      if (ENABLE_SUPABASE_SYNC && (!activeVillageContext?.teachingProjectId || !activeVillageContext?.villageId || !activeVillageContext?.spaceId)) {
        throw new Error("村庄上下文尚未加载完整，请刷新首页后重试。");
      }
      const workbenchReady = ensureCourseWorkbenchInitialized();
      const mapReady = ensurePlanMap().then((map) => {
        if (!isCurrent || isCurrent()) setPlanMapLoadingState(false);
        return map;
      });
      const [ , workbench ] = await Promise.all([mapReady, workbenchReady]);
      if (isCurrent && !isCurrent()) return null;
      return workbench.getContext() || await workbench.showDashboard();
    },
    openWorkspace: (view) => {
      // Homepage opens shared current data; group plans have an explicit entry.
      return openCoursePlanningWorkspace(view, null);
    },
    recordActivity: () => recordCourseActivity("course_entered", {
      type: "course",
      id: window.CourseModelModule.DEFAULT_COURSE.id
    }),
    onActivityError: (error) => console.warn("课程进入记录失败：", error),
    onCancelled: () => showVillageOverview(),
    onEntered: () => {
      shouldApplyInitialPlatformDefaults = false;
    }
  });
  return platformEntryController;
}

function enterCoursePlatform(request = {}) {
  if (!currentUserName) {
    showToast("请先登录", "error");
    window.VillageAuth?.openAuthModal?.("login");
    return Promise.resolve(null);
  }
  surfaceIntentController.requestWorkspace();
  return ensurePlatformEntryController().enter(request).catch((error) => {
    console.error("进入课程工作台失败：", error);
    showToast(error?.message || "课程工作台加载失败", "error");
    throw error;
  });
}

function bindStatusBadgeClick() {
  if (!statusBadge) return;
  statusBadge.addEventListener("click", () => {
    if (!statusBadge.classList.contains("is-enter-btn")) return;
    if (!currentUserName) {
      showToast("请先登录", "error");
      return;
    }
    enterCoursePlatform().catch(() => {});
  });
}

function bindResizeObserver() {
  const mapFrame = document.querySelector(".map-frame");
  if (!mapFrame || typeof ResizeObserver === "undefined") return;

  resizeObserver = new ResizeObserver(() => {
    if (plan2dView.classList.contains("active")) {
      if (resizeOverlayRaf) return;
      resizeOverlayRaf = requestAnimationFrame(() => {
        resizeOverlayRaf = 0;
        if (planMap) planMap.updateSize();
      });
    }
  });

  resizeObserver.observe(mapFrame);
}

function bindBasemapToggle() {
  document.body.addEventListener("click", async (e) => {
    const basemapBtn = e.target.closest("[data-basemap-toggle]");
    const labelBtn = e.target.closest("[data-basemap-label-toggle]");

    if (basemapBtn) {
      const target = getSpaceById(currentSpaceId);
      if (target) {
        target.basemapVisible = !target.basemapVisible;
        saveSpacesToStorage();
        if (!target.basemapVisible) {
          saveBasemapLabelVisible(false);
        }
      }
      await ensurePlanMap();
      syncBasemapUIBySpace(currentSpaceId);
      await refresh2DOverlay({ forceFullRebuild: true });
      renderSpaceList();
      return;
    }

    if (labelBtn) {
      const currentVisible = loadBasemapLabelVisible();
      saveBasemapLabelVisible(!currentVisible);
      await ensurePlanMap();
      syncBasemapUIBySpace(currentSpaceId);
      renderSpaceList();
      return;
    }
  });
}

function bindAddSpaceButton() {
  document.body.addEventListener("click", async (e) => {
    if (e.target.closest("[data-add-space]")) {
      await createCopySpace();
    }
  });
}

function resetWorkspaceStateDefaults() {
  currentSpaceId = BASE_SPACE_ID;
  lastPlanningSpaceId = BASE_SPACE_ID;
  lastCollabSpaceId = BASE_SPACE_ID;
  isPlanningMode = false;
  setProjectSettingsOpen(false);
  isCommunityCompact = true;
  isTeachingExpanded = false;
  currentGeometryEditLayer = "";
  currentSelectedObject = null;
}

async function reloadWorkspaceForAuthenticatedAccount() {
  coursePersonalSpaceInitToken += 1;
  geoprocessingPanel?.destroy?.();
  geoprocessingAoiController?.destroy?.();
  geoprocessingResultPreview?.destroy?.();
  villagePreviewController?.destroy?.();
  personalVersionCompareController?.destroy?.();
  courseWorkbench?.destroy?.();
  geoprocessingPanel = null;
  geoprocessingAoiController = null;
  geoprocessingResultPreview = null;
  villagePreviewController = null;
  personalVersionCompareController = null;
  courseWorkbench = null;
  courseService = null;
  activityLogger = null;
  personalSpaceClient = null;
  coursePersonalSpace = null;
  coursePersonalSpaceReady = null;
  villageProjectReadyPromise = new Promise((resolve) => { resolveVillageProjectReady = resolve; });

  resetWorkspaceStateDefaults();
  spaces = loadSpacesFromStorage();
  const villageContextPromise = startVillageProjectContextLoad().catch((error) => {
    console.warn("村庄目录加载失败：", error);
    return null;
  });
  const serverContext = await villageContextPromise;
  if (!serverContext?.project) await syncSpacesFromSupabase();
  loadAppState();
  currentSpaceId = getValidSpaceId(currentSpaceId, BASE_SPACE_ID);
  lastPlanningSpaceId = getValidSpaceId(lastPlanningSpaceId, BASE_SPACE_ID);
  lastCollabSpaceId = getValidSpaceId(lastCollabSpaceId, BASE_SPACE_ID);
  const villageContext = await initializeVillageProjectSwitcher(Promise.resolve(serverContext)).catch((error) => {
    console.warn("村庄项目切换器初始化失败，保留旧米埗村工作区：", error);
    return null;
  });
  resolveVillageProjectReady?.(villageContext);
  sync2DSpaceStateTo3D();
  renderSpaceList();

  if (plan2dView?.classList.contains("active") && planMap) {
    await refresh2DOverlay({ forceFullRebuild: true });
  }
}

async function init() {
  if (!hasRequiredNewLayout()) {
    console.error("index.html 结构不匹配，请同步替换新版 index.html / style.css / app.js。");
    if (infoPanel) {
      infoPanel.innerHTML = `
        <div class="placeholder-block">
          <h3>页面结构不匹配</h3>
          <p>请同步替换新版 index.html、style.css、app.js。</p>
        </div>
      `;
    }
    return;
  }

  let adminGroupPlanApplied = false;
  try {
    bindHomepageLandingBridge();
    if (window.__homepageEntryBootstrap?.hasPending()) {
      surfaceIntentController.requestWorkspace();
    } else {
      showVillageOverview();
    }
    await window.VillageAuth?.ready;

    // 清空旧账号信息（与新系统保持一致）
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    } catch (e) {}

    userProfiles = ["管理员"];
    currentUserName = "";

    // 如果认证系统存在且已有登录用户，优先使用认证系统的用户
    if (window.VillageAuth) {
      const authUser = window.VillageAuth.getCurrentUser();
      if (authUser) {
        currentUserName = authUser.name || "";
        userProfiles = [currentUserName];
      }
    }
    activeWorkspaceAccountKey = getAccountStorageKey("workspace-account");
    if (!currentUserName && window.__homepageEntryBootstrap?.hasPending()) showVillageOverview();
    window.__homepageEntryBootstrap?.resume();

    if (currentUserName) {
      void window.__loadOpenLayers?.().catch((error) => console.warn("2D 运行库预加载失败：", error));
    }

    spaces = loadSpacesFromStorage();
    console.log("Initialized spaces:", spaces);
    const villageContextPromise = startVillageProjectContextLoad().catch((error) => {
      console.warn("村庄目录加载失败：", error);
      return null;
    });

    // 有项目上下文时，切换器会加载当前村庄空间；不再额外读取整套旧空间。
    const serverContext = await villageContextPromise;
    if (!serverContext?.project) await syncSpacesFromSupabase();

    const hasPreviousState = loadAppState();
    shouldApplyInitialPlatformDefaults = !hasPreviousState;
    if (!getSpaceById(currentSpaceId)) {
      currentSpaceId = BASE_SPACE_ID;
    }
    lastPlanningSpaceId = getValidSpaceId(
      lastPlanningSpaceId,
      isPlanningMode ? currentSpaceId : BASE_SPACE_ID
    );
    lastCollabSpaceId = getValidSpaceId(
      lastCollabSpaceId,
      !isPlanningMode ? currentSpaceId : BASE_SPACE_ID
    );
    if (!hasPreviousState) {
      // 首次访问：保存默认配置
      saveSpacesToStorage();
      saveAppState();
    }

    const villageContext = await initializeVillageProjectSwitcher(Promise.resolve(serverContext)).catch((error) => {
      console.warn("村庄项目切换器初始化失败，保留旧米埗村工作区：", error);
      return null;
    });
    resolveVillageProjectReady?.(villageContext);
    adminGroupPlanApplied = await applyAdminGroupPlanContextFromUrl().catch((error) => {
      console.warn("小组方案临时管理上下文校验失败：", error);
      showToast("无法进入小组方案：后台校验未通过。", "error");
      return false;
    });

    sync2DSpaceStateTo3D();

    renderSpaceList();
    syncSidebarExpansionUI();
    bindHomeButton();
    bindAuthLoginButton();
    bindProfileCenterEntrypoints();
    bindStatusBadgeClick();
    bindCourseTaskSidebarToggle();
    bindMapSidePanelToggleButtons();
    bindProjectSettingsDrawer();
    bindBasemapToggle();
    bindAddSpaceButton();
    bindResizeObserver();
    ensureBuildingEditorToolbar();
    bindHomepageLandingBridge();
    if (surfaceIntentController.getIntent() === "overview") showVillageOverview();
    if (adminGroupPlanApplied) {
      surfaceIntentController.requestWorkspace();
      switchMainView("plan2d");
      await handleSpaceSelect(currentSpaceId);
    }
    syncMapSidePanelLayout();

    // 监听认证状态变化
    window.addEventListener("village-auth-change", async () => {
      updateAuthButtonUI();
      const user = window.VillageAuth ? window.VillageAuth.getCurrentUser() : null;
      const displayName = user ? user.name : "";
      if (typeof setCurrentUser === "function") {
        setCurrentUser(displayName);
      }
      renderHomepageIdentityUi();
      const nextAccountKey = getAccountStorageKey("workspace-account");
      if (nextAccountKey !== activeWorkspaceAccountKey) {
        closeSceneStudioWorkspace();
        activeWorkspaceAccountKey = nextAccountKey;
        await reloadWorkspaceForAuthenticatedAccount();
        return;
      }
      if (courseWorkbench) {
        await courseWorkbench.refresh();
      }
    });
    updateAuthButtonUI();
    // 首次加载时同步认证状态到旧系统
    if (window.VillageAuth) {
      const user = window.VillageAuth.getCurrentUser();
      if (user && typeof setCurrentUser === "function") {
        setCurrentUser(user.name);
      }
    }

    window.addEventListener("resize", () => {
      if (plan2dView.classList.contains("active")) {
        planMap?.updateSize();
      }
    });
  } catch (error) {
    console.error("初始化失败：", error);
    infoPanel.classList.remove("empty");
    infoPanel.innerHTML = `
      <div class="placeholder-block">
        <h3>加载失败</h3>
        <p>请检查各图层的 CSV、GeoJSON、orthophoto.webp 与路径是否正确。</p>
      </div>
    `;
  }

  bindMcExportButton();
  bindMeasureButtons();
  bindRecenterButton();
  initRealtimeSubscriptions();
}

/* ===================== Realtime 实时同步 ===================== */
let realtimeRefreshTimer = null;
const REALTIME_REFRESH_DELAY = 800;
const GROUP_PLAN_REALTIME_DELAY = 180;
let groupPlanRealtimeTimer = null;
let groupPlanRealtimeChannel = null;
let groupPlanRealtimeKey = "";
let businessEventClient = null;
let businessEventContextKey = "";

function hasUnsavedGeometryEdits({ignoreApplication = false} = {}) {
  return Boolean(!ignoreApplication && buildingEditState.isApplyingResults || buildingEditState.isSaving || buildingEditState.isDrawingActive
    || buildingEditState.mode !== "idle" && buildingEditState.mode
    || buildingEditState.dirtyCodes.size || buildingEditState.pendingAddedFeatures?.length
    || buildingEditState.pendingDeletedFeatures.length || buildingEditState.originalGeoms?.size);
}

async function syncBusinessEventSubscription() {
  const services = window.VillageBusinessServices;
  if (!services?.events) return;
  const space = getCurrentSpace();
  const context = { teachingProjectId: activeVillageContext?.teachingProjectId, villageId: activeVillageContext?.villageId, spaceId: space?.actualSpaceId || space?.id };
  const key = JSON.stringify(context);
  if (key === businessEventContextKey) return;
  businessEventContextKey = key;
  await businessEventClient?.stop();
  if (Object.values(context).some(value => !value)) return;
  const accountKey = getAccountStorageKey("workspace-account");
  const isCurrent = () => businessEventContextKey === key
    && getAccountStorageKey("workspace-account") === accountKey
    && JSON.stringify({teachingProjectId:activeVillageContext?.teachingProjectId,villageId:activeVillageContext?.villageId,spaceId:getCurrentSpace()?.actualSpaceId || getCurrentSpace()?.id}) === key;
  let catalogChanged = false;
  businessEventClient = services.events.createClient({
    onConnectionChange: setSurveyRealtimeState,
    onInvalidate(event = {}) {
      if ((!event.kind || event.kind === "community") && isCurrent()) void refreshCommunityMessageBoard();
      catalogChanged ||= event.kind === 'catalog';
      scheduleRealtimeRefresh(async () => {
        const safe = () => isCurrent() && !hasUnsavedGeometryEdits();
        if (!safe()) return;
        if (catalogChanged) {
          await syncSpacesFromSupabase();
          if (!safe()) return;
          catalogChanged = false;
        }
        invalidateBuildingDbCache(); invalidateRoadDbCache(); invalidateCroplandDbCache(); invalidateOpenSpaceDbCache(); invalidateWaterDbCache();
        invalidateCommunityTaskCache(currentSpaceId);
        await refreshCommunityTasksOnMapAsync();
        if (!safe()) return;
        await refreshCommunityScoreBadge();
        if (!safe()) return;
        await refreshSurveyReviewState();
        if (!safe()) return;
        if (getCurrentSpace()?.spaceType === 'group_plan') await refreshActiveGroupPlan();
        else {
          if (plan2dView?.classList.contains('active')) await refresh2DOverlay({forceFullRebuild:true,preserveGeometryDraft:true});
          if (!safe()) return;
          if (model3dView?.classList.contains('active')) await window.Village3D?.reload?.(undefined, { preserveView: true });
        }
      });
    }
  });
  await businessEventClient.start(context);
}

function scheduleGroupPlanRealtimeRefresh(refreshFn) {
  if (groupPlanRealtimeTimer) clearTimeout(groupPlanRealtimeTimer);
  groupPlanRealtimeTimer = setTimeout(async () => {
    groupPlanRealtimeTimer = null;
    try {
      await refreshFn();
    } catch (error) {
      console.warn("小组方案实时刷新失败：", error);
    }
  }, GROUP_PLAN_REALTIME_DELAY);
}

async function refreshActiveGroupPlan() {
  const space = getCurrentSpace();
  if (space?.spaceType !== "group_plan") return;
  if (hasUnsavedGeometryEdits()) return;
  const actualSpaceId = space.actualSpaceId || space.id;
  groupPlanLoader?.invalidate(actualSpaceId);
  if (plan2dView?.classList.contains("active")) {
    await refresh2DOverlay({ forceFullRebuild: true, preserveGeometryDraft: true });
  }
  if (space !== getCurrentSpace() || hasUnsavedGeometryEdits()) return;
  if (model3dView?.classList.contains("active") && window.Village3D?.reload) {
    await window.Village3D.reload(undefined, { preserveView: true });
  }
  await groupBaselinePanel?.refresh?.();
}

async function syncGroupPlanRealtimeSubscription() {
  if (window.VillageBusinessServices?.events) return syncBusinessEventSubscription();
  if (!supabaseClient) return;
  const space = getCurrentSpace();
  const actualSpaceId = space?.actualSpaceId || space?.id || "";
  const nextKey = space?.spaceType === "group_plan" ? String(actualSpaceId) : "";
  if (nextKey === groupPlanRealtimeKey) return;
  groupPlanRealtimeKey = nextKey;
  if (groupPlanRealtimeChannel) {
    await supabaseClient.removeChannel(groupPlanRealtimeChannel);
    groupPlanRealtimeChannel = null;
  }
  if (!nextKey) return;
  let initialRefreshDone = false;
  const handleChange = () => scheduleGroupPlanRealtimeRefresh(refreshActiveGroupPlan);
  groupPlanRealtimeChannel = supabaseClient
    .channel(`group-plan-${actualSpaceId}`)
    .on("postgres_changes", {
      event: "*", schema: "public", table: PLANNING_FEATURES_TABLE,
      filter: `space_id=eq.${actualSpaceId}`
    }, handleChange)
    .on("postgres_changes", {
      event: "*", schema: "public", table: "group_baseline_updates",
      filter: `space_id=eq.${actualSpaceId}`
    }, handleChange)
    .on("postgres_changes", {
      event: "*", schema: "public", table: "group_baseline_conflicts",
      filter: `space_id=eq.${actualSpaceId}`
    }, handleChange)
    .subscribe((status) => {
      if (status === "SUBSCRIBED" && !initialRefreshDone) {
        initialRefreshDone = true;
        handleChange();
      }
      if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
        console.warn("小组方案实时协作连接已断开：", status);
      }
    });
}

function scheduleRealtimeRefresh(refreshFn) {
  if (realtimeRefreshTimer) {
    clearTimeout(realtimeRefreshTimer);
  }
  realtimeRefreshTimer = setTimeout(async () => {
    realtimeRefreshTimer = null;
    try {
      await refreshFn();
    } catch (err) {
      console.warn("Realtime 刷新失败：", err);
    }
  }, REALTIME_REFRESH_DELAY);
}

function initRealtimeSubscriptions() {
  if (window.VillageBusinessServices?.events) { void syncBusinessEventSubscription(); return; }
  if (!supabaseClient) {
    console.warn("Supabase 未配置，跳过 Realtime 订阅");
    return;
  }

  // 订阅规划要素变更（建筑、道路、农田、公共空间的几何/属性修改）
  supabaseClient
    .channel("planning-features-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: PLANNING_FEATURES_TABLE },
      (payload) => {
        console.log("[Realtime] planning_features changed:", payload.eventType);
        if (getCurrentSpace()?.spaceType === "group_plan") return;
        if (buildingEditState.dirtyCodes.size || buildingEditState.pendingDeletedFeatures.length) {
          showToast("其他同学已保存图层修改；请先保存或放弃你的草稿，再刷新图层。", "info");
          return;
        }
        scheduleRealtimeRefresh(async () => {
          invalidateBuildingDbCache();
          invalidateRoadDbCache();
          invalidateCroplandDbCache();
          invalidateOpenSpaceDbCache();
          invalidateWaterDbCache();

          // 刷新 2D 地图
          if (plan2dView?.classList.contains("active")) {
            await refresh2DOverlay({ forceFullRebuild: true });
          }
          // 刷新 3D 视图
          if (
            model3dView?.classList.contains("active") &&
            window.Village3D &&
            typeof window.Village3D.reload === "function"
          ) {
            await window.Village3D.reload(undefined, { preserveView: true });
          }
        });
      }
    )
    .subscribe((status) => {
      console.log("[Realtime] planning-features channel:", status);
    });

  // 订阅规划空间列表变更（空间创建/重命名/删除/属性修改）
  supabaseClient
    .channel("planning-spaces-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: PLANNING_SPACES_TABLE },
      (payload) => {
        console.log("[Realtime] planning_spaces changed:", payload.eventType);
        scheduleRealtimeRefresh(async () => {
          await syncSpacesFromSupabase();
          renderSpaceList();
        });
      }
    )
    .subscribe((status) => {
      console.log("[Realtime] planning-spaces channel:", status);
    });

  // 订阅社区任务/留言变更（发布/删除）
  supabaseClient
    .channel("community-tasks-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: COMMUNITY_TASKS_TABLE },
      (payload) => {
        console.log("[Realtime] community_tasks changed:", payload.eventType);
        scheduleRealtimeRefresh(async () => {
          invalidateCommunityTaskCache(currentSpaceId);
          await refreshCommunityTasksOnMapAsync();
          await refreshCommunityScoreBadge();
          await refreshCommunityMessageBoard();
        });
      }
    )
    .subscribe((status) => {
      console.log("[Realtime] community-tasks channel:", status);
    });

  // 订阅留言点赞/追评变更（存储在 object_attribute_edits 表中）
  supabaseClient
    .channel("message-edits-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: OBJECT_EDITS_TABLE },
      (payload) => {
        const objType = payload.new?.object_type || payload.old?.object_type;
        if (objType !== "message_likes" && objType !== "message_replies") return;
        console.log("[Realtime] message likes/replies changed:", payload.eventType);
        scheduleRealtimeRefresh(async () => {
          invalidateCommunityTaskCache(currentSpaceId);
          await refreshCommunityTasksOnMapAsync();
          await refreshCommunityScoreBadge();
          await refreshCommunityMessageBoard();
        });
      }
    )
    .subscribe((status) => {
      console.log("[Realtime] message-edits channel:", status);
    });

  // 照片、属性、讨论和问题状态统一刷新为地图上的轻量活动徽标。
  const refreshSurveyActivity = () => {
    if (!["formal_shared", "practice_shared"].includes(getCurrentSpace()?.spaceType)) return;
    scheduleRealtimeRefresh(refreshSurveyReviewState);
  };
  supabaseClient
    .channel("survey-activity-badges-realtime")
    .on("postgres_changes", { event: "*", schema: "public", table: OBJECT_EDITS_TABLE }, refreshSurveyActivity)
    .on("postgres_changes", { event: "*", schema: "public", table: OBJECT_PHOTOS_TABLE }, refreshSurveyActivity)
    .on("postgres_changes", { event: "*", schema: "public", table: OBJECT_COMMENTS_TABLE }, refreshSurveyActivity)
    .on("postgres_changes", { event: "*", schema: "public", table: COMMUNITY_TASKS_TABLE }, refreshSurveyActivity)
    .subscribe((status) => {
      console.log("[Realtime] survey activity badges channel:", status);
    });
}

function calcPolygonEdgeLengths(geometry) {
  if (!geometry || typeof geometry.getType !== "function") return [];
  const type = geometry.getType();
  let rings = [];
  if (type === "Polygon") {
    const coords = geometry.getCoordinates();
    if (Array.isArray(coords) && coords.length > 0) rings = [coords[0]];
  } else if (type === "MultiPolygon") {
    const coords = geometry.getCoordinates();
    if (Array.isArray(coords) && coords.length > 0) rings = coords.map((p) => p[0]);
  }
  const lengths = [];
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 2) continue;
    const n = ring.length;
    for (let i = 0; i < n - 1; i++) {
      const dist = getGeoDistanceMeters(ring[i], ring[i + 1]);
      if (dist > 0.01) lengths.push(dist);
    }
  }
  return lengths;
}

function areCoordinatesClose(a, b, tolerance = 1e-10) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  const ax = Number(a[0]);
  const ay = Number(a[1]);
  const bx = Number(b[0]);
  const by = Number(b[1]);
  if (![ax, ay, bx, by].every((value) => Number.isFinite(value))) return false;
  return Math.abs(ax - bx) <= tolerance && Math.abs(ay - by) <= tolerance;
}

function getCurrentSketchSegmentInfo(geometry) {
  if (!geometry || typeof geometry.getType !== "function" || typeof geometry.getCoordinates !== "function") {
    return null;
  }

  const type = geometry.getType();
  let coords = [];

  if (type === "Polygon") {
    const polygonCoords = geometry.getCoordinates();
    const outerRing = Array.isArray(polygonCoords) && polygonCoords.length > 0 ? polygonCoords[0] : [];
    coords = Array.isArray(outerRing) ? outerRing.slice() : [];
    if (coords.length >= 2 && areCoordinatesClose(coords[coords.length - 1], coords[0])) {
      coords.pop();
    }
  } else if (type === "LineString") {
    const lineCoords = geometry.getCoordinates();
    coords = Array.isArray(lineCoords) ? lineCoords.slice() : [];
  } else {
    return null;
  }

  if (coords.length < 2) return null;

  const start = coords[coords.length - 2];
  const end = coords[coords.length - 1];
  const lengthMeters = getGeoDistanceMeters(start, end);
  if (!Number.isFinite(lengthMeters) || lengthMeters <= 0.01) return null;

  return {
    start,
    end,
    midpoint: [
      (Number(start[0]) + Number(end[0])) / 2,
      (Number(start[1]) + Number(end[1])) / 2
    ],
    lengthMeters
  };
}

function buildEdgeLengthLabelFeature(position, text, color = "#c0392b") {
  const OL = window.__OL__;
  if (!OL) return null;

  const { Feature, Point, Style, Text, Fill, Stroke } = OL;
  if (!Feature || !Point || !Style || !Text || !Fill || !Stroke) return null;

  const labelFeature = new Feature({
    geometry: new Point(position)
  });
  labelFeature.set("layerKey", BUILDING_EDGE_LABEL_LAYER_KEY);

  labelFeature.setStyle(
    new Style({
      zIndex: 999,
      text: new Text({
        text,
        font: 'bold 12px "Segoe UI", "Microsoft YaHei", sans-serif',
        fill: new Fill({ color }),
        stroke: new Stroke({ color: "#ffffff", width: 3 }),
        offsetY: -2,
        textAlign: "center",
        textBaseline: "middle"
      })
    })
  );

  return labelFeature;
}

function refreshDrawingEdgeLengthPreview(geometry) {
  if (!edgeLabelSource) return;
  edgeLabelSource.clear();

  const segmentInfo = getCurrentSketchSegmentInfo(geometry);
  if (!segmentInfo) return;

  const labelFeature = buildEdgeLengthLabelFeature(
    segmentInfo.midpoint,
    formatDistanceText(segmentInfo.lengthMeters),
    "#2f6928"
  );

  if (!labelFeature) return;
  labelFeature.set("preview", true);
  edgeLabelSource.addFeature(labelFeature);
}

function getSelectedBuildingFeatureForEdgeLabels() {
  if (activeFeature?.get?.("layerKey") === "building" && typeof activeFeature.getGeometry === "function") {
    return activeFeature;
  }

  if (currentSelectedObject?.layerKey !== "building" || !planVectorSource) {
    return null;
  }

  const selectedCode = normalizeCode(currentSelectedObject?.sourceCode);
  if (!selectedCode) return null;

  const features = typeof planVectorSource.getFeatures === "function" ? planVectorSource.getFeatures() : [];
  return (
    features.find((feature) => {
      if (feature?.get?.("layerKey") !== "building") return false;
      return normalizeCode(feature.get("sourceCode")) === selectedCode;
    }) || null
  );
}

async function refreshBuildingEdgeLabels() {
  if (!edgeLabelSource) return;
  edgeLabelSource.clear();

  const selectedBuildingFeature = getSelectedBuildingFeatureForEdgeLabels();
  if (!selectedBuildingFeature) return;

  const geom = selectedBuildingFeature.getGeometry();
  if (!geom) return;
  const type = geom.getType();
  let rings = [];

  if (type === "Polygon") {
    const coords = geom.getCoordinates();
    if (Array.isArray(coords) && coords.length > 0) rings = [coords[0]];
  } else if (type === "MultiPolygon") {
    const coords = geom.getCoordinates();
    if (Array.isArray(coords) && coords.length > 0) rings = coords.map((p) => p[0]);
  }

  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 2) continue;
    const n = ring.length;
    for (let i = 0; i < n - 1; i++) {
      const dist = getGeoDistanceMeters(ring[i], ring[i + 1]);
      if (dist <= 0.01) continue;
      const a = planMap?.getPixelFromCoordinate?.(ring[i]);
      const b = planMap?.getPixelFromCoordinate?.(ring[i + 1]);
      if (a && b && Math.hypot(b[0] - a[0], b[1] - a[1]) < 48) continue;

      const midX = (ring[i][0] + ring[i + 1][0]) / 2;
      const midY = (ring[i][1] + ring[i + 1][1]) / 2;
      const labelFeature = buildEdgeLengthLabelFeature([midX, midY], formatDistanceText(dist));
      if (!labelFeature) continue;
      labelFeature.set("layerKey", BUILDING_EDGE_LABEL_LAYER_KEY);
      labelFeature.set("sourceCode", selectedBuildingFeature.get("sourceCode") || "");
      labelFeature.set("parentLayerKey", "building");

      edgeLabelSource.addFeature(labelFeature);
    }
  }
}

function doSetActiveFeature(feature) {
  activeFeature = feature;
  try {
    refreshBuildingEdgeLabels();
  } catch (e) {
    console.warn("refreshBuildingEdgeLabels failed:", e);
  }
}

function formatDistanceText(distanceMeters) {
  const n = Number(distanceMeters);
  if (!Number.isFinite(n) || n <= 0) return "0 m";
  if (n >= 1000) return `${(n / 1000).toFixed(2)} km`;
  return `${n.toFixed(1)} m`;
}

function getGeoDistanceMeters(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const lon1 = Number(a[0]);
  const lat1 = Number(a[1]);
  const lon2 = Number(b[0]);
  const lat2 = Number(b[1]);
  if (![lon1, lat1, lon2, lat2].every((v) => Number.isFinite(v))) return 0;

  const R = 6371008.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(p1) * Math.cos(p2) * sinLon * sinLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function calcLineLengthMeters(coords = []) {
  if (!Array.isArray(coords) || coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i += 1) {
    total += getGeoDistanceMeters(coords[i - 1], coords[i]);
  }
  return total;
}

function set2DMeasureReadout(message = "", visible = false) {
  const el = document.getElementById("measure2dReadout");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("show", !!visible);
}

async function ensure2DMeasureLayer() {
  await ensurePlanMap();
  if (!planMap) return false;

  const OL = await (olReady || window.__olReady);
  const { VectorSource, VectorLayer, Style, Stroke, CircleStyle, Fill } = OL;

  if (!measure2DState.source) {
    measure2DState.source = new VectorSource();
  }

  if (!measure2DState.layer) {
    measure2DState.layer = new VectorLayer({
      source: measure2DState.source,
      style: new Style({
        stroke: new Stroke({
          color: "rgba(245, 158, 11, 0.95)",
          width: 3,
          lineDash: [8, 6]
        }),
        image: new CircleStyle({
          radius: 4,
          fill: new Fill({ color: "rgba(245, 158, 11, 0.95)" }),
          stroke: new Stroke({ color: "#ffffff", width: 1.5 })
        })
      })
    });
    measure2DState.layer.setZIndex(900);
    planMap.addLayer(measure2DState.layer);
  }

  return true;
}

async function toggle2DMeasure(force = null) {
  const shouldEnable = force === null ? !measure2DState.active : !!force;
  const btn = document.getElementById("measure2dBtn");

  if (!shouldEnable) {
    measure2DState.viewport?.removeEventListener("contextmenu", measure2DState.cancel);
    document.removeEventListener("keydown", measure2DState.escape);
    measure2DState.viewport = null;
    if (measure2DState.draw && planMap) {
      planMap.removeInteraction(measure2DState.draw);
    }
    measure2DState.draw = null;
    measure2DState.active = false;
    measure2DState.source?.clear();
    set2DMeasureReadout("", false);
    btn?.classList.remove("is-active");
    return false;
  }

  const ok = await ensure2DMeasureLayer();
  if (!ok || !planMap || !measure2DState.source) return false;

  const OL = await (olReady || window.__olReady);
  const { Draw } = OL;

  if (measure2DState.draw) {
    planMap.removeInteraction(measure2DState.draw);
    measure2DState.draw = null;
  }

  clearBuildingInteractions({ skipRestore: true });
  measure2DState.source.clear();

  const draw = new Draw({
    source: measure2DState.source,
    type: "LineString",
    maxPoints: 2
  });

  draw.on("drawstart", (evt) => {
    measure2DState.source.clear();
    const geom = evt.feature?.getGeometry?.();
    if (!geom || typeof geom.on !== "function") return;
    geom.on("change", () => {
      const coords = geom.getCoordinates?.() || [];
      const meters = calcLineLengthMeters(coords);
      set2DMeasureReadout(`距离：${formatDistanceText(meters)}`, true);
    });
  });

  draw.on("drawend", (evt) => {
    const coords = evt.feature?.getGeometry?.()?.getCoordinates?.() || [];
    const meters = calcLineLengthMeters(coords);
    set2DMeasureReadout(`总长：${formatDistanceText(meters)}`, true);
  });

  measure2DState.draw = draw;
  measure2DState.active = true;
  planMap.addInteraction(draw);
  measure2DState.viewport = planMap.getViewport();
  measure2DState.cancel = (event) => { event.preventDefault(); void toggle2DMeasure(false); };
  measure2DState.escape = (event) => { if (event.key === "Escape") measure2DState.cancel(event); };
  measure2DState.viewport.addEventListener("contextmenu", measure2DState.cancel);
  document.addEventListener("keydown", measure2DState.escape);
  btn?.classList.add("is-active");
  set2DMeasureReadout("单击两点测距；右键或 Esc 退出", true);
  return true;
}

function bindMeasureButtons() {
  const btn2d = document.getElementById("measure2dBtn");
  if (btn2d && !btn2d.dataset.bound) {
    btn2d.dataset.bound = "1";
    btn2d.addEventListener("click", async () => {
      await toggle2DMeasure();
    });
  }

  const refreshBtn = document.getElementById("btnRefreshCommunityTask");
  if (refreshBtn && !refreshBtn.dataset.bound) {
    refreshBtn.dataset.bound = "1";
    refreshBtn.addEventListener("click", async () => {
      if (buildingEditState.dirtyCodes.size || buildingEditState.pendingDeletedFeatures.length) {
        const discard = await customConfirm("刷新会放弃当前未保存修改，是否继续？", {
          title: "刷新图层",
          okText: "放弃并刷新",
          cancelText: "继续编辑",
          isDanger: true
        });
        if (!discard) return;
        clearBuildingInteractions();
      }
      showToast("正在刷新...", "info");

      const currentSpace = getCurrentSpace();
      if (isPersonalLayerVersionSpace(currentSpace)) {
        if (!personalSpaceClient) {
          showToast("个人图层服务尚未初始化。", "error");
          return;
        }
        await personalSpaceClient.refreshCurrentLayers(currentSpace.id);
        await refresh2DOverlay({ forceFullRebuild: true });
        await refreshVersionManagerPanel({ quiet: true });
        renderSpaceList();
        showToast("个人图层已刷新到最新。", "success");
        return;
      }

      // 1. 清除现状空间静态数据缓存（GeoJSON/CSV）
      Object.keys(layerDataCache).forEach((key) => delete layerDataCache[key]);

      // 2. 清除所有规划空间的数据库缓存
      invalidateBuildingDbCache();
      invalidateRoadDbCache();
      invalidateCroplandDbCache();
      invalidateOpenSpaceDbCache();
      invalidateWaterDbCache();

      // 3. 从 Supabase 同步空间列表（跨设备）
      await syncSpacesFromSupabase();

      // 4. 清除社区任务缓存
      invalidateCommunityTaskCache(currentSpaceId);

      // 5. 重新渲染地图（重新加载所有空间数据）
      await refresh2DOverlay({ forceFullRebuild: true });

      // 6. 刷新社区任务标记
      await refreshCommunityTasksOnMapAsync();

      // 7. 刷新评分和留言板
      await refreshCommunityScoreBadge();
      await refreshCommunityMessageBoard();
      await refreshVersionManagerPanel({ quiet: true });

      // 8. 重新渲染空间侧边栏
      renderSpaceList();

      showToast("已刷新到最新。", "success");
    });
  }

  const btn3d = document.getElementById("measure3dBtn");
  if (btn3d && !btn3d.dataset.bound) {
    btn3d.dataset.bound = "1";
    btn3d.addEventListener("click", () => {
      if (!window.Village3D || typeof window.Village3D.toggleMeasureMode !== "function") {
        showToast("3D 视图未就绪，请先切换到立体视图", "info");
        return;
      }
      const active = window.Village3D.toggleMeasureMode();
      btn3d.classList.toggle("is-active", !!active);
    });
  }
}

function bindRecenterButton() {
  // 绑定2D定位按钮
  const btn2d = document.getElementById("recenterBtn");
  if (btn2d) {
    btn2d.addEventListener("click", () => {
      recenterMapToVillage();
    });
  }
  
  // 绑定3D定位按钮
  const btn3d = document.getElementById("recenter3dBtn");
  if (btn3d) {
    btn3d.addEventListener("click", () => {
      if (window.Village3D && typeof window.Village3D.recenter === "function") {
        window.Village3D.recenter();
      }
    });
  }
}

function recenterMapToVillage() {
  if (!planMap) return;
  const view = planMap.getView();
  const extent = activeVillageContext?.datasetResources?.initialExtent;
  if (Array.isArray(extent) && extent.length === 4 && extent.every(Number.isFinite)) {
    view.fit(extent, {
      size: planMap.getSize?.(),
      padding: [40, 40, 40, 40],
      maxZoom: 18,
      duration: 400
    });
    return;
  }
  const georef = activeBasemapGeoref || BASEMAP_GEOREF;
  const center = [
    (georef.minX + georef.maxX) / 2,
    (georef.minY + georef.maxY) / 2
  ];
  view.animate({
    center: center,
    zoom: DEFAULT_VILLAGE_VIEW_ZOOM,
    duration: 400
  });
}

// ===== Custom Confirm Modal =====
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast-item ${type}`;
  el.textContent = message;
  container.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    el.addEventListener("transitionend", () => el.remove(), { once: true });
  }, 3000);
}

function customConfirm(message, options = {}) {
  return new Promise((resolve) => {
    const modal = document.getElementById("customConfirmModal");
    const messageEl = document.getElementById("customConfirmMessage");
    const okBtn = document.getElementById("customConfirmOk");
    const cancelBtn = document.getElementById("customConfirmCancel");
    const titleEl = modal.querySelector(".custom-modal-title");
    
    // Set content
    messageEl.textContent = message;
    messageEl.style.display = String(message || "").trim() ? "" : "none";
    if (options.title) {
      titleEl.textContent = options.title;
    } else {
      titleEl.textContent = "确认";
    }
    
    // Set button text
    if (options.okText) {
      okBtn.textContent = options.okText;
    } else {
      okBtn.textContent = "确认";
    }
    
    if (options.cancelText) {
      cancelBtn.textContent = options.cancelText;
    } else {
      cancelBtn.textContent = "取消";
    }
    
    // Set danger style if needed
    if (options.isDanger) {
      okBtn.classList.add("danger");
    } else {
      okBtn.classList.remove("danger");
    }
    
    // Show modal
    modal.classList.remove("is-hidden");
    modal.style.display = "flex";
    
    // Handle OK
    const handleOk = () => {
      cleanup();
      resolve(true);
    };
    
    // Handle Cancel
    const handleCancel = () => {
      cleanup();
      resolve(false);
    };
    
    // Handle click outside
    const handleOutside = (e) => {
      if (e.target === modal) {
        cleanup();
        resolve(false);
      }
    };
    
    // Handle Escape key
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        cleanup();
        resolve(false);
      }
    };
    
    // Cleanup function
    const cleanup = () => {
      modal.classList.add("is-hidden");
      modal.style.display = "none";
      okBtn.removeEventListener("click", handleOk);
      cancelBtn.removeEventListener("click", handleCancel);
      modal.removeEventListener("click", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
    
    // Add listeners
    okBtn.addEventListener("click", handleOk);
    cancelBtn.addEventListener("click", handleCancel);
    modal.addEventListener("click", handleOutside);
    document.addEventListener("keydown", handleEscape);
  });
}

function customPrompt(message, defaultValue = "", title = "输入", options = {}) {
  return new Promise((resolve) => {
    const modal = document.getElementById("customPromptModal");
    const messageEl = document.getElementById("customPromptMessage");
    const inputEl = document.getElementById("customPromptInput");
    const countEl = document.getElementById("customPromptCount");
    const okBtn = document.getElementById("customPromptOk");
    const cancelBtn = document.getElementById("customPromptCancel");
    const titleTextEl = document.getElementById("customPromptTitleText");

    const maxLength = options.maxLength || null;
    const required =
      typeof options.required === "boolean"
        ? options.required
        : options.requireNonEmpty !== false;
    const validate = typeof options.validate === "function" ? options.validate : null;
    const emptyError = options.emptyError || "";
    const errorEl = document.getElementById("customPromptError");
    if (errorEl) errorEl.style.display = "none";

    messageEl.textContent = message;
    messageEl.style.display = String(message || "").trim() ? "" : "none";
    if (titleTextEl) titleTextEl.textContent = title;
    inputEl.placeholder = options.placeholder || "";
    inputEl.value = defaultValue || "";
    if (maxLength) {
      inputEl.setAttribute("maxlength", maxLength);
      countEl.textContent = `${inputEl.value.length}/${maxLength}`;
      countEl.style.display = "";
    } else {
      inputEl.removeAttribute("maxlength");
      countEl.textContent = "";
      countEl.style.display = "none";
    }

    modal.style.display = "flex";
    requestAnimationFrame(() => inputEl.focus());

    const cleanup = () => {
      modal.style.display = "none";
      okBtn.removeEventListener("click", handleOk);
      cancelBtn.removeEventListener("click", handleCancel);
      inputEl.removeEventListener("input", handleInput);
      inputEl.removeEventListener("keydown", handleKeydown);
      modal.removeEventListener("click", handleOutside);
    };

    const handleInput = () => {
      if (maxLength) {
        countEl.textContent = `${inputEl.value.length}/${maxLength}`;
      }
      if (errorEl) errorEl.style.display = "none";
    };

    const handleOk = () => {
      if (required && inputEl.value.trim() === "") {
        if (errorEl && emptyError) {
          errorEl.textContent = emptyError;
          errorEl.style.display = "";
        }
        inputEl.focus();
        return;
      }
      if (validate) {
        const validationResult = validate(inputEl.value);
        if (validationResult) {
          showToast(String(validationResult), "error");
          inputEl.focus();
          return;
        }
        if (validationResult === false) {
          inputEl.focus();
          return;
        }
      }
      cleanup();
      resolve(inputEl.value);
    };

    const handleCancel = () => {
      cleanup();
      resolve(null);
    };

    const handleKeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleOk();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
      }
    };

    const handleOutside = (e) => {
      if (e.target === modal) {
        handleCancel();
      }
    };

    okBtn.addEventListener("click", handleOk);
    cancelBtn.addEventListener("click", handleCancel);
    inputEl.addEventListener("input", handleInput);
    inputEl.addEventListener("keydown", handleKeydown);
    modal.addEventListener("click", handleOutside);
  });
}

// Make it globally available
window.customConfirm = customConfirm;
window.customPrompt = customPrompt;

const renderQualitySelect = document.getElementById('renderQualitySelect');
if (renderQualitySelect && window.RenderQualityModule) {
  renderQualitySelect.value = window.RenderQualityModule.getMode();
  renderQualitySelect.addEventListener('change', () => window.RenderQualityModule.setMode(renderQualitySelect.value));
  window.RenderQualityModule.subscribe(mode => { renderQualitySelect.value=mode; });
}
init();
