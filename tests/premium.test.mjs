import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seriesDates,csvCell,validPhoto} from '../premium.mjs';
test("weekly series",()=>assert.ok((()=>seriesDates("2027-01-02T05:00:00Z",7,3)[2]==="2027-01-16T05:00:00.000Z")()));
test("series limit",()=>assert.ok((()=>{try{seriesDates("2027-01-02T05:00:00Z",7,9);return false}catch{return true}})()));
test("csv injection",()=>assert.ok((()=>csvCell(" =1+1")==="\"' =1+1\""&&csvCell('a"b')==='"a""b"')()));
test("photo bounds",()=>assert.ok((()=>validPhoto({type:"image/jpeg",size:2097152})&&!validPhoto({type:"image/svg+xml",size:1})&&!validPhoto({type:"image/png",size:2097153}))()));