import {hoursBetween,validMonth,managerAlerts} from './business.mjs';
import {forecast,reviewTopics,assistantIntent,marketingSource,encryptBackup} from './growth.mjs';
import {addonTotal,recommendService,georgiaISO} from './market.mjs';
import {sameDates,withinHorizon} from './launch.mjs';
import {seriesDates,csvCell,validPhoto} from './premium.mjs';
import {t,locale,lang,serviceName,translatePage} from './i18n.mjs';
import {discounted,validPromo,monthBounds} from './features.mjs';
import {georgiaDay,dispatchGroups,routeLinks,dispatchAlert} from './dispatch.mjs';
import {AUTH_REDIRECT,authNotice,callbackError} from './auth-help.mjs';
import {inquiryLink,calendarLink,receiptPDF} from './commercial.mjs';
import {packages,cityPricing,baseQuote,roomEstimate,targetPrice,selectedPackage} from './marketplace.mjs';
import {estimate,bookingPayload,reminderICS} from './booking.mjs';
import {roleOf,allowedStatuses,parsePrice,passwordValid} from './management.mjs';
const $=id=>document.getElementById(id);
let accessVersion=0,privateLocked=false,accessPending=false,catalogVersion=0;
let db,user=null,services=[],catalogReady=false,authReady=false,authBusy=false,bookingBusy=false,ordersVersion=0,recovery=false,page=0,mutationBusy=false,serviceVersion=0;
const msg=value=>{$('message').textContent=t(value)};
const fail=e=>msg(t(e?.message||String(e)));
const fields=()=>Object.fromEntries(['service','city','area','address','date','notes','payment'].map(id=>[id,$(id).value]));
const money=n=>new Intl.NumberFormat(locale,{style:'currency',currency:'GEL'}).format(n);
function controls(){
  $('login').disabled=$('signup').disabled=$('forgot').disabled=$('resend').disabled=!db||!authReady||authBusy||!navigator.onLine||accessPending;
  $('reset-submit').disabled=authBusy||!navigator.onLine;
  $('logout').disabled=authBusy||bookingBusy||mutationBusy||extraBusy;
  $('booking-access-note').hidden=$('booking-auth-link').hidden=!!user;
  $('submit').disabled=!authReady||!user||recovery||privateLocked||accessPending||roleOf(user)!=='customer'||!catalogReady||!services.length||bookingBusy||authBusy||!navigator.onLine;
}
function quote(){
  const s=services.find(s=>s.id===$('service').value);
  const p=cityPricing(s,$('city').value),n=baseQuote(s,$('city').value,$('area').value);
  $('city-pricing-note').textContent=p?t('Тариф за м², ₾')+': '+money(p.rate)+(p.minimum?' · '+t('Минимум до скидки')+': '+money(p.minimum):''):'';
  $('service-package').value=selectedPackage(selectedAddons());
  $('same-day-note').hidden=!$('date').value||$('date').value.slice(0,10)!==georgiaDay();
  const extra=addonTotal(selectedAddons());
  $('price').textContent=n===null?'':money(promoCode===$('promo-code').value.trim().toUpperCase()?discounted(n,promoPercent)+discounted(extra,promoPercent):n+extra);
  $('guest-link').href=n===null||!catalogReady?'https://wa.me/995599531397':inquiryLink({service:serviceName(s),city:cityNames[$('city').value]||$('city').value,area:$('area').value,amount:(n+extra).toFixed(2),extras:selectedAddons().map(k=>t({fridge:'Холодильник',oven:'Духовка',windows:'Дополнительная мойка окон'}[k]||k)),label:t('Предварительная заявка на уборку'),estimateLabel:t('Ориентировочная стоимость'),extrasLabel:t('Дополнительные услуги')});
}
function renderPriceList(){
 const box=$('price-list-data');box.replaceChildren();
 if(!catalogReady||!services.length){box.textContent=t('Тарифы временно недоступны');return}
 for(const s of services){const row=el('article');row.className='nova-service-card';const tb=cityPricing(s,'Tbilisi'),bt=cityPricing(s,'Batumi');row.append(el('h3',serviceName(s)));
 const price=el('strong',money(tb.rate)+' / '+t('м²'));row.append(price);
 if(tb.rate!==bt.rate||tb.minimum||bt.minimum){row.append(el('p',t('Тбилиси')+': '+money(tb.rate)+(tb.minimum?' · '+t('Минимум до скидки')+' '+money(tb.minimum):'')),el('p',t('Батуми')+': '+money(bt.rate)+(bt.minimum?' · '+t('Минимум до скидки')+' '+money(bt.minimum):'')))}
 const choose=action(t('Выбрать услугу'),()=>{if($('booking-section').hidden){msg(t('Для заказа войдите в аккаунт клиента'));return}$('service').value=s.id;quote();$('booking-section').scrollIntoView({behavior:'smooth'})});row.append(choose);box.append(row)}
}
async function catalog(){
  const version=++catalogVersion;catalogReady=false;controls();$('price-list-data').textContent=t('Загрузка…');
  try{
    const {data,error}=await db.from('services').select('id,name_ru,name_en,name_ka,rate,batumi_rate,minimum_tbilisi,minimum_batumi').eq('active',true).order('name_ru');
    if(version!==catalogVersion)return;
    if(error)throw error;
    const selected=$('service').value;
    services=data||[];
    $('service').replaceChildren(...(services.length?services.map(s=>new Option(serviceName(s),s.id)):[new Option(t("Нет доступных услуг"),'')]));
    if(services.some(s=>s.id===selected))$('service').value=selected;
    catalogReady=true;
    $('catalog-status').textContent=services.length?'':t("Пока нет доступных услуг.");
  }catch(e){
    if(version!==catalogVersion)return;
    services=[];$('service').replaceChildren(new Option(t("Каталог недоступен"),''));
    $('catalog-status').textContent=t("Не удалось загрузить услуги. Попробуйте обновить каталог.");
  }finally{if(version===catalogVersion){renderPriceList();quote();controls()}}
}
const statusNames={pending:t("Ожидает подтверждения"),confirmed:t("Подтверждён"),in_progress:t("В работе"),completed:t("Завершён"),cancelled:t("Отменён")};
const cityNames={Tbilisi:t("Тбилиси"),Batumi:t("Батуми")};
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function action(label,fn){const b=el('button',label);b.type='button';b.disabled=!navigator.onLine;b.onclick=fn;return b}
function labeled(label,input){const l=el('label',label);l.append(input);return l}
function picker(items,value){const x=el('select');x.replaceChildren(...items.map(([v,t])=>new Option(t,v)));x.value=value;return x}
async function mutate(o,patch){
  if(mutationBusy||!user||recovery||privateLocked||accessPending||!navigator.onLine)return;
  const id=user.id;mutationBusy=true;controls();
  try{
    let query=db.from('orders').update(patch).eq('id',o.id).eq('status',o.status);
    query=o.cleaner_id==null?query.is('cleaner_id',null):query.eq('cleaner_id',o.cleaner_id);
    query=o.final_price==null?query.is('final_price',null):query.eq('final_price',o.final_price);
    const {data,error}=await query.select('id').maybeSingle();
    if(error)throw error;
    if(!data)throw Error(t("Заказ уже изменён или доступ закрыт. Обновите список."));
    if(user?.id===id){msg(t("Заказ обновлён"));await orders();void refreshExtras()}
  }catch(e){fail(e)}finally{mutationBusy=false;controls()}
}
function renderOrder(o,role,cleaners,directoryOk){
  const card=el('article');
  card.append(el('h3',(cityNames[o.city]||o.city)+' · '+(statusNames[o.status]||o.status)),
    el('p',o.address),el('p',new Date(o.scheduled_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'})+' · '+o.area+' м²'),
    el('p',t("Услуга: ")+(serviceName(services.find(s=>s.id===o.service_id))||o.service_id)),
    el('p',o.final_price==null?t("Цена уточняется"):money(Number(o.final_price))),
    el('p',t("Оплата: ")+(o.payment_method==='cash'?t("наличные"):t("перевод"))));
  if(o.quoted_price!=null)card.append(el('p',t('Расчёт с учётом скидки')+': '+money(Number(o.quoted_price))+(o.promo_code?' · '+o.promo_code+' (-'+o.discount_percent+'%)':'')));
  if(o.addons?.length)card.append(el('p',t('Дополнительные услуги')+': '+o.addons.map(k=>t({fridge:'Холодильник',oven:'Духовка',windows:'Дополнительная мойка окон'}[k]||k)).join(', ')));
  if(o.notes)card.append(el('p',t("Комментарий: ")+o.notes));
  card.append(el('small',t("Заказ: ")+o.id));
  if(role==='admin'){
    card.append(el('small',t("Клиент: ")+o.customer_id));
    if(o.cleaner_id)card.append(el('p',t("Исполнитель: ")+(cleaners.find(c=>c.id===o.cleaner_id)?.full_name||o.cleaner_id)));
    if(!['completed','cancelled'].includes(o.status)){
      const canAssign=['pending','confirmed'].includes(o.status)&&directoryOk;
      const choices=[['',t("Не назначен")],...cleaners.map(c=>[c.id,c.full_name])];
      if(o.cleaner_id&&!cleaners.some(c=>c.id===o.cleaner_id))choices.push([o.cleaner_id,t("Текущий исполнитель (недоступен)")]);
      const cleaner=picker(choices,o.cleaner_id||'');cleaner.disabled=!canAssign;
      const price=el('input');price.type='text';price.inputMode='decimal';price.value=o.final_price??'';
      const status=picker([[o.status,statusNames[o.status]]],o.status);
      const updateOptions=()=>{const selected=status.value;const opts=[o.status,...allowedStatuses(role,o.status,!!cleaner.value)];status.replaceChildren(...opts.map(v=>new Option(statusNames[v],v)));status.value=opts.includes(selected)?selected:o.status};
      cleaner.onchange=updateOptions;updateOptions();
      card.append(labeled(t("Исполнитель"),cleaner),labeled(t("Итоговая цена, ₾ (пусто — уточняется)"),price),labeled(t("Статус"),status),action(t("Сохранить изменения"),async()=>{
        try{const patch={status:status.value,final_price:parsePrice(price.value)};if(canAssign)patch.cleaner_id=cleaner.value||null;if(status.value==='cancelled'&&!confirm(t("Отменить заказ?")))return;await mutate(o,patch)}catch(e){fail(e)}
      }));
      if(canAssign)card.append(action(t('Подобрать клинера'),()=>void extraWrite(async()=>{const {data,error}=await db.rpc('nova_recommend_cleaner',{p_order:o.id});if(error)throw error;if(!data||!choices.some(x=>x[0]===data)){msg(t('Нет подходящего исполнителя'));return}cleaner.value=data;updateOptions()})));
      if(!directoryOk)card.append(el('small',t("Список исполнителей недоступен. Назначение отключено.")));
    }
  }else{
    for(const next of allowedStatuses(role,o.status,role!=='cleaner'||o.cleaner_id===user?.id)){
      const label=next==='cancelled'?t("Отменить заказ"):next==='in_progress'?t("Начать уборку"):t("Завершить уборку");
      card.append(action(label,()=>{if(next!=='cancelled'||confirm(t("Отменить заявку?")))void mutate(o,{status:next})}));
    }
  }
  if(role==='customer'&&o.status==='completed'&&o.customer_id===user?.id&&!o.reviewed){
    const rating=picker([1,2,3,4,5].map(v=>[String(v),String(v)+' ★']),'5'),comment=el('textarea'),consent=el('input');comment.maxLength=1000;consent.type='checkbox';
    card.append(labeled(t('Оценка'),rating),labeled(t('Комментарий'),comment),labeled(t('Разрешаю публикацию анонимной оценки'),consent),action(t('Оставить отзыв'),()=>void extraWrite(async()=>{
      const {error}=await db.from('reviews').insert({order_id:o.id,rating:Number(rating.value),comment:comment.value.trim()||null,public_consent:consent.checked});
      if(error)throw error;msg(t('Отзыв сохранён'));comment.value='';await orders();
    })));
  }
  if(o.reviewed){card.append(el('p',t('Отзыв сохранён')));if(role==='customer'&&o.review_consent)card.append(action(t('Отозвать согласие на публикацию'),()=>{if(confirm(t('Отозвать согласие на публикацию')+'?'))void extraWrite(async()=>{const {error}=await db.rpc('nova_withdraw_rating',{p_order:o.id});if(error)throw error;await orders();void loadPublicRatings()})}))}
  if(role==='admin'&&o.status==='completed'&&o.final_price!=null&&o.cleaner_id){
    const amount=el('input');amount.inputMode='decimal';amount.value=o.earning_amount??'';card.append(labeled(t('Начисление клинеру, ₾'),amount),action(t('Сохранить начисление'),()=>void extraWrite(async()=>{
      const n=parsePrice(amount.value);if(n===null||n>Number(o.final_price))throw Error(t('Проверьте сумму'));
      const existing=await db.from('earnings').select('id').eq('order_id',o.id).maybeSingle();if(existing.error)throw existing.error;
      const {error}=existing.data?await db.from('earnings').update({amount:n}).eq('id',existing.data.id):await db.from('earnings').insert({order_id:o.id,cleaner_id:o.cleaner_id,amount:n});
      if(error)throw error;msg(t('Начисление сохранено'));void refreshExtras();
    })),o.paid?el('p',t('Оплата получена')):action(t('Отметить оплату полученной'),()=>{if(confirm(t('Подтвердить получение полной оплаты?')))void extraWrite(async()=>{
      const {error}=await db.from('nova_receipts').insert({order_id:o.id});if(error)throw error;msg(t('Оплата записана'));void refreshExtras();await orders();
    })}));
  }
  if(role==='customer'&&o.status==='confirmed'&&Date.parse(o.scheduled_at)>Date.now())card.append(action(t('Добавить напоминание в календарь'),()=>{try{saveBlob(new Blob([reminderICS(o.id,o.scheduled_at)],{type:'text/calendar;charset=utf-8'}),'nova-reminder.ics')}catch(e){fail(e)}}));
  if(['confirmed','pending'].includes(o.status)&&Date.parse(o.scheduled_at)>Date.now()){const url=calendarLink(o.scheduled_at);if(url){const link=el('a',t('Добавить в Google Calendar'));link.href=url;link.target='_blank';link.rel='noopener noreferrer';card.append(link)}}
  if(role==='customer')card.append(action(t('Повторить заказ'),()=>{
    if(!services.some(s=>s.id===o.service_id)){msg(t('Выберите доступную услугу'));return}$('service').value=o.service_id;
    $('city').value=o.city;$('area').value=o.area;$('address').value=o.address;$('notes').value=o.notes||'';$('payment').value=o.payment_method;$('date').value='';$('repeat-days').value='0';$('repeat-count-label').hidden=true;for(const x of document.querySelectorAll('#addons input'))x.checked=(o.addons||[]).includes(x.value);$('promo-code').value='';promoCode='';promoPercent=0;$('promo-result').textContent='';$('marketing-source').value='';$('photo-consent').checked=false;$('booking-options').open=!!(o.addons?.length||o.notes);quote();$('booking-section').scrollIntoView({behavior:'smooth'});$('date').focus({preventScroll:true});
  }));
  if(role==='cleaner'&&o.cleaner_id===user?.id){const link=el('a',t('Маршрут'));link.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(o.address+', '+o.city+', Georgia');link.target='_blank';link.rel='noopener noreferrer';card.append(link)}
  if(role==='customer'&&o.status==='completed')card.append(action(t('Квитанция PDF'),()=>void extraWrite(async()=>{const owner=user?.id,v=ordersVersion;const {data,error}=await db.rpc('nova_customer_receipt',{p_order:o.id});if(user?.id!==owner||v!==ordersVersion||privateLocked||accessPending||recovery)return;if(error)throw error;if(!data){msg(t('Оплата ещё не зарегистрирована'));return}saveBlob(new Blob([receiptPDF(data)],{type:'application/pdf'}),'nova-payment-'+o.id+'.pdf')})));
  if(role==='admin'&&o.status==='pending'&&!o.cleaner_id)card.append(action(t('Назначить автоматически'),()=>{if(confirm(t('Подтвердить назначение?')))void extraWrite(async()=>{const {data,error}=await db.rpc('nova_dispatch_one',{p_order:o.id});if(error)throw error;if(!data){msg(t('Нет подходящего исполнителя'));return}void orders();void loadBusiness()})}));
  if(o.status==='completed'){addBusinessOrder(card,o,role);if(role==='admin')addOrderCosts(card,o)}
  addQualityPanel(card,o,role);
  return card;
}
async function orders(){
  const id=user?.id,role=roleOf(user),version=++ordersVersion;
  if(!id||recovery)return;
  $('refresh').disabled=true;$('prev-page').disabled=$('next-page').disabled=true;
  $('orders').textContent=t("Загрузка…");$('order-summary').textContent='';
  try{
    let query=db.from('orders').select('id,customer_id,cleaner_id,service_id,city,address,area,scheduled_at,notes,status,final_price,payment_method,created_at,promo_code,discount_percent,quoted_price,addons,marketing_source,photo_consent',{count:'exact'}).order('created_at',{ascending:false}).order('id').range(page*25,page*25+24);
    if(role==='cleaner')query=query.eq('cleaner_id',id);
    if(role==='customer')query=query.eq('customer_id',id);
    if($('filter-status').value)query=query.eq('status',$('filter-status').value);
    if($('filter-city').value)query=query.eq('city',$('filter-city').value);
    const [result,directory]=await Promise.all([query,role==='admin'?db.rpc('nova_cleaners'):Promise.resolve({data:[],error:null})]);
    if(version!==ordersVersion||user?.id!==id||recovery)return;
    if(result.error)throw result.error;
    const data=result.data||[],count=result.count??data.length;
    if(page>0&&!data.length){page--;void orders();return}
    const ids=data.filter(o=>o.status==='completed').map(o=>o.id);
    if(ids.length&&role==='customer'){
      const result=await db.from('reviews').select('order_id,public_consent').in('order_id',ids);
      if(!result.error){const reviewed=new Map((result.data||[]).map(x=>[x.order_id,x]));for(const o of data){o.reviewed=reviewed.has(o.id);o.review_consent=!!reviewed.get(o.id)?.public_consent}}
    }
    if(ids.length&&role==='admin'){
      const [earned,paid]=await Promise.all([db.from('earnings').select('order_id,amount').in('order_id',ids),db.from('nova_receipts').select('order_id').in('order_id',ids)]);
      if(!earned.error){const amounts=new Map((earned.data||[]).map(x=>[x.order_id,x.amount]));for(const o of data)o.earning_amount=amounts.get(o.id)}
      if(!paid.error){const received=new Set((paid.data||[]).map(x=>x.order_id));for(const o of data)o.paid=received.has(o.id)}
    }
    if(version!==ordersVersion||user?.id!==id||recovery)return;
    $('orders').replaceChildren(...data.map(o=>renderOrder(o,role,directory.data||[],!directory.error)));
    if(!data.length)$('orders').textContent=t("Нет заказов");
    $('order-summary').textContent=t("Найдено: ")+count+t(" · Страница ")+(page+1)+t(" из ")+Math.max(1,Math.ceil(count/25));
    $('prev-page').disabled=page===0;$('next-page').disabled=(page+1)*25>=count;
  }catch(e){if(version===ordersVersion&&user?.id===id)$('orders').textContent=t("Не удалось загрузить заказы. Нажмите «Обновить».");
  }finally{if(version===ordersVersion)$('refresh').disabled=false}
}
async function adminCatalog(){
  if(!user||roleOf(user)!=='admin'||recovery)return;
  const id=user.id,version=++serviceVersion;
  $('admin-services').textContent=t("Загрузка…");
  try{
    const {data,error}=await db.from('services').select('id,name_ru,name_en,name_ka,rate,active,batumi_rate,minimum_tbilisi,minimum_batumi').order('name_ru');
    if(version!==serviceVersion||user?.id!==id||roleOf(user)!=='admin'||recovery)return;
    if(error)throw error;
    $('admin-services').replaceChildren(...(data||[]).map(s=>{
      const card=el('article'),rate=el('input'),active=el('input');rate.value=s.rate;rate.inputMode='decimal';active.type='checkbox';active.style.width='auto';active.checked=!!s.active;
      const bt=el('input'),mt=el('input'),mb=el('input');for(const x of [bt,mt,mb])x.inputMode='decimal';bt.value=s.batumi_rate??'';mt.value=s.minimum_tbilisi??0;mb.value=s.minimum_batumi??0;
      card.append(el('h3',serviceName(s)),labeled(t("Тариф за м², ₾"),rate),labeled(t('Тариф Батуми (пусто = общий)'),bt),labeled(t('Минимум Тбилиси'),mt),labeled(t('Минимум Батуми'),mb),labeled(t("Активна "),active),action(t("Сохранить тариф"),async()=>{
        if(mutationBusy||roleOf(user)!=='admin'||recovery||privateLocked||accessPending||user?.id!==id)return;
        mutationBusy=true;controls();
        try{const n=parsePrice(rate.value);if(n===null)throw Error(t("Введите тариф"));
          const batumi_rate=bt.value.trim()===''?null:parsePrice(bt.value),minimum_tbilisi=parsePrice(mt.value),minimum_batumi=parsePrice(mb.value);if((bt.value.trim()!==''&&batumi_rate===null)||minimum_tbilisi===null||minimum_batumi===null)throw Error(t('Введите тариф'));
          const {data,error}=await db.from('services').update({rate:n,active:active.checked,batumi_rate,minimum_tbilisi,minimum_batumi}).eq('id',s.id).select('id').maybeSingle();
          if(error)throw error;if(!data)throw Error(t("Нет доступа"));msg(t("Тариф обновлён"));await catalog();await adminCatalog();
        }catch(e){fail(e)}finally{mutationBusy=false;controls()}
      }));return card;
    }));
    if(!data?.length)$('admin-services').textContent=t("Нет услуг");
  }catch(e){if(version===serviceVersion)$('admin-services').textContent=t("Ошибка загрузки тарифов")}
}
function session(next){
 const v=++accessVersion;
 if(!next||recovery){const wasLocked=privateLocked;privateLocked=false;accessPending=false;$('access-retry').hidden=true;renderSession(next);if(wasLocked&&db&&!recovery)void catalog();return}
 if(user&&(user.id!==next.id||roleOf(user)!==roleOf(next))){privateLocked=false;renderSession(null)}
 accessPending=true;controls();
 void (async()=>{
 let allowed=false;try{const {data,error}=await db.rpc('nova_access_state');allowed=!error&&data===true}catch{}
 if(v!==accessVersion||recovery)return;
 accessPending=false;
 if(!allowed){renderSession(null);privateLocked=true;user=next;$('quick-start').hidden=true;$('auth').hidden=true;$('account').hidden=false;$('booking-section').hidden=true;$('guest-inquiry').hidden=true;$('assistant-section').hidden=true;$('mfa-section').hidden=false;syncMobileNav();$('role').textContent=t('Подтвердите доступ к аккаунту');$('access-retry').hidden=false;msg(t('Подтвердите 2FA или электронную почту. Если доступ не восстановлен, войдите заново.'));void refreshMFA();controls();return}
 const unlock=privateLocked;privateLocked=false;$('access-retry').hidden=true;if(unlock)user=null;renderSession(next);if(unlock||!catalogReady)void catalog();
 })();
}
function renderSession(next){
  const changed=user?.id!==next?.id||roleOf(user)!==roleOf(next);
  user=next||null;authReady=true;
  premiumSession(changed);
  marketSession(changed);
  growthSession(changed);
  businessSession(changed);
  automationSession(changed);
  marketplaceSession(changed);
  $('guest-inquiry').hidden=!!user||recovery;$('dispatch-batch').hidden=!user||roleOf(user)!=='admin'||recovery;$('batch-result').textContent='';
  $('extras').hidden=!user||recovery;$('admin-extra').hidden=!user||roleOf(user)!=='admin';$('staff-extra').hidden=!user||roleOf(user)==='customer';$('language').disabled=recovery;
  if(changed||recovery){++extrasVersion;for(const k of ['calendar','notices','ratings','income','finance','promo-list','admin-reviews'])$(k).replaceChildren();promoCode='';promoPercent=0;$('promo-code').value='';$('promo-result').textContent='';$('promo-form').reset();}
  if(user&&!recovery&&changed)void refreshExtras();
  $('quick-start').hidden=!!user||recovery;$('auth').hidden=!!user||recovery;$('account').hidden=!user||recovery;$('history').hidden=!user||recovery;
  $('recovery').hidden=!recovery;$('booking-section').hidden=recovery||!!user&&roleOf(user)!=='customer';$('admin-catalog').hidden=!user||roleOf(user)!=='admin'||recovery;
  if(changed||recovery){
    ++ordersVersion;++serviceVersion;page=0;$('orders').replaceChildren();$('admin-services').replaceChildren();
    $('address').value='';$('notes').value='';$('photo-consent').checked=false;$('booking-options').open=false;
  }
  if(user&&!recovery){
    $('orders-title').textContent=roleOf(user)==='admin'?t("Управление заказами"):roleOf(user)==='cleaner'?t("Мои задания"):t("Мои заказы");
    $('role').textContent=({admin:t("Администрация"),cleaner:t("Кабинет клинера")})[user.app_metadata?.nova_role]||t("Кабинет клиента");
    if(changed){void orders();if(roleOf(user)==='admin')void adminCatalog();}
  }
  $('password').value='';quote();controls();syncMobileNav();
}
function authMessage(message){$('auth-status').textContent=t(message)}
async function authAction(kind){
  if(!db||!authReady||authBusy||accessPending)return;
  const email=$('email').value.trim(),password=$('password').value;
  if(kind!=='logout'){
    $('email').value=email;
    if(!$('email').reportValidity()){authMessage('Проверьте адрес электронной почты.');return}
    if(['signup','login'].includes(kind)&&!$('password').reportValidity()){authMessage('Введите пароль.');return}
    if(kind==='signup'&&password.length<8){authMessage('Минимум 8 символов');return}
    if(!navigator.onLine){authMessage('Не удалось соединиться с сервером. Проверьте интернет и повторите.');return}
  }
  authBusy=true;controls();authMessage('Выполняется запрос…');
  try{
    if(kind==='logout'){
      const {error}=await db.auth.signOut();if(error)throw error;
      recovery=false;session(null);authMessage('Вы вышли из аккаунта');msg(t("Вы вышли из аккаунта"));
    }else if(kind==='forgot'){
      const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:AUTH_REDIRECT});
      if(error)throw error;authMessage('Если аккаунт существует, проверьте почту для восстановления пароля.');
    }else if(kind==='resend'){
      const {error}=await db.auth.resend({type:'signup',email,options:{emailRedirectTo:AUTH_REDIRECT}});
      if(error)throw error;authMessage('Если подтверждение ещё требуется, проверьте почту и папку «Спам».');
    }else if(kind==='signup'){
      const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:AUTH_REDIRECT}});
      if(error)throw error;
      if(data.session?.user){session(data.session.user);authMessage('Регистрация выполнена')}
      else {authMessage('Если аккаунт новый, подтвердите почту. Если уже зарегистрированы, войдите или восстановите пароль.');$('password').value='';}
    }else{
      const {data,error}=await db.auth.signInWithPassword({email,password});
      if(error)throw error;
      if(!data.session?.user&&!data.user)throw Error('No auth session');
      session(data.session?.user||data.user);authMessage('Вход выполнен');
    }
  }catch(e){const notice=authNotice(e);authMessage(notice);if(kind==='logout')msg(t(notice))}finally{authBusy=false;controls()}
}
$('area').oninput=quote;$('service').onchange=quote;$('city').onchange=quote;$('date').onchange=quote;
$('room-apply').onclick=()=>{const n=roomEstimate(Number($('room-count').value),Number($('bath-count').value));if(n===null){msg(t('Проверьте число комнат и санузлов'));return}$('area').value=n;quote()};
$('service-package').onchange=()=>{const keys=packages[$('service-package').value];if(!keys)return;for(const x of document.querySelectorAll('#addons input'))x.checked=keys.includes(x.value);if(keys.length)$('booking-options').open=true;quote()};
$('login').onclick=()=>void authAction('login');
$('signup').onclick=()=>void authAction('signup');
$('logout').onclick=()=>void authAction('logout');
$('refresh').onclick=()=>void orders();
$('forgot').onclick=()=>void authAction('forgot');
$('resend').onclick=()=>void authAction('resend');$('auth-reload').onclick=()=>location.reload();
$('reset-cancel').onclick=()=>void authAction('logout');
$('reset-form').onsubmit=async e=>{
  e.preventDefault();if(!recovery||!user||authBusy)return;
  const password=$('new-password').value;
  if(!passwordValid(password,$('confirm-password').value)){msg(t("Пароли должны совпадать и содержать минимум 8 символов"));return}
  authBusy=true;controls();
  try{
    const {error}=await db.auth.updateUser({password});if(error)throw error;
    $('reset-form').reset();
    const result=await db.auth.signOut();if(result.error)throw result.error;
    recovery=false;session(null);msg(t("Пароль обновлён. Войдите с новым паролем."));
  }catch(e){fail(e)}finally{authBusy=false;controls()}
};
for(const key of ['filter-status','filter-city'])$(key).onchange=()=>{page=0;void orders()};
$('prev-page').onclick=()=>{if(page>0){page--;void orders()}};
$('next-page').onclick=()=>{page++;void orders()};
$('admin-reload').onclick=()=>void adminCatalog();
$('reload-catalog').onclick=()=>{if(db)void catalog()};
$('booking').onsubmit=async e=>{
  e.preventDefault();if(bookingBusy)return;
  if(!user||recovery||privateLocked||accessPending||roleOf(user)!=='customer'||!catalogReady||!navigator.onLine){msg(t("Для заказа войдите в аккаунт и подключитесь к интернету"));return}
  let payload;
  try{payload=bookingPayload(fields(),services)}catch(e){fail(e);return}
  bookingBusy=true;controls();
  const customer=user.id;
  try{
    const days=Number($('repeat-days').value),count=Number($('repeat-count').value);
    const code=$('promo-code').value.trim().toUpperCase()||null;
    const dates=days?seriesDates(payload.scheduled_at,days,count):[payload.scheduled_at];
    if(dates.some(d=>!withinHorizon(d)))throw Error(t('Заказы принимаются не более чем на год вперёд.'));
    if(days&&!confirm(t('Создать серию заказов?')+' '+dates.length))return;
    const addons=selectedAddons();
    const marketing_source=marketingSource($('marketing-source').value);
    const photo_consent=$('photo-consent').checked;
    const signature=await bookingFingerprint({customer,payload,code,dates,addons,marketing_source,photo_consent});
    if(user?.id!==customer||privateLocked||accessPending||recovery)throw Error(t('Нет доступа'));
    const series_id=retryId(customer,signature);
    const rows=dates.map(scheduled_at=>({...payload,promo_code:code,scheduled_at,series_id,addons,marketing_source,photo_consent}));
    let failure;
    try{const result=await db.from('orders').insert(rows);if(result.error)failure=result.error}catch(e){failure=e}
    if(failure){
      const result=await db.from('orders').select('scheduled_at').eq('series_id',series_id).eq('customer_id',customer);
      if(result.error||!sameDates(dates,(result.data||[]).map(x=>x.scheduled_at)))throw failure;
    }
    clearRetry(customer,signature);
    if(user?.id===customer){$('address').value='';$('date').value='';$('notes').value='';$('promo-code').value='';promoCode='';promoPercent=0;for(const x of document.querySelectorAll('#addons input'))x.checked=false;$('repeat-days').value='0';$('repeat-count-label').hidden=true;$('marketing-source').value='';$('photo-consent').checked=false;$('booking-options').open=false;quote();$('promo-result').textContent='';msg(t("Заявка сохранена"));await orders();void refreshExtras()}
  }catch(e){fail(e)}finally{bookingBusy=false;controls()}
};
window.addEventListener('offline',()=>{msg(t("Нет интернета. Отправка заявок недоступна."));controls()});
window.addEventListener('online',()=>{controls();if(db){msg(t("Соединение восстановлено"));void catalog();if(user&&!recovery&&!privateLocked){void orders();void refreshExtras();void loadMarket();void loadGrowth();void loadBusiness();if(roleOf(user)==='admin')void adminCatalog()}}else location.reload()});
async function init(){
  controls();const redirectError=callbackError(location.href);const connectionTimer=setTimeout(()=>{if(!authReady){authMessage('Не удалось соединиться с сервером. Проверьте интернет и повторите.');$('auth-reload').hidden=false}},12000);
  try{
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    db=createClient('https://fparxeukjuhrgzzzvyrs.supabase.co','sb_publishable_ZQvfb71i0n80sEwEwJ7ikw_jZQTl-Vw');
    db.auth.onAuthStateChange((event,current)=>{setTimeout(()=>{
      if(event==='PASSWORD_RECOVERY'){recovery=true;++ordersVersion;++serviceVersion;$('orders').replaceChildren();$('admin-services').replaceChildren();session(current?.user);msg(t("Установите новый пароль."));return;}
      if(event==='SIGNED_OUT')recovery=false;
      session(current?.user);
      if(event==='INITIAL_SESSION'){clearTimeout(connectionTimer);$('auth-reload').hidden=true;if(!recovery){authMessage(redirectError?authNotice(redirectError):navigator.onLine?'Готово к входу или регистрации.':'Не удалось соединиться с сервером. Проверьте интернет и повторите.');msg(navigator.onLine?'':t("Нет интернета. Для отправки заявки подключитесь к сети."));}}
    },0)});
    await catalog();void loadPublicRatings();
  }catch(e){clearTimeout(connectionTimer);authMessage('Не удалось соединиться с сервером. Проверьте интернет и повторите.');$('auth-reload').hidden=false;msg(t("Не удалось подключить приложение. Проверьте интернет и обновите страницу."))}
}

