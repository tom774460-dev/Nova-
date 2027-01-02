import {test} from 'node:test';import assert from 'node:assert/strict';import {addonTotal,recommendService,georgiaISO} from '../market.mjs';
test('add-on total',()=>assert.equal(addonTotal(['oven','fridge']),35));
test('reject duplicate add-ons',()=>assert.throws(()=>addonTotal(['oven','oven'])));
test('reject unknown add-on',()=>assert.throws(()=>addonTotal(['constructor'])));
test('recommendations',()=>assert.equal(recommendService('dirty'),'deep'));
test('availability timezone',()=>assert.equal(georgiaISO('2027-01-02T12:00'),'2027-01-02T08:00:00.000Z'));

test('reject invalid calendar date',()=>assert.throws(()=>georgiaISO('2027-02-30T10:00')));
