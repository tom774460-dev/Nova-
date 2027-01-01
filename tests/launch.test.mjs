import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sameDates,withinHorizon} from '../launch.mjs';
test("retry verification",()=>assert.ok((()=>sameDates(["2027-01-02T05:00Z","2027-01-09T05:00Z"],["2027-01-09T09:00+04:00","2027-01-02T05:00:00.000Z"])&&!sameDates(["2027-01-02T05:00Z"],[])&&!sameDates(["bad"],["bad"]))()));
test("booking horizon",()=>assert.ok((()=>withinHorizon("2027-01-02T05:00Z",Date.parse("2027-01-01T00:00Z"))&&!withinHorizon("2028-01-02T05:00Z",Date.parse("2027-01-01T00:00Z")))()));