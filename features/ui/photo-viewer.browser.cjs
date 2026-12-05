// Run with Node using the project's Playwright dependencies and Chrome.
const { chromium } = require("../../tools/unified-tests/node_modules/playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const app = read("app.js");
const markup = read("index.html").match(/<dialog\b[^>]*id="photoViewer"[\s\S]*?<\/dialog>/)?.[0] || "";
const script = path.join(root, "features/ui/photo-viewer.js");
const photo = color => "data:image/svg+xml;base64," + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="${color}"/></svg>`
).toString("base64");

function currentPhotos(rows) {
  const start = app.indexOf("  const photosHtml = mergedPhotos.length");
  const end = app.indexOf("  const uploadBlockHtml", start);
  assert.ok(start >= 0 && end > start);
  return vm.runInNewContext(app.slice(start, end) + "\nphotosHtml;", {
    mergedPhotos: rows,
    objectName: "调研对象",
    currentUserName: "调研员",
    escapeHtml: v => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;"),
    canDeletePhotoByUploader: () => true
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route("**/*", route => route.abort());
    const oldPhoto = photo("teal");
    const newPhoto = photo("maroon");
    await page.setContent(`<div id="infoPanel" style="width:260px">${currentPhotos([
      { src: oldPhoto, source: "csv" }, { id: 1, src: newPhoto, source: "db" }
    ])}</div>${markup}`);
    await page.addStyleTag({ content: read("style.css") });
    if (fs.existsSync(script)) await page.addScriptTag({ path: script });

    const saved = page.getByRole("button", { name: /查看大图.*调研对象-2/ });
    assert.equal(await saved.count(), 1, "the saved photo itself opens the viewer");
    assert.equal(await saved.locator("a, button").count(), 0);
    await saved.click();
    const dialog = page.getByRole("dialog", { name: "照片预览" });
    const image = dialog.getByRole("img");
    await image.waitFor({ state: "visible" });
    assert.equal(await image.getAttribute("src"), newPhoto);
    const fitted = await image.boundingBox();
    assert.ok(fitted.width > 800 && Math.abs(fitted.x + fitted.width / 2 - 640) < 2);

    const stage = dialog.locator(".photo-viewer-stage");
    await stage.hover();
    await page.mouse.wheel(0, -140);
    await dialog.getByText("125%", { exact: true }).waitFor();
    assert.ok((await image.boundingBox()).width > fitted.width);
    const box = await stage.boundingBox();
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x - 120, center.y - 30, { steps: 5 });
    await page.mouse.up();
    assert.ok(await stage.evaluate(element => element.scrollLeft > 80), "drag reveals the enlarged image edges");
    await dialog.getByRole("button", { name: "重置缩放" }).click();
    assert.equal(await stage.evaluate(element => element.scrollLeft), 0);
    assert.ok(Math.abs((await image.boundingBox()).width - fitted.width) < 2);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await saved.evaluate(element => element === element.ownerDocument.activeElement), true);

    // Upload success replaces the panel contents with the new photo list.
    const uploaded = photo("purple");
    await page.locator("#infoPanel").evaluate((element, content) => { element.innerHTML = content; },
      currentPhotos([{ id: 2, src: uploaded, source: "db" }]));
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole("button", { name: /查看大图/ }).click();
    await image.waitFor({ state: "visible" });
    assert.equal(await image.getAttribute("src"), uploaded);
    assert.ok((await image.boundingBox()).width <= 390);
    await dialog.getByRole("button", { name: "放大" }).click();
    await dialog.getByText("125%", { exact: true }).waitFor();
    await dialog.getByRole("button", { name: "缩小" }).click();
    await dialog.getByText("100%", { exact: true }).waitFor();
    await dialog.getByRole("button", { name: "关闭预览" }).click();
    await dialog.waitFor({ state: "hidden" });
    console.log("PASS: photo preview, wheel and buttons, drag, reset, Escape, focus and rerender on desktop/mobile widths");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
