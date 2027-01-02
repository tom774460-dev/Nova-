export const georgiaDay=(ms=Date.now())=>new Date(ms+14400000).toISOString().slice(0,10);
export function dispatchGroups(rows){
 const groups=new Map();
 for(const row of rows){if(!row.cleaner_id||!['Tbilisi','Batumi'].includes(row.city)||!['confirmed','in_progress'].includes(row.status)||!row.address?.trim()||!Number.isFinite(Date.parse(row.scheduled_at)))continue;
 const key=row.cleaner_id+'|'+row.city; if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}
 return [...groups.values()].map(group=>group.sort((a,b)=>Date.parse(a.scheduled_at)-Date.parse(b.scheduled_at)||String(a.id).localeCompare(String(b.id))));
}
export function routeLinks(group){
 const links=[];for(let i=0;i<group.length;i+=4){const chunk=group.slice(i,i+5);if(chunk.length<2)break;
 const points=chunk.map(r=>r.address.trim()+', '+r.city+', Georgia');
 const url=new URL('https://www.google.com/maps/dir/');url.searchParams.set('api','1');url.searchParams.set('origin',points[0]);url.searchParams.set('destination',points.at(-1));url.searchParams.set('travelmode','driving');if(points.length>2)url.searchParams.set('waypoints',points.slice(1,-1).join('|'));
 if(url.href.length<=2048)links.push({url:url.href,first:i+1,last:i+chunk.length});else for(let j=0;j<chunk.length-1;j++){const short=new URL('https://www.google.com/maps/dir/');short.searchParams.set('api','1');short.searchParams.set('origin',points[j]);short.searchParams.set('destination',points[j+1]);short.searchParams.set('travelmode','driving');if(short.href.length<=2048)links.push({url:short.href,first:i+j+1,last:i+j+2})}
 }return links;
}
export function dispatchAlert(row,now=Date.now()){
 const delta=Date.parse(row.scheduled_at)-now;
 if(!Number.isFinite(delta))return '';
 if(row.status==='in_progress')return '';
 if(delta<0)return 'overdue';
 if(!row.cleaner_id)return 'unassigned';
 if(delta<=7200000)return 'soon';
 return '';
}
