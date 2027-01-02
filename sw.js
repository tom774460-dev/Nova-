const CACHE='nova-v12-0-1';
const urls=['./','./index.html','./app.js','./booking.mjs','./management.mjs','./i18n.mjs','./features.mjs','./premium.mjs','./launch.mjs','./market.mjs','./growth.mjs','./business.mjs','./dispatch.mjs','./marketplace.mjs','./commercial.mjs','./auth-help.mjs','./premium.css','./manifest.json','./icon.svg'].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(urls))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith('nova-')&&name!==CACHE).map(name=>caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!urls.includes(req.url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(req);
      if(response.ok&&response.type==='basic'){await cache.put(req,response.clone()).catch(()=>{});return response}
      if(response.status<500)return response;
      return (await cache.match(req))||response;
    }catch{
      return (await cache.match(req))||new Response('Offline',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
    }
  })());
});
