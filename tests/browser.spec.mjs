import { test, expect } from '@playwright/test';
const stub=`export function createClient(){return {rpc:async()=>({data:[],error:null}),auth:{onAuthStateChange(fn){queueMicrotask(()=>fn('INITIAL_SESSION',null));return {}},signInWithPassword:async()=>({error:new Error('Mock sign-in only')})},from(){const q={select(){return q},eq(){return q},order(){return Promise.resolve({data:[{id:'regular',name_ru:'Обычная уборка',name_en:'Regular cleaning',name_ka:'სტანდარტული დასუფთავება',rate:1.5}],error:null})}};return q}}}`;
for(const width of [360,390,768,1440]){
  test('layout and catalog '+width,async({page})=>{
    await page.setViewportSize({width,height:840});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));
    await page.goto('http://127.0.0.1:8080/');
    await expect(page.locator('#service')).toHaveValue('regular');
    await expect(page.locator('#submit')).toBeDisabled();
    await expect(page.locator('#login')).toBeEnabled();
    await page.locator('#area').fill('100');
    await expect(page.locator('#price')).toContainText('150');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    await page.locator('#booking-options summary').click();
    await page.locator('#repeat-days').selectOption('7');
    await expect(page.locator('#repeat-count')).toBeVisible();
    await page.locator('#language').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await expect(page.locator('#service option')).toHaveText('Regular cleaning');
    await page.locator('#language').selectOption('ka');
    await expect(page.locator('html')).toHaveAttribute('lang','ka');
    await expect(page.locator('#service option')).toHaveText('სტანდარტული დასუფთავება');
    expect(errors).toEqual([]);
  });
}

test('local performance budget with mocked backend',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));
  const start=Date.now();
  await page.goto('http://127.0.0.1:8080/');
  await expect(page.locator('#service')).toHaveValue('regular');
  const ready=Date.now()-start;
  const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {domContentLoadedMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),transferBytes:performance.getEntriesByType('resource').reduce((a,r)=>a+r.transferSize,0)+n.transferSize}});
  console.log('NOVA_LOCAL_METRICS '+JSON.stringify({...nav,catalogReadyMs:ready}));
  expect(ready).toBeLessThan(5000);
  expect(nav.transferBytes).toBeLessThan(300000);
});

test('free assistant and additional services',async({page})=>{
  await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));
  await page.goto('http://127.0.0.1:8080/');
  await expect(page.locator('#service')).toHaveValue('regular');
  await page.locator('#assistant-text').fill('обычная уборка');
  await page.locator('#assistant-choose').click();
  await expect(page.locator('#assistant-result')).toContainText('Обычная уборка');
  await page.locator('#area').fill('100');
  await page.locator('#booking-options summary').click();
  await page.locator('#addons input[value=oven]').check();
  await expect(page.locator('#price')).toContainText('170');
  await page.locator('#marketing-source').selectOption('instagram');
  await expect(page.locator('#submit')).toBeDisabled();
  await expect(page.locator('#growth-section')).toBeHidden();
  await expect(page.locator('#mfa-section')).toBeHidden();
});

