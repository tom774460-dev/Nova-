import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validArea,estimate,bookingTime,bookingPayload} from '../booking.mjs';
test("area limits",()=>assert.ok((()=>validArea("1")===1&&validArea(10000)===10000&&validArea(0)===null&&validArea(1.5)===null&&validArea(10001)===null&&validArea("")===null)()));
test("estimate",()=>assert.ok((()=>estimate(2.35,50)===117.5&&estimate(0,50)===0&&estimate(null,50)===null&&estimate(-1,50)===null)()));
test("Georgia timezone",()=>assert.ok((()=>bookingTime("2027-01-02T09:00",0)==="2027-01-02T05:00:00.000Z")()));
test("date validation",()=>assert.ok((()=>bookingTime("2027-02-30T09:00",0)===null&&bookingTime("2027-01-02T09:00",Date.parse("2027-01-02T05:00:00Z"))===null&&bookingTime("",0)===null)()));
test("booking payload",()=>assert.ok((()=>{const f={area:"50",date:"2027-01-02T09:00",service:"a",city:"Tbilisi",address:" Main st ",notes:" ",payment:"cash"};const p=bookingPayload(f,[{id:"a"}],0);return p.address==="Main st"&&p.notes===null&&p.area===50&&p.scheduled_at==="2027-01-02T05:00:00.000Z"&&!Object.hasOwn(p,"final_price")})()));
test("invalid bookings",()=>assert.ok((()=>{const f={area:"50",date:"2027-01-02T09:00",service:"a",city:"Tbilisi",address:"Main",notes:"",payment:"cash"};return [{address:" "},{area:"1.5"},{service:"b"},{city:"Other"},{payment:"card"},{notes:"x".repeat(1001)}].every(p=>{try{bookingPayload({...f,...p},[{id:"a"}],0);return false}catch{return true}})})()));
