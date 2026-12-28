import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const data=process.env.DATA_DIR||path.join(root,'data');
await mkdir(data,{recursive:true});
const defaults={mood:'cozy',scene:'auto',sound:false,volume:20,city:'Томск',latitude:56.50,longitude:84.97,timezone:'Asia/Tomsk',metrics:[{label:'Фокус на сегодня',value:'Жить чуть медленнее',unit:''},{label:'Маленькие победы',value:'3',unit:'за сегодня'},{label:'До следующего приключения',value:'12',unit:'дней'}]};
let state={...defaults};
try{state={...defaults,...JSON.parse(await readFile(path.join(data,'state.json'),'utf8'))}}catch(e){if(e.code!=='ENOENT')throw e}
export function validate(input){
 const out={};
 for(const [k,allowed] of Object.entries({mood:['cozy','calm','blue','energy'],scene:['auto','clear','rain','snow','fire']}))if(k in input){if(!allowed.includes(input[k]))throw Error(k);out[k]=input[k]}
 if('sound'in input){if(typeof input.sound!=='boolean')throw Error('sound');out.sound=input.sound}
 for(const [k,min,max] of [['volume',0,100],['latitude',-90,90],['longitude',-180,180]])if(k in input){if(typeof input[k]!=='number'||!Number.isFinite(input[k])||input[k]<min||input[k]>max)throw Error(k);out[k]=input[k]}
 if('city'in input){if(typeof input.city!=='string'||!input.city.trim()||input.city.length>80)throw Error('city');out.city=input.city.trim()}
 if('timezone'in input){new Intl.DateTimeFormat('ru',{timeZone:input.timezone});out.timezone=input.timezone}
 if('metrics'in input){if(!Array.isArray(input.metrics)||input.metrics.length!==3)throw Error('metrics');out.metrics=input.metrics.map(m=>{for(const k of ['label','value','unit'])if(typeof m[k]!=='string'||m[k].length>100)throw Error('metrics');return {label:m.label,value:m.value,unit:m.unit}})}
 return out;
}
let cache=null,cacheKey='',cacheAt=0,queue=Promise.resolve();
const json=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
export const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/search'&&req.method==='GET'){
 const query=url.searchParams.get('q')?.trim();
 const destination=new URL('https://www.google.com/search');
 if(query)destination.searchParams.set('q',query);
 res.writeHead(303,{'Location':query?destination.href:'/','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
 return res.end();
 }
 if(url.pathname==='/api/state'&&req.method==='GET')return json(res,200,state);
 if(url.pathname==='/api/state'&&req.method==='PATCH'){
 let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)return json(res,413,{error:'Слишком большой запрос'})}
 let patch;try{patch=validate(JSON.parse(body))}catch{return json(res,400,{error:'Проверь значения настроек'})}
 const operation=queue.then(async()=>{const next={...state,...patch};await writeFile(path.join(data,'state.tmp'),JSON.stringify(next));await rename(path.join(data,'state.tmp'),path.join(data,'state.json'));state=next});queue=operation.catch(()=>{});await operation;return json(res,200,state);
 }
 if(url.pathname==='/api/weather'&&req.method==='GET'){
 const key=`${state.latitude},${state.longitude}`;
 if(cache&&key===cacheKey&&Date.now()-cacheAt<600000)return json(res,200,{...cache,stale:false});
 try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${state.latitude}&longitude=${state.longitude}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&daily=sunrise,sunset&hourly=temperature_2m,precipitation_probability&forecast_days=2&timezone=auto`,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('weather');cache=await r.json();cacheKey=key;cacheAt=Date.now();return json(res,200,{...cache,stale:false})}catch{if(cache&&cacheKey===key)return json(res,200,{...cache,stale:true});return json(res,503,{error:'Погода временно недоступна'})}
 }
 if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
 const files={'/':'index.html','/control':'index.html','/app.js':'app.js','/style.css':'style.css'};const file=files[url.pathname];if(!file)return json(res,404,{error:'Not found'});
 const content=await readFile(path.join(root,'public',file));res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(content);
 }catch(e){console.error(e.message);json(res,500,{error:'Не удалось выполнить запрос'})}
});
if(process.env.NODE_ENV!=='test')server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log(`Hearth: http://${process.env.HOST||'127.0.0.1'}:${process.env.PORT||3000}`));
