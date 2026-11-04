import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextOccurrence} from '../js/data-core.mjs';
test('recurrence jumps skip invalid month days and century leap gaps',()=>{
 assert.equal(nextOccurrence({date:'2026-01-31',repeat:'monthly'},'2026-02-01'),'2026-03-31');assert.equal(nextOccurrence({date:'2026-11-04',repeat:'weekly'},'2026-11-04'),'2026-11-11');assert.equal(nextOccurrence({date:'2027-01-01',repeat:'yearly'},'2026-01-01'),'2027-01-01');assert.equal(nextOccurrence({date:'9999-12-31',repeat:'weekly'},'9999-12-31'),null);
 const Original=globalThis.Date;let calls=0;let result;
 try{globalThis.Date=class extends Original{constructor(...args){super(...args);calls++;}};result=nextOccurrence({date:'2096-02-29',repeat:'yearly'},'2099-03-01');}
 finally{globalThis.Date=Original;}
 assert.equal(result,'2104-02-29');assert.ok(calls<=32,`unexpectedly scanned daily dates: ${calls}`);
});
