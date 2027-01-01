import { test, expect } from '@playwright/test';
const stub=`export function createClient(){return {auth:{onAuthStateChange(fn){queueMicrotask(()=>fn('INITIAL_SESSION',null));return {}},signInWithPassword:async()=>({error:new Error('Mock sign-in only')})},from(){const q={select(){return q},eq(){return q},order(){return Promise.resolve({data:[{id:'regular',name_ru:'Обычная уборка',name_en:'Regular cleaning',name_ka:'სტანდარტული დასუფთავება',rate:1.5}],error:null})}};return q}}}`;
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
    await page.locator('#repeat-days').selectOption('7');
    await expect(page.locator('#repeat-count')).toBeVisible();
    await page.locator('#language').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await expect(page.locator('#service option')).toHaveText('Regular cleaning');
    expect(errors).toEqual([]);
  });
}
