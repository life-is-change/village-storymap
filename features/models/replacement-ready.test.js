const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function event(){const handlers=new Set();return {addEventListener(fn){handlers.add(fn);return ()=>handlers.delete(fn);},fire(value){for(const fn of [...handlers])fn(value);},size(){return handlers.size;}};}
function ready(){const s=fs.readFileSync('app-3d.js','utf8'),start=s.indexOf('  function waitForReplacementModelReady('),end=s.indexOf('  async function addOrUpdateReplacementModel(',start);assert.ok(start>=0,'main renderer needs a GPU-ready gate');return vm.runInNewContext(s.slice(start,end)+';waitForReplacementModelReady',{Promise,Error,setTimeout,clearTimeout});}
test('parsed GLB stays pending until Cesium GPU ready event, then removes listeners',async()=>{const wait=ready(),p={ready:false,readyEvent:event(),errorEvent:event()};let settled=false,renders=0;const promise=wait(p,()=>renders++).then(()=>settled=true);await Promise.resolve();assert.equal(settled,false);assert.equal(renders,1);p.readyEvent.fire();await promise;assert.equal(settled,true);assert.equal(p.readyEvent.size(),0);assert.equal(p.errorEvent.size(),0);});
test('GPU error and bounded timeout reject readiness and clean event handlers',async()=>{const wait=ready(),p={ready:false,readyEvent:event(),errorEvent:event()};const promise=wait(p,()=>{});p.errorEvent.fire(Error('GPU failed'));await assert.rejects(promise,/GPU failed/);assert.equal(p.readyEvent.size(),0);await assert.rejects(wait(p,()=>{},5),/MODEL_READY_TIMEOUT/);assert.equal(p.errorEvent.size(),0);});

test('selecting loaded replacement models shows one blue outline and clearing selection removes it', () => {
 const source=fs.readFileSync('app-3d.js','utf8');
 const from=source.indexOf('  function setEntityDefaultStyle(');
 const to=source.indexOf('  function getEntityCenterCartographic(',from);
 const a={__sourceCode:'A',polygon:{}},b={__sourceCode:'B',polygon:{}},white={__sourceCode:'W',polygon:{}};
 const first={silhouetteSize:0},second={silhouetteSize:0};
 const ctx={activeEntity:null,viewer:null,window:{},showReplacementBase:false,normalizeCode:x=>x,
  BASE_COLOR:'white',OUTLINE_COLOR:'gray',ACTIVE_COLOR:'paleBlue',ACTIVE_OUTLINE_COLOR:'blue',updateReplacementResidency(){},
  entityMap:new Map([['A',a],['B',b],['W',white]]),
  replacementModelMap:new Map([['A',{primitive:first}],['B',{primitive:second}]])};
 const {setActiveEntity,clearActiveEntity}=vm.runInNewContext(source.slice(from,to)+';({setActiveEntity,clearActiveEntity})',ctx);
 setActiveEntity(a);
 assert.equal(first.silhouetteColor,'blue');
 assert.ok(first.silhouetteSize>=2);
 assert.equal(a.polygon.fill,false,'textured facade remains visible');
 setActiveEntity(b);
 assert.equal(first.silhouetteSize,0);
 assert.equal(second.silhouetteColor,'blue');
 assert.ok(second.silhouetteSize>=2);
 setActiveEntity(white);
 assert.equal(second.silhouetteSize,0);
 assert.equal(white.polygon.outlineColor,'blue');
 setActiveEntity(a);
 clearActiveEntity();
 assert.equal(first.silhouetteSize,0);
 assert.equal(ctx.window.__active3DEntityCode,null);
});