function signedStub(role,allowed=true){
 const user={id:'00000000-0000-4000-8000-000000000001',app_metadata:{nova_role:role}};
 return `export function createClient(){
 const user=${JSON.stringify(user)},allowed=${allowed};
 globalThis.novaMock={inserts:[],tables:[],rpcs:[]};
 let listener;
 return {auth:{onAuthStateChange(fn){listener=fn;queueMicrotask(()=>fn('INITIAL_SESSION',{user}));return {}},signOut:async()=>{listener('SIGNED_OUT',null);return {error:null}},mfa:{listFactors:async()=>({data:{totp:allowed?[]:[{id:'factor',status:'verified'}]},error:null}),getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1'},error:null})}},
 rpc(name){novaMock.rpcs.push(name);return Promise.resolve({data:name==='nova_access_state'?allowed:name==='nova_loyalty'?{code:'test',purchase_points:0,referral_points:0,claimed:false}:name==='nova_manager_summary'?{unassigned:1}:[],error:null})},
 from(table){novaMock.tables.push(table);let single=false;let data=table==='services'?[{id:'regular',name_ru:'Обычная уборка',name_en:'Regular cleaning',name_ka:'სტანდარტული დასუფთავება',rate:1.5,active:true}]:table==='profiles'?[{full_name:'Test',account_type:'personal'}]:[];
 const q={then(resolve,reject){return Promise.resolve({data:single?data[0]||null:data,count:data.length,error:null}).then(resolve,reject)},maybeSingle(){single=true;return q},insert(rows){novaMock.inserts.push({table,rows});data=[];return q},update(){return q},delete(){return q}};
 for(const method of ['select','eq','neq','gte','gt','lte','lt','order','range','limit','in','is'])q[method]=()=>q;
 return q}
 }};
 `;
}
for(const role of ['customer','cleaner','admin']){
 test('signed in '+role+' workspace and logout',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:signedStub(role)}));
 await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:8080/');
 await expect(page.locator('#account')).toBeVisible();await expect(page.locator('#business-section')).toBeVisible();
 await expect(page.locator('#history')).toBeVisible();
 if(role==='customer'){
 await expect(page.locator('#submit')).toBeEnabled();
 await page.locator('#address').fill('Test address');
 const date=new Date(Date.now()+3*86400000+4*3600000).toISOString().slice(0,16);
 await page.locator('#date').fill(date);
 await page.locator('#booking-options summary').click();
  await page.locator('#addons input[value=oven]').check();
 await page.locator('#marketing-source').selectOption('instagram');
 await page.locator('#photo-consent').check();
 await page.locator('#submit').click();
 await expect(page.locator('#address')).toHaveValue('');
 await expect(page.locator('#addons input[value=oven]')).not.toBeChecked();
 await expect(page.locator('#marketing-source')).toHaveValue('');
 const rows=await page.evaluate(()=>novaMock.inserts.filter(x=>x.table==='orders').flatMap(x=>x.rows));
 expect(rows).toHaveLength(1);expect(rows[0].addons).toEqual(['oven']);expect(rows[0].marketing_source).toBe('instagram');expect(rows[0].photo_consent).toBe(true);await expect(page.locator('#photo-consent')).not.toBeChecked();
 }else await expect(page.locator('#booking-section')).toBeHidden();
 await expect(page.locator('#business-admin'))[role==='admin'?'toBeVisible':'toBeHidden']();
 await expect(page.locator('#business-staff'))[role==='customer'?'toBeHidden':'toBeVisible']();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('#logout').click();
 await expect(page.locator('#auth')).toBeVisible();await expect(page.locator('#business-section')).toBeHidden();await expect(page.locator('#history')).toBeHidden();
 expect(errors).toEqual([]);
 });
}
test('blocked access hides private modules and offers MFA',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:signedStub('admin',false)}));
 await page.goto('http://127.0.0.1:8080/');
 await expect(page.locator('#access-retry')).toBeVisible();
 await expect(page.locator('#mfa-section')).toBeVisible();
 await expect(page.locator('#business-section')).toBeHidden();
 await expect(page.locator('#admin-catalog')).toBeHidden();
 await expect(page.locator('#history')).toBeHidden();
 expect(await page.evaluate(()=>novaMock.tables.filter(t=>t!=='services'))).toEqual([]);
});

