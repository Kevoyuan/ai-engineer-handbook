/* Source-backed static teaching figure: stable section anchor, bilingual text, mobile geometry. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const content = require('../public/content/09-reliability-evaluation-observability.json');
const index = require('../src/search-index.json');
const chapter = '09-reliability-evaluation-observability';
const owner = content.sections.find(s => s.en === 'Evaluation Data Flywheel');
assert.equal(owner.id, 'section-6', 'Existing flywheel section anchor changed');
const indexed = index.find(s => s.href === `#read/${chapter}/${owner.id}`);
assert.ok(indexed.textZh.includes('TraceDance') && indexed.textEn.includes('TraceDance'));
const base = process.env.HANDBOOK_URL || 'http://127.0.0.1:4180';
const dir = process.env.TRACEDANCE_VISUAL_DIR || '/tmp/atlas-tracedance-review';
fs.mkdirSync(dir,{recursive:true});
(async()=> {
  const browser=await chromium.launch({headless:true});
  try {
    for (const width of [320,390,768,1440]) for (const en of [false,true]) for (const dark of [false,true]) {
      const ctx = await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
      const page = await ctx.newPage();
      await page.addInitScript(({en,dark})=>{localStorage.setItem('preview-locale',JSON.stringify(en));localStorage.setItem('preview-theme',JSON.stringify(dark));localStorage.setItem('preview-dark-preset',JSON.stringify('graphite'));},{en,dark});
      const errors=[];page.on('pageerror', e=>errors.push(e.message));
      await page.goto(`${base}/#read/${chapter}/${owner.id}`);
      const block=page.locator('#trace-to-benchmark');await block.waitFor({state:'visible'});await page.evaluate(()=>document.fonts.ready);
      assert.equal(await block.count(),1);
      assert.equal(await block.locator('.bfs-flow-container .bfs-card').count(),4);
      assert.deepEqual(await block.locator('tbody td').allTextContents(),['67.9%','33.5%','28.9%','8.1%']);
      const measuredRates=await block.locator('.atlas-eval-rate').evaluateAll(rows=>rows.map(row=>{
        const track=row.querySelector('.atlas-eval-rate-track');
        const fill=track.firstElementChild;
        return {fraction:fill.getBoundingClientRect().width/track.clientWidth, expected:parseFloat(row.innerText)/100, hidden:track.getAttribute('aria-hidden')};
      }));
      assert.equal(measuredRates.length,4);
      for(const row of measuredRates){assert.equal(row.hidden,'true');assert.ok(Math.abs(row.fraction-row.expected)<.01,JSON.stringify(row));}
      const connectorCount=await block.locator('.atlas-eval-pipeline > div').evaluateAll(nodes=>nodes.filter(n=>getComputedStyle(n,'::after').content==='""').length);
      assert.equal(connectorCount,3);

      const copy=await block.innerText();
      for(const value of ['252,557','4,125','4,065','26.7%','26.8%','95.3%','0.40','552'])assert.ok(copy.includes(value),value);
      assert.ok(copy.includes(en?'Trace-to-benchmark':'从生产 Trace 到决策点评测'));
      if(en)assert.ok(!/[\u3400-\u9fff]/u.test(copy),'English text contains untranslated Han characters');
      assert.equal(await block.locator('a[href="https://arxiv.org/html/2609.33295v1"]').count(),1);
      const geo=await block.evaluate(el=>{const r=el.getBoundingClientRect();return {width:innerWidth,left:r.left,right:r.right,client:el.clientWidth,scroll:el.scrollWidth,cards:[...el.querySelectorAll('.bfs-card')].map(c=>{const x=c.getBoundingClientRect();return {left:x.left,right:x.right,client:c.clientWidth,scroll:c.scrollWidth}})}});
      assert.ok(geo.left>=-2 && geo.right<=geo.width+2 && geo.scroll<=geo.client+3,JSON.stringify(geo));
      for(const c of geo.cards)assert.ok(c.left>=geo.left-2&&c.right<=geo.right+2&&c.scroll<=c.client+3,JSON.stringify(geo));
      const audit=await new AxeBuilder({page}).include('#trace-to-benchmark').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      assert.deepEqual(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
      assert.deepEqual(errors,[]);
      // Release the deep-link anchor via real user scrolling, then navigate within the reader.
      // A tall block screenshot can be blank when the internal scroll container clips it.
      await page.mouse.move(width-22,500); await page.mouse.wheel(0,20);
      await block.evaluate(el=>el.scrollIntoView({block:'start'}));
      await page.waitForFunction(()=>{const el=document.querySelector('#trace-to-benchmark h3');const r=el.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
      if((width===390&&!en&&!dark)||(width===1440&&en&&dark)){
        const name=`tracedance-${width}-${en?'en':'zh'}-${dark?'dark':'light'}`;
        await page.screenshot({path:path.join(dir,`${name}.png`),animations:'disabled'});
        await block.locator('table').evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:path.join(dir,`${name}-results.png`),animations:'disabled'});
      }
      await ctx.close();console.log(`PASS TraceDance ${width} ${en?'en':'zh'} ${dark?'dark':'light'}`);
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
