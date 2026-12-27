/* Mobile information density: measure actual rendered home and graph bands.
 * Keep node text geometry, arrows, content and controls; don't count hidden
 * labels or font reduction as a density improvement. */
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=(process.env.HANDBOOK_URL || "http://127.0.0.1:4180").replace(/\/$/,"");
const chapters=require("../src/chapters.json");
// Default scenarios. Bounds allow some room for floating point rounding but
// reject the previous padded phone canvases (818, 1120, 760, 930).
const models=[
  ["01-model-api-context-foundations","context",700,818,655],
  ["07-memory-context-engineering","memory",1030,1120,560],
  ["08-agent-orchestration","agent-loop",650,760,650],
  ["12-fde-customer-delivery","fde",820,930,650],
];
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const cfg of [{width:320,en:false,dark:false},{width:390,en:false,dark:false},{width:390,en:true,dark:true},{width:430,en:true,dark:false},{width:1440,en:true,dark:true}]){
      const ctx=await browser.newContext({viewport:{width:cfg.width,height:844},reducedMotion:"reduce",isMobile:cfg.width<768,hasTouch:cfg.width<768});
      await ctx.addInitScript(({en,dark})=>{localStorage.setItem("preview-locale",JSON.stringify(en));localStorage.setItem("preview-theme",JSON.stringify(dark));},cfg);
      const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
      await page.goto(base+"/#home/all");
      await page.locator(".atlas-spine").waitFor();
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator(".atlas-node").count(),chapters.length);
      const home=await page.locator(".atlas-shell").evaluate(e=>({
        padding:parseFloat(getComputedStyle(e).paddingTop),
        y:e.querySelector(".atlas-layout").getBoundingClientRect().top,
        controls:[...e.querySelectorAll(".atlas-node-actions > :is(a,button)")].map(n=>n.getBoundingClientRect().height)
      }));
      assert.ok(home.controls.every(h=>h>=43.5),"Chapter actions retain 44px targets");
      if(cfg.width<768){
        assert.ok(home.padding<=20,"Mobile home top padding should be compact");
        if(cfg.width===390&&!cfg.en)assert.ok(home.y<510,"Knowledge spine should start earlier in the first screen");
      }
      for(const [slug,id,cap,compactHeight,wideHeight] of models){
        await page.goto(base+"/#read/"+slug);
        const graph=page.locator('[data-graph="'+id+'"]').first();
        await graph.waitFor();
        await page.evaluate(()=>document.fonts.ready);
        const geometry=await graph.evaluate(e=>{
          const stage=e.querySelector(".atlas-graph-stage"),r=stage.getBoundingClientRect();
          const nodes=[...stage.querySelectorAll(".atlas-graph-node")].map(n=>{const b=n.getBoundingClientRect();return {top:b.top-r.top,bottom:b.bottom-r.top,left:b.left-r.left,right:b.right-r.left,w:b.width,h:b.height};});
          return {height:r.height,width:r.width,layout:e.dataset.layout,nodes,edgeCount:stage.querySelectorAll("[data-edge]").length,scroll:e.scrollWidth,client:e.clientWidth};
        });
        assert.ok(geometry.nodes.length>=5&&geometry.edgeCount>=4,"Graph and edges must remain present");
        assert.ok(geometry.nodes.every(n=>n.top>=-1&&n.bottom<=geometry.height+1&&n.left>=-1&&n.right<=geometry.width+1&&n.h>=60),"Node box geometry or height regressed: "+JSON.stringify({id,geometry}));
        assert.ok(geometry.scroll<=geometry.client+2,"Graph overflows");
        if(cfg.width<768)assert.ok(geometry.height<=cap,"Unoccupied phone space regressed: "+id+" "+geometry.height);
        else if(geometry.width>=480)assert.ok(Math.abs(geometry.height-(geometry.layout==="wide"?wideHeight:compactHeight))<2,"Desktop authored coordinate system changed: "+id);
      }
      await page.goto(base+"/#read/01-model-api-context-foundations");
      await page.locator(".canonical-content .ch > .sub").first().waitFor();
      const prose=await page.locator(".canonical-content .ch > .sub").first().evaluate(h=>{
        const s=getComputedStyle(h),p=h.nextElementSibling,body=getComputedStyle(p);return{headingTop:parseFloat(s.marginTop),font:parseFloat(body.fontSize),ratio:parseFloat(body.lineHeight)/parseFloat(body.fontSize)};
      });
      if(cfg.width<768){assert.ok(prose.headingTop<=24);assert.ok(prose.font>=15.5&&prose.ratio>=1.65&&prose.ratio<=1.75,"Readable prose must not be squeezed");}
      assert.deepEqual(errors,[]);
      console.log("PASS mobile reading density",cfg.width,cfg.en?"EN":"ZH",cfg.dark?"dark":"light");
      await ctx.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
