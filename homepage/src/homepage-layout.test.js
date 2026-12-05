import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("./index.css", import.meta.url), "utf8");

test("homepage removes the teaching-purpose module and navigation entry", () => {
  assert.doesNotMatch(source, /id=["']teaching-purpose["']/);
  assert.doesNotMatch(source, /scrollToSection\(["']teaching-purpose["']\)/);
  assert.doesNotMatch(source, />\s*教学目的\s*</);
});

test("homepage navigation and module cards share the same three destinations in order", () => {
  const modules = source.split("const homeModules = [")[1]?.split("] as const")[0];
  assert.match(modules, /name: '理论学习'[\s\S]*name: '开始实践'[\s\S]*name: '案例开发'/);
  assert.equal((source.match(/homeModules\.map/g) || []).length, 2);
  assert.doesNotMatch(source, /scrollToSection|id=["']platform-guide["']/);
});

test("desktop homepage navigation is centered between equal outer tracks", () => {
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/);
});

test("the homepage excludes the old stats and secondary sections", () => {
  const landing = source.split('className="home-landing-main"')[1]?.split('</main>')[0];
  assert.match(landing, /homeModules\.map/);
  assert.doesNotMatch(source, /overviewStats|showBackTop|了解更多|<footer/);
  assert.match(css, /\.home-site\s*\{[^}]*min-height:\s*100svh/);
});

test("practice buttons use the existing platform entry bridge", () => {
  assert.match(source, /name: '开始实践',[^\n]*action: '进入互动平台'/);
  assert.equal((source.match(/onClick=\{requestEnterPlatform\}/g) || []).length, 2);
  assert.match(source, /type: 'village-home-enter',[\s\S]*villageId: selectedVillageId/);
  assert.doesNotMatch(source, /<VillageMapSection/);
});

test("theory and cases render on their own pages", () => {
  assert.match(source, /page === 'theory'[\s\S]*id="theory-title"[\s\S]*theoryPhases\.map/);
  assert.match(source, /page === 'cases'[\s\S]*id="cases-title"[\s\S]*CASE_STUDIES\.map/);
  assert.match(source, /addEventListener\('hashchange'/);
});
