import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discounted,validPromo,monthBounds} from '../features.mjs';
test("discount",()=>assert.ok((()=>discounted(100,25)===75&&discounted(123.45,10)===111.11&&discounted(10,100)===0)()));
test("promo format",()=>assert.ok((()=>validPromo(" nova_25 ")&&!validPromo("a b")&&!validPromo(""))()));
test("Georgia month",()=>assert.ok((()=>monthBounds("2027-01")[0]==="2026-12-31T20:00:00.000Z"&&monthBounds("2027-12")[1]==="2027-12-31T20:00:00.000Z")()));