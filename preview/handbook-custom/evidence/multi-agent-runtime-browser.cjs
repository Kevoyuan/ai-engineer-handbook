const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {AxeBuilder}=require('@axe-core/playwright');
const chapter='08-agent-orchestration';
const index=require('../src/search-index.json');
const indexed=index.find(s=>s.href==='#read/'+chapter+'/section-2');
assert.ok(indexed.textZh.includes('HarnessTax')&&indexed.textEn.includes('HarnessTax'));
assert.ok(indexed.textZh.includes('Modern Multi-Agent Runtime')&&indexed.textEn.includes('Modern Multi-Agent Runtime'));

const route='/#read/'+chapter+'/modern-multi-agent-runtime';
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const width of [320,390,768,1440]) for(const en of [false,true]) for(const dark of [false,true]){
   const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
   const page=await ctx.newPage();
   await page.addInitScript(({en,dark})=>{localStorage.setItem('preview-locale',JSON.stringify(en));localStorage.setItem('preview-theme',JSON.stringify(dark));localStorage.setItem('preview-dark-preset',JSON.stringify('graphite'));},{en,dark});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto((process.env.HANDBOOK_URL||'http://127.0.0.1:4180')+route);
   const lab=page.locator('#multi-agent-runtime-lab');
   await lab.waitFor({state:'visible',timeout:12000});
   await page.evaluate(()=>document.fonts.ready);
   assert.equal(await lab.count(),1);
   assert.ok(await lab.locator('.runtime-topology').isVisible());
   assert.equal(await lab.locator('.runtime-timeline').isVisible(),false,'raw event matrix is secondary');
   assert.equal(await lab.locator('[data-node="main"]').count(),1);
   assert.equal(await lab.locator('[data-node="a"]').count(),1);
   assert.equal(await lab.locator('[data-node="b"]').count(),1);

   const mode=lab.locator('#runtime-mode');
   const next=lab.locator('[data-runtime-next]');
   await mode.selectOption('sync');
   await next.click();
   assert.equal(await lab.getAttribute('data-event'),'call A');
   assert.equal(await lab.locator('[data-flow="a"]').getAttribute('data-direction'),'down');
   assert.equal(await lab.locator('[data-node="main"]').getAttribute('data-state'),'waiting');

   assert.equal(await lab.locator('[data-lane="main"][data-current="true"]').getAttribute('data-state'),'waiting');
   await mode.selectOption('async');
   await next.click();
   assert.equal(await lab.getAttribute('data-event'),'id returned');
   assert.equal(await lab.locator('[data-lane="main"][data-current="true"]').getAttribute('data-state'),'working');
   assert.equal(await lab.locator('[data-lane="a"][data-current="true"]').getAttribute('data-state'),'working');
   assert.equal(await lab.locator('[data-lane="b"][data-current="true"]').getAttribute('data-state'),'working');
   await lab.locator('#runtime-context-disclosure summary').click();
   await lab.locator('#runtime-context').selectOption('a');
   assert.ok((await lab.locator('#runtime-context-panel').innerText()).includes('A'));
   await lab.locator('#runtime-context-disclosure summary').click();
   await next.click();assert.equal(await lab.getAttribute('data-event'),'steer');
   assert.equal(await lab.locator('[data-flow="a"]').getAttribute('data-direction'),'down');
   assert.equal(await lab.locator('[data-flow="b"]').getAttribute('data-direction'),'none');

   while(await next.isEnabled()) await next.click();
   assert.equal(await lab.getAttribute('data-event'),'accept');
   await lab.locator('[data-runtime-reset]').click();assert.equal(await lab.getAttribute('data-event'),'spawn');
   await mode.selectOption('shared');
   assert.ok(await lab.locator('[data-shared-hub]').isVisible());

   await next.click();await next.click();
   assert.equal(await lab.locator('[data-pool-task="A"]').getAttribute('data-owner'),'A');
   assert.ok(await lab.locator('[data-duplicate-rejected="true"]').isVisible());
   await next.click();await next.click();
   assert.equal(await lab.locator('[data-pool-task="B"]').getAttribute('data-state'),'candidate');
   assert.equal(await lab.locator('[data-landed]').getAttribute('data-landed'),'0');
   await next.click();
   assert.equal(await lab.locator('[data-landed]').getAttribute('data-landed'),'2');
   await mode.selectOption('single');
   assert.equal(await lab.locator('[data-node="a"]').count(),0);
   assert.ok(await lab.locator('.runtime-single-path').isVisible());

   assert.equal(await lab.locator('[data-lane="a"][data-current="true"]').getAttribute('data-state'),'absent');
   await mode.selectOption('workflow');
   await next.click();assert.equal(await lab.getAttribute('data-event'),'fixed A');
   await mode.selectOption('async');
   await lab.locator('#runtime-trace-disclosure summary').click();
   assert.ok(await lab.locator('.runtime-timeline').isVisible());
   await lab.locator('#runtime-trace-disclosure summary').click();
   await lab.locator('#runtime-cost-simulator summary').click();
   await lab.locator('#runtime-independence').fill('100');
   await lab.locator('#runtime-workers').fill('4');
   await lab.locator('#runtime-overhead').fill('0');
   await lab.locator('#runtime-rate').selectOption('1');
   assert.equal(await lab.locator('[data-sim-time]').getAttribute('data-sim-time'),'3');
   assert.equal(await lab.locator('[data-sim-cost]').getAttribute('data-sim-cost'),'12');
   await lab.locator('#runtime-independence').fill('0');
   await lab.locator('#runtime-overhead').fill('2');
   assert.equal(await lab.locator('[data-sim-time]').getAttribute('data-sim-time'),'18');
   await lab.locator('#runtime-cost-simulator summary').click();
   const evidence=page.locator('#runtime-harness-tax');
   assert.deepEqual(await evidence.locator('[data-cost-ratio]').evaluateAll(els=>els.map(e=>e.getAttribute('data-cost-ratio'))),['3.0','24.1','10.0','14.2']);
   assert.ok(await evidence.locator('a[href="https://arxiv.org/html/2612.05657v1"]').count());
   assert.deepEqual(await evidence.locator('.runtime-cost-values').allTextContents(),['$0.93 → $2.84','$1.12 → $26.93','$1.60 → $15.90','$8.67 → $123.26']);
   const ratios=await evidence.locator('[data-cost-ratio]').evaluateAll(nodes=>nodes.map(el=>{
    const bar=el.querySelector('.runtime-cost-axis:not(:first-child) i') || el.querySelectorAll('.runtime-cost-axis i')[1];
    return {shown:Number(el.getAttribute('data-cost-ratio')),width:bar.getBoundingClientRect().width,track:bar.parentElement.getBoundingClientRect().width};
   }));
   for(const r of ratios)assert.ok(Math.abs(r.width-r.track*r.shown/25)<1.1,JSON.stringify(r));

   assert.ok(await page.locator('#runtime-shared-evidence a[href="https://claude.dev/blog/safely-scaling-multi-agent-teams-with-fable-5-2/"]').count());
   if(en)assert.ok(!/[\u3400-\u9fff]/u.test(await lab.innerText()+' '+await evidence.innerText()),'untranslated visible text');
   for(const block of [lab,evidence]){
    const g=await block.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth,scroll:el.scrollWidth,client:el.clientWidth}});
    assert.ok(g.left>=-2&&g.right<=g.width+2&&g.scroll<=g.client+3,JSON.stringify(g));
   }
   const a11y=await new AxeBuilder({page}).include('#multi-agent-runtime-lab').include('#runtime-harness-tax').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
   assert.deepEqual(a11y.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   assert.deepEqual(errors,[]);
   if((width===390&&!en&&!dark)||(width===1440&&en&&dark)){
    await mode.selectOption('async');await next.click();await next.click();
    await lab.scrollIntoViewIfNeeded();
    await page.screenshot({path:'/tmp/multi-agent-runtime-'+width+'.png',animations:'disabled'});
   }
   await ctx.close();console.log('PASS Runtime Lab',width,en?'en':'zh',dark?'dark':'light');
  }
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
  const page=await ctx.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.HANDBOOK_URL||'http://127.0.0.1:4180')+'/#read/'+chapter+'/multi-agent-runtime-lab');
  const lab=page.locator('#multi-agent-runtime-lab');await lab.waitFor();
  await lab.getByRole('button',{name:'播放',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#multi-agent-runtime-lab')?.getAttribute('data-event')==='id returned',null,{timeout:5000});
  await lab.getByRole('button',{name:'暂停',exact:true}).click();
  await page.waitForTimeout(1900);assert.equal(await lab.getAttribute('data-event'),'id returned');
  await lab.locator('#runtime-mode').selectOption('shared');await lab.locator('[data-runtime-next]').click();await lab.locator('[data-runtime-next]').click();
  await lab.locator('.runtime-pool').scrollIntoViewIfNeeded();
  await page.screenshot({path:'/tmp/multi-agent-runtime-pool.png',animations:'disabled'});
  await page.locator('#runtime-harness-tax').scrollIntoViewIfNeeded();
  await page.screenshot({path:'/tmp/multi-agent-runtime-evidence.png',animations:'disabled'});
  await lab.locator('#runtime-cost-simulator summary').click();await lab.locator('#runtime-cost-simulator').scrollIntoViewIfNeeded();
  await page.screenshot({path:'/tmp/multi-agent-runtime-cost.png',animations:'disabled'});
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS normal-motion playback/pause and shared-pool, evidence, cost screenshots');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});