function renderer(previous,gltf,activeEntity=null){
 const s=fs.readFileSync('app-3d.js','utf8'),start=s.indexOf('  function waitForReplacementModelReady('),end=s.indexOf('  function getReplacementModelIdentity(',start);
 const outline=s.slice(s.indexOf('  function setReplacementOutline('),s.indexOf('  function refreshAllEntityVisualStates('));
 const primitive={ready:false,readyEvent:event(),errorEvent:event(),isDestroyed:()=>false},removed=[],map=new Map(previous?[['52',previous]]:[]);let refreshes=0;
 const viewer={scene:{requestRender(){},primitives:{add(){},remove(p){removed.push(p);}}},entities:{add:()=>({}),remove(){}}};
 const ctx={Promise,Error,Symbol,Date,Number,Math,setTimeout,clearTimeout,console:{log(){},error(){}},viewer,replacementModelMap:map,replacementRequestTokenMap:new Map(),normalizeCode:x=>x,
 getModelEntityPosition:()=>({}),toFiniteNumber:(v,f)=>Number.isFinite(Number(v))?Number(v):f,normalizeStretch:()=>1,toBooleanFlag:(_v,f)=>f,getDesiredModelBaseHeight:()=>0,getEntityAutoHeading:()=>0,
 applyLocalOffsetToMatrix:m=>m,applyLocalScaleToMatrix:m=>m,resolveExpectedModelHeightMeters:()=>9,MODEL_SCALE_BASE:.1,showReplacementAnchor:false,activeEntity,ACTIVE_OUTLINE_COLOR:'blue',
 Cesium:{Model:{fromGltfAsync:async options=>{if(gltf)options.gltfCallback(gltf);return primitive;}},Math:{toRadians:x=>x},HeadingPitchRoll:class{},Transforms:{headingPitchRollToFixedFrame:()=>({})},Color:{RED:0,WHITE:0,YELLOW:0},Matrix4:{getTranslation:()=>({})},Cartesian3:class{}},
 getAutoFitScaleXY:()=>({x:1,y:1}),setEntityReplacementVisual(){refreshes++;},refreshAllEntityVisualStates(){throw Error('unrelated buildings should not be updated');},removeReplacementModel(){throw Error('must not remove displayed model before ready');}};
 const load=vm.runInNewContext(outline+s.slice(start,end)+';addOrUpdateReplacementModel',ctx);
 return {load,primitive,removed,map,refreshes:()=>refreshes};
}
test('actual renderer retains old primitive for thirty frames and commits only after GPU ready',async()=>{
 const entity={__sourceCode:'52'};
 const old={primitive:{isDestroyed:()=>false},pointEntity:{}},h=renderer(old,null,entity);const task=h.load(entity,{modelUrl:'low',modelNormalized:true});
 for(let i=0;i<30;i++){await Promise.resolve();assert.equal(h.map.get('52'),old);assert.equal(h.removed.length,0);assert.equal(h.refreshes(),0);}
 h.primitive.ready=true;h.primitive.readyEvent.fire();assert.equal(await task,true);assert.equal(h.map.get('52').primitive,h.primitive);assert.deepEqual(h.removed,[old.primitive]);
 assert.equal(h.primitive.silhouetteColor,'blue');assert.ok(h.primitive.silhouetteSize>=2);
});
test('initial replacement does not hide the white model while GPU resources are pending',async()=>{
 const h=renderer();const task=h.load({__sourceCode:'52'},{modelUrl:'high',modelNormalized:true});
 await new Promise(setImmediate);assert.equal(h.map.size,0);assert.equal(h.refreshes(),0);
 h.primitive.ready=true;h.primitive.readyEvent.fire();assert.equal(await task,true);
 assert.equal(h.map.get('52').primitive,h.primitive);assert.equal(h.refreshes(),1);
});
test('both Huaji model variants use cool gray roof materials with a visible shade color',async()=>{
 for(const modelUrl of ['detail.glb','low.glb']){
  const roof={name:'Light concrete flat roof deck',pbrMetallicRoughness:{baseColorFactor:[.53,.51,.48,1],metallicFactor:0}};
  const trim={name:'Flat roof parapet coping',pbrMetallicRoughness:{baseColorFactor:[.83,.8,.73,1],metallicFactor:0}};
  const facade={name:'Photographic facade 1',pbrMetallicRoughness:{baseColorTexture:{index:0}},emissiveFactor:[.23,.23,.23]};
  const before=structuredClone(facade);
  const h=renderer(null,{materials:[facade,roof,trim]});
  h.primitive.ready=true;
  assert.equal(await h.load({__sourceCode:'52'},{modelAssetName:'Huaji-v3-25-B-N-test',modelUrl,modelNormalized:true}),true);
  const [r,g,b]=roof.pbrMetallicRoughness.baseColorFactor;
  assert.ok(r<g&&g<b&&b-r<.12);
  assert.ok(roof.emissiveFactor.every(c=>c>=.22&&c<=.45));
  assert.ok(trim.emissiveFactor[0]>roof.emissiveFactor[0]);
  assert.deepEqual(facade,before);
 }
});
test('other replacement models retain their own roof materials',async()=>{
 const roof={name:'Light concrete flat roof deck',pbrMetallicRoughness:{baseColorFactor:[.53,.51,.48,1],metallicFactor:0}};
 const before=structuredClone(roof);
 const h=renderer(null,{materials:[roof]});
 h.primitive.ready=true;
 assert.equal(await h.load({__sourceCode:'52'},{modelAssetName:'Personal project',modelUrl:'custom.glb',modelNormalized:true}),true);
 assert.deepEqual(roof,before);
});
test('actual renderer preserves old model on GPU failure and discards a superseded ready model',async()=>{
 const old={primitive:{isDestroyed:()=>false}},h=renderer(old);const task=h.load({__sourceCode:'52'},{modelUrl:'low',modelNormalized:true});await new Promise(setImmediate);
 h.primitive.errorEvent.fire(Error('GPU failed'));assert.equal(await task,false);assert.equal(h.map.get('52'),old);assert.ok(!h.removed.includes(old.primitive));
 const stale=renderer(old);let current=true;const next=stale.load({__sourceCode:'52'},{modelUrl:'low',modelNormalized:true},{isCurrent:()=>current});await new Promise(setImmediate);current=false;stale.primitive.readyEvent.fire();assert.equal(await next,false);assert.equal(stale.map.get('52'),old);
});
