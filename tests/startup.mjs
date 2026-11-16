import{createRequire}from'node:module';import{writeFile,mkdir}from'node:fs/promises';import{fileURLToPath}from'node:url';import assert from'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ASH_VEIL_PLAYWRIGHT_MODULE||'playwright'),{createStaticServer}=require('../runtime/server.cjs');
const root=fileURLToPath(new URL('../',import.meta.url)),server=createStaticServer(root+'game');await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.ASH_VEIL_BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1366,height:768}});page.setDefaultTimeout(90000);
const errors=[],passes=[];page.on('pageerror',e=>errors.push(e.message));let releaseEngine,releaseAssets;
const engineGate=new Promise(r=>releaseEngine=r),assetGate=new Promise(r=>releaseAssets=r);
try{
 await page.route('**/vendor/three.module.js',async route=>{await engineGate;await route.continue();});
 await page.route('**/assets/models/*.glb',async route=>{await assetGate;await route.continue();});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?test=1',{waitUntil:'commit'});
 await page.waitForSelector('#main-menu');assert(await page.locator('#main-menu').isVisible());assert(await page.locator('#mm-btn-play').isDisabled());passes.push('Menu shell is visible before Three.js executes');
 releaseEngine();await page.waitForSelector('.mm-card');assert(await page.locator('#mm-btn-play').isDisabled());assert((await page.locator('#mm-stats-grid').textContent()).includes('580'));await page.locator('.mm-tab').nth(6).click();assert(await page.locator('#client-panel').isVisible());await page.click('.client-back');passes.push('Hero data and profile work while model loading is held');
 releaseAssets();await page.waitForSelector('#mm-btn-play:not([disabled])');assert(await page.locator('#mm-loading').isHidden());assert(await page.locator('#boot-error').isHidden());passes.push('Asset completion enables start and removes the loading status');
 await page.click('#mm-btn-training');await page.click('#lo-fight');await page.waitForFunction(()=>window.ASH_VEIL_TEST);assert.equal(await page.evaluate(()=>ASH_VEIL_API.getState().mode),'training');passes.push('Prepared menu enters the real training match');
 assert.deepEqual(errors,[]);await mkdir(root+'tests/results',{recursive:true});await writeFile(root+'tests/results/startup-report.json',JSON.stringify({passed:passes.length,passes,errors},null,2));console.log('PASS',passes.length,'startup ordering checks');
}catch(e){console.error(e.stack);console.error('BROWSER',errors);process.exitCode=1;}finally{releaseEngine();releaseAssets();await browser.close();await new Promise(r=>server.close(r));}
