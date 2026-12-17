const chromium=require('@sparticuz/chromium').default||require('@sparticuz/chromium');const puppeteer=require('puppeteer-core');
async function launch(){const ep=await chromium.executablePath();
 const args=chromium.args.filter(a=>!/disable-gpu|use-gl|use-angle|single-process|in-process-gpu/.test(a)).concat(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--window-size=1600,900','--autoplay-policy=no-user-gesture-required']);
 return puppeteer.launch({executablePath:ep,headless:true,args,defaultViewport:{width:1600,height:900},protocolTimeout:900000});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
module.exports={launch,sleep};
