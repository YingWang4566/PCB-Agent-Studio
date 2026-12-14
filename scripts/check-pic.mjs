import { createRequire } from "node:module";
import fs from "node:fs";
import assert from "node:assert";
import path from "node:path";
import http from "node:http";
const {chromium}=createRequire(import.meta.url)(process.env.PW || "playwright");
const server=http.createServer((req,res)=>{
  let f=path.resolve("out",decodeURI(req.url.split('?')[0]).replace(/^\/PCB-Agent-Studio\//,""));
  if(f!==path.resolve("out")&&!f.startsWith(path.resolve("out")+path.sep)){res.writeHead(404).end();return}
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f+='/index.html';
  if(!fs.existsSync(f)){res.writeHead(404).end();return}
  res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.txt':'text/plain'})[path.extname(f)]||'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
  const b=await chromium.launch({channel:"chrome",headless:true});
  try {
    const errors=[];
    for(const width of [1440,390]){
      const p=await b.newPage({viewport:{width,height:970}});
      p.setDefaultTimeout(5000);
      p.on("pageerror",e=>errors.push(e.message));
      p.on("response",r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.url())});
      await p.goto("http://127.0.0.1:"+server.address().port+"/PCB-Agent-Studio/pic/");
      const L=s=>p.locator(s);
      await L('.route-map').first().waitFor();await L('.pic-geometry').waitFor();
      await p.screenshot({path:'.codex-bank'+width+'.png'});
      const run=L('.guide-request button'), delivery=L('.guide-steps button').last();
      await run.click();
      await L('.guide-steps [aria-current]').waitFor();
      if(width===1440)await L('.guide-files a').first().waitFor({timeout:22000});
      else await delivery.click();
      const gds=L('.guide-files a').first();
      await gds.waitFor();
      assert((await gds.getAttribute('href')).endsWith('offset-200-20.gds'));
      await L('.guided').screenshot({path:'.codex-delivery'+width+'.png'});
      await L('.guide-request input').first().fill("200");
      await delivery.click();
      await gds.waitFor();
      assert((await gds.getAttribute('href')).endsWith('offset-150-20.gds'));
      await L('.guide-request input').last().fill("0");
      await delivery.click();
      assert.equal(await gds.count(),0);
      assert((await L('.guide-body aside').innerText()).includes('重新运行'));
      await L('.route-lab').screenshot({path:'.codex-route'+width+'.png'});
      console.log(width,await p.evaluate(()=>document.documentElement.scrollWidth),await L('.route-stats').innerText());
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.equal(await L('.route-matrix button').count(),18);
      assert((await L('.route-stats a').nth(1).getAttribute('href')).endsWith('offset-200-20.gds'));
      await L('.route-matrix button').first().click();
      assert((await L('.route-stats h3').innerText()).includes('违规'));
      await L('.route-controls input').last().press('Home');
      assert(await L('.route-controls button').isDisabled());
      await p.getByText('光谱估算',{exact:true}).click();
      assert.equal(await L('.transfer polyline').count(),4);
      assert.equal(decodeURIComponent(await L('.transfer a').getAttribute('href')).split('\n').length,402);
      await L('.transfer').screenshot({path:'.codex-spectrum'+width+'.png'});
      for (let i of [0,1,3,2]){
        await L('.pic-examples button').nth(i).click();
        await L('.pic-geometry').waitFor();
        await L('.pic-process li button').last().click();
        await L('.pic-native-view img').evaluate(im=>im.decode());
      }
      await L('.pic-credits summary').first().click();await L('.repair-triptych').waitFor();
      await L('.pic-brand').click();
      await p.waitForURL('**/PCB-Agent-Studio/');
      await L('a[href="/PCB-Agent-Studio/pic/"]:visible').first().click();
      await L('.route-map').first().waitFor();
    }
    assert.deepEqual(errors,[]);console.log("PASS")
  }catch(e){console.error(e);process.exitCode=1}finally{await b.close();server.close()}
})
