import {test} from 'node:test';
import assert from 'node:assert/strict';
import {taskSummary} from '../js/data-core.mjs';
test('task summaries count only pending deadlines and ignore malformed records',()=>{
 const input=[{text:'late',due:'2026-11-03',important:true},{text:'today',due:'2026-11-04'},{text:'done',done:true,due:'2026-01-01'},{text:'bad date',due:'2026-02-30'},null,{text:''}];const copy=JSON.stringify(input);assert.deepEqual(taskSummary(input,'2026-11-04'),{total:4,completed:1,pending:3,overdue:1,dueToday:1,undated:1,important:1});assert.equal(JSON.stringify(input),copy);assert.throws(()=>taskSummary(input,'2026-02-30'),RangeError);assert.equal(taskSummary(null,'2026-11-04').total,0);
});
