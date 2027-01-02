export function inquiryLink({service,city,area,amount,extras=[],label='Cleaning inquiry',estimateLabel='Estimated total',extrasLabel='Extras'}){
 const url=new URL('https://wa.me/995599531397');
 const lines=[label,service,city,area+' m²',estimateLabel+': '+amount+' GEL'];
 if(extras.length)lines.push(extrasLabel+': '+extras.join(', '));
 url.searchParams.set('text',lines.join('\n'));return url.href;
}
export function calendarLink(start){
 const ms=Date.parse(start);if(!Number.isFinite(ms))return null;
 const stamp=x=>new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const u=new URL('https://calendar.google.com/calendar/render');u.searchParams.set('action','TEMPLATE');u.searchParams.set('text','Nova Cleaning');u.searchParams.set('dates',stamp(ms)+'/'+stamp(ms+3*3600000));u.searchParams.set('ctz','Asia/Tbilisi');return u.href;
}
export function receiptPDF(data){
 const id=String(data?.order_id??''),amount=Number(data?.amount),date=new Date(data?.received_at),method=String(data?.payment_method??'');
 if(!/^[0-9a-f-]{36}$/i.test(id)||data.amount==null||!Number.isFinite(amount)||amount<0||amount>1000000||!Number.isFinite(date.getTime())||!['cash','transfer'].includes(method))throw Error('Invalid payment record');
 const lines=['NOVA CLEANING','Payment confirmation - not a tax invoice','Order: '+id,'Amount: '+amount.toFixed(2)+' GEL','Recorded at: '+date.toISOString(),'Method: '+method,'Contact: cleaning.nova@yahoo.com'];
 const stream='BT /F1 15 Tf 52 770 Td '+lines.map((x,i)=>(i?'0 -32 Td ':'')+'('+x+') Tj').join('\n')+' ET\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let out='%PDF-1.4\n';const offsets=[0];objects.forEach((x,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+x+'\nendobj\n'});const xref=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return new TextEncoder().encode(out);
}
