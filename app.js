import {estimate,bookingPayload} from './booking.mjs';
import {roleOf,allowedStatuses,parsePrice,passwordValid} from './management.mjs';
const $=id=>document.getElementById(id);
let db,user=null,services=[],catalogReady=false,authReady=false,authBusy=false,bookingBusy=false,ordersVersion=0,recovery=false,page=0,mutationBusy=false,serviceVersion=0;
const msg=t=>{$('message').textContent=t};
const fail=e=>msg(e?.message||String(e));
const fields=()=>Object.fromEntries(['service','city','area','address','date','notes','payment'].map(id=>[id,$(id).value]));
const money=n=>new Intl.NumberFormat('ru-GE',{style:'currency',currency:'GEL'}).format(n);
function controls(){
  $('login').disabled=$('signup').disabled=$('forgot').disabled=!authReady||authBusy||!navigator.onLine;
  $('reset-submit').disabled=authBusy||!navigator.onLine;
  $('logout').disabled=authBusy||bookingBusy||mutationBusy;
  $('submit').disabled=!authReady||!user||recovery||roleOf(user)!=='customer'||!catalogReady||!services.length||bookingBusy||authBusy||!navigator.onLine;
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
const statusNames={pending:'Ожидает подтверждения',confirmed:'Подтверждён',in_progress:'В работе',completed:'Завершён',cancelled:'Отменён'};
const cityNames={Tbilisi:'Тбилиси',Batumi:'Батуми'};
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function action(label,fn){const b=el('button',label);b.type='button';b.disabled=!navigator.onLine;b.onclick=fn;return b}
function labeled(label,input){const l=el('label',label);l.append(input);return l}
function picker(items,value){const x=el('select');x.replaceChildren(...items.map(([v,t])=>new Option(t,v)));x.value=value;return x}
async function mutate(o,patch){
  if(mutationBusy||!user||recovery||!navigator.onLine)return;
  const id=user.id;mutationBusy=true;controls();
  try{
    let query=db.from('orders').update(patch).eq('id',o.id).eq('status',o.status);
    query=o.cleaner_id==null?query.is('cleaner_id',null):query.eq('cleaner_id',o.cleaner_id);
    query=o.final_price==null?query.is('final_price',null):query.eq('final_price',o.final_price);
    const {data,error}=await query.select('id').maybeSingle();
    if(error)throw error;
    if(!data)throw Error('Заказ уже изменён или доступ закрыт. Обновите список.');
    if(user?.id===id){msg('Заказ обновлён');await orders()}
  }catch(e){fail(e)}finally{mutationBusy=false;controls()}
}
function renderOrder(o,role,cleaners,directoryOk){
  const card=el('article');
  card.append(el('h3',(cityNames[o.city]||o.city)+' · '+(statusNames[o.status]||o.status)),
    el('p',o.address),el('p',new Date(o.scheduled_at).toLocaleString('ru-GE',{timeZone:'Asia/Tbilisi'})+' · '+o.area+' м²'),
    el('p','Услуга: '+(services.find(s=>s.id===o.service_id)?.name_ru||o.service_id)),
    el('p',o.final_price==null?'Цена уточняется':money(Number(o.final_price))),
    el('p','Оплата: '+(o.payment_method==='cash'?'наличные':'перевод')));
  if(o.notes)card.append(el('p','Комментарий: '+o.notes));
  card.append(el('small','Заказ: '+o.id));
  if(role==='admin'){
    card.append(el('small','Клиент: '+o.customer_id));
    if(o.cleaner_id)card.append(el('p','Исполнитель: '+(cleaners.find(c=>c.id===o.cleaner_id)?.full_name||o.cleaner_id)));
    if(!['completed','cancelled'].includes(o.status)){
      const canAssign=['pending','confirmed'].includes(o.status)&&directoryOk;
      const choices=[['','Не назначен'],...cleaners.map(c=>[c.id,c.full_name])];
      if(o.cleaner_id&&!cleaners.some(c=>c.id===o.cleaner_id))choices.push([o.cleaner_id,'Текущий исполнитель (недоступен)']);
      const cleaner=picker(choices,o.cleaner_id||'');cleaner.disabled=!canAssign;
      const price=el('input');price.type='text';price.inputMode='decimal';price.value=o.final_price??'';
      const status=picker([[o.status,statusNames[o.status]]],o.status);
      const updateOptions=()=>{const selected=status.value;const opts=[o.status,...allowedStatuses(role,o.status,!!cleaner.value)];status.replaceChildren(...opts.map(v=>new Option(statusNames[v],v)));status.value=opts.includes(selected)?selected:o.status};
      cleaner.onchange=updateOptions;updateOptions();
      card.append(labeled('Исполнитель',cleaner),labeled('Итоговая цена, ₾ (пусто — уточняется)',price),labeled('Статус',status),action('Сохранить изменения',async()=>{
        try{const patch={status:status.value,final_price:parsePrice(price.value)};if(canAssign)patch.cleaner_id=cleaner.value||null;if(status.value==='cancelled'&&!confirm('Отменить заказ?'))return;await mutate(o,patch)}catch(e){fail(e)}
      }));
      if(!directoryOk)card.append(el('small','Список исполнителей недоступен. Назначение отключено.'));
    }
  }else{
    for(const next of allowedStatuses(role,o.status,role!=='cleaner'||o.cleaner_id===user?.id)){
      const label=next==='cancelled'?'Отменить заказ':next==='in_progress'?'Начать уборку':'Завершить уборку';
      card.append(action(label,()=>{if(next!=='cancelled'||confirm('Отменить заявку?'))void mutate(o,{status:next})}));
    }
  }
  return card;
}
async function orders(){
  const id=user?.id,role=roleOf(user),version=++ordersVersion;
  if(!id||recovery)return;
  $('refresh').disabled=true;$('prev-page').disabled=$('next-page').disabled=true;
  $('orders').textContent='Загрузка…';$('order-summary').textContent='';
  try{
    let query=db.from('orders').select('id,customer_id,cleaner_id,service_id,city,address,area,scheduled_at,notes,status,final_price,payment_method,created_at',{count:'exact'}).order('created_at',{ascending:false}).order('id').range(page*25,page*25+24);
    if(role==='cleaner')query=query.eq('cleaner_id',id);
    if(role==='customer')query=query.eq('customer_id',id);
    if($('filter-status').value)query=query.eq('status',$('filter-status').value);
    if($('filter-city').value)query=query.eq('city',$('filter-city').value);
    const [result,directory]=await Promise.all([query,role==='admin'?db.rpc('nova_cleaners'):Promise.resolve({data:[],error:null})]);
    if(version!==ordersVersion||user?.id!==id||recovery)return;
    if(result.error)throw result.error;
    const data=result.data||[],count=result.count??data.length;
    if(page>0&&!data.length){page--;void orders();return}
    $('orders').replaceChildren(...data.map(o=>renderOrder(o,role,directory.data||[],!directory.error)));
    if(!data.length)$('orders').textContent='Нет заказов';
    $('order-summary').textContent='Найдено: '+count+' · Страница '+(page+1)+' из '+Math.max(1,Math.ceil(count/25));
    $('prev-page').disabled=page===0;$('next-page').disabled=(page+1)*25>=count;
  }catch(e){if(version===ordersVersion&&user?.id===id)$('orders').textContent='Не удалось загрузить заказы. Нажмите «Обновить».';
  }finally{if(version===ordersVersion)$('refresh').disabled=false}
}
async function adminCatalog(){
  if(!user||roleOf(user)!=='admin'||recovery)return;
  const id=user.id,version=++serviceVersion;
  $('admin-services').textContent='Загрузка…';
  try{
    const {data,error}=await db.from('services').select('id,name_ru,rate,active').order('name_ru');
    if(version!==serviceVersion||user?.id!==id||roleOf(user)!=='admin'||recovery)return;
    if(error)throw error;
    $('admin-services').replaceChildren(...(data||[]).map(s=>{
      const card=el('article'),rate=el('input'),active=el('input');rate.value=s.rate;rate.inputMode='decimal';active.type='checkbox';active.style.width='auto';active.checked=!!s.active;
      card.append(el('h3',s.name_ru),labeled('Тариф за м², ₾',rate),labeled('Активна ',active),action('Сохранить тариф',async()=>{
        if(mutationBusy||roleOf(user)!=='admin'||recovery)return;
        mutationBusy=true;controls();
        try{const n=parsePrice(rate.value);if(n===null)throw Error('Введите тариф');
          const {data,error}=await db.from('services').update({rate:n,active:active.checked}).eq('id',s.id).select('id').maybeSingle();
          if(error)throw error;if(!data)throw Error('Нет доступа');msg('Тариф обновлён');await catalog();await adminCatalog();
        }catch(e){fail(e)}finally{mutationBusy=false;controls()}
      }));return card;
    }));
    if(!data?.length)$('admin-services').textContent='Нет услуг';
  }catch(e){if(version===serviceVersion)$('admin-services').textContent='Ошибка загрузки тарифов'}
}
function session(next){
  const changed=user?.id!==next?.id||roleOf(user)!==roleOf(next);
  user=next||null;authReady=true;
  $('auth').hidden=!!user||recovery;$('account').hidden=!user||recovery;$('history').hidden=!user||recovery;
  $('recovery').hidden=!recovery;$('booking-section').hidden=recovery||!!user&&roleOf(user)!=='customer';$('admin-catalog').hidden=!user||roleOf(user)!=='admin'||recovery;
  if(changed){
    ++ordersVersion;++serviceVersion;page=0;$('orders').replaceChildren();$('admin-services').replaceChildren();
    $('address').value='';$('notes').value='';
  }
  if(user&&!recovery){
    $('orders-title').textContent=roleOf(user)==='admin'?'Управление заказами':roleOf(user)==='cleaner'?'Мои задания':'Мои заказы';
    $('role').textContent=({admin:'Администрация',cleaner:'Кабинет клинера'})[user.app_metadata?.nova_role]||'Кабинет клиента';
    if(changed){void orders();if(roleOf(user)==='admin')void adminCatalog();}
  }
  $('password').value='';controls();
}
async function authAction(kind){
  if(!db||authBusy)return;
  if(kind!=='logout'&&(!$('email').reportValidity()||(kind!=='forgot'&&!$('password').reportValidity())))return;
  const email=$('email').value.trim(),password=$('password').value;
  authBusy=true;controls();
  try{
    if(kind==='logout'){
      const {error}=await db.auth.signOut();if(error)throw error;
      recovery=false;session(null);msg('Вы вышли из аккаунта');
    }else if(kind==='forgot'){
      const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
      if(error)throw error;msg('Если аккаунт существует, проверьте почту для восстановления пароля.');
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
$('forgot').onclick=()=>void authAction('forgot');
$('reset-cancel').onclick=()=>void authAction('logout');
$('reset-form').onsubmit=async e=>{
  e.preventDefault();if(!recovery||!user||authBusy)return;
  const password=$('new-password').value;
  if(!passwordValid(password,$('confirm-password').value)){msg('Пароли должны совпадать и содержать минимум 8 символов');return}
  authBusy=true;controls();
  try{
    const {error}=await db.auth.updateUser({password});if(error)throw error;
    $('reset-form').reset();
    const result=await db.auth.signOut();if(result.error)throw result.error;
    recovery=false;session(null);msg('Пароль обновлён. Войдите с новым паролем.');
  }catch(e){fail(e)}finally{authBusy=false;controls()}
};
for(const key of ['filter-status','filter-city'])$(key).onchange=()=>{page=0;void orders()};
$('prev-page').onclick=()=>{if(page>0){page--;void orders()}};
$('next-page').onclick=()=>{page++;void orders()};
$('admin-reload').onclick=()=>void adminCatalog();
$('reload-catalog').onclick=()=>{if(db)void catalog()};
$('booking').onsubmit=async e=>{
  e.preventDefault();if(bookingBusy)return;
  if(!user||recovery||roleOf(user)!=='customer'||!catalogReady||!navigator.onLine){msg('Для заказа войдите в аккаунт и подключитесь к интернету');return}
  let payload;
  try{payload=bookingPayload(fields(),services)}catch(e){fail(e);return}
  bookingBusy=true;controls();
  const customer=user.id;
  try{
    const {error}=await db.from('orders').insert(payload);
    if(error)throw error;
    if(user?.id===customer){$('address').value='';$('date').value='';$('notes').value='';msg('Заявка сохранена');await orders()}
  }catch(e){fail(e)}finally{bookingBusy=false;controls()}
};
window.addEventListener('offline',()=>{msg('Нет интернета. Отправка заявок недоступна.');controls()});
window.addEventListener('online',()=>{controls();if(db){msg('Соединение восстановлено');void catalog();if(user&&!recovery){void orders();if(roleOf(user)==='admin')void adminCatalog()}}else location.reload()});
async function init(){
  controls();
  try{
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    db=createClient('https://fparxeukjuhrgzzzvyrs.supabase.co','sb_publishable_ZQvfb71i0n80sEwEwJ7ikw_jZQTl-Vw');
    db.auth.onAuthStateChange((event,current)=>{setTimeout(()=>{
      if(event==='PASSWORD_RECOVERY'){recovery=true;++ordersVersion;++serviceVersion;$('orders').replaceChildren();$('admin-services').replaceChildren();session(current?.user);msg('Установите новый пароль.');return;}
      if(event==='SIGNED_OUT')recovery=false;
      if(event==='TOKEN_REFRESHED'&&user?.id===current?.user?.id&&user?.app_metadata?.nova_role===current?.user?.app_metadata?.nova_role)return;
      session(current?.user);
      if(event==='INITIAL_SESSION'&&!recovery)msg(navigator.onLine?'':'Нет интернета. Для отправки заявки подключитесь к сети.');
    },0)});
    await catalog();
  }catch(e){msg('Не удалось подключить приложение. Проверьте интернет и обновите страницу.')}
}
void init();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Service worker:',e));
