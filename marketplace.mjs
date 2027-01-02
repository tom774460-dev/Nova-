import {estimate} from './booking.mjs';
export const packages={standard:[],premium:['fridge','oven'],vip:['fridge','oven','windows']};
export function cityPricing(service,city){if(!service||!['Tbilisi','Batumi'].includes(city))return null;
 const rate=Number(city==='Batumi'?(service.batumi_rate??service.rate):service.rate),minimum=Number((city==='Batumi'?service.minimum_batumi:service.minimum_tbilisi)??0);
 return Number.isFinite(rate)&&rate>=0&&Number.isFinite(minimum)&&minimum>=0?{rate,minimum}:null}
export function baseQuote(service,city,area){const p=cityPricing(service,city);if(!p)return null;const n=estimate(p.rate,area);return n===null?null:Math.max(n,p.minimum)}
export function roomEstimate(rooms,baths){if(![rooms,baths].every(x=>Number.isInteger(x)&&x>=1&&x<=20))return null;return 18*rooms+6*baths+12}
export function targetPrice(cost,margin){if(!Number.isFinite(cost)||cost<0||!Number.isFinite(margin)||margin<0||margin>=100)return null;return Math.ceil(cost/(1-margin/100)*100)/100}
export function selectedPackage(keys){return Object.keys(packages).find(k=>packages[k].length===keys.length&&packages[k].every(x=>keys.includes(x)))||'custom'}