test('public verified ratings empty state and SEO',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#public-rating-data')).toHaveText('Пока нет опубликованных оценок');await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://nova-hnjz.netlify.app/');await expect(page.locator('#public-reviews')).toBeVisible()});

test('dispatch and personal offers are private on public site',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#personal-offers')).toBeHidden();await expect(page.locator('#dispatch-section')).toBeHidden()});

test('public tariff list uses live catalog response and separates fixed-price inquiries',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub.replace('rate:1.5','rate:2.5')}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#price-list-data')).toContainText('Обычная уборка');await expect(page.locator('#price-list-data strong')).toContainText('2,50');await page.locator('#area').fill('60');await expect(page.locator('#price')).toContainText('150');await expect(page.locator('#price-list')).toContainText('от 80 ₾');await expect(page.locator('#price-list')).toContainText('от 90 ₾');await expect(page.locator('#service option')).toHaveCount(1)});

test('premium packages, room estimate, mobile navigation and saved theme',async({page})=>{await page.setViewportSize({width:390,height:844});await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#service')).toHaveValue('regular');await page.locator('#area').fill('100');await page.locator('#service-package').selectOption('premium');await expect(page.locator('#price')).toContainText('185');await page.locator('#service-package').selectOption('vip');await expect(page.locator('#price')).toContainText('210');await page.locator('#room-estimator summary').click();await page.locator('#room-apply').click();await expect(page.locator('#area')).toHaveValue('54');await page.locator('#theme-toggle').click();await expect(page.locator('html')).toHaveClass(/nova-dark/);await expect(page.locator('#mobile-nav')).toBeVisible();await expect(page.locator('#marketplace-admin')).toBeHidden();await page.reload();await expect(page.locator('html')).toHaveClass(/nova-dark/)});
test('city price and minimum from same catalog',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub.replace('rate:1.5','rate:2.5,batumi_rate:3,minimum_tbilisi:60,minimum_batumi:75')}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#service')).toHaveValue('regular');await page.locator('#area').fill('10');await expect(page.locator('#price')).toContainText('60');await page.locator('#city').selectOption('Batumi');await expect(page.locator('#price')).toContainText('75');await page.locator('#area').fill('30');await expect(page.locator('#price')).toContainText('90')});

test('business email is publicly visible and clickable',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#contacts a.contact-email')).toHaveAttribute('href','mailto:cleaning.nova@yahoo.com');await expect(page.locator('#contacts a.contact-email')).toHaveText('cleaning.nova@yahoo.com');await expect(page.locator('#contacts')).toBeVisible()});

test('guest inquiry uses catalog quote and SEO guide opens',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/');await expect(page.locator('#service')).toHaveValue('regular');await page.locator('#area').fill('60');await expect(page.locator('#guest-inquiry')).toBeVisible();const url=new URL(await page.locator('#guest-link').getAttribute('href'));expect(url.searchParams.get('text')).toContain('90.00 GEL');await expect(page.locator('#dispatch-batch')).toBeHidden();await page.locator('#service-guides a').first().click();await expect(page.locator('h1')).toContainText('Тбилиси и Батуми');await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://nova-hnjz.netlify.app/regular-cleaning.html')});

test('auth errors visible in form, safe signup response, resend and reset use production callback',async({page})=>{
 const methods="signUp:async(args)=>{globalThis.authArgs=args;return {data:{session:null,user:{identities:[]}},error:null}},resend:async(args)=>{globalThis.authArgs=args;return {error:{code:'email_address_not_authorized'}}},resetPasswordForEmail:async(email,options)=>{globalThis.authArgs={email,options};return {error:null}},signInWithPassword:async()=>({error:{code:'invalid_credentials'}})";
 const authStub=stub.replace("signInWithPassword:async()=>({error:new Error('Mock sign-in only')})",methods);
 await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:authStub}));
 await page.goto('http://127.0.0.1:8080/');
 await expect(page.locator('#signup')).toBeEnabled();await page.locator('#email').fill('test@example.invalid');await page.locator('#password').fill('test-password-123');await page.locator('#signup').click();
 await expect(page.locator('#auth-status')).toContainText('Если аккаунт новый');expect(await page.evaluate(()=>globalThis.authArgs.options.emailRedirectTo)).toBe('https://nova-hnjz.netlify.app/');
 await page.locator('#resend').click();await expect(page.locator('#auth-status')).toContainText('Почтовый сервис');expect(await page.evaluate(()=>globalThis.authArgs.options.emailRedirectTo)).toBe('https://nova-hnjz.netlify.app/');
 await page.locator('#forgot').click();await expect(page.locator('#auth-status')).toContainText('восстановления пароля');expect(await page.evaluate(()=>globalThis.authArgs.options.redirectTo)).toBe('https://nova-hnjz.netlify.app/');
 await page.locator('#password').fill('test-password-123');await page.locator('#login').click();await expect(page.locator('#auth-status')).toContainText('Неверная почта или пароль');
});
test('expired email callback is visible beside auth form',async({page})=>{await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({status:200,contentType:'text/javascript',body:stub}));await page.goto('http://127.0.0.1:8080/#error_code=otp_expired');await expect(page.locator('#auth-status')).toContainText('Ссылка устарела')});
