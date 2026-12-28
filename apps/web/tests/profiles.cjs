const {chromium,webkit}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {E,CHROMIUM,ENGINE='chromium',WEB='http://localhost:8083'}=process.env;
assert.equal(new URL(WEB).hostname,'localhost');
(async()=>{
  const b=await (ENGINE==='webkit'?webkit:chromium).launch(ENGINE==='webkit'?{}:{executablePath:CHROMIUM});
  const p=await b.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(9500);
  p.setDefaultNavigationTimeout(60000); // Metro builds the first bundle on demand.
  const text=t=>p.getByText(t,{exact:true}).first();
  const click=t=>p.getByRole('button',{name:t,exact:true}).first().click();
  const shot=async name=>{
    await p.waitForTimeout(250);
    await p.screenshot({path:E+'/'+ENGINE+'-'+name+'.png'});
    console.log(name,p.url());
  };
  const go=async(path,t)=>{
    await p.goto(WEB+'/'+path,{waitUntil:'domcontentloaded'});
    await text(t).waitFor();
  };
  const login=async role=>{
    await p.context().addCookies([{name:'rmap',value:fs.readFileSync(E+'/'+role+'.cookie','utf8').trim(),url:WEB}]);
    await go('manage',role+'@example.invalid');
  };
  try{
    if(process.argv.includes('public')){
      for(const [width,height] of [[1440,900],[1366,768],[768,1024],[390,844],[360,800]]){
        await p.setViewportSize({width,height});
        await go('reviewers/may-di-choi','4 quán đã review');
        await shot('reviewer-'+width);
        assert.equal(await p.getByText('Cà phê thư thả & làm việc',{exact:true}).count(),1);
        assert.ok(await p.locator('.rm').evaluate(el=>el.scrollWidth<=el.clientWidth));
        await p.getByRole('button',{name:/^Học và làm việc/}).click();
        assert.equal(await p.locator('.card').count(),2);
        await click('Học và làm việc ×');
        assert.equal(await p.locator('.card').count(),4);
        await click('5 video');await p.locator('.clip').first().waitFor();
        assert.equal(await p.locator('.clip').count(),5);
        await click('4 quán đã review');assert.equal(await p.locator('.card').count(),4);
        await click('2 bộ sưu tập');assert.equal(await p.locator('.card').count(),2);
        await go('places/bbbbbbb1?reviewer=an-ghe-qua','2 video · 2 người đăng');
        assert.equal(await p.locator('#reviews .clip').count(),2);
        assert.equal(await p.locator('.branch .hero').count(),0);
        assert.equal(await p.locator('.address').count(),1);
        const header=await p.locator('header>div').boundingBox();
        assert.equal(header.x,0);
        assert.equal(header.width,await p.locator('.rm').evaluate(el=>el.clientWidth));
        if(width>=860)assert.equal((await p.locator('header .links button').first().boundingBox()).x,156);
        await shot('place-'+width);
        assert.ok((await p.locator('.clip').first().innerText()).includes('An Ghé Qua'));
        assert.ok(await p.locator('.rm').evaluate(el=>el.scrollWidth<=el.clientWidth));
        await p.getByLabel('Lưu',{exact:true}).click();
        await go('places/bbbbbbb1','2 video · 2 người đăng');
        assert.equal(await p.getByLabel('Lưu',{exact:true}).innerText(),'Đã lưu');
        await p.getByLabel('Lưu',{exact:true}).click();
        await p.getByLabel('Lưu',{exact:true}).click();
      }
      await p.setViewportSize({width:1440,height:900});
      await go('reviewers/may-di-choi','4 quán đã review');
      await text('Cà phê thư thả & làm việc').click();
      await text('3 chi nhánh').waitFor();
      await p.locator('.rmap-place-row').first().click();
      await text('Xem chi tiết ›').waitFor();
      await p.waitForTimeout(3500);
      await shot('map-filtered');
      await text('Xem chi tiết ›').click();
      await text('2 video · 2 người đăng').waitFor();
      assert.ok(p.url().includes('reviewer=may-di-choi'));
      await p.getByRole('button',{name:'Quay lại bản đồ',exact:true}).click();
      await text('3 chi nhánh').waitFor();
      assert.equal(await p.locator('.rmap-place-row').count(),3);
      await go('manage','Đăng nhập bằng Google');
      await shot('guest');
      await p.context().route('**/v1/catalog',route=>route.abort());
      await go('places/bbbbbbb1','Thử lại');
      await shot('offline');
    }else{
      await p.setViewportSize({width:1366,height:768});
      const bio='Quán nhỏ cuối tuần ở Quận 1 · '+Date.now().toString().slice(-4);
      await login('may');await click('Hồ sơ');await click('Sửa');
      await p.getByLabel('Giới thiệu').fill('Quán nhỏ cuối tuần');
      await p.getByLabel('Tôi có quyền',{exact:false}).first().check();
      await p.locator('input[type=file]').first().setInputFiles('apps/web/assets/chibi/cat-jump.png');
      await text('Gỡ ảnh').waitFor();await shot('edit-photo');
      await click('Xem trước');await shot('preview');await click('Gửi duyệt');
      await text('Đã gửi duyệt').waitFor();await shot('pending');
      await go('reviewers/may-di-choi','4 quán đã review');
      assert.equal(await text('Quán nhỏ cuối tuần').count(),0);
      await login('admin');await click('Kiểm duyệt');await p.locator('summary').filter({hasText:'Chờ duyệt'}).first().click();
      await p.locator('textarea').first().fill('Vui lòng ghi rõ khu vực');await shot('reject');
      await p.locator('details[open]').getByRole('button',{name:'Từ chối',exact:true}).click();await p.locator('[role=status]').waitFor();
      await login('may');await click('Yêu cầu duyệt');await shot('rejected');
      await click('Sửa và gửi lại');await p.getByLabel('Giới thiệu').fill(bio);
      await click('Gửi duyệt');await text('Đã gửi duyệt').waitFor();
      await login('admin');await click('Kiểm duyệt');await p.locator('summary').filter({hasText:'Chờ duyệt'}).first().click();
      await p.getByRole('checkbox').first().check();await shot('approve');await click('Duyệt và công khai');
      await p.locator('[role=status]').waitFor();
      await go('reviewers/may-di-choi',bio);await shot('published');
      assert.ok(await p.locator('.avatar img').evaluate(i=>i.naturalWidth>0));
      await login('may');await click('Bộ sưu tập');
      assert.equal(await p.locator('.dash nav').evaluate(el=>el.offsetWidth),240);
      assert.equal(await p.locator('.collection-tile').count(),2);
      await shot('collections');await click('Thêm bộ sưu tập');
      await p.getByLabel('Tên bộ sưu tập').fill('Góc đọc sách');await p.getByLabel('Hiên Nắng · Bờ Kênh').check();
      await shot('create');await click('Lưu nháp');await text('Đã lưu nháp').waitFor();
      await click('Video review');await click('Thêm video review');await shot('video');
      await click('Hủy');await click('Bộ sưu tập');await click('Yêu cầu gỡ');await shot('remove');
      await click('Xác nhận gửi yêu cầu gỡ');await text('Đã gửi duyệt').waitFor();
      await login('admin');await click('Kiểm duyệt');await p.locator('summary').filter({hasText:'Chờ duyệt'}).first().click();
      await p.locator('textarea').first().fill('Giữ bộ hiện có');await p.locator('details[open]').getByRole('button',{name:'Từ chối',exact:true}).click();await p.locator('[role=status]').waitFor();
      await login('owner');await p.setViewportSize({width:390,height:844});
      await p.locator('.compact').selectOption('place');
      assert.ok(await p.locator('.dash main').evaluate(el=>el.clientWidth===innerWidth && el.scrollWidth<=innerWidth));
      await click('Sửa');await shot('owner-mobile');
      await p.getByLabel('Tên chi nhánh').fill('Bờ Kênh mới');await click('Lưu nháp');await text('Đã lưu nháp').waitFor();
      await shot('owner-draft');
    }
    assert.deepEqual(errors,[]);console.log('PASS');
  }catch(e){
    console.log(errors,(await p.locator('body').innerText()).slice(0,600));await shot('failure');throw e;
  }finally{await b.close()}
})();
