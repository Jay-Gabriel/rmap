const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright-core');
const { ENGINE = 'chromium', CHROMIUM, E, WEB = 'http://localhost:8083' } = process.env;
assert.equal(new URL(WEB).hostname, 'localhost');

(async () => {
  const browser = await (ENGINE === 'webkit' ? webkit : chromium).launch(ENGINE === 'webkit' ? {} : { executablePath: CHROMIUM });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const routes = [];
  const click = text => page.getByText(text, {exact: true}).first().click();
  const see = text => page.getByText(text).first().waitFor();
  const shot = name => page.screenshot({path:E+'/'+ENGINE+'-'+name+'.png'});
  try {
    await page.addInitScript(() => {
      window.calls = [];
      Object.defineProperty(navigator, 'geolocation', {value:{
        getCurrentPosition(ok, fail, options) { window.calls.push({ok, fail, options}); }
      }});
    });
    await page.route('https://router.project-osrm.org/**', async route => {
      const points = new URL(route.request().url()).pathname.split('/').pop().split(';').map(p=>p.split(',').map(Number));
      routes.push(points[0]);
      await route.fulfill({json:{routes:[{distance:500,duration:120,geometry:{coordinates:points}}]}});
    });
    const respond = (accuracy, offset=1) => page.evaluate(([accuracy,offset]) => {
      const call = window.calls.at(-offset);
      if (accuracy < 0) call.fail({code:-accuracy});
      else call.ok({coords:{longitude:106.699,latitude:10.788,accuracy}});
    }, [accuracy,offset]);
    for (const [width,height] of [[1440,900],[390,844],[360,800]]) {
      await page.setViewportSize({width,height});
      await page.goto(WEB+'/?place=bbbbbbb1',{waitUntil:'domcontentloaded',timeout:60000});
      await page.locator('.maplibregl-canvas').waitFor();
      await click('Chỉ đường');
      assert.deepEqual(await page.evaluate(()=>window.calls[0].options),{enableHighAccuracy:true,maximumAge:0,timeout:15000});
      const before = routes.length;
      await respond(850);
      await see('Sai số khoảng 850 m');
      await page.waitForTimeout(450); // Wait for the camera animation.
      await shot('warning-'+width);
      assert.equal(routes.length,before);
      await click('Dùng vị trí này');
      await see('500 m');
      assert.equal(routes.length,before+1);
      await click('Chỉ đường');
      await click('Định vị lại');
      await respond(20);
      await respond(850,2);
      await see('Sai số khoảng 20 m');
      assert.equal(routes.length,before+2);
      await click('Định vị lại');
      await respond(-3);
      await see('Đã hết thời gian');
      await click('Định vị lại');
      await respond(-1);
      await see('Bạn chưa cấp quyền');
      await click('Chọn trên bản đồ');
      await see('Chạm bản đồ');
      await page.locator('.maplibregl-canvas').click({position:{x:130,y:350}});
      await see('Điểm xuất phát đã chọn');
      await see('500 m');
      await page.waitForTimeout(800);
      await shot('manual-'+width);
      const manual = routes.at(-1);
      assert.notDeepEqual(manual,[106.699,10.788]);
      if (width < 500) {
        await click('Danh sách');
        await page.locator('.rmap-place-row').first().click();
        await page.locator('.rmap-user-dot').waitFor();
      }
      await click('Chỉ đường');
      await see('500 m');
      assert.equal(routes.length,before+4);
      assert.deepEqual(routes.at(-1),manual);
      await click('Định vị lại');
      await page.getByLabel('Đóng chỉ đường').click();
      await respond(20);
      await page.getByLabel('Vị trí của tôi').click();
      await respond(100);
      await see('Sai số khoảng 100 m');
      assert.equal(routes.length,before+4);
      // A click on branch details starts directions once. A copied URL cannot request GPS.
      await page.goto(WEB+'/places/bbbbbbb1',{waitUntil:'domcontentloaded'});
      await click('Chỉ đường');
      await page.waitForFunction(()=>window.calls.length===1);
      await respond(850);
      await see('Sai số khoảng 850 m');
      await page.reload({waitUntil:'domcontentloaded'});
      await page.locator('.maplibregl-canvas').waitFor();
      await see('Chỉ đường');
      assert.equal(await page.evaluate(()=>window.calls.length),0);
      console.log(ENGINE,width,'location OK');
    }
  } catch (error) {
    await shot('location-failed');
    throw error;
  } finally { await browser.close(); }
})();
