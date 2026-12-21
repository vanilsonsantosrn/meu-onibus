import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import worker,{localClock} from '../src/worker.js';
import {createDB} from './d1-adapter.js';
import {buildSnapshot,validSnapshot,offlineSearch} from '../public/offline.js';

test('sincronização autenticada: programação completa, somente dados públicos, sem lançar consultas',async()=>{
 const DB=createDB(),env={DB},origin='https://test.example';
 DB.sql.exec(readFileSync(new URL('../importar_horarios_dezembro.sql',import.meta.url),'utf8'));
 const call=async(path,method='GET',body,cookie)=>{const r=await worker.fetch(new Request(origin+'/api'+path,{method,headers:{origin,...(body?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{}),'cf-connecting-ip':'127.0.0.9'},body:body?JSON.stringify(body):undefined}),env);return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],cache:r.headers.get('cache-control')}};
 assert.equal((await call('/offline/snapshot')).status,401);
 const phone='84999991234',name='Passageiro PRIVADO teste';
 const registration=await call('/passenger','POST',{name,phone,residence_id:1,consent:true});assert.equal(registration.status,200);
 const result=await call('/offline/snapshot','GET',null,registration.cookie);assert.equal(result.status,200);assert.match(result.cache,/no-store/);assert.equal(result.data.rows.length,68);
 const pub=(await call('/public')).data;
 const snapshot=buildSnapshot({...pub,passenger:{name,phone}},result.data);
 assert.ok(validSnapshot(snapshot));assert.equal(snapshot.rows.length,68);assert.equal(snapshot.publicData.banners.length,0);assert.equal(snapshot.publicData.residenceOptions.length,0);
 for(const any of [result.data,snapshot]){const json=JSON.stringify(any);assert.ok(!json.includes(name));assert.ok(!json.includes(phone));assert.ok(!json.includes(registration.cookie))}
 assert.equal(DB.sql.prepare('SELECT COUNT(*) total FROM searches').get().total,0);
 const city=n=>pub.cities.find(c=>c.name===n).id;
 const clock={date:'2026-12-21',time:'06:00'};
 const query={origin:city('Arez'),destination:city('Natal'),date:clock.date};
 assert.deepEqual(offlineSearch(snapshot,query,clock).rows.map(x=>x.departure),['08:50','10:00','13:00','14:30']);
 assert.deepEqual(offlineSearch(snapshot,{...query,includePast:true},clock).rows.map(x=>x.departure),['04:50','05:50','08:50','10:00','13:00','14:30']);
 assert.deepEqual(offlineSearch(snapshot,{...query,date:'2026-12-27'},clock).rows.map(x=>x.departure),['04:50','13:45']);
 assert.deepEqual(offlineSearch(snapshot,{...query,date:'2026-12-26'},clock).rows.map(x=>x.departure),['04:50','05:50','08:50','10:00','13:00','14:30']);
 const day=localClock().date;
 const online=await call('/search','POST',{...query,date:day,includePast:true,refresh:true},registration.cookie);
 const offline=offlineSearch(snapshot,{...query,date:day,includePast:true});
 assert.deepEqual(offline.rows.map(x=>x.id).sort(),online.data.rows.map(x=>x.id).sort());
 const holiday={...snapshot,holidays:[{id:1,date:clock.date,name:'Feriado teste',city_id:query.origin}]};
 assert.equal(offlineSearch(holiday,query,clock).rows.length,0);
 assert.equal(offlineSearch(holiday,query,clock).holidays.length,1);
 assert.throws(()=>offlineSearch(snapshot,{...query,date:'2026-12-20'},clock));
 assert.throws(()=>offlineSearch(snapshot,{...query,destination:query.origin},clock));
 const stamp=result.data.lastUpdated;
 await new Promise(r=>setTimeout(r,25));DB.sql.exec("UPDATE schedules SET departure='04:51' WHERE id=1");
 const updated=(await call('/offline/snapshot','GET',null,registration.cookie)).data;
 assert.notEqual(updated.lastUpdated,stamp);assert.equal(updated.rows.find(x=>x.id===1).departure,'04:51');
});

test('service worker: instala shell, abre a home offline e não intercepta admin/API',async()=>{
 const handlers={},files=new Map(),deleted=[];
 const cache={addAll:async paths=>paths.forEach(path=>files.set(path,new Response('cached:'+path))),match:async path=>files.get(path)?.clone(),put:async(path,r)=>files.set(path,r)};
 const context={self:{addEventListener:(n,fn)=>handlers[n]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async()=>cache,keys:async()=>['meu-onibus-shell-v2','other-cache'],delete:async k=>deleted.push(k)},location:{origin:'https://test.example'},URL,Response,AbortController,setTimeout,clearTimeout,fetch:async()=>{throw Error('offline')}};
 runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),context);
 const trigger=async(type)=>{let promise;handlers[type]({waitUntil:p=>promise=p});await promise};
 await trigger('install');assert.ok(files.has('/offline.js'));assert.ok(files.has('/icon-192.png'));assert.ok(!files.has('/admin'));await trigger('activate');assert.deepEqual(deleted,['meu-onibus-shell-v2']);
 const request=(path,mode='navigate',method='GET')=>{let response;handlers.fetch({request:{url:'https://test.example'+path,mode,method},respondWith:p=>response=p});return response};
 assert.equal(await (await request('/')).text(),'cached:/');
 assert.equal(await (await request('/offline.js','cors')).text(),'cached:/offline.js');
 assert.equal(request('/api/offline/snapshot'),undefined);assert.equal(request('/api/passenger'),undefined);assert.equal(request('/admin'),undefined);assert.equal(request('/','cors','POST'),undefined);
});
