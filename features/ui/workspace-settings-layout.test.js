const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const spacePanelSource = fs.readFileSync(path.join(root, "features/ui/space-panel.js"), "utf8");
const spacePanelEventsSource = fs.readFileSync(
  path.join(root, "features/ui/space-panel-events.js"),
  "utf8"
);

test("space panel targets stable context mounts", () => {
  assert.match(spacePanelSource, /workspaceViewModeSwitch/);
  assert.match(spacePanelSource, /spaceHeaderSelect/);
  assert.doesNotMatch(spacePanelSource, /querySelector\("\[data-mode-switch\]"\)/);
});

test("settings put three-dimensional quality above the layers and omit MC export", () => {
  assert.match(html, /data-settings-section="quality"[\s\S]*id="spaceList"/);
  for (const label of ["图层控制", "问题与留言", "空间工具"]) {
    assert.match(spacePanelSource, new RegExp(label));
  }
  assert.doesNotMatch(spacePanelSource, /exportToMcBtn|renderSection\("export"/);
  assert.doesNotMatch(html, /features\/mc\/mc-bridge\.js/);
});

test("settings events no longer bind the abstract collaboration planning switch", () => {
  assert.doesNotMatch(spacePanelEventsSource, /querySelector\("\[data-mode-switch\]"\)/);
  assert.match(spacePanelEventsSource, /querySelectorAll\("\[data-space-view\]"\)/);
});
