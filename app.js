import {estimate,bookingPayload} from './booking.mjs';
const $=id=>document.getElementById(id);
let db,user=null,services=[],catalogReady=false,authReady=false,authBusy=false,bookingBusy=false,ordersVersion=0;
const msg=t=>{$('message').textContent=t};
const fail=e=>msg(e?.message||String(e));
const fields=()=>Object.fromEntries(['service','city','area','address','date','notes','payment'].map(id=>[id,$(id).value]));
const money=n=>new Intl.NumberFormat('ru-GE',{style:'currency',currency:'GEL'}).format(n);
function controls(){
  $('login').disabled=$('signup').disabled=!authReady||authBusy;
  $('logout').disabled=authBusy||bookingBusy;
  $('submit').disabled=!authReady||!user||!catalogReady||!services.length||bookingBusy||authBusy||!navigator.onLine;
}
function quote(){
  const s=services.find(s=>s.id===$('service').value);
  const n=s?estimate(s.rate,$('area').value):null;
  $('price').textContent=n===null?'':money(n);
}
async function catalog(){
  catalogReady=false;controls();
  try{
    const {data,error}=await db.from('services').select('id,name_ru,rate').eq('active',true).order('name_ru');
    if(error)throw error;
    const selected=$('service').value;
    services=data||[];
    $('service').replaceChildren(...(services.length?services.map(s=>new Option(s.name_ru,s.id)):[new Option('Нет доступных услуг','')]));
    if(services.some(s=>s.id===selected))$('service').value=selected;
    catalogReady=true;
    $('catalog-status').textContent=services.length?'':'Пока нет доступных услуг.';
  }catch(e){
    services=[];$('service').replaceChildren(new Option('Каталог недоступен',''));
    $('catalog-status').textContent='Не удалось загрузить услуги. Попробуйте обновить каталог.';
  }finally{quote();controls()}
}
async function orders(){
  const id=user?.id,version=++ordersVersion;
  if(!id)return;
  $('refresh').disabled=true;
  $('orders').textContent='Загрузка…';
  try{
    const {data,error}=await db.from('orders').select('city,address,scheduled_at,status,final_price').order('created_at',{ascending:false});
    if(version!==ordersVersion||user?.id!==id)return;
    if(error)throw error;
    $('orders').replaceChildren(...(data||[]).map(o=>{
      const a=document.createElement('article');
      const status=({pending:'Ожидает подтверждения',confirmed:'Подтверждён',assigned:'Назначен',in_progress:'В работе',completed:'Завершён',cancelled:'Отменён'})[o.status]||o.status;
      a.textContent=[o.city,o.address,new Date(o.scheduled_at).toLocaleString('ru-GE',{timeZone:'Asia/Tbilisi'}),status,o.final_price==null?'Цена уточняется':money(Number(o.final_price))].join(' · ');
      return a;
    }));
    if(!data?.length)$('orders').textContent='Нет заказов';
  }catch(e){
    if(version===ordersVersion&&user?.id===id)$('orders').textContent='Не удалось загрузить заказы. Нажмите «Обновить».';
  }finally{if(version===ordersVersion)$('refresh').disabled=false}
}
function session(next){
  const changed=user?.id!==next?.id||user?.app_metadata?.nova_role!==next?.app_metadata?.nova_role;
  user=next||null;authReady=true;
  $('auth').hidden=!!user;$('account').hidden=!user;$('history').hidden=!user;
  if(changed){
    ++ordersVersion;$('orders').replaceChildren();
    $('address').value='';$('notes').value='';
  }
  if(user){
    $('role').textContent=({admin:'Администрация',cleaner:'Кабинет клинера'})[user.app_metadata?.nova_role]||'Кабинет клиента';
    if(changed)void orders();
  }
  $('password').value='';controls();
}
async function authAction(kind){
  if(!db||authBusy)return;
  if(kind!=='logout'&&(!$('email').reportValidity()||!$('password').reportValidity()))return;
  const email=$('email').value.trim(),password=$('password').value;
  authBusy=true;controls();
  try{
    if(kind==='logout'){
      const {error}=await db.auth.signOut();if(error)throw error;
      session(null);msg('Вы вышли из аккаунта');
    }else if(kind==='signup'){
      if(password.length<8)throw Error('Минимум 8 символов');
      const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
      if(error)throw error;
      session(data.session?.user||null);
      msg(data.session?'Регистрация выполнена':'Проверьте почту для подтверждения регистрации');
    }else{
      const {data,error}=await db.auth.signInWithPassword({email,password});
      if(error)throw error;
      session(data.user);msg('Вход выполнен');
    }
  }catch(e){fail(e)}finally{authBusy=false;controls()}
}
$('area').oninput=quote;$('service').onchange=quote;
$('login').onclick=()=>void authAction('login');
$('signup').onclick=()=>void authAction('signup');
$('logout').onclick=()=>void authAction('logout');
$('refresh').onclick=()=>void orders();
$('reload-catalog').onclick=()=>{if(db)void catalog()};
$('booking').onsubmit=async e=>{
  e.preventDefault();if(bookingBusy)return;
  if(!user||!catalogReady||!navigator.onLine){msg('Для заказа войдите в аккаунт и подключитесь к интернету');return}
  let payload;
  try{payload=bookingPayload(fields(),services)}catch(e){fail(e);return}
  bookingBusy=true;controls();
  const customer=user.id;
  try{
    const {error}=await db.from('orders').insert({...payload,customer_id:customer});
    if(error)throw error;
    if(user?.id===customer){$('address').value='';$('date').value='';$('notes').value='';msg('Заявка сохранена');await orders()}
  }catch(e){fail(e)}finally{bookingBusy=false;controls()}
};
window.addEventListener('offline',()=>{msg('Нет интернета. Отправка заявок недоступна.');controls()});
window.addEventListener('online',()=>{controls();if(db){msg('Соединение восстановлено');void catalog();if(user)void orders()}else location.reload()});
async function init(){
  controls();
  try{
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    db=createClient('https://fparxeukjuhrgzzzvyrs.supabase.co','sb_publishable_ZQvfb71i0n80sEwEwJ7ikw_jZQTl-Vw');
    db.auth.onAuthStateChange((event,current)=>{setTimeout(()=>{
      if(event==='TOKEN_REFRESHED'&&user?.id===current?.user?.id&&user?.app_metadata?.nova_role===current?.user?.app_metadata?.nova_role)return;
      session(current?.user);
      if(event==='INITIAL_SESSION')msg(navigator.onLine?'':'Нет интернета. Для отправки заявки подключитесь к сети.');
    },0)});
    await catalog();
  }catch(e){msg('Не удалось подключить приложение. Проверьте интернет и обновите страницу.')}
}
void init();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Service worker:',e));
