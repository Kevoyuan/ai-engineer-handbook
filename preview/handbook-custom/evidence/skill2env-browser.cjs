/* Source-pinned bilingual content plus rendered geometry and scoped a11y. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {AxeBuilder}=require('@axe-core/playwright');
const content=require('../public/content/09-reliability-evaluation-observability.json');
const index=require('../src/search-index.json');
const chapter='09-reliability-evaluation-observability';
const owner=content.sections.find(s=>s.en==='Evaluation Data Flywheel');
assert.equal(owner.id,'section-6');
const indexed=index.find(s=>s.href===`#read/${chapter}/${owner.id}`);
assert.ok(indexed.textZh.includes('Skill2Env')&&indexed.textEn.includes('Skill2Env'));
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const width of [320,390,768,1440]) for(const en of [false,true]) for(const dark of [false,true]){
   const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
   const page=await ctx.newPage();
   await page.addInitScript(({en,dark})=>{localStorage.setItem('preview-locale',JSON.stringify(en));localStorage.setItem('preview-theme',JSON.stringify(dark));localStorage.setItem('preview-dark-preset',JSON.stringify('graphite'));},{en,dark});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto((process.env.HANDBOOK_URL||'http://127.0.0.1:4180')+`/#read/${chapter}/${owner.id}`);
   const block=page.locator('#skill-to-environment');
   await block.waitFor({state:'visible'});await page.evaluate(()=>document.fonts.ready);
   assert.equal(await block.count(),1);
   assert.equal(await block.locator('.atlas-eval-pipeline > div').count(),4);
   assert.deepEqual(await block.locator('tbody td').allTextContents(),['49.4%','33.4%','54.1%','37.7%','50.1%','34.7%','58.4%','40.5%']);
   const copy=await block.innerText();
   for(const v of ['7,971','7,496','54.5%','73.0%','0.2','2,400'])assert.ok(copy.includes(v),v);
   if(en)assert.ok(!/[\u3400-\u9fff]/u.test(copy),'English contains untranslated text');
   assert.equal(await block.locator('a[href="https://arxiv.org/html/2612.31936v1"]').count(),1);
   const geo=await block.evaluate(el=>{const r=el.getBoundingClientRect();return {width:innerWidth,left:r.left,right:r.right,client:el.clientWidth,scroll:el.scrollWidth,cards:[...el.querySelectorAll('.bfs-card')].map(c=>{const b=c.getBoundingClientRect();return {left:b.left,right:b.right,client:c.clientWidth,scroll:c.scrollWidth}})}});
   assert.ok(geo.left>=-2&&geo.right<=geo.width+2&&geo.scroll<=geo.client+3,JSON.stringify(geo));
   for(const c of geo.cards)assert.ok(c.left>=geo.left-2&&c.right<=geo.right+2&&c.scroll<=c.client+3,JSON.stringify(c));
   const a11y=await new AxeBuilder({page}).include('#skill-to-environment').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   assert.deepEqual(a11y.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   assert.deepEqual(errors,[]);
   if((width===390&&!en&&!dark)||(width===1440&&en&&dark)){
    await block.locator('h3').evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.waitForTimeout(200);
    await page.screenshot({path:`/tmp/skill2env-${width}.png`,animations:'disabled'});
   }
   await ctx.close();console.log(`PASS Skill2Env ${width} ${en?'en':'zh'} ${dark?'dark':'light'}`);
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
