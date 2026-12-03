import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewStats, CASE_STUDIES } from './platform-overview.js';
test('homepage shows real account count and area, and counts one plan per published village',()=>{
 const rows=overviewStats({registeredUsers:7,villageCount:3,areaSquareMeters:2000000,measuredVillages:3});
 assert.deepEqual(rows.map(r=>r.value),['3','7','3','约3,000亩']);
 assert.equal(overviewStats(null)[1].value,'—');
 assert.equal(overviewStats({registeredUsers:0,villageCount:4,areaSquareMeters:0,measuredVillages:0})[3].value,'待核算');
});
const traditionalVillageMapUrl = 'http://106.52.89.220/village2.html?name=%E6%B8%AF%E5%A4%B4%E6%9D%91';

test('case studies have distinct source pages and labels',()=>{
 assert.equal(CASE_STUDIES.length,5);
 assert.equal(new Set(CASE_STUDIES.map(c=>c.url)).size,5);
 assert.ok(CASE_STUDIES.every(c=>(new URL(c.url).protocol==='https:'||c.url===traditionalVillageMapUrl)&&c.source&&c.title&&c.description));
});

test('includes the Hongtang Village digital platform', () => {
 assert.equal(CASE_STUDIES.find(c => c.title === '红塘村数字平台')?.url, 'https://8.134.255.46/');
});

test('includes the Traditional Village Cloud Map with its Gangtou Village deep link', () => {
 assert.equal(CASE_STUDIES.find(c => c.title === '传统村落云图')?.url, traditionalVillageMapUrl);
});
