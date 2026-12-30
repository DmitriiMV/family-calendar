const $=s=>document.querySelector(s), msg=t=>$('#msg').textContent=t, dlg=$('dialog');
let token='',url='',events=new Map(),editing,busy=false,ready=false;
const days=Array.from({length:14},(_,i)=>new Date(Date.UTC(2026,11,28+i)).toISOString().slice(0,10));
const list=document.createElement('section');
$('main').after(list);
$('#day').parentElement.insertAdjacentHTML('beforebegin','<button type="button" id="switchPlan" style="width:100%;margin-bottom:10px"></button>');
$('#day').parentElement.insertAdjacentHTML('afterend','<label id="copyLabel"><input style="width:auto" id="copyIdea" type="checkbox"> Оставить копию в списке</label>');
let pending=false;
function planning(flag){
 pending=flag;
 $('#day').disabled=flag;$('#day').parentElement.hidden=flag;
 $('#switchPlan').textContent=flag?'Запланировать — выбрать дату':'В список без даты';
 $('#copyLabel').hidden=flag||!editing[0]||editing[1]!=='BACKLOG';
 dlg.querySelector('.primary').textContent=!flag&&editing[1]==='BACKLOG'?'Запланировать':'Сохранить';
}
$('#switchPlan').onclick=()=>{planning(!pending);if(!pending)$('#day').focus()};
function draw(){
 list.innerHTML='<h2>Нужно запланировать</h2><button class="primary add">+ Добавить идею</button>';
 list.querySelector('button').onclick=()=>edit(['','BACKLOG','','']);
 for(const row of events.values()){
 if(row[1]!=='BACKLOG'||row[4]==='DELETE')continue;
 const b=document.createElement('button');b.style.cssText='width:100%;text-align:left;margin:6px 0;overflow-wrap:anywhere';
 b.textContent=(row[2]?row[2]+' · ':'')+row[3];b.title=row[5]||'';b.onclick=()=>edit(row);list.append(b)
 }
 $('main').replaceChildren();
 for(const date of days){
  const box=document.createElement('article'),title=document.createElement('b');
  title.textContent=new Date(date).toLocaleDateString('ru',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
  const fixed=date<'2026-12-31';if(fixed){title.textContent+=' 🔒';title.title='Только для чтения';box.style.background='#f5f7f6'}box.append(title);$('main').append(box);
  for(const item of events.values()){
   if(item[1]!==date||item[4]==='DELETE')continue;
   const btn=document.createElement('button');if(item[2]){const time=document.createElement('strong');time.className='event-time';time.textContent=item[2];btn.append(time)}btn.append(document.createTextNode(item[3]||''));btn.title=item[5]||'';btn.disabled=fixed&&!item[5];if(fixed){btn.style.cursor='default';btn.style.color='#45605a';btn.style.background='#e6eeeb'}btn.onclick=()=>edit(item);box.append(btn)
  }
  if(fixed)continue;const add=document.createElement('button');add.className='add';add.textContent='+ Добавить';add.onclick=()=>edit(['',date,'','']);box.append(add)
 }
}
const picker=$('#when').parentElement;
picker.innerHTML='<span>Время</span><select id="mode" style="display:block;width:100%;font:inherit;color:inherit;padding:10px;border:1px solid #aac3bf;border-radius:9px;margin:5px 0 12px"><option value="">Без времени</option><option>Утро</option><option>День</option><option>Вечер</option><option value="at">Точное время</option><option value="range">Интервал</option><option value="original" hidden></option></select>';
picker.insertAdjacentHTML('afterend','<div style="display:flex;gap:12px"><label style="flex:1;min-width:0" id="startBox"><span id="startName">Начало</span><input type="time" id="startAt"></label><label style="flex:1;min-width:0" id="endBox">Конец<input type="time" id="endAt"></label></div>');
const mode=$('#mode'),startAt=$('#startAt'),endAt=$('#endAt');
function timeFields(){const range=mode.value==='range',need=range||mode.value==='at';$('#startBox').hidden=!need;$('#endBox').hidden=!range;startAt.required=need;endAt.required=range;$('#startName').textContent=range?'Начало':'Точное время';$('#error').textContent=''}
mode.onchange=timeFields;
function setTime(value,fixed){const t=(value||'').trim(),m=t.match(/^([01]?[0-9]|2[0-3]):([0-5][0-9]) *(?:[–—-] *([01]?[0-9]|2[0-3]):([0-5][0-9]))?$/);mode.disabled=fixed;mode.value=m?(m[3]?'range':'at'):['','Утро','День','Вечер'].includes(t)?t:'original';mode.querySelector('[value=original]').textContent=t||'Без времени';startAt.value=m?m[1].padStart(2,'0')+':'+m[2]:'';endAt.value=m&&m[3]?m[3].padStart(2,'0')+':'+m[4]:'';timeFields()}
function getTime(){if(mode.value==='original')return editing[2];if(mode.value==='at')return startAt.value;if(mode.value==='range')return startAt.value+'–'+endAt.value;return mode.value}
function showLinks(){
 const links=$('#links');links.replaceChildren();
 for(const part of $('#note').value.match(/https?:\/\/[^\s<>"']+/gi)||[]){
 try{const u=new URL(part);const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Открыть · '+u.host;a.style.display='block';links.append(a)}catch{}
 }}
function edit(row){const fixed=row[1]<'2026-12-31';
 if(!ready||busy)return msg('Дождитесь загрузки таблицы');
 editing=row;if($('#note')){$('#note').value=row[5]||'';$('#note').oninput=showLinks;showLinks();for(const el of dlg.querySelectorAll('input,textarea'))el.readOnly=fixed;dlg.querySelector('.primary').hidden=fixed;}$('#day').value=row[1]==='BACKLOG'?'':row[1];$('#switchPlan').hidden=fixed;$('#copyIdea').checked=false;planning(row[1]==='BACKLOG');setTime(row[2],fixed);$('#what').value=row[3]||'';$('#remove').hidden=fixed||!row[0];$('#error').textContent='';dlg.showModal()
}
async function request(row){
 if(url==="local"){const key="family-calendar.2027.draft";const values=JSON.parse(localStorage.getItem(key)||"null")||[["id","date","time","text","action"]];if(row){const pos=values.findIndex(v=>v[0]===row[0]);if(pos>0)values.splice(pos,1);if(row[4]!=="DELETE")values.push(row);localStorage.setItem(key,JSON.stringify(values))}return {values}}
 const r=await fetch(url+(row?':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS':''),{method:row?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:row?JSON.stringify({values:[row]}):undefined});
 if(!r.ok)throw Error(r.status===401?'Войдите заново. Скопируйте несохранённый текст перед закрытием.':r.status===400?'Проверьте имя вкладки Events.':'Ошибка Google '+r.status+'. Проверьте права и настройки API.');
 return r.json()
}
async function read(){
 const {values=[]}=await request();
 if(values[0]?.slice(0,5).join('|')!=='id|date|time|text|action')throw Error('Проверьте заголовки Events!A1:E1.');
 const map=new Map();
 for(const row of values.slice(1))if(row[0])map.set(row[0],row);
 return map
}
async function refresh(){
 if(busy||dlg.open)return;
 if(!url)return msg('Сначала войдите и выберите таблицу');
 busy=true;
 try{events=await read();ready=true;draw();msg(url==='local'?draft:'Обновлено в '+new Date().toLocaleTimeString('ru'))}
 catch(e){msg(e.message)}finally{busy=false}
}
async function save(del){if(!del&&mode.value==='range'&&endAt.value<=startAt.value){$('#error').textContent='Конец должен быть позже начала.';endAt.focus();return;}if(editing[1]<'2026-12-31'||(!pending&&!del&&$('#day').value<'2026-12-31'))return;
 if(busy)return;
 const text=$('#what').value.trim();
 if(!del&&!text)return;
 if(del&&!confirm('Удалить событие из календаря?'))return;
 busy=true;$('#error').textContent='Сохранение…';
 let written=false;
 try{
  const id=(!del&&!pending&&editing[1]==='BACKLOG'&&$('#copyIdea').checked)?crypto.randomUUID():editing[0]||crypto.randomUUID();
  if(editing[0]&&JSON.stringify((await read()).get(editing[0]))!==JSON.stringify(editing))throw Error('Запись уже изменили. Скопируйте свой текст, закройте окно и обновите календарь.');
  await request([id,del?editing[1]:pending?'BACKLOG':$('#day').value,getTime(),text,del?'DELETE':'SET',$('#note')?.value.trim()||'']);
  written=true;dlg.close();events=await read();draw();msg(url==='local'?'Сохранено. '+draft:'Сохранено в Google Таблицах')
 }catch(e){if(written)msg('Сохранено. Перезагрузите страницу.');else $('#error').textContent=e.message+' Если связь прервалась, проверьте таблицу перед повтором.'}
 finally{busy=false}
}
$('form').onsubmit=e=>{e.preventDefault();save(false)};
$('#remove').onclick=()=>save(true);$('#cancel').onclick=()=>{if(!busy)dlg.close()};
dlg.oncancel=e=>{if(busy)e.preventDefault()};

$('#login').onclick=()=>{
 if(busy)return;
 if(!CLIENT_ID.endsWith('.apps.googleusercontent.com'))return msg('Заполните config.js');
 if(!window.google?.accounts||!window.gapi)return msg('Библиотеки Google не загрузились. Проверьте соединение.');
 google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.file',error_callback:()=>msg('Окно входа закрыто или заблокировано'),callback:r=>{
 if(!r.access_token)return msg('Не удалось войти');
 ready=false;url='';events.clear();draw();token=r.access_token;
 gapi.load('picker',()=>new google.picker.PickerBuilder().setAppId(PROJECT_NUMBER).setDeveloperKey(PICKER_KEY).setOAuthToken(token).addView(google.picker.ViewId.SPREADSHEETS).setCallback(data=>{
 if(data.action==='picked'){
 url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(data.docs[0].id)+'/values/Events!A1:F';refresh()
 }
 }).build().setVisible(true))
 }}).requestAccessToken()
};
setInterval(()=>{if(ready&&!document.hidden)refresh()},60000);
const draft='Личный черновик · Записи хранятся только в этом браузере. В общий календарь они не переносятся.';
if(!CLIENT_ID.endsWith('.apps.googleusercontent.com')){
 $('#login').hidden=true;
 $('#close').hidden=true;
 
 url='local';refresh();
}
