const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright-core');
const { ENGINE = 'chromium', CHROMIUM, E, WEB = 'http://localhost:8083' } = process.env;
assert.equal(new URL(WEB).hostname, 'localhost');

(async () => {
  const browser = await (ENGINE === 'webkit' ? webkit : chromium).launch(ENGINE === 'webkit' ? {} : { executablePath: CHROMIUM });
  const p = await browser.newPage({viewport:{width:1440,height:900}});
  const menu = 'https://example.invalid/menu/bo-kenh';
  const photos = 'https://www.google.com/maps/place/Bo+Kenh/data=!10e5';
  const click = name => p.getByRole('button',{name,exact:true}).first().click();
  const shot = name => p.screenshot({path:E+'/'+ENGINE+'-menu-'+name+'.png'});
  const go = async (path,text) => {
    await p.goto(WEB+'/'+path,{waitUntil:'domcontentloaded',timeout:60000});
    await p.getByText(text,{exact:true}).first().waitFor();
  };
  const login = async role => {
    const value = fs.readFileSync(E+'/'+role+'.cookie','utf8').trim();
    await p.context().addCookies([{name:'rmap',value,url:WEB}]);
    await go('manage',role+'@example.invalid');
  };
  p.setDefaultTimeout(10000);
  try {
    if (ENGINE === 'chromium') {
      await login('owner');
      await click('Chi nhánh');
      await click('Sửa');
      await p.getByLabel('Link menu').fill(menu);
      await p.getByLabel('Link ảnh Google Maps').fill(photos);
      await p.getByLabel('Vĩ độ').fill('10.78901');
      await click('Xem trước');
      await p.locator('.preview a').first().waitFor();
      await shot('preview');
      // Drop the acknowledgement after the server has accepted the revision.
      await p.route('**/manage/revisions',async route=>{
        await route.fetch();
        await route.abort();
      },{times:1});
      await click('Gửi duyệt');
      await p.getByText(/Chưa nhận được phản hồi/).waitFor();
      await click('Gửi duyệt');
      await p.getByText('Đã gửi duyệt',{exact:true}).first().waitFor();
      await go('places/bbbbbbb1','Mở Google Maps ↗');
      assert.equal(await p.getByText('Xem menu ↗').count(),0);
      await login('admin');
      await click('Kiểm duyệt');
      const review = p.locator('details').filter({hasText:menu});
      assert.equal(await review.count(),1);
      await review.locator('summary').click();
      await review.getByLabel(/Đã đối chiếu/).check();
      assert.ok(await review.getByText('Duyệt và công khai').isDisabled());
      await review.getByLabel(/Đã kiểm tra lại/).check();
      await click('Duyệt và công khai');
      await p.locator('[role=status]').waitFor();
    }
    for (const [width,height] of [[1440,900],[390,844],[360,800]]) {
      await p.setViewportSize({width,height});
      for (const [id,expectedMenu,expectedPhotos] of [
        ['bbbbbbb1',menu,photos],
        ['bbbbbbb2','https://example.invalid/menu/san-gach','https://maps.app.goo.gl/SanGach']
      ]) {
        await go('places/'+id,'Xem menu ↗');
        for (const [name,url] of [['Xem menu ↗',expectedMenu],['Ảnh Google Maps ↗',expectedPhotos]]) {
          const link = p.getByRole('link',{name});
          assert.equal(await link.getAttribute('href'),url);
          assert.equal(await link.getAttribute('target'),'_blank');
        }
        assert.ok(await p.locator('.rm').evaluate(el=>el.scrollWidth<=el.clientWidth));
        await p.getByText('Xem menu ↗').scrollIntoViewIfNeeded();
        await shot(id+'-'+width);
      }
      console.log(ENGINE,width,'branch links OK');
    }
    await go('places/bbbbbbb3','Mở Google Maps ↗');
    assert.equal(await p.getByText('Ảnh Google Maps ↗').count(),0);
  } catch (error) {
    await shot('failed');
    throw error;
  } finally { await browser.close(); }
})();
