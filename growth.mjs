export function forecast(rows){const v=rows.map(x=>Number(x.orders_count));if(v.length<4||v.some(x=>!Number.isFinite(x)||x<0)||v.reduce((a,b)=>a+b,0)<8)return null;return Math.round(v.slice(-4).reduce((a,b)=>a+b,0)/4)}
export function reviewTopics(text){const x=String(text||'').toLowerCase();return Object.entries({quality:/гряз|качеств|пятн|dirty|quality|stain|ჭუჭყ|ხარისხ/,timing:/опозд|время|late|delay|time|დაგვიან|დრო/,price:/дорог|цен|price|cost|expensive|ფას/,communication:/общен|ответ|rude|reply|communicat|კომუნიკ|პასუხ/}).filter(([,re])=>re.test(x)).map(([key])=>key)}
export function assistantIntent(text){const q=String(text||'').toLowerCase();if(/ремонт|renovat|construction|რემონტ/.test(q))return 'renovation';if(/офис|office|ოფის/.test(q))return 'office';if(/диван|мебел|sofa|upholster|ავეჯ/.test(q))return 'upholstery';if(/окн|window|ფანჯ/.test(q))return 'windows';if(/генеральн|гряз|deep|dirty|heavy|ღრმა|ჭუჭყ/.test(q))return 'deep';if(/уборк|clean|დასუფთავ/.test(q))return 'regular';return null}
export function marketingSource(v){return /^[A-Za-z0-9_-]{1,40}$/.test(v||'')?v.toLowerCase():null}
export async function encryptBackup(data,password){
 if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Invalid backup passphrase');
 const encoder=new TextEncoder(),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=250000;
 const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt']);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(data)));
 const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
 return {format:'nova-encrypted-export-v1',kdf:'PBKDF2-SHA256',iterations,salt:hex(salt),iv:hex(iv),ciphertext:hex(cipher)};
}
export async function decryptBackup(envelope,password){
 if(envelope?.format!=='nova-encrypted-export-v1'||envelope.kdf!=='PBKDF2-SHA256'||envelope.iterations!==250000||!/^[0-9a-f]{32}$/.test(envelope.salt)||!/^[0-9a-f]{24}$/.test(envelope.iv)||typeof envelope.ciphertext!=='string'||! /^(?:[0-9a-f]{2})+$/.test(envelope.ciphertext))throw Error('Invalid backup');
 const bytes=x=>Uint8Array.from(x.match(/../g),b=>parseInt(b,16)),material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(envelope.salt),iterations:envelope.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(envelope.iv)},key,bytes(envelope.ciphertext));
 return JSON.parse(new TextDecoder().decode(plain));
}
