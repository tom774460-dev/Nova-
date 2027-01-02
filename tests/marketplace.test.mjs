import test from 'node:test';import assert from 'node:assert/strict';import {cityPricing,baseQuote,roomEstimate,targetPrice,selectedPackage} from '../marketplace.mjs';
test('city fallback preserves base price',()=>assert.deepEqual(cityPricing({rate:2.5},'Batumi'),{rate:2.5,minimum:0}));
test('city minimum is base amount before discounts and extras',()=>{const s={rate:2.5,batumi_rate:3,minimum_tbilisi:60,minimum_batumi:75};assert.equal(baseQuote(s,'Tbilisi',10),60);assert.equal(baseQuote(s,'Batumi',30),90);assert.equal(baseQuote(s,'Batumi',10),75);assert.equal(baseQuote(s,'Batumi',0),null)});
test('explicit zero Batumi rate is not fallback',()=>assert.equal(cityPricing({rate:3,batumi_rate:0},'Batumi').rate,0));
test('room estimate is only an approximate area',()=>{assert.equal(roomEstimate(2,1),54);assert.equal(roomEstimate(0,1),null)});
test('margin formula and invalid inputs',()=>{assert.equal(targetPrice(80,20),100);assert.equal(targetPrice(80,100),null);assert.equal(targetPrice(-1,20),null)});
test('package is derived from exact selected extras',()=>{assert.equal(selectedPackage(['oven','fridge']),'premium');assert.equal(selectedPackage(['windows']),'custom');assert.equal(selectedPackage([]),'standard')});
