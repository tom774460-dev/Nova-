export function validArea(value){const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=10000?n:null}

export function estimate(rate,area){const n=validArea(area);const r=Number(rate);return n!==null&&rate!==null&&rate!==''&&Number.isFinite(r)&&r>=0?Math.round(r*n*100)/100:null}

export function bookingTime(value,now=Date.now()){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;const t=Date.parse(value+':00+04:00');if(!Number.isFinite(t)||t<=now||new Date(t+14400000).toISOString().slice(0,16)!==value)return null;return new Date(t).toISOString()}

export function bookingPayload(fields,services,now=Date.now()){const area=validArea(fields.area),scheduled_at=bookingTime(fields.date,now),address=fields.address.trim(),notes=fields.notes.trim();if(!services.some(s=>s.id===fields.service))throw Error('Выберите доступную услугу');if(!['Tbilisi','Batumi'].includes(fields.city))throw Error('Выберите город');if(area===null)throw Error('Введите целую площадь от 1 до 10 000 м²');if(!scheduled_at)throw Error('Выберите будущую дату и время по Грузии');if(!address||address.length>300||notes.length>1000)throw Error('Проверьте адрес и комментарий');if(!['cash','transfer'].includes(fields.payment))throw Error('Выберите способ оплаты');return {service_id:fields.service,city:fields.city,address,area,scheduled_at,notes:notes||null,payment_method:fields.payment}}

export function reminderICS(id,scheduled,now=Date.now()){
 const time=Date.parse(scheduled);if(!/^[a-zA-Z0-9-]{1,64}$/.test(id)||!Number.isFinite(time)||time<=now)throw Error('Invalid reminder');
 const stamp=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nova Cleaning//Booking reminder//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+id+'@nova-cleaning','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(time),'SUMMARY:Nova Cleaning','BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:Nova Cleaning','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
