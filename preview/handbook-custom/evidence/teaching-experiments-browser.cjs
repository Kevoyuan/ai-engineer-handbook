/* The actual Reader portals, frozen data and original graph are tested together. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const data = require("../src/retrieval-benchmark-data.json");
const base = (process.env.HANDBOOK_URL || "http://127.0.0.1:4180").replace(/\/$/,"");
const out = process.env.EXPERIMENT_VISUAL_DIR || "/tmp/atlas-experiment-review";
fs.mkdirSync(out,{recursive:true});
const isHit = (rank,k) => rank !== null && rank <= k;
async function geometry(lab) {
  const geo = await lab.evaluate(el => {
    const rect=el.getBoundingClientRect();
    const nodes=[...el.querySelectorAll("table,td,.atlas-prefix-stages li,.atlas-benchmark-row,.atlas-benchmark-grid button")];
    const outside=nodes.filter(n=>{
      const r=n.getBoundingClientRect();
      return r.width>0 && (r.left<rect.left-2||r.right>rect.right+2||n.scrollWidth>n.clientWidth+3);
    }).map(n=>n.className||n.tagName);
    const small=[...el.querySelectorAll("button,select,summary")].filter(n=>{
      const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5;
    }).map(n=>n.textContent);
    return {right:rect.right,viewport:innerWidth,scroll:el.scrollWidth,client:el.clientWidth,outside,small};
  });
  assert(geo.right<=geo.viewport+2&&geo.scroll<=geo.client+3,JSON.stringify(geo));
  assert.deepEqual(geo.outside,[],JSON.stringify(geo));assert.deepEqual(geo.small,[],JSON.stringify(geo));
  return geo;
}
(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROME ? {channel:"chrome",headless:true} : {headless:true});
  const evidence=[];
  try {
    for(const width of [320,390,768,1440]) for(const en of [false,true]) for(const preset of ["light","graphite","ink","forest"]){
      const ctx=await browser.newContext({viewport:{width,height:1000},reducedMotion:"reduce"});
      await ctx.addInitScript(({en,preset})=>{
        localStorage.setItem("preview-locale",JSON.stringify(en));
        localStorage.setItem("preview-theme",JSON.stringify(preset!=="light"));
        localStorage.setItem("preview-dark-preset",JSON.stringify(preset==="light"?"graphite":preset));
      },{en,preset});
      const page=await ctx.newPage();const errors=[];page.on("pageerror",err=>errors.push(err.message));
      await page.goto(base+"/#read/10-serving-deployment-ai-platform/concept-demo");
      const kv=page.locator("#concept-demo.atlas-prefix-guide");
      await kv.locator(".atlas-prefix-lanes").waitFor();
      assert.equal(await kv.locator(".atlas-prefix-lanes table").count(),0);
      assert.equal(await kv.locator(".atlas-prefix-lanes [data-prefix-segment]").count(),8);
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator("#concept-demo").count(),1);
      const disclosure=kv.locator(".v2-graph-details");
      assert.equal(await disclosure.getAttribute("open"),null);
      for(let scenario=0;scenario<3;scenario++){
        await kv.locator(".v2-scenario").nth(scenario).click();
        assert.equal(await kv.getAttribute("data-scenario"),String(scenario));
        assert.equal(await kv.locator('[data-prefix-segment][data-state="reusable"]').count(),[6,4,0][scenario]);
        assert.equal(await kv.locator('[data-prefix-segment][data-state="isolated"]').count(),scenario===2?6:0);
        assert.equal(await kv.locator('.atlas-prefix-stages li').count(),4);
        assert.equal(await kv.locator('.atlas-prefix-outcome').getAttribute('data-blocked'),String(scenario===2));
        await geometry(kv);
      }
      if((width===390&&!en&&preset==="light")||(width===1440&&en&&preset==="graphite")){
        if(width===390) await page.setViewportSize({width,height:1800});
        await kv.locator(".v2-scenario").nth(0).click();
        await kv.screenshot({path:path.join(out,`prefix-${width}-${preset}.png`),animations:"disabled"});
        await kv.locator(".v2-scenario").nth(2).click();
        await kv.screenshot({path:path.join(out,`prefix-isolation-${width}-${preset}.png`),animations:"disabled"});
        if(width===390) await page.setViewportSize({width,height:1000});
      }
      await disclosure.locator("summary").click();
      const graph=kv.locator('[data-graph="serving"]');
      await graph.waitFor({state:"visible"});
      for(let i=0;i<3;i++){
        await kv.locator(".v2-scenario").nth(i).click();
        assert.equal(await graph.locator('[data-node="scope"]').getAttribute("data-state"),i===2?"blocked":"active");
        assert.equal(await graph.locator('[data-node="decode"]').getAttribute("data-state"),"active");
        assert.equal(await graph.locator('[data-edge="namespace-isolation"]').getAttribute("data-state"),i===2?"blocked":"idle");
      }
      await disclosure.locator("summary").click();
      const kvaxe=await new AxeBuilder({page}).include("#concept-demo.atlas-prefix-guide").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      assert.equal(kvaxe.violations.length,0,JSON.stringify(kvaxe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));
      await page.goto(base+"/#read/02-enterprise-retrieval/retrieval-without-vectors-title");
      const review=page.locator("#retrieval-benchmark-demo");
      await review.waitFor({state:"visible"});
      await page.locator("#concept-demo.atlas-mental").waitFor({state:"attached"});
      assert.equal(await page.locator("#concept-demo").count(),1,"Existing permission lab must remain distinct");
      assert.equal(await review.count(),1,"Exactly one measured panel");
      assert.equal(await review.locator(".atlas-benchmark-grid button").count(),data.cases.length);
      for(const depth of [1,5]){
        await review.getByRole("button",{name:"Hit@"+depth,exact:true}).click();
        const expectedCounts=Object.entries(data.methods).map(([m,v])=>[m, v.rows.filter(r=>isHit(r.rank,depth)).length+"/"+data.cases.length]);
        for(const [method,expected] of expectedCounts){
          assert.equal(await review.locator(`.atlas-benchmark-row[data-method="${method}"] output`).innerText(),expected);
          await review.locator("select").selectOption(method);
          const flags=await review.locator(".atlas-benchmark-grid button").evaluateAll(nodes=>nodes.map(n=>n.dataset.hit==="true"));
          assert.deepEqual(flags,data.methods[method].rows.map(r=>isHit(r.rank,depth)));
          for(const idx of [0,7,23]){
            await review.locator(".atlas-benchmark-grid button").nth(idx).click();
            assert.equal(await review.getAttribute("data-question"),data.cases[idx].id);
            assert((await review.locator(".atlas-benchmark-detail").innerText()).includes(data.cases[idx].query));
          }
        }
      }
      await review.locator("select").selectOption("bm25");
      await review.locator('[data-question-id="Q01"]').click();
      await review.locator("summary").click();
      assert.equal(await review.locator(".atlas-benchmark-sources ol li a").first().getAttribute("href"),data.methods.bm25.rows[0].retrieved[0]);
      // Source disclosure may not cause overflow; hide before screenshot.
      await geometry(review);
      await review.locator("summary").click();
      const geo=await geometry(review);
      const axe=await new AxeBuilder({page}).include("#retrieval-benchmark-demo").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      assert.equal(axe.violations.length,0,JSON.stringify(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));
      assert.deepEqual(errors,[]);
      if((width===390&&!en&&preset==="light")||(width===1440&&en&&preset==="graphite")){
        if(width===390) await page.setViewportSize({width,height:1800});
        await review.screenshot({path:path.join(out,`retrieval-${width}-${preset}.png`),animations:"disabled"});
        if(width===390) await page.setViewportSize({width,height:1000});
      }
      evidence.push({width,en,preset,kvStates:3,graphStates:3,metricCombinations:6,questions:data.cases.length,axeViolations:0,geo});
      console.log("PASS",width,en?"en":"zh",preset);
      await ctx.close();
    }
  }finally{await browser.close();fs.writeFileSync(path.join(out,"verification.json"),JSON.stringify(evidence,null,2));}
  console.log("PASS teaching experiments:",evidence.length,"viewport/locale/theme configurations; prefix graph and measured rows verified");
})().catch(err=>{console.error(err);process.exitCode=1;});