let promoCode='',promoPercent=0,extrasVersion=0,extraBusy=false;
$('calendar-month').value=new Date(Date.now()+14400000).toISOString().slice(0,7);
$('promo-code').oninput=()=>{promoCode='';promoPercent=0;$('promo-result').textContent='';quote()};
$('promo-check').onclick=async()=>{
  if(!db||!user||recovery){msg(t('Войдите для проверки скидки'));return}
  const code=$('promo-code').value.trim().toUpperCase(),id=user.id;
  if(!validPromo(code)){msg(t('Промокод недействителен'));return}
  try{const {data,error}=await db.rpc('nova_promo_discount',{p_code:code});if(error)throw error;
    if(user?.id!==id||$('promo-code').value.trim().toUpperCase()!==code)return;
    promoCode=data==null?'':code;promoPercent=data==null?0:Number(data);$('promo-result').textContent=data==null?t('Промокод недействителен'):t('Скидка')+': '+data+'%';quote();
  }catch(e){fail(e)}
};
async function extraWrite(fn,allowLocked=false){if(extraBusy||!user||recovery||accessPending||privateLocked&&!allowLocked||!navigator.onLine)return;extraBusy=true;controls();try{await fn()}catch(e){fail(e)}finally{extraBusy=false;controls()}}
function listInto(id,rows,render){$(id).replaceChildren(...(rows.length?rows.map(render):[el('p',t('Нет данных'))]))}
function rowText(text){return el('article',text)}
async function refreshExtras(){
  if(!db||!user||recovery)return;
  const id=user.id,role=roleOf(user),v=++extrasVersion;
  const current=()=>v===extrasVersion&&user?.id===id&&!recovery;
  let bounds;try{bounds=monthBounds($('calendar-month').value)}catch{return}
  const [from,to]=bounds;
  async function load(key,request,render){try{const {data,error}=await request;if(!current())return;if(error)throw error;render(data)}catch(e){if(current())$(key).textContent=t('Не удалось загрузить данные')}}
  let calendar=db.from('orders').select('scheduled_at,city,address,status').gte('scheduled_at',from).lt('scheduled_at',to).neq('status','cancelled').order('scheduled_at').limit(500);
  if(role==='customer')calendar=calendar.eq('customer_id',id);if(role==='cleaner')calendar=calendar.eq('cleaner_id',id);
  const tasks=[load('calendar',calendar,data=>listInto('calendar',data||[],o=>rowText(new Date(o.scheduled_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'})+' · '+(cityNames[o.city]||o.city)+' · '+o.address+' · '+(statusNames[o.status]||o.status)))),
  load('notices',db.from('notifications').select('id,message,read_at,created_at,reminder_at').eq('user_id',id).order('created_at',{ascending:false}).limit(50),data=>listInto('notices',data||[],n=>{
    const labels={'order:reminder':t('Напоминание: скоро запланированная уборка'),'order:pending':t('Новая заявка'),'order:assigned':t('Назначена уборка'),'order:unassigned':t('Назначение отменено')};
    const card=rowText((labels[n.message]||statusNames[n.message.replace('order:','')]||n.message)+(n.reminder_at?' · '+t('Время уборки')+': '+new Date(n.reminder_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'}):'')+' · '+new Date(n.created_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'}));
    if(!n.read_at)card.append(action(t('Отметить прочитанным'),()=>void extraWrite(async()=>{const {error}=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).eq('user_id',id);if(error)throw error;void refreshExtras()})));return card;
  }))];
  if(role!=='customer'){
    const ratingRequest=db.rpc('nova_cleaner_ratings');
    tasks.push(load('ratings',ratingRequest,data=>listInto('ratings',data||[],x=>rowText((role==='admin'?x.cleaner_id+' · ':'')+x.rating+' / 5 ★ · '+t('Отзывы')+': '+x.reviews_count))));
    let earnings=db.from('earnings').select('order_id,cleaner_id,amount,created_at').gte('created_at',from).lt('created_at',to).order('created_at',{ascending:false}).limit(500);
    if(role==='cleaner')earnings=earnings.eq('cleaner_id',id);
    $('income-title').textContent=t(role==='admin'?'Начислено клинерам':'Мои начисления');
    tasks.push(load('income',earnings,data=>listInto('income',data||[],x=>rowText(new Date(x.created_at).toLocaleDateString(locale,{timeZone:'Asia/Tbilisi'})+' · '+money(Number(x.amount))+' · '+x.order_id))));
  }
  if(role==='admin'){
    tasks.push(load('finance',db.rpc('nova_finance',{p_from:from,p_to:to}),x=>{
      if(!x){$('finance').textContent=t('Нет данных');return}
      $('finance').replaceChildren(...[['Заказов',x.orders],['Завершено',x.completed],['Стоимость завершённых заказов',money(Number(x.completed_value))],['Получено оплат',money(Number(x.received))],['Начислено клинерам',money(Number(x.accrued))]].map(([k,val])=>rowText(t(k)+': '+val)));
    }),load('promo-list',db.from('promotions').select('code,discount_percent,active,expires_at,target_customer,first_order_only').order('code').limit(200),data=>listInto('promo-list',data||[],x=>{const card=rowText(x.code+' · '+x.discount_percent+'% · '+(x.active?'✓':'—')+(x.target_customer?' · '+t('Персональная скидка')+' · '+x.target_customer:''));card.append(action(t('Создать / обновить'),()=>{$('promo-admin-code').value=x.code;$('promo-admin-percent').value=x.discount_percent;$('promo-admin-active').checked=!!x.active;$('promo-admin-target').value=x.target_customer||'';$('promo-admin-first').checked=!!x.first_order_only;$('promo-admin-expiry').value=x.expires_at?new Date(Date.parse(x.expires_at)+14400000-1).toISOString().slice(0,10):'';}));return card})),
    load('admin-reviews',db.from('reviews').select('id,order_id,rating,comment,created_at,public_consent').order('created_at',{ascending:false}).limit(100),data=>listInto('admin-reviews',data||[],renderModeration)));
  }
  await Promise.all(tasks);
}
$('calendar-month').onchange=()=>{void refreshExtras();void loadCash()};
$('extras-refresh').onclick=()=>void refreshExtras();
$('promo-form').onsubmit=e=>{e.preventDefault();if(roleOf(user)!=='admin')return;void extraWrite(async()=>{
  const code=$('promo-admin-code').value.trim().toUpperCase(),percent=Number($('promo-admin-percent').value),day=$('promo-admin-expiry').value;
  if(!validPromo(code)||!Number.isInteger(percent)||percent<1||percent>100)throw Error(t('Проверьте код и процент скидки'));
  const expires=day?new Date(Date.parse(day+'T00:00:00+04:00')+86400000).toISOString():null;
  const target=$('promo-admin-target').value.trim().toLowerCase()||null;if(target&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(target))throw Error(t('Проверьте ID клиента'));
  const existing=await db.from('promotions').select('code,target_customer').eq('code',code).maybeSingle();if(existing.error)throw existing.error;
  if(existing.data?.target_customer&&!target&&!confirm(t('Сделать персональный промокод общедоступным')+'?'))return;
  const patch={discount_percent:percent,active:$('promo-admin-active').checked,expires_at:expires,target_customer:target,first_order_only:$('promo-admin-first').checked};
  const {error}=existing.data?await db.from('promotions').update(patch).eq('code',code):await db.from('promotions').insert({code,...patch});
  if(error)throw error;msg(t('Промокод сохранён'));void refreshExtras();
})};

let lastRetry=null;
async function bookingFingerprint(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value));const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
function retryId(customer,signature){
  const key='nova-retry:'+customer+':'+signature;
  if(lastRetry?.key===key)return lastRetry.id;
  let id;try{id=sessionStorage.getItem(key)}catch{}
  if(!id||!/^[0-9a-f-]{36}$/i.test(id))id=crypto.randomUUID();
  lastRetry={key,id};try{sessionStorage.setItem(key,id)}catch{}return id;
}
function clearRetry(customer,signature){const key='nova-retry:'+customer+':'+signature;try{sessionStorage.removeItem(key)}catch{}if(lastRetry?.key===key)lastRetry=null;}

let premiumVersion=0,crmPage=0,cashData=null;
const qFields=[['surfaces','Поверхности'],['floors','Полы'],['bathroom','Санузел'],['waste','Мусор']];
const expenseLabels={supplies:'Материалы',transport:'Транспорт',marketing:'Маркетинг',payout:'Выплаты клинерам',other:'Прочее'};
const today=()=>new Date(Date.now()+14400000).toISOString().slice(0,10);
$('expense-date').value=today();
$('repeat-days').onchange=()=>{$('repeat-count-label').hidden=$('repeat-days').value==='0'};
function premiumSession(changed){
  $('profile-section').hidden=!user||recovery;$('loyalty-section').hidden=!user||recovery||roleOf(user)!=='customer';$('premium-admin').hidden=!user||roleOf(user)!=='admin'||recovery;
  if(changed||recovery||!user){++premiumVersion;crmPage=0;cashData=null;$('profile-form').reset();$('referral-form').reset();$('referral-form').hidden=false;$('expense-form').reset();$('expense-date').value=today();
    for(const k of ['loyalty-data','crm-data','cash-report','expense-data'])$(k).replaceChildren();}
  if(user&&!recovery&&changed){void loadProfile();if(roleOf(user)==='customer')void loadLoyalty();if(roleOf(user)==='admin'){void loadCRM();void loadCash()}}
}
function still(id,v){return user?.id===id&&premiumVersion===v&&!recovery}
async function loadProfile(){
  if(!user||recovery)return;const id=user.id,v=premiumVersion;
  try{const {data,error}=await db.from('profiles').select('full_name,phone,account_type,company_name,company_tax_id').eq('id',id).maybeSingle();if(!still(id,v))return;if(error)throw error;
    if(!data){const result=await db.from('profiles').insert({id});if(result.error&&result.error.code!=='23505')throw result.error;return}
    $('profile-name').value=data.full_name||'';$('profile-phone').value=data.phone||'';$('profile-type').value=data.account_type||'personal';$('profile-company').value=data.company_name||'';$('profile-tax').value=data.company_tax_id||'';
  }catch(e){if(still(id,v))fail(e)}
}
$('profile-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{
  const id=user.id,patch={full_name:$('profile-name').value.trim(),phone:$('profile-phone').value.trim(),account_type:$('profile-type').value,company_name:$('profile-company').value.trim(),company_tax_id:$('profile-tax').value.trim()};
  const x=await db.from('profiles').select('id').eq('id',id).maybeSingle();if(x.error)throw x.error;
  const {error}=x.data?await db.from('profiles').update(patch).eq('id',id):await db.from('profiles').insert({id,...patch});if(error)throw error;msg(t('Профиль сохранён'));
})};
async function loadLoyalty(){
  if(!user||recovery||roleOf(user)!=='customer')return;const id=user.id,v=premiumVersion;
  try{const {data,error}=await db.rpc('nova_loyalty');if(!still(id,v))return;if(error)throw error;if(!data)return;
    $('loyalty-data').replaceChildren(rowText(t('Ваш код приглашения')+': '+data.code),action(t('Скопировать код'),async()=>{try{await navigator.clipboard.writeText(data.code);msg(t('Код скопирован'))}catch(e){fail(e)}}),rowText(t('Баллы за покупки')+': '+data.purchase_points),rowText(t('Баллы за приглашения')+': '+data.referral_points));$('referral-form').hidden=!!data.claimed;
  }catch(e){if(still(id,v))$('loyalty-data').textContent=t('Не удалось загрузить')}
}
$('referral-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.rpc('nova_claim_referral',{p_code:$('referral-code').value.trim()});if(error)throw error;msg(t('Код принят'));await loadLoyalty()})};
function addQualityPanel(card,o,role){
  if(!['in_progress','completed'].includes(o.status))return;
  const details=el('details'),summary=el('summary',t('Чек-лист качества')+' / '+t('Фотоотчёт')),body=el('div');details.append(summary,body);card.append(details);
  details.ontoggle=async()=>{
    if(!details.open)return;const id=user?.id;if(!id||recovery)return;body.textContent=t('Загрузка…');
    const editable=role==='cleaner'&&o.cleaner_id===id&&o.status==='in_progress';
    try{const result=await db.from('nova_quality').select('surfaces,floors,bathroom,waste,notes').eq('order_id',o.id).maybeSingle();if(user?.id!==id||recovery)return;if(result.error)throw result.error;
      body.replaceChildren();const fields={};
      for(const [key,label] of qFields){const x=el('input');x.type='checkbox';x.checked=!!result.data?.[key];x.disabled=!editable;fields[key]=x;body.append(labeled(t(label),x))}
      const notes=el('textarea');notes.maxLength=1000;notes.disabled=!editable;notes.value=result.data?.notes||'';body.append(labeled(t('Комментарий'),notes));
      if(editable)body.append(action(t('Сохранить чек-лист'),()=>void extraWrite(async()=>{const patch={notes:notes.value.trim(),...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.checked]))};const q=await db.from('nova_quality').select('order_id').eq('order_id',o.id).maybeSingle();if(q.error)throw q.error;const {error}=q.data?await db.from('nova_quality').update(patch).eq('order_id',o.id):await db.from('nova_quality').insert({order_id:o.id,...patch});if(error)throw error;msg(t('Чек-лист сохранён'))})));
      const photos=el('div');body.append(el('h3',t('Фотоотчёт')),photos);
      async function loadPhotos(){photos.replaceChildren();for(const phase of ['before','after']){const folder=o.id+'/'+phase;const {data,error}=await db.storage.from('nova-photos').list(folder,{limit:10});if(user?.id!==id||recovery)return;if(error)throw error;photos.append(el('h3',t(phase==='before'?'До уборки':'После уборки')));
          for(const file of data||[]){if(!/^photo\.(jpg|png|webp)$/.test(file.name))continue;const path=folder+'/'+file.name;
            photos.append(action(t('Скачать фото')+' · '+file.name,async()=>{try{const {data,error}=await db.storage.from('nova-photos').download(path);if(error)throw error;if(user?.id!==id||recovery)return;saveBlob(data,phase+'-'+file.name)}catch(e){fail(e)}}));
            if(editable)photos.append(action(t('Удалить фото')+' · '+file.name,()=>{if(confirm(t('Подтвердите удаление фото')))void extraWrite(async()=>{const {error}=await db.storage.from('nova-photos').remove([path]);if(error)throw error;await loadPhotos()})}));
          }
          if(editable&&!o.photo_consent)photos.append(el('p',t('Клиент не дал согласие на фотоотчёт.')));
           if(editable&&o.photo_consent){const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';photos.append(el('p',t('Только JPEG, PNG, WebP до 2 МБ. Не снимайте людей и документы.')),file,action(t('Загрузить фото'),()=>void extraWrite(async()=>{const f=file.files[0];if(!validPhoto(f))throw Error(t('Только JPEG, PNG, WebP до 2 МБ. Не снимайте людей и документы.'));const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[f.type];const {error}=await db.storage.from('nova-photos').upload(folder+'/photo.'+ext,f,{contentType:f.type,upsert:false});if(error)throw error;msg(t('Фото сохранено'));await loadPhotos()})))}
        }}
      await loadPhotos();
    }catch(e){if(user?.id===id&&!recovery)body.append(el('p',t('Не удалось загрузить')+': '+e.message))}
  };
}
function saveBlob(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function loadCRM(){
  if(!user||roleOf(user)!=='admin'||recovery)return;const id=user.id,v=premiumVersion,p=crmPage;
  try{const {data,error}=await db.rpc('nova_crm_list',{p_offset:p*50});if(!still(id,v)||p!==crmPage)return;if(error)throw error;
    $('crm-prev').disabled=p===0;$('crm-next').disabled=(data||[]).length<50;
    listInto('crm-data',data||[],x=>{const card=el('article'),stage=picker([['new',t('Новый')],['active',t('Активный')],['vip','VIP'],['inactive',t('Неактивный')]],x.stage),notes=el('textarea');notes.value=x.notes;notes.maxLength=3000;card.append(el('h3',x.full_name||x.id),el('p',[x.phone,x.company_name].filter(Boolean).join(' · ')),el('p',t('Заказов')+': '+x.orders_count+' · '+money(Number(x.received))),stage,labeled(t('Заметки менеджера'),notes),action(t('Сохранить'),()=>void extraWrite(async()=>{const patch={stage:stage.value,notes:notes.value.trim()};const q=await db.from('nova_crm').select('customer_id').eq('customer_id',x.id).maybeSingle();if(q.error)throw q.error;const {error}=q.data?await db.from('nova_crm').update(patch).eq('customer_id',x.id):await db.from('nova_crm').insert({customer_id:x.id,...patch});if(error)throw error;msg(t('Данные обновлены'))})));return card});
  }catch(e){if(still(id,v))$('crm-data').textContent=t('Не удалось загрузить')}
}
$('crm-refresh').onclick=()=>void loadCRM();$('crm-prev').onclick=()=>{crmPage=Math.max(0,crmPage-1);void loadCRM()};$('crm-next').onclick=()=>{crmPage++;void loadCRM()};
async function loadCash(){
  if(!user||roleOf(user)!=='admin'||recovery)return;const id=user.id,v=premiumVersion,month=$('calendar-month').value;cashData=null;
  try{const [from,to]=monthBounds(month),start=month+'-01',end=new Date(Date.parse(to)+14400000).toISOString().slice(0,10);
    const [report,expenses]=await Promise.all([db.rpc('nova_cash_report',{p_from:from,p_to:to}),db.from('nova_expenses').select('expense_date,category,amount,description').gte('expense_date',start).lt('expense_date',end).order('expense_date',{ascending:false}).limit(500)]);
    if(!still(id,v)||month!==$('calendar-month').value)return;if(report.error)throw report.error;if(expenses.error)throw expenses.error;
    const x=report.data;if(!x)return;cashData={month,received:Number(x.received),expenses:Number(x.expenses),rows:expenses.data||[]};
    $('cash-report').replaceChildren(rowText(t('Получено оплат')+': '+money(cashData.received)),rowText(t('Расходы')+': '+money(cashData.expenses)),rowText(t('Денежный результат')+': '+money(cashData.received-cashData.expenses)));
    listInto('expense-data',cashData.rows,x=>rowText(x.expense_date+' · '+t(expenseLabels[x.category]||x.category)+' · '+money(Number(x.amount))+' · '+x.description));
  }catch(e){if(still(id,v))$('cash-report').textContent=t('Не удалось загрузить')}
}
$('cash-refresh').onclick=()=>void loadCash();
$('expense-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{if(roleOf(user)!=='admin')return;const amount=parsePrice($('expense-amount').value);if(amount===null||amount<=0)throw Error(t('Проверьте сумму'));
  const {error}=await db.from('nova_expenses').insert({expense_date:$('expense-date').value,category:$('expense-category').value,amount,description:$('expense-description').value.trim()});if(error)throw error;msg(t('Расход записан'));$('expense-description').value='';$('expense-amount').value='';await loadCash()})};
