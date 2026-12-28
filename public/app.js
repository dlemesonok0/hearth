const $=id=>document.getElementById(id);
let state,weather,actualScene='clear',dirty=false,weatherBusy=false,weatherLast=0,weatherLocation='',online=true;
const moodNames={cozy:'уютный вечер',calm:'всё спокойно',blue:'немного меланхолии',energy:'есть искра'};
const moodColors={cozy:['#172734','#697774','#e8bd7e'],calm:['#142c35','#6c9090','#b2d8ca'],blue:['#172038','#616c91','#b5bce5'],energy:['#302334','#a0737a','#ffcb8b']};
function notify(text){$('notice').textContent=text;$('notice').classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('notice').classList.remove('show'),3500)}
async function patch(data){const r=await fetch('/api/state',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw Error('Не удалось сохранить настройки');state=await r.json();render()}
function codeScene(code){return code>=71&&code<=77||code===85||code===86?'snow':code>=51?'rain':'clear'}
function weatherName(code){return code===0?'Ясно':code<=3?'Облачно':code<=48?'Туман':code>=71&&code<=77||code===85||code===86?'Снег':code>=95?'Гроза':code>=51?'Дождь':'Облачно'}
function render(){
 document.documentElement.style.setProperty('--accent',moodColors[state.mood][2]);$('city').textContent=state.city.toUpperCase();$('mood-caption').textContent=moodNames[state.mood];
 actualScene=state.scene==='auto'?(weather?codeScene(weather.current.weather_code):'clear'):state.scene;
 $('scene-caption').textContent={clear:'ТИШИНА В ГОРАХ',rain:'ДОЖДЬ ЗА ОКНОМ',snow:'СНЕГ ПАДАЕТ ТИХО',fire:'ПОБЛИЖЕ К ОГНЮ'}[actualScene];
 $('metrics').replaceChildren(...state.metrics.map(m=>{const box=document.createElement('div');box.className='metric';const label=document.createElement('div');label.className='metric-label';label.textContent=m.label;const value=document.createElement('div');value.className='metric-value';value.textContent=m.value;const unit=document.createElement('span');unit.className='metric-unit';unit.textContent=m.unit;value.append(unit);box.append(label,value);return box}));
 $('sound').textContent=state.sound?(audio?'♫ Звук включён':'♫ Коснись для звука'):'♫ Звук выключен';updateAudio();tick();
 if(weather){const c=weather.current;$('weather').textContent=`${Math.round(c.temperature_2m)>0?'+':''}${Math.round(c.temperature_2m)}°  ·  ${weatherName(c.weather_code)}`;$('weather-detail').textContent=`Ощущается как ${Math.round(c.apparent_temperature)}° · ветер ${Math.round(c.wind_speed_10m/3.6)} м/с${weather.stale?' · сохранённая погода':''}`}
 if($('panel').open&&!dirty)fillForm();
}
function tick(){if(!state)return;const now=new Date();try{$('clock').textContent=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:state.timezone}).format(now);$('date').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:state.timezone}).format(now);const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:state.timezone}).format(now));$('greeting').textContent=hour<6?'МИР МОЖЕТ ПОДОЖДАТЬ':hour<12?'НОВЫЙ ДЕНЬ. БЕЗ СПЕШКИ.':hour<18?'НЕМНОГО ВРЕМЕНИ ДЛЯ СЕБЯ':'ВРЕМЯ ВЫДОХНУТЬ'}catch{}}
async function loadWeather(force=false){const key=`${state.latitude},${state.longitude}`;if(weatherBusy||!force&&key===weatherLocation&&Date.now()-weatherLast<600000)return;weatherBusy=true;if(key!==weatherLocation){weather=null;$('weather').textContent='Загружаем погоду…'}try{const r=await fetch('/api/weather');if(!r.ok)throw Error();weather=await r.json();weatherLast=Date.now();weatherLocation=key;render()}catch{$('weather').textContent='Погода недоступна';$('weather-detail').textContent='Часы и атмосфера продолжают работать.'}finally{weatherBusy=false}}
async function sync(){try{const r=await fetch('/api/state',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();state=await r.json();online=true;$('connection').textContent='ДОМА ХОРОШО';render();loadWeather()}catch{online=false;$('connection').textContent='НЕТ СВЯЗИ С СЕРВЕРОМ';if(!state){$('weather').textContent='Нет связи с сервером';$('clock').textContent='—:—'}}}
function fillForm(){for(const key of ['scene','timezone','latitude','longitude','volume'])$(key).value=state[key];$('city-input').value=state.city;$('sound-input').checked=state.sound;$('volume-label').textContent=`${state.volume}%`;document.querySelectorAll('[data-mood]').forEach(b=>b.classList.toggle('active',b.dataset.mood===state.mood));$('moods').dataset.value=state.mood;$('metric-inputs').replaceChildren(...state.metrics.map((m,i)=>{const row=document.createElement('div');row.className='metric-edit';for(const key of ['label','value','unit']){const input=document.createElement('input');input.value=m[key];input.maxLength=100;input.dataset.key=key;input.setAttribute('aria-label',`${i+1}: ${key==='label'?'Название':key==='value'?'Значение':'Единица'}`);input.placeholder=key==='unit'?'Подпись':key==='label'?'Название':'Значение';row.append(input)}return row}))}
function openPanel(){if(!state)return notify('Дождись подключения к серверу');dirty=false;fillForm();if(!$('panel').open)$('panel').showModal()}
function closePanel(){$('panel').close();if(location.pathname==='/control')history.replaceState(null,'','/')}
document.querySelectorAll('[data-mood]').forEach(b=>b.onclick=()=>{dirty=true;$('moods').dataset.value=b.dataset.mood;document.querySelectorAll('[data-mood]').forEach(x=>x.classList.toggle('active',x===b))});
$('controls').oninput=()=>{dirty=true;$('volume-label').textContent=`${$('volume').value}%`};
$('controls').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{await patch({mood:$('moods').dataset.value,scene:$('scene').value,city:$('city-input').value,timezone:$('timezone').value,latitude:Number($('latitude').value),longitude:Number($('longitude').value),volume:Number($('volume').value),sound:$('sound-input').checked,metrics:[...document.querySelectorAll('.metric-edit')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.dataset.key,input.value])))});dirty=false;await startAudio();closePanel();loadWeather(true);notify('Атмосфера сохранена')}catch(err){notify(err.message)}finally{button.disabled=false}};
$('settings').onclick=openPanel;$('close').onclick=closePanel;$('panel').addEventListener('cancel',()=>{if(location.pathname==='/control')history.replaceState(null,'','/')});
$('show-search').oninput=e=>e.stopPropagation();
try {
  $('show-search').checked=localStorage.getItem('hearth.showSearch')!=='false';
} catch {}
$('search').hidden=!$('show-search').checked;
$('show-search').onchange=()=>{
  const visible=$('show-search').checked;
  $('search').hidden=!visible;
  try {
    localStorage.setItem('hearth.showSearch',String(visible));
  } catch {
    notify('Браузер не смог запомнить настройку поиска');
  }
};
$('hide').onclick=()=>{document.body.classList.add('hidden-ui');$('restore').hidden=false};$('restore').onclick=()=>{document.body.classList.remove('hidden-ui');$('restore').hidden=true};
let wake;
async function keepAwake(){try{if('wakeLock'in navigator)wake=await navigator.wakeLock.request('screen')}catch{}}
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notify('Полноэкранный режим включается в меню телевизора');await keepAwake()}catch{notify('Используй полноэкранный режим браузера')}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden){keepAwake();sync()}});window.addEventListener('online',sync);
let audio,master;
async function startAudio(){if(!state?.sound)return;try{if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();const buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);const samples=buffer.getChannelData(0);let previous=0;for(let i=0;i<samples.length;i++){previous=(previous+Math.random()*.04-.02)/1.02;samples[i]=previous*3+(Math.random()>.9995?(Math.random()-.5)*.9:0)}const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1100;master=audio.createGain();source.connect(filter).connect(master).connect(audio.destination);source.start()}await audio.resume();updateAudio()}catch{notify('Этот браузер не поддерживает звук')}}
function updateAudio(){if(master)master.gain.setTargetAtTime(state.sound?state.volume/100*.65:0,audio.currentTime,.5)}
$('sound').onclick=async()=>{try{if(state.sound&&!audio){await startAudio();render();return}await patch({sound:!state.sound});await startAudio();render()}catch(e){notify(e.message)}};
const canvas=$('world'),ctx=canvas.getContext('2d');let w=0,h=0,last=0,frame=0;const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const stars=Array.from({length:70},()=>({x:Math.random(),y:Math.random()*.58,r:Math.random()*1.2+.3}));
const particles=Array.from({length:120},()=>({x:Math.random(),y:Math.random(),z:Math.random(),phase:Math.random()*6.28}));
function resize(){const d=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)}addEventListener('resize',resize);resize();
function mountain(base,amp,color,seed){ctx.beginPath();ctx.moveTo(0,h);for(let x=0;x<=w+10;x+=8){const f=x/w;const y=base+Math.sin(f*9+seed)*amp*.4+Math.sin(f*19+seed*3)*amp*.18+Math.cos(f*5+seed)*amp*.5;ctx.lineTo(x,y)}ctx.lineTo(w,h);ctx.fillStyle=color;ctx.fill()}
function pine(x,y,size,color){ctx.fillStyle=color;ctx.fillRect(x-size*.025,y-size*.65,size*.05,size*.75);for(let j=0;j<4;j++){const top=y-size+j*size*.17;const spread=size*(.14+j*.045);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x-spread,top+size*.35);ctx.lineTo(x+spread,top+size*.35);ctx.fill()}}
function fire(t){const x=w*.76,y=h*.77,scale=Math.min(w/1300,h/760);ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);let glow=ctx.createRadialGradient(0,-20,0,0,-20,200);glow.addColorStop(0,'#ff9a3638');glow.addColorStop(.4,'#eb742216');glow.addColorStop(1,'#ef702200');ctx.fillStyle=glow;ctx.fillRect(-210,-230,420,420);ctx.lineCap='round';ctx.lineWidth=10;ctx.strokeStyle='#50372a';for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(-42,s*8);ctx.lineTo(42,-s*8);ctx.stroke()}ctx.globalCompositeOperation='screen';for(let i=0;i<12;i++){const phase=(t*(.5+i*.015)+i*.173)%1;const xx=Math.sin(i*13+t*3)*17*(1-phase);const yy=-phase*(70+i%3*18);const radius=(1-phase)*(19-i%4*2);if(radius<=0)continue;const g=ctx.createRadialGradient(xx,yy,0,xx,yy,radius);g.addColorStop(0,i%2?'#ffe6a3':'#ffb748');g.addColorStop(.4,'#ff8a26aa');g.addColorStop(1,'#e8520000');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(xx,yy,radius,radius*1.7,Math.sin(t+i)*.2,0,Math.PI*2);ctx.fill()}for(let i=0;i<15;i++){const p=(t*.18+i*.137)%1;ctx.globalAlpha=(1-p)*.7;ctx.fillStyle='#ffc27a';ctx.fillRect(Math.sin(i*10+p*5)*30+p*25,-p*180,1.5,2)}ctx.restore()}
function draw(ms){requestAnimationFrame(draw);if(document.hidden||ms-last<(reduce?100:33))return;last=ms;const t=reduce?0:ms/1000;const palette=moodColors[state?.mood||'cozy'];const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,palette[0]);g.addColorStop(.65,palette[1]);g.addColorStop(1,'#142329');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 const night=weather?weather.current.is_day===0:true;ctx.fillStyle='#f5e9d2';ctx.globalAlpha=night?.5:.13;for(const s of stars){ctx.beginPath();ctx.arc(s.x*w,s.y*h,s.r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
 ctx.fillStyle=night?'#e2d8bd':'#f0d6ad';ctx.globalAlpha=.4;ctx.beginPath();ctx.arc(w*.8,h*.22,night?17:32,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 mountain(h*.57,h*.17,'#52616a',1);mountain(h*.66,h*.19,'#344951',3);mountain(h*.78,h*.13,'#22383d',7);
 for(let i=0;i<50;i++)pine((i/49)*w,h*.86+Math.sin(i*7)*h*.025,h*(.06+((i*13)%9)*.008),'#192e31');
 const mist=ctx.createLinearGradient(0,h*.62,0,h*.87);mist.addColorStop(0,'#bdd6cb00');mist.addColorStop(.5,'#a9c0bc19');mist.addColorStop(1,'#9cbbaf00');ctx.fillStyle=mist;ctx.fillRect(0,h*.62,w,h*.26);
 mountain(h*.91,h*.06,'#122426',2);for(let i=0;i<10;i++)pine(i<5?i*w*.04:w-(i-5)*w*.045,h*.99,h*(.22+(i%3)*.06),'#102124');
 if(actualScene==='fire'||state?.mood==='cozy')fire(t);
 if(actualScene==='rain'){ctx.strokeStyle='#c8e0ec';for(const p of particles){const yy=((p.y+t*(.35+p.z*.25))%1)*h;const xx=((p.x+t*.025)%1)*w;ctx.globalAlpha=.08+p.z*.16;ctx.lineWidth=.5+p.z;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-5,yy+18+p.z*30);ctx.stroke()}ctx.globalAlpha=1}
 if(actualScene==='snow'){ctx.fillStyle='#e3ebeb';for(const p of particles){ctx.globalAlpha=.2+p.z*.6;ctx.beginPath();ctx.arc(((p.x+Math.sin(t*.25+p.phase)*.025+1)%1)*w,((p.y+t*(.015+p.z*.02))%1)*h,1+p.z*2,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
}
requestAnimationFrame(draw);setInterval(tick,1000);setInterval(sync,3000);
sync().then(()=>{keepAwake();if(location.pathname==='/control')openPanel()});
