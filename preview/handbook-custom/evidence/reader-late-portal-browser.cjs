/* Deterministically reproduce late portal insertion above deep links, including
 * the CH10 figure crop that moved ~1013px when the new lab mounted. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.HANDBOOK_URL || "http://127.0.0.1:4180").replace(/\/$/, "");
const prefixModule = /\/(?:src\/visualization-guides\.tsx|preview-assets\/visualization-guides-[^/]+\.js)(?:\?|$)/;
const benchmarkModule = /\/(?:src\/retrieval-benchmark\.tsx|preview-assets\/retrieval-benchmark-[^/]+\.js)(?:\?|$)/;
const runtimeModule = /\/(?:src\/multi-agent-runtime\.tsx|preview-assets\/multi-agent-runtime-[^/]+\.js)(?:\?|$)/;
const runtimeChapter = "08-agent-orchestration";
const prefixChapter = "10-serving-deployment-ai-platform";
const benchmarkChapter = "02-enterprise-retrieval";

function position(id) {
  const target = document.getElementById(id);
  const mobile = matchMedia("(max-width: 767px)").matches;
  const pane = document.querySelector(mobile ? ".workspace.reader-workspace" : ".chapter-body");
  if (!target || !pane) return null;
  const box = target.getBoundingClientRect();
  const top = pane.getBoundingClientRect().top;
  const ideal = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight,
    pane.scrollTop + box.top - top - (mobile ? 60 : 64)));
  return { y: box.top, bottom: box.bottom, scrollTop: pane.scrollTop, ideal, error: Math.abs(ideal - pane.scrollTop) };
}
async function waitAligned(page,id) {
  await page.waitForFunction(id => {
    const target = document.getElementById(id);
    const mobile = matchMedia("(max-width: 767px)").matches;
    const pane = document.querySelector(mobile ? ".workspace.reader-workspace" : ".chapter-body");
    if (!target || !pane) return false;
    const ideal = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight,
      pane.scrollTop + target.getBoundingClientRect().top - pane.getBoundingClientRect().top - (mobile ? 60 : 64)));
    return Math.abs(ideal - pane.scrollTop) <= 2;
  },id,{timeout:15000});
}
const frames = page => page.evaluate(() => new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function withHeldModule(browser, width, module, test) {
  const ctx=await browser.newContext({viewport:{width,height:880},reducedMotion:"reduce"});
  const page=await ctx.newPage();
  let release, intercepted;
  const gate=new Promise(r=>release=r);
  const interceptedRequest=new Promise(r=>intercepted=r);
  const started=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error("Expected lazy module request was not intercepted")),15000);
    interceptedRequest.then(()=>{clearTimeout(timer);resolve();});
  });
  await page.route(module, async route => {intercepted();await gate;await route.continue();});
  const errors=[];
  page.on("pageerror", e=>errors.push(e.message));
  try {
    await test(page, started, release);
    assert.deepEqual(errors, [], "No page errors");
  } finally {release();await ctx.close();}
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    for(const width of [390,1440]){
      // Canonical direct link starts at the right position even while CH10
      // interactive imports are intentionally paused.
      await withHeldModule(browser,width,prefixModule,async(page,started,release)=>{
        const id="fig-10-r1";
        await page.goto(base+"/#read/"+prefixChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();
        await waitAligned(page,id);
        assert.equal(await page.locator(".atlas-prefix-guide").count(),0,"Import must still be held");
        const before=await page.evaluate(position,id);
        release();
        await page.locator(".atlas-prefix-guide").waitFor();
        await waitAligned(page,id);
        const after=await page.evaluate(position,id);
        assert(after.y<880&&after.bottom>48,"Canonical figure remains visible");
        assert.equal(await page.locator(".atlas-prefix-lanes.stack-table").count(),0,"Aligned request lanes must not be transformed by prose table rules");
        console.log("canonical anchor",width,JSON.stringify({before,after}));
      });
      // A lazy direct lab link must still work when the element is absent.
      await withHeldModule(browser,width,prefixModule,async(page,started,release)=>{
        await page.goto(base+"/#read/"+prefixChapter+"/concept-demo",{waitUntil:"domcontentloaded"});
        await started();assert.equal(await page.locator("#concept-demo").count(),0);release();
        await page.locator(".atlas-prefix-guide").waitFor();await waitAligned(page,"concept-demo");
        console.log("lazy lab anchor",width);
      });
      // CH02 has two independent portals. Hold only the new benchmark; the
      // original authorization lab can settle before it changes the layout.
      await withHeldModule(browser,width,benchmarkModule,async(page,started,release)=>{
        const id="primary-source-review-02-title";
        await page.goto(base+"/#read/"+benchmarkChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();
        await page.locator("#concept-demo.atlas-mental").waitFor();
        await waitAligned(page,id);
        assert.equal(await page.locator("#retrieval-benchmark-demo").count(),0);
        release();await page.locator("#retrieval-benchmark-demo").waitFor();
        await waitAligned(page,id);
        console.log("secondary portal anchor",width);
      });
      // The secondary experiment also has a public anchor; it must resolve
      // when the panel does not yet exist at initial navigation.
      await withHeldModule(browser,width,benchmarkModule,async(page,started,release)=>{
        const id="retrieval-benchmark-demo";
        await page.goto(base+"/#read/"+benchmarkChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();assert.equal(await page.locator("#"+id).count(),0);
        release();await page.locator("#"+id).waitFor();await waitAligned(page,id);
        console.log("secondary lab anchor",width);
      });
      await withHeldModule(browser,width,runtimeModule,async(page,started,release)=>{
        const id="runtime-harness-tax";
        await page.goto(base+"/#read/"+runtimeChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();await waitAligned(page,id);
        assert.equal(await page.locator("#multi-agent-runtime-lab").count(),0);
        release();await page.locator("#multi-agent-runtime-lab").waitFor();await waitAligned(page,id);
        console.log("runtime downstream anchor",width);
      });
      await withHeldModule(browser,width,runtimeModule,async(page,started,release)=>{
        const id="multi-agent-runtime-lab";
        await page.goto(base+"/#read/"+runtimeChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();assert.equal(await page.locator("#"+id).count(),0);
        release();await page.locator("#"+id).waitFor();await waitAligned(page,id);
        console.log("runtime lazy anchor",width);
      });
      // Focus can arrive via assistive technology or programmatic keyboard routing,
      // without a pointerdown/keydown first. The late secondary lab must not steal it.
      await withHeldModule(browser,width,runtimeModule,async(page,started,release)=>{
        await page.goto(base+"/#read/"+runtimeChapter+"/concept-demo",{waitUntil:"domcontentloaded"});
        await started();await page.locator("#agent-budget-lab").waitFor();await waitAligned(page,"concept-demo");
        const attempts=page.locator("#agent-attempt-limit");
        await attempts.focus();
        assert.equal(await attempts.evaluate(el=>document.activeElement===el),true);
        release();await page.locator("#multi-agent-runtime-lab").waitFor();await frames(page);
        assert.equal(await attempts.evaluate(el=>document.activeElement===el),true,"Late portal must not steal control focus");
        await page.keyboard.press("Home");
        assert.equal(await attempts.inputValue(),"1","Home must reach the focused slider");
        assert.equal((await page.locator("#agent-budget-lab .parameter-lab-output strong").first().innerText()).trim(),"1 / 1");
        console.log("late runtime control focus preserved",width);
      });
      // Explicit wheel input relinquishes the first jump. A late portal must
      // not pull the reader back to the original hash after manual navigation.
      await withHeldModule(browser,width,prefixModule,async(page,started,release)=>{
        const id="fig-10-r1";
        await page.goto(base+"/#read/"+prefixChapter+"/"+id,{waitUntil:"domcontentloaded"});
        await started();await waitAligned(page,id);
        await page.mouse.move(width-80,400);await page.mouse.wheel(0,480);
        await page.waitForFunction(()=>document.querySelector("#fig-10-r1").getBoundingClientRect().top< -100);
        const scrolled=await page.evaluate(position,id);
        release();await page.locator(".atlas-prefix-guide").waitFor();await frames(page);
        const after=await page.evaluate(position,id);
        assert(Math.abs(after.y-scrolled.y)<=2,
          "Late mount must preserve manually scrolled content, not the obsolete hash: "+JSON.stringify({scrolled,after}));
        console.log("manual scroll preserved",width,JSON.stringify({scrolled,after}));
      });
    }
  }finally{await browser.close();}
  console.log("PASS delayed portal navigation, 16 mobile/desktop cases");
})().catch(err=>{console.error(err);process.exitCode=1;});
