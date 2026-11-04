import {test} from 'node:test';
import assert from 'node:assert/strict';
import {upcomingEvents} from '../js/data-core.mjs';
test('upcoming events project recurring dates in stable all-day/time order',()=>{
 const input=[{id:'late',text:'Weekly',date:'2026-11-04',time:'15:00',repeat:'weekly',secret:'hidden'},{id:'all',text:'Today',date:'2026-11-04'},{id:'old',text:'Past',date:'2026-11-01'}];const before=JSON.stringify(input);const rows=upcomingEvents(input,'2026-11-04',8);assert.deepEqual(rows.map(x=>[x.id,x.date]),[['all','2026-11-04'],['late','2026-11-04'],['late','2026-11-11']]);assert.equal(rows[0].time,null);assert.equal(JSON.stringify(rows).includes('hidden'),false);assert.equal(JSON.stringify(input),before);assert.equal(upcomingEvents(input,'2026-11-04',8,1).length,1);assert.deepEqual(upcomingEvents(input,'2026-11-04',0),[]);assert.throws(()=>upcomingEvents(input,'bad'),RangeError);
});
