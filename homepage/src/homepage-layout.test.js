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

test("homepage top navigation keeps all four destinations in order", () => {
  const guide = source.indexOf("scrollToSection('platform-guide')");
  const theory = source.indexOf("scrollToSection('theory-learning')");
  const cases = source.indexOf("scrollToSection('case-studies')");
  const practice = source.indexOf("scrollToSection('practice')");
  assert.ok(guide >= 0 && theory > guide && cases > theory && practice > cases);
});

test("desktop homepage navigation is centered between equal outer tracks", () => {
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/);
});

test("the hero retains only the main platform entry action", () => {
  assert.match(source, />\s*进入互动平台/);
  assert.doesNotMatch(source, /了解更多/);
});

test("practice provides the authenticated entry without homepage village previews", () => {
  const practice = source.split('id="practice"')[1]?.split("</section>")[0];
  assert.match(practice, /onClick=\{requestEnterPlatform\}/);
  assert.doesNotMatch(practice, /VillageMapSection|village-status|current-issues|CASE_STUDIES/);
  assert.doesNotMatch(source, /<VillageMapSection/);
});
