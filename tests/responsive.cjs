const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});let base=process.env.TEST_URL||'http://127.0.0.1:8765';
try{for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]){let ctx=await browser.newContext({viewport:{width,height},hasTouch:width<900,reducedMotion:'reduce'});let p=await ctx.newPage();let errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());for(const path of ['/','/games/','/tools/','/tools/qr/','/tools/image/','/tools/colour/','/tools/json/','/offline.html','/activity/','/terminal/','/games/lab/?game=sum','/games/lab/?game=mine','/games/lab/?game=memory','/games/lab/?game=typing','/games/lab/?game=orbit','/games/snake/','/games/reaction/','/games/aim/','/games/dino/','/games/flight/','/password/','/memories-rescue/']){let r=await p.goto(base+path);assert.ok(r.ok(),path);await p.waitForTimeout(80);let overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);assert.equal(overflow,false,width+' '+path+' overflow');assert.deepEqual(errors,[],width+' '+path);assert.equal(await p.locator('header.shell').count(),0,path+' old top bar');const menu=p.locator('#menuBtn');assert.ok(await menu.isVisible(),path+' menu button');if(path==='/games/aim/'||path==='/memories-rescue/'){let control=p.locator(path==='/games/aim/'?'.header-right .best':'#themeBtn');const [a,b]=await Promise.all([menu.boundingBox(),control.boundingBox()]);assert.ok(a&&b&& (a.x>=b.x+b.width-1||b.x>=a.x+a.width-1||a.y>=b.y+b.height-1||b.y>=a.y+a.height-1),path+' header control must not overlap menu')}await menu.click();await p.waitForFunction(()=>document.querySelector('.qb-drawer').classList.contains('open'));assert.deepEqual(await p.locator('.qb-nav-link .label').allTextContents(),['home','projects','games','tools','activity','about','socials'],path+' navigation');assert.equal(await p.locator('a[href="/arcade/"]').count(),0,path+' profile link');await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'false',path+' closes');console.log(width,path,'ok')}
await p.goto(base+'/tools/');assert.equal(await p.locator('.tile').first().evaluate(el=>getComputedStyle(el).animationName),'none');await p.getByRole('link',{name:'json formatter',exact:false}).click();await p.fill('#jsonInput','{"x":1}');await p.click('#jsonFormat');assert.match(await p.inputValue('#jsonOutput'),/"x": 1/);await p.goto(base+'/tools/#qr');await p.waitForURL('**/tools/qr/');await p.fill('#qrText','hello');await p.click('#qrGenerate');assert.equal(await p.locator('#qrDownload').isEnabled(),true);await p.goto(base+'/tools/colour/');await p.fill('#hexInput','#ff0000');await p.locator('#hexInput').press('Tab');assert.match(await p.locator('#colourValues').textContent(),/rgb\(255, 0, 0\)/);await p.goto(base+'/tools/image/');await p.locator('#imageFile').setInputFiles({name:'pixel.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP8z4AATAxEcQAz0QEHOoQ+uAAAAABJRU5ErkJggg==','base64')});await p.selectOption('#imgFormat','image/png');await p.click('#imgRun');await p.locator('#imgDownload').waitFor({state:'visible'});await p.goto(base+'/games/lab/?game=sum');await p.getByRole('button',{name:'finish round'}).click();assert.match(await p.locator('#gameStatus').textContent(),/saved locally/);await p.goto(base+'/games/lab/?game=mine');await p.locator('.cell').first().click();assert.doesNotMatch(await p.locator('#gameStatus').textContent(),/mine hit/);await p.goto(base+'/terminal/');await p.fill('#command','whoami');await p.locator('#commandForm button').click();assert.match(await p.locator('#log').textContent(),/aman \/ qbaman/);await ctx.close()}
for(const [width,height] of [[390,844],[1440,900]]) {
  const touch = width < 900;
  const ctx = await browser.newContext({viewport:{width,height},hasTouch:touch,reducedMotion:'no-preference'});
  const p = await ctx.newPage();
  await p.goto(base+'/tools/');
  const tile = p.getByRole('link',{name:'json formatter',exact:false});
  assert.equal(await tile.evaluate(el=>getComputedStyle(el).animationName),'drift');
  await tile.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
  const bounds = await tile.boundingBox();
  assert.ok(bounds, 'animated tool card is visible');
  const x = bounds.x+bounds.width/2, y = bounds.y+bounds.height/2;
  if(touch) await p.touchscreen.tap(x,y);
  else {
    await p.mouse.move(x,y);
    assert.equal(await tile.evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
    await p.mouse.click(x,y);
  }
  await p.waitForURL('**/tools/json/');
  console.log(width,'animated tool card navigation ok');
  await ctx.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