$('csv-export').onclick=()=>{if(roleOf(user)!=='admin'||!cashData||cashData.month!==$('calendar-month').value)return;const x=cashData,rows=[['month','received_GEL','expenses_GEL','net_cash_GEL'],[x.month,x.received,x.expenses,x.received-x.expenses],[],['date','category','amount_GEL','description'],...x.rows.map(r=>[r.expense_date,r.category,r.amount,r.description])];saveBlob(new Blob(['\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'nova-'+x.month+'.csv')};


let marketVersion=0,marketExport=[],mfaFactor=null,mfaOwner=null;
function selectedAddons(){return [...document.querySelectorAll('#addons input:checked')].map(x=>x.value)}
$('addons').onchange=quote;
$('assistant-choose').onclick=()=>{const input=$('assistant-text').value.trim(),id=input?assistantIntent(input):recommendService($('assistant-reason').value);if(!id){msg(t('Не удалось подобрать услугу. Выберите из списка.'));return}const s=services.find(x=>x.id===id);if(!s){msg(t('Выберите доступную услугу'));return}$('service').value=id;quote();$('assistant-result').textContent=t('Рекомендация')+': '+serviceName(s);$('booking-section').scrollIntoView()};
const kindNames={chat:'Чат',complaint:'Жалоба',guarantee:'Гарантия качества',subscription:'Абонемент (заявка)',gift:'Подарочный сертификат (заявка)',contract:'Договор',branch:'Филиал',inventory:'Инвентарь',campaign:'Кампания'};
function marketSession(changed){
 const role=roleOf(user);$('market-section').hidden=!user||recovery;$('mfa-section').hidden=!user||recovery;$('market-client').hidden=role!=='customer';$('market-staff').hidden=role!=='cleaner';$('market-admin').hidden=role!=='admin';$('support-form').hidden=role==='admin';$('assistant-section').hidden=recovery||!!user&&role!=='customer';
 if(changed||recovery||!user){++marketVersion;marketExport=[];mfaFactor=null;mfaOwner=null;for(const k of ['market-cleaners','slot-data','job-data','staff-stats','support-data','ops-data','demand-data','audit-data','mfa-secret','mfa-status'])$(k).replaceChildren();for(const k of ['slot-form','support-form','ops-form'])$(k).reset();$('mfa-code').value='';for(const x of document.querySelectorAll('#addons input'))x.checked=false}
 if(user&&!recovery&&changed){void loadMarket();void refreshMFA()}
}
async function loadMarket(){
 if(!user||recovery||privateLocked)return;const id=user.id,role=roleOf(user),v=++marketVersion;
 const current=()=>user?.id===id&&v===marketVersion&&!recovery&&!privateLocked&&!accessPending;
 async function load(key,req,draw){try{const {data,error}=await req;if(!current())return;if(error)throw error;draw(data||[])}catch(e){if(current())$(key).textContent=t('Не удалось загрузить данные')}}
 const tasks=[load('support-data',db.from('nova_support').select('id,subject,kind,status,created_at').order('created_at',{ascending:false}).limit(50),rows=>listInto('support-data',rows,x=>{
 const card=rowText(x.subject+' · '+t(kindNames[x.kind]||x.kind)+' · '+t(x.status==='open'?'Открыто':'Закрыто')),thread=el('div');
 let timer=null,reading=false;const messages=el('div'),input=el('textarea');input.maxLength=2000;
 const stop=()=>{if(timer!==null){clearInterval(timer);timer=null}};
 const refresh=async()=>{if(!current()||!thread.isConnected){stop();return}if(reading||document.hidden||!navigator.onLine)return;reading=true;try{const {data,error}=await db.from('nova_support_messages').select('sender_id,body,created_at').eq('ticket_id',x.id).order('created_at',{ascending:false}).limit(100);if(!current()||!thread.isConnected)return;if(error)throw error;messages.replaceChildren(...(data||[]).reverse().map(m=>rowText(new Date(m.created_at).toLocaleString(locale)+' · '+(m.sender_id===id?'→ ':'← ')+m.body)))}catch(e){if(current())messages.textContent=t('Не удалось загрузить данные')}finally{reading=false}};
 const open=action(t('Открыть переписку'),()=>{if(!current())return;thread.hidden=!thread.hidden;if(thread.hidden){stop();return}void refresh();if(timer===null)timer=setInterval(refresh,30000)});
 thread.hidden=true;thread.append(messages,action(t('Обновить переписку'),()=>void refresh()));
 if(x.status==='open')thread.append(labeled(t('Сообщение'),input),action(t('Отправить'),()=>void extraWrite(async()=>{if(!current()||!input.value.trim())return;const {error}=await db.from('nova_support_messages').insert({ticket_id:x.id,body:input.value.trim()});if(!current())return;if(error)throw error;input.value='';void refresh()})));
 card.append(open,thread);
 if(role==='admin'&&x.status==='open')card.append(action(t('Закрыть обращение'),()=>void extraWrite(async()=>{const {error}=await db.from('nova_support').update({status:'closed'}).eq('id',x.id);if(error)throw error;void loadMarket()})));return card
 }))];
 if(role==='customer')tasks.push(load('market-cleaners',db.rpc('nova_market_cleaners'),async rows=>{
  const f=await db.from('nova_favorites').select('cleaner_id');if(!current())return;if(f.error){$('market-cleaners').textContent=t('Не удалось загрузить данные');return}const favorites=new Set((f.data||[]).map(x=>x.cleaner_id));
  listInto('market-cleaners',rows,x=>{const card=rowText(x.full_name+' · '+(x.reviews_count?x.rating+' ★ ('+x.reviews_count+')':t('Нет данных')));card.append(action(t(favorites.has(x.id)?'Убрать из избранного':'В избранное'),()=>void extraWrite(async()=>{const result=favorites.has(x.id)?await db.from('nova_favorites').delete().eq('cleaner_id',x.id):await db.from('nova_favorites').insert({cleaner_id:x.id});if(result.error)throw result.error;void loadMarket()})));return card});
 }));
 if(role==='cleaner'){
 tasks.push(load('slot-data',db.from('nova_slots').select('id,city,starts_at,ends_at').gte('ends_at',new Date().toISOString()).order('starts_at').limit(100),rows=>listInto('slot-data',rows,x=>{const card=rowText(cityNames[x.city]+' · '+new Date(x.starts_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'})+' – '+new Date(x.ends_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'}));card.append(action(t('Удалить'),()=>void extraWrite(async()=>{const {error}=await db.from('nova_slots').delete().eq('id',x.id);if(error)throw error;void loadMarket()})));return card})),
 load('job-data',db.rpc('nova_open_jobs'),rows=>listInto('job-data',rows,x=>{const card=rowText(cityNames[x.city]+' · '+(serviceName(services.find(s=>s.id===x.service_id))||x.service_id)+' · '+x.area+' m² · '+new Date(x.scheduled_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'}));card.append(action(t('Принять заказ'),()=>{if(confirm(t('Подтвердить принятие заказа?')))void extraWrite(async()=>{const {data,error}=await db.rpc('nova_claim_job',{p_order:x.id});if(error)throw error;if(!data)throw Error('Job unavailable');msg(t('Заказ принят'));void orders();void loadMarket()})}));return card})),
 load('staff-stats',db.from('orders').select('id,status',{count:'exact'}).eq('cleaner_id',id).eq('status','completed').limit(500),rows=>{$('staff-stats').textContent=t('Завершено')+': '+rows.length+(rows.length===500?'+':'')}));
 }
 if(role==='admin'){
 tasks.push(load('ops-data',db.from('nova_operations').select('id,kind,name,city,quantity,unit,notes,active').order('created_at',{ascending:false}).limit(200),rows=>{marketExport=rows;listInto('ops-data',rows,x=>{const card=el('article'),qty=el('input'),notes=el('textarea'),active=el('input');qty.type='number';qty.min='0';qty.max='1000000';qty.step='.01';qty.value=x.quantity;qty.disabled=x.kind==='inventory';notes.value=x.notes;notes.maxLength=1000;active.type='checkbox';active.checked=x.active;card.append(el('h3',x.name),el('p',t(kindNames[x.kind]||x.kind)+' · '+cityNames[x.city]+' · '+x.unit),labeled(t('Количество'),qty),labeled(t('Комментарий'),notes),labeled(t('Активен'),active),action(t('Сохранить запись'),()=>void extraWrite(async()=>{if(!qty.reportValidity())return;const {error}=await db.from('nova_operations').update({...(x.kind==='inventory'?{}:{quantity:Number(qty.value)}),notes:notes.value.trim(),active:active.checked}).eq('id',x.id);if(error)throw error;void loadMarket()})));if(x.kind==='inventory'&&x.active){const delta=el('input'),reason=el('input');delta.type='number';delta.step='.01';reason.maxLength=300;card.append(labeled(t('Приход (+) / списание (−)'),delta),labeled(t('Причина'),reason),action(t('Записать движение'),()=>void extraWrite(async()=>{const {error}=await db.rpc('nova_stock_move',{p_item:x.id,p_delta:Number(delta.value),p_reason:reason.value.trim()});if(error)throw error;void loadMarket();void loadGrowth()})))}return card})}),
 load('demand-data',db.rpc('nova_demand'),rows=>listInto('demand-data',rows,x=>rowText(x.service_id+' · '+cityNames[x.city]+' · '+x.orders_count))),
 load('audit-data',db.from('nova_audit').select('entity,operation,actor,record_id,created_at').order('created_at',{ascending:false}).limit(100),rows=>listInto('audit-data',rows,x=>rowText(new Date(x.created_at).toLocaleString(locale)+' · '+x.entity+' · '+x.operation+' · '+(x.record_id||'')))));
 }
 await Promise.all(tasks);
}
$('market-refresh').onclick=()=>void loadMarket();
$('slot-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.from('nova_slots').insert({city:$('slot-city').value,starts_at:georgiaISO($('slot-start').value),ends_at:georgiaISO($('slot-end').value)});if(error)throw error;e.target.reset();void loadMarket()})};
$('support-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.from('nova_support').insert({subject:$('support-subject').value.trim(),kind:$('support-kind').value});if(error)throw error;e.target.reset();void loadMarket()})};
$('ops-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.from('nova_operations').insert({kind:$('ops-kind').value,name:$('ops-name').value.trim(),city:$('ops-city').value,quantity:$('ops-kind').value==='inventory'?0:Number($('ops-qty').value),unit:$('ops-unit').value.trim(),notes:$('ops-notes').value.trim()});if(error)throw error;e.target.reset();void loadMarket();void loadGrowth()})};
$('market-export').onclick=()=>{if(roleOf(user)!=='admin'||recovery)return;const rows=[['kind','name','city','quantity','unit','notes','active'],...marketExport.map(x=>[x.kind,x.name,x.city,x.quantity,x.unit,x.notes,x.active])];saveBlob(new Blob(['\ufeff'+rows.map(x=>x.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'nova-operations.csv')};
async function refreshMFA(){if(!user||recovery||!db?.auth?.mfa)return;const id=user.id;try{const {data,error}=await db.auth.mfa.listFactors();if(error)throw error;if(user?.id!==id||recovery)return;const factor=data.totp?.find(f=>f.status==='verified');mfaOwner=id;mfaFactor=factor?.id||null;$('mfa-enroll').disabled=!!factor;if(factor){const level=await db.auth.mfa.getAuthenticatorAssuranceLevel();if(user?.id!==id||recovery)return;$('mfa-status').textContent=t(level.data?.currentLevel==='aal2'?'2FA подтверждена':'Для доступа подтвердите второй фактор')}}catch(e){fail(e)}}
$('mfa-enroll').onclick=()=>void extraWrite(async()=>{const id=user.id;if(mfaFactor) return;const {data,error}=await db.auth.mfa.enroll({factorType:'totp',friendlyName:'Nova Cleaning'});if(error)throw error;if(user?.id!==id||recovery)return;mfaFactor=data.id;mfaOwner=id;pendingMfa=true;$('mfa-cancel').hidden=false;$('mfa-secret').textContent=t('Введите секрет вручную в приложении-аутентификаторе')+': '+data.totp.secret;$('mfa-enroll').disabled=true});
$('mfa-verify').onclick=()=>void extraWrite(async()=>{if(!mfaFactor||mfaOwner!==user?.id||!/^\d{6}$/.test($('mfa-code').value))return;const {error}=await db.auth.mfa.challengeAndVerify({factorId:mfaFactor,code:$('mfa-code').value});if(error)throw error;$('mfa-secret').textContent='';$('mfa-code').value='';location.reload()},true);
$('access-retry').onclick=()=>{if(user)session(user)};


let growthVersion=0, pendingMfa=false;
function growthSession(changed){
 const role=roleOf(user);$('growth-section').hidden=!user||recovery||!['admin','customer'].includes(role);$('growth-admin').hidden=role!=='admin';
 if(changed||recovery||!user){++growthVersion;for(const key of ['plan-data','stock-data','forecast-data','review-summary','review-topics','source-data','funnel-data'])$(key).replaceChildren();$('plan-form').reset();$('backup-password').value='';$('backup-confirm').value='';$('marketing-source').value='';$('assistant-text').value='';pendingMfa=false;$('mfa-cancel').hidden=true}
 if(user&&!recovery&&changed&&['admin','customer'].includes(role))void loadGrowth();
}
async function loadGrowth(){
 if(!user||recovery||privateLocked)return;const id=user.id,role=roleOf(user),v=++growthVersion;const current=()=>user?.id===id&&v===growthVersion&&!recovery;
 async function load(key,request,draw){try{const {data,error}=await request;if(!current())return;if(error)throw error;draw(data)}catch(e){if(current())$(key).textContent=t('Не удалось загрузить данные')}}
 const tasks=[load('plan-data',db.from('nova_plans').select('id,customer_id,kind,name,total_visits,used_visits,expires_on,active').order('created_at',{ascending:false}).limit(100),rows=>listInto('plan-data',rows||[],x=>{
 const card=rowText(x.name+' · '+t(x.kind==='gift'?'Сертификат':'Абонемент')+' · '+t('Осталось уборок')+': '+(x.total_visits-x.used_visits)+' · '+x.expires_on+' · '+(x.active?'✓':'—'));
 if(role==='admin'&&x.active){const order=el('input');order.maxLength=36;card.append(el('small',x.customer_id),labeled(t('ID выполненного заказа'),order),action(t('Списать уборку'),()=>void extraWrite(async()=>{const {error}=await db.rpc('nova_use_plan',{p_plan:x.id,p_order:order.value.trim()});if(error)throw error;void loadGrowth()})),action(t('Удалить'),()=>{if(confirm(t('Удалить')+'?'))void extraWrite(async()=>{const {error}=await db.from('nova_plans').update({active:false}).eq('id',x.id);if(error)throw error;void loadGrowth()})}))}
 return card
 }))];
 if(role==='admin'){
 tasks.push(load('funnel-data',db.rpc('nova_customer_funnel'),rows=>{const x=rows?.[0];if(!x){$('funnel-data').textContent=t('Нет данных');return}const values=[['Всего заявок',x.total],['Подтверждены или выполнены',x.confirmed],['Выполнены',x.completed],['Отменены',x.cancelled],['Уникальные клиенты',x.customers],['Клиенты с двумя выполненными уборками и более',x.repeat_customers]];$('funnel-data').replaceChildren(...values.map(([label,n])=>rowText(t(label)+': '+n)))}));
  tasks.push(load('stock-data',db.from('nova_stock_moves').select('item_id,delta,balance,reason,created_at').order('created_at',{ascending:false}).limit(100),rows=>listInto('stock-data',rows||[],x=>rowText(x.item_id+' · '+x.delta+' · '+t('Остаток')+': '+x.balance+' · '+x.reason+' · '+new Date(x.created_at).toLocaleString(locale)))),
 load('forecast-data',db.rpc('nova_weekly_demand'),rows=>{const x=forecast(rows||[]);$('forecast-data').replaceChildren(rowText(t('Прогноз на следующую неделю')+': '+(x===null?t('Недостаточно истории для прогноза'):x)),el('p',t('Среднее за последние 4 завершённые недели')),...(rows||[]).map(row=>rowText(row.week+' · '+row.orders_count)))}),
 load('review-summary',db.rpc('nova_review_summary'),x=>{if(!x)return;$('review-summary').replaceChildren(rowText(t('Средняя оценка')+': '+(x.average??'—')),rowText(t('Низкие оценки')+': '+x.low),rowText(t('Высокие оценки')+': '+x.high))}),
 load('source-data',db.rpc('nova_marketing_summary'),rows=>listInto('source-data',rows||[],x=>rowText(x.source+' · '+x.orders_count+' / '+x.completed_count+' · '+money(Number(x.received))))));
 tasks.push((async()=>{try{const {data,error}=await db.from('reviews').select('comment').lte('rating',2).gte('created_at',new Date(Date.now()-90*86400000).toISOString()).order('created_at',{ascending:false}).limit(100);if(error||!current())return;const counts={quality:0,timing:0,price:0,communication:0};for(const x of data||[])for(const k of reviewTopics(x.comment))counts[k]++;$('review-topics').replaceChildren(el('p',t('Темы по ключевым словам, последние 100 низких оценок')),...Object.entries(counts).map(([k,n])=>rowText(t({quality:'Качество',timing:'Сроки',price:'Цена',communication:'Общение'}[k])+': '+n)))}catch{}})());
 }await Promise.all(tasks);
}
$('growth-refresh').onclick=()=>void loadGrowth();
$('plan-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.from('nova_plans').insert({customer_id:$('plan-customer').value.trim(),kind:$('plan-kind').value,name:$('plan-name').value.trim(),total_visits:Number($('plan-count').value),expires_on:$('plan-expiry').value});if(error)throw error;e.target.reset();void loadGrowth()})};
$('backup-export').onclick=()=>{if(!confirm(t('Скачать конфиденциальную выгрузку?')))return;void extraWrite(async()=>{const owner=user?.id;const password=$('backup-password').value;if(password.length<12||password!==$('backup-confirm').value)throw Error(t('Пароли не совпадают или слишком короткие'));$('backup-password').value='';$('backup-confirm').value='';const {data,error}=await db.rpc('nova_business_export');if(error)throw error;if(!data||user?.id!==owner||roleOf(user)!=='admin'||recovery)return;const encrypted=await encryptBackup(data,password);if(user?.id!==owner||roleOf(user)!=='admin'||recovery)return;saveBlob(new Blob([JSON.stringify(encrypted)],{type:'application/json'}),'nova-encrypted-'+new Date().toISOString().slice(0,10)+'.json')})};
$('mfa-cancel').onclick=()=>{if(!pendingMfa||!mfaFactor||mfaOwner!==user?.id||!confirm(t('Удалить выбранный фактор?')))return;void extraWrite(async()=>{const {error}=await db.auth.mfa.unenroll({factorId:mfaFactor});if(error)throw error;pendingMfa=false;mfaFactor=null;$('mfa-cancel').hidden=true;$('mfa-secret').textContent='';$('mfa-enroll').disabled=false})};


let businessVersion=0;
const hrNames={leave:'Отпуск',shift:'Смена',training:'Обучение',hiring:'Найм',partner:'Партнёрство',franchise:'Франшиза'};
const alertNames={unassigned:'Неназначенные заказы',upcoming:'Заказы в ближайшие сутки',hr_pending:'Ожидающие кадровые заявки',quality_pending:'Проверки качества',unpriced:'Заказы без итоговой цены'};
function businessSession(changed){
 const role=roleOf(user),admin=role==='admin';$('business-section').hidden=!user||recovery;$('business-admin').hidden=!admin;$('business-staff').hidden=!(admin||role==='cleaner');$('pay-form').hidden=!admin;$('doc-form').hidden=!admin;$('hr-employee-label').hidden=!admin;
 if(changed||recovery||!user){++businessVersion;for(const k of ['manager-data','margin-data','worklog-data','pay-data','hr-data','doc-data'])$(k).replaceChildren();for(const k of ['hr-form','doc-form','pay-form'])$(k).reset();$('pay-month').value=new Date(Date.now()+4*3600000).toISOString().slice(0,7);const kinds=admin?Object.keys(hrNames):role==='cleaner'?['leave','shift','training']:['hiring','partner','franchise'];$('hr-kind').replaceChildren(...kinds.map(k=>new Option(t(hrNames[k]),k)))}
 if(user&&!recovery&&changed)void loadBusiness();
}
async function loadBusiness(){
 if(!user||recovery||privateLocked)return;const id=user.id,role=roleOf(user),v=++businessVersion,admin=role==='admin',current=()=>user?.id===id&&v===businessVersion&&!recovery;
 async function load(key,req,draw){try{const {data,error}=await req;if(!current())return;if(error)throw error;draw(data)}catch(e){if(current())$(key).textContent=t('Не удалось загрузить данные')}}
 const tasks=[load('hr-data',db.from('nova_hr').select('id,employee_id,kind,title,details,starts_on,ends_on,status').order('created_at',{ascending:false}).limit(100),rows=>listInto('hr-data',rows||[],x=>{const card=rowText(t(hrNames[x.kind])+ ' · '+x.title+' · '+x.status);card.append(el('p',x.details),el('small',[x.starts_on,x.ends_on].filter(Boolean).join(' – ')));if(admin){card.append(el('small',x.employee_id));for(const [status,label] of [['approved','Одобрить'],['rejected','Отклонить'],['completed','Завершить']])card.append(action(t(label),()=>void extraWrite(async()=>{const {error}=await db.from('nova_hr').update({status}).eq('id',x.id);if(error)throw error;void loadBusiness()})))}return card})),
 load('doc-data',db.from('nova_documents').select('id,customer_id,kind,title,body,published').order('created_at',{ascending:false}).limit(100),rows=>listInto('doc-data',rows||[],x=>{const card=rowText(x.title+' · '+t(x.published?'Опубликовать':'Черновик'));card.append(el('p',x.body),action(t('Скачать документ'),()=>saveBlob(new Blob([x.title+'\n\n'+x.body],{type:'text/plain;charset=utf-8'}),'nova-document-'+x.id+'.txt')));if(admin)card.append(action(t(x.published?'Черновик':'Опубликовать'),()=>void extraWrite(async()=>{const {error}=await db.from('nova_documents').update({published:!x.published}).eq('id',x.id);if(error)throw error;void loadBusiness()})));return card}))];
 if(admin||role==='cleaner'){tasks.push(load('worklog-data',db.from('nova_worklog').select('order_id,cleaner_id,started_at,ended_at').order('started_at',{ascending:false}).limit(100),rows=>listInto('worklog-data',rows||[],x=>rowText(x.order_id+' · '+new Date(x.started_at).toLocaleString(locale)+' · '+(x.ended_at?hoursBetween(x.started_at,x.ended_at)+' '+t('Часы'):t('В работе'))))));const month=$('pay-month').value;if(validMonth(month))tasks.push(load('pay-data',db.rpc('nova_payroll_summary',{p_month:month+'-01'}),rows=>listInto('pay-data',rows||[],x=>rowText((admin?x.cleaner_id+' · ':'')+t('Расчётная сумма (не выплата)')+': '+money(Number(x.total))+' · '+t('Премия')+': '+money(Number(x.bonus))+' · '+t('Удержание')+': '+money(Number(x.deduction))))))}
 if(admin)tasks.push(load('manager-data',db.rpc('nova_manager_summary'),s=>listInto('manager-data',managerAlerts(s),x=>rowText(t(alertNames[x.key])+': '+x.count))),load('margin-data',db.rpc('nova_order_margin'),rows=>listInto('margin-data',rows||[],x=>rowText(x.order_id+' · '+money(Number(x.received))+' − '+money(Number(x.accrued))+' = '+money(Number(x.difference))))));
 await Promise.all(tasks)
}
$('business-refresh').onclick=()=>void loadBusiness();$('pay-month').onchange=()=>void loadBusiness();
$('hr-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const employee_id=roleOf(user)==='admin'?$('hr-employee').value.trim():user.id;const {error}=await db.from('nova_hr').insert({employee_id,kind:$('hr-kind').value,title:$('hr-title').value.trim(),details:$('hr-details').value.trim(),starts_on:$('hr-start').value||null,ends_on:$('hr-end').value||null});if(error)throw error;e.target.reset();msg(t('Заявка отправлена'));void loadBusiness()})};
$('doc-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const {error}=await db.from('nova_documents').insert({customer_id:$('doc-customer').value.trim()||null,kind:$('doc-kind').value,title:$('doc-title').value.trim(),body:$('doc-body').value.trim(),published:$('doc-published').checked});if(error)throw error;e.target.reset();void loadBusiness()})};
$('pay-form').onsubmit=e=>{e.preventDefault();void extraWrite(async()=>{const month=$('pay-month').value;if(!validMonth(month))return;const cleaner_id=$('pay-cleaner').value.trim(),p={bonus:Number($('pay-bonus').value),deduction:Number($('pay-deduction').value),note:$('pay-note').value.trim()};const old=await db.from('nova_payroll').select('id').eq('cleaner_id',cleaner_id).eq('month',month+'-01').maybeSingle();if(old.error)throw old.error;const {error}=old.data?await db.from('nova_payroll').update(p).eq('id',old.data.id):await db.from('nova_payroll').insert({...p,cleaner_id,month:month+'-01'});if(error)throw error;void loadBusiness()})};
function addBusinessOrder(card,o,role){
 const d=el('details');d.append(el('summary',t('Проверка администратора')));card.append(d);d.ontoggle=async()=>{if(!d.open||d.dataset.loaded)return;d.dataset.loaded='1';const id=user?.id;try{const {data,error}=await db.from('nova_inspections').select('score,passed,notes').eq('order_id',o.id).maybeSingle();if(error)throw error;if(user?.id!==id||recovery)return;if(data)d.append(el('p',data.score+' ★ · '+(data.passed?t('Проверка пройдена'):'—')),el('p',data.notes));
 if(role==='admin'){const score=picker([1,2,3,4,5].map(n=>[String(n),String(n)]),String(data?.score||5)),passed=el('input'),note=el('textarea');passed.type='checkbox';passed.checked=data?.passed??true;note.maxLength=1000;note.value=data?.notes||'';d.append(labeled(t('Оценка'),score),labeled(t('Проверка пройдена'),passed),labeled(t('Комментарий'),note),action(t('Сохранить запись'),()=>void extraWrite(async()=>{const patch={score:Number(score.value),passed:passed.checked,notes:note.value.trim()};const {error}=data?await db.from('nova_inspections').update(patch).eq('order_id',o.id):await db.from('nova_inspections').insert({...patch,order_id:o.id});if(error)throw error;msg(t('Проверка сохранена'));void orders()})));
 const code=el('input');code.maxLength=36;d.append(labeled(t('Код завершения'),code),action(t('Подтвердить код клиента'),()=>void extraWrite(async()=>{const {data,error}=await db.rpc('nova_verify_completion',{p_order:o.id,p_code:code.value.trim()});if(error)throw error;msg(t(data?'Код подтверждён':'Код неверен или уже использован'))})))}
 if(role==='customer'){const {data:code,error:e}=await db.from('nova_completion_codes').select('code,verified_at').eq('order_id',o.id).maybeSingle();if(e)throw e;if(user?.id!==id||recovery)return;if(code)d.append(el('p',t('Код завершения')+': '+(code.verified_at?t('Код подтверждён'):code.code)))}
 }catch(e){delete d.dataset.loaded;fail(e)}}
}

let publicRatingVersion=0;
async function loadPublicRatings(){
 if(!db)return;const v=++publicRatingVersion;
 try{const {data,error}=await db.rpc('nova_public_rating_summary');if(v!==publicRatingVersion)return;if(error)throw error;
 const rows=Array.isArray(data)?data:[],total=rows.reduce((a,x)=>a+Number(x.reviews_count),0);
 if(!total){$('public-rating-data').textContent=t('Пока нет опубликованных оценок');return}
 const average=rows.reduce((a,x)=>a+Number(x.rating)*Number(x.reviews_count),0)/total;
 $('public-rating-data').replaceChildren(el('h3',average.toFixed(1)+' / 5 ★'),el('p',t('Подтверждённые оценки')+': '+total),...rows.map(x=>rowText(x.rating+' ★ · '+x.reviews_count)));
 }catch(e){if(v===publicRatingVersion)$('public-rating-data').textContent=t('Не удалось загрузить данные')}
}
$('public-rating-refresh').onclick=()=>void loadPublicRatings();
function renderModeration(x){
 const card=rowText(x.rating+' / 5 ★ · '+x.order_id+' · '+(x.comment||''));
 if(!x.public_consent){card.append(el('small',t('Нет согласия на публикацию')));return card}
 for(const [publish,label] of [[true,'Опубликовать анонимную оценку'],[false,'Снять оценку с публикации']])card.append(action(t(label),()=>void extraWrite(async()=>{
 if(roleOf(user)!=='admin'||!confirm(t(label)+'?'))return;
 const {error}=await db.rpc('nova_moderate_rating',{p_review:x.id,p_publish:publish});if(error)throw error;
 msg(t('Данные обновлены'));void loadPublicRatings();
 })));
 return card;
}
function addOrderCosts(card,o){
 const details=el('details'),body=el('div');details.append(el('summary',t('Себестоимость заказа')),body);card.append(details);
 details.ontoggle=async()=>{if(!details.open||roleOf(user)!=='admin'||recovery||privateLocked||accessPending)return;
 const id=user.id,version=ordersVersion;const active=()=>user?.id===id&&roleOf(user)==='admin'&&!recovery&&!privateLocked&&!accessPending&&ordersVersion===version;
 body.textContent=t('Загрузка…');
 try{const {data,error}=await db.rpc('nova_order_cost_report',{p_order:o.id});if(!active())return;if(error)throw error;const x=data?.[0];if(!x){body.textContent=t('Нет данных');return}
 body.replaceChildren(rowText(t('Получено оплат')+': '+money(Number(x.received))),rowText(t('Начислено клинерам')+': '+money(Number(x.accrued))),rowText(t('Результат заказа до налогов')+': '+money(Number(x.net))),el('small',t('Суммы вводятся отдельно от общего учёта расходов. Не бухгалтерская прибыль.')));
 const fields={};for(const [k,label] of [['supplies','Материалы'],['transport','Транспорт'],['other','Прочее']]){const input=el('input');input.type='number';input.min='0';input.max='1000000';input.step='.01';input.value=x[k];fields[k]=input;body.append(labeled(t(label),input))}
 body.append(action(t('Сохранить себестоимость'),()=>void extraWrite(async()=>{if(!active())return;const p={};for(const [k,input] of Object.entries(fields)){if(!input.reportValidity()||input.value==='')throw Error(t('Проверьте сумму'));const n=parsePrice(input.value);if(n===null)throw Error(t('Проверьте сумму'));p[k]=n}
 const result=x.recorded?await db.from('nova_order_costs').update(p).eq('order_id',o.id).select('order_id').maybeSingle():await db.from('nova_order_costs').insert({order_id:o.id,...p}).select('order_id').maybeSingle();if(result.error)throw result.error;if(!result.data)throw Error(t('Нет доступа'));msg(t('Данные обновлены'));if(active())details.ontoggle();
 })));
 }catch(e){if(active())body.textContent=t('Не удалось загрузить данные')}
 };
}
let automationVersion=0,offerVersion=0,dispatchVersion=0;
function automationSession(changed){
 const role=roleOf(user),enabled=!!user&&!recovery&&!privateLocked&&!accessPending;
 $('personal-offers').hidden=!(enabled&&role==='customer');$('dispatch-section').hidden=!(enabled&&['admin','cleaner'].includes(role));
 if(changed||!enabled){++automationVersion;++offerVersion;++dispatchVersion;for(const k of ['offer-data','dispatch-data','dispatch-routes'])$(k).replaceChildren();$('dispatch-date').value=georgiaDay();}
 if(enabled&&changed){if(role==='customer')void loadOffers();else if(['admin','cleaner'].includes(role))void loadDispatch()}
}
async function loadOffers(){
 if(!user||roleOf(user)!=='customer'||recovery||privateLocked||accessPending)return;
 const id=user.id,v=++offerVersion,a=automationVersion,current=()=>user?.id===id&&v===offerVersion&&a===automationVersion&&!privateLocked&&!accessPending&&!recovery;
 $('offer-data').textContent=t('Загрузка…');
 try{const {data,error}=await db.rpc('nova_personal_offers');if(!current())return;if(error)throw error;
 listInto('offer-data',Array.isArray(data)?data:[],x=>{const card=rowText(x.code+' · '+x.discount_percent+'%'+(x.expires_at?' · '+new Date(x.expires_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'}):''));card.append(action(t('Применить предложение'),()=>{if(!current())return;$('booking-options').open=true;$('promo-code').value=x.code;$('promo-code').oninput();void $('promo-check').onclick();$('booking-section').scrollIntoView({behavior:'smooth'})}));return card});
 }catch(e){if(current())$('offer-data').textContent=t('Не удалось загрузить данные')}
}
async function loadDispatch(){
 if(!user||!['admin','cleaner'].includes(roleOf(user))||recovery||privateLocked||accessPending)return;
 const id=user.id,role=roleOf(user),day=$('dispatch-date').value,v=++dispatchVersion,a=automationVersion,current=()=>user?.id===id&&roleOf(user)===role&&v===dispatchVersion&&a===automationVersion&&!privateLocked&&!accessPending&&!recovery;
 $('dispatch-data').textContent=t('Загрузка…');$('dispatch-routes').replaceChildren();if(!/^\d{4}-\d{2}-\d{2}$/.test(day)){$('dispatch-data').textContent=t('Выберите дату');return}
 try{const {data,error}=await db.rpc('nova_dispatch_day',{p_day:day});if(!current())return;if(error)throw error;const all=Array.isArray(data)?data:[],rows=all.slice(0,200);
 listInto('dispatch-data',rows,x=>{const card=rowText(new Date(x.scheduled_at).toLocaleString(locale,{timeZone:'Asia/Tbilisi'})+' · '+(cityNames[x.city]||x.city)+' · '+(statusNames[x.status]||x.status));const alert=dispatchAlert(x);card.append(el('p',x.address));if(role==='admin'&&x.cleaner_id)card.append(el('small',x.cleaner_id));if(alert)card.append(el('strong',t({overdue:'Время начала прошло',unassigned:'Требуется назначение клинера',soon:'Начало в ближайшие 2 часа'}[alert])));return card});
 if(all.length>200)$('dispatch-data').prepend(el('p',t('Показаны первые 200 заказов')));
 for(const group of dispatchGroups(rows)){const links=routeLinks(group);if(!links.length)continue;const card=el('article');card.append(el('h3',(cityNames[group[0].city]||group[0].city)+' · '+group.length+' '+t('визитов')),el('small',role==='admin'?group[0].cleaner_id:''));for(const x of links){const link=el('a',t('Открыть маршрут')+' '+x.first+'–'+x.last);link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';const p=el('p');p.append(link);card.append(p)}$('dispatch-routes').append(card)}
 }catch(e){if(current())$('dispatch-data').textContent=t('Не удалось загрузить данные')}
}
$('offer-refresh').onclick=()=>void loadOffers();$('dispatch-refresh').onclick=()=>void loadDispatch();$('dispatch-date').onchange=()=>void loadDispatch();
$('dispatch-date').min=georgiaDay(Date.now()-30*86400000);$('dispatch-date').max=georgiaDay(Date.now()+90*86400000);
let overviewVersion=0;
function marketplaceSession(changed){
 const enabled=!!user&&roleOf(user)==='admin'&&!recovery&&!privateLocked&&!accessPending;
 $('marketplace-admin').hidden=!enabled;
 if(changed||!enabled){++overviewVersion;$('overview-data').replaceChildren();$('profit-data').replaceChildren();$('overview-date').value=georgiaDay()}
 if(enabled&&changed)void loadOverview();
}
function syncMobileNav(){const locked=privateLocked||accessPending||recovery;$('nav-account').href=user?'#account':'#auth';$('nav-book').hidden=locked||$('booking-section').hidden;$('nav-orders').hidden=locked||$('history').hidden}
async function loadOverview(){
 if(!user||roleOf(user)!=='admin'||privateLocked||accessPending||recovery)return;
 const id=user.id,v=++overviewVersion,valid=()=>user?.id===id&&roleOf(user)==='admin'&&v===overviewVersion&&!privateLocked&&!accessPending&&!recovery;
 const day=$('overview-date').value;
 $('overview-data').textContent=t('Загрузка…');$('profit-data').textContent=t('Загрузка…');
 try{const [daily,profits]=await Promise.all([db.rpc('nova_daily_overview',{p_day:day}),db.rpc('nova_service_profitability')]);if(!valid())return;
 if(daily.error||profits.error)throw daily.error||profits.error;
 const x=daily.data||{};const labels={total:'Заказы за день',unassigned:'Требуется назначение клинера',completed:'Завершено',late:'Время начала прошло',assigned_staff:'Назначенные сотрудники',available_staff:'Сотрудники с указанной доступностью',low_stock:'Позиций с остатком ≤ 2',received:'Получено оплат'};
 $('overview-data').replaceChildren(...Object.entries(labels).map(([k,label])=>rowText(t(label)+': '+(k==='received'?money(Number(x[k]||0)):Number(x[k]||0)))));
 const rows=Array.isArray(profits.data)?profits.data:[];listInto('profit-data',rows,r=>{const card=el('article');card.append(el('h3',serviceName(services.find(s=>s.id===r.service_id))||r.service_id),el('p',t('Завершено')+': '+r.completed_count+' · '+t('Учтена себестоимость')+': '+r.recorded_count),el('p',t('Получено оплат')+': '+money(Number(r.received))),el('p',t('Начислено клинерам')+': '+money(Number(r.accrued))),el('p',t('Внесённые затраты')+': '+money(Number(r.operating_cost))),el('strong',t('Результат заказа до налогов')+': '+money(Number(r.contribution))),el('p',t('Заказы с отрицательным денежным результатом')+': '+r.loss_count));return card});
 }catch(e){if(valid())for(const k of ['overview-data','profit-data'])$(k).textContent=t('Не удалось загрузить данные')}
}
$('overview-refresh').onclick=()=>void loadOverview();$('overview-date').onchange=()=>void loadOverview();
$('overview-date').value=georgiaDay();$('overview-date').min=georgiaDay(Date.now()-90*86400000);$('overview-date').max=georgiaDay(Date.now()+90*86400000);
function updateTarget(){const a=$('target-cost').value,b=$('target-margin').value;const result=a===''||b===''?null:targetPrice(Number(a),Number(b));$('target-price').textContent=result===null?t('Проверьте сумму'):money(result)}
$('target-cost').oninput=updateTarget;$('target-margin').oninput=updateTarget;updateTarget();
function theme(dark){document.documentElement.classList.toggle('nova-dark',dark);$('theme-toggle').setAttribute('aria-pressed',String(dark))}
try{theme(localStorage.getItem('nova-theme')==='dark')}catch{}
$('theme-toggle').onclick=()=>{const dark=!document.documentElement.classList.contains('nova-dark');theme(dark);try{localStorage.setItem('nova-theme',dark?'dark':'light')}catch{}};
$('dispatch-batch').onclick=()=>void extraWrite(async()=>{
 if(roleOf(user)!=='admin'||privateLocked||accessPending||recovery)return;
 const day=$('dispatch-date').value,id=user.id;if(day<georgiaDay()||!/^\d{4}-\d{2}-\d{2}$/.test(day)){msg(t('Выберите дату'));return}
 if(!confirm(t('Назначить доступных клинеров и подтвердить до 30 заказов на выбранную дату?')))return;
 const {data,error}=await db.rpc('nova_dispatch_batch',{p_day:day});if(user?.id!==id||privateLocked||accessPending||recovery)return;if(error)throw error;
 $('batch-result').textContent=t('Назначено')+': '+Number(data?.assigned||0)+' · '+t('Пропущено')+': '+Number(data?.skipped||0);void loadDispatch();void orders();
});
translatePage();

void init();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Service worker:',e));
