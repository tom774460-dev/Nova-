import {test} from 'node:test';import assert from 'node:assert/strict';import {hoursBetween,validMonth,managerAlerts} from '../business.mjs';
test('work hours',()=>assert.equal(hoursBetween('2027-01-01T10:00Z','2027-01-01T11:30Z'),1.5));
test('invalid time',()=>assert.equal(hoursBetween('2027-01-01T10:00Z','2027-01-01T09:00Z'),null));
test('payroll month',()=>{assert.ok(validMonth('2027-01'));assert.ok(!validMonth('2027-13'))});
test('manager alerts',()=>assert.deepEqual(managerAlerts({unassigned:2,upcoming:0}),[{key:'unassigned',count:2}]));
