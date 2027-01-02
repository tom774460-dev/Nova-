import {test} from 'node:test';import assert from 'node:assert/strict';import {forecast,reviewTopics,assistantIntent,marketingSource} from '../growth.mjs';
test('forecast needs data',()=>assert.equal(forecast([{orders_count:0},{orders_count:0},{orders_count:0},{orders_count:0}]),null));
test('forecast last four weeks',()=>assert.equal(forecast([0,4,6,8,10].map(orders_count=>({orders_count}))),7));
test('review topic tagging',()=>assert.deepEqual(reviewTopics('Late, poor quality'),['quality','timing']));
test('assistant intents',()=>assert.equal(assistantIntent('уборка после ремонта'),'renovation'));
test('unknown assistant input',()=>assert.equal(assistantIntent('xyz'),null));
test('marketing validation',()=>{assert.equal(marketingSource('Instagram'),'instagram');assert.equal(marketingSource('<script>'),null)});
