import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
process.env.NODE_ENV='test';
const {server,validate}=await import('./server.mjs');
test('accepts valid settings and strips unexpected keys',()=>{assert.deepEqual(validate({mood:'blue',latitude:56.5,admin:true}),{mood:'blue',latitude:56.5})});
test('rejects broken coordinates, moods and timezones',()=>{for(const p of [{latitude:91},{longitude:'84'},{mood:'bad'},{timezone:'bogus'},{sound:'true'},{volume:NaN}])assert.throws(()=>validate(p))});
test('requires three bounded metric records',()=>{assert.throws(()=>validate({metrics:[]}));assert.throws(()=>validate({metrics:Array(3).fill({label:'x',value:42,unit:''})}));assert.equal(validate({metrics:Array(3).fill({label:'<b>x</b>',value:'42',unit:'дня'})}).metrics.length,3)});

test('search redirects only to Google and preserves the full query', async t=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const query='Томск & погода + снег #1';
  const response=await fetch(`${origin}/search?q=${encodeURIComponent(query)}`,{redirect:'manual'});
  assert.equal(response.status,303);
  const destination=new URL(response.headers.get('location'));
  assert.equal(destination.origin,'https://www.google.com');
  assert.equal(destination.pathname,'/search');
  assert.deepEqual([...destination.searchParams],[['q',query]]);

  const empty=await fetch(`${origin}/search?q=++`,{redirect:'manual'});
  assert.equal(empty.status,303);
  assert.equal(empty.headers.get('location'),'/');
});
