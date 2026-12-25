const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
const p=await browser.newPage();
p.on('pageerror',e=>console.error(e));
await p.goto(pathToFileURL(path.resolve('index.html')).href, {waitUntil:'domcontentloaded'});
await p.evaluate(()=>document.fonts.ready);
for(let width of (process.argv.length>2?process.argv.slice(2).map(Number):[1440,390])){
 await p.setViewportSize({width,height:width>650?945:844});
 await p.waitForTimeout(240);
 await p.screenshot({path:__dirname+'/'+width+'.png'});
}
}finally{await browser.close()}
})()
