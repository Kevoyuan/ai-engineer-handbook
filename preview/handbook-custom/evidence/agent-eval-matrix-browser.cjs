/* The seven-dimension reference is an authored synthesis, not measured benchmark scores. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {AxeBuilder}=require('@axe-core/playwright');
const slug='09-reliability-evaluation-observability', section='section-4';
const c=require('../public/content/09-reliability-evaluation-observability.json');
const index=require('../src/search-index.json');
assert.equal(c.sections.find(s=>s.id===section).en,'Judge Routing: Rule / LLM / Human Is Routing, Not Replacement');
const entry=index.find(s=>s.href===`#read/${slug}/${section}`);
assert.ok(entry.textZh.includes('七维 Agent 评测中台')&&entry.textEn.includes('Seven-Dimension Agent Evaluation Platform'));
assert.equal(c.sections.find(s=>s.en==='Evaluation Data Flywheel').id,'section-6');
const base=process.env.HANDBOOK_URL||'http://127.0.0.1:4180';
const dir=process.env.EVAL_MATRIX_VISUAL_DIR||'/tmp/atlas-eval-matrix-review';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try {
  for(const width of [320,390,768,1440]) for(const en of [false,true]) for(const dark of [false,true]){
   const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
   const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(({en,dark})=>{localStorage.setItem('preview-locale',JSON.stringify(en));localStorage.setItem('preview-theme',JSON.stringify(dark));localStorage.setItem('preview-dark-preset',JSON.stringify('graphite'));},{en,dark});
   await page.goto(`${base}/#read/${slug}/${section}`);
   const block=page.locator('#agent-eval-seven-dimensions');
   await block.waitFor({state:'visible'});await page.evaluate(()=>document.fonts.ready);
   assert.equal(await block.count(),1);
   assert.equal(await block.locator('thead th').count(),4);
   assert.equal(await block.locator('tbody tr').count(),7);
   assert.equal(await block.locator('tbody th[scope="row"]').count(),7);
   assert.equal(await block.locator('tbody td').count(),21);
   const labels=await block.locator('tbody tr').first().locator('td').evaluateAll(cells=>cells.map(c=>c.getAttribute('data-label')));
   assert.deepEqual(labels,en?['Metrics','Scoring method','Failure attribution']:['指标','如何判分','失败归因']);
   assert.equal(await block.locator('a[href^="https://"]').count(),6);
   const copy=await block.innerText();
   for(const v of ['Recall@K','Hit@K','1/3','Precision@K','TTFT','TraceDance'])assert.ok(copy.includes(v),v);
   assert.ok(copy.includes(en?'One-minute answer':'一分钟回答'));
   if(en)assert.ok(!/[\u3400-\u9fff]/u.test(copy),'Untranslated Han text in English matrix');
   const geo=await block.evaluate(el=>{const r=el.getBoundingClientRect();const wrapper=el.querySelector('.tw');return {left:r.left,right:r.right,width:innerWidth,client:el.clientWidth,scroll:el.scrollWidth,tableClient:wrapper.clientWidth,tableScroll:wrapper.scrollWidth,focus:wrapper.tabIndex,overflow:getComputedStyle(wrapper).overflowX}});
   assert.ok(geo.left>=-2&&geo.right<=geo.width+2&&geo.scroll<=geo.client+3,JSON.stringify(geo));
   if(geo.tableScroll>geo.tableClient+2){assert.equal(geo.focus,0);assert.ok(['auto','scroll'].includes(geo.overflow),JSON.stringify(geo));}
   await page.mouse.move(width-22,500);await page.mouse.wheel(0,20);
   await block.evaluate(el=>el.scrollIntoView({block:'start'}));
   await page.waitForFunction(()=>{const e=document.querySelector('#agent-eval-seven-dimensions h3');const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
   if(width===390&&!en&&!dark||width===1440&&en&&dark)await page.screenshot({path:path.join(dir,`eval-matrix-${width}-${en?'en':'zh'}-${dark?'dark':'light'}.png`),animations:'disabled'});
   const audit=await new AxeBuilder({page}).include('#agent-eval-seven-dimensions').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   assert.deepEqual(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   assert.deepEqual(errors,[]);
   console.log(`PASS Agent Eval Matrix ${width} ${en?'en':'zh'} ${dark?'dark':'light'}`);
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
