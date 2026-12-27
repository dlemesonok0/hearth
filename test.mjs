import {test} from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
const {validate}=await import('./server.mjs');
test('accepts valid settings and strips unexpected keys',()=>{assert.deepEqual(validate({mood:'blue',latitude:56.5,admin:true}),{mood:'blue',latitude:56.5})});
test('rejects broken coordinates, moods and timezones',()=>{for(const p of [{latitude:91},{longitude:'84'},{mood:'bad'},{timezone:'bogus'},{sound:'true'},{volume:NaN}])assert.throws(()=>validate(p))});
test('requires three bounded metric records',()=>{assert.throws(()=>validate({metrics:[]}));assert.throws(()=>validate({metrics:Array(3).fill({label:'x',value:42,unit:''})}));assert.equal(validate({metrics:Array(3).fill({label:'<b>x</b>',value:'42',unit:'дня'})}).metrics.length,3)});
