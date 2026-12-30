const $=s=>document.querySelector(s), msg=t=>$('#msg').textContent=t, dlg=$('dialog');
let token='',url='',events=new Map(),editing,busy=false,ready=false;
const days=Array.from({length:14},(_,i)=>new Date(Date.UTC(2026,11,28+i)).toISOString().slice(0,10));
function draw(){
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
function showLinks(){
 const links=$('#links');links.replaceChildren();
 for(const part of $('#note').value.match(/https?:\/\/[^\s<>"']+/gi)||[]){
 try{const u=new URL(part);const a=document.createElement('a');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Открыть · '+u.host;a.style.display='block';links.append(a)}catch{}
 }}
function edit(row){const fixed=row[1]<'2026-12-31';
 if(!ready||busy)return msg('Дождитесь загрузки таблицы');
 editing=row;if($('#note')){$('#note').value=row[5]||'';$('#note').oninput=showLinks;showLinks();for(const el of dlg.querySelectorAll('input,textarea'))el.readOnly=fixed;dlg.querySelector('.primary').hidden=fixed;}$('#day').value=row[1];$('#when').value=row[2]||'';$('#what').value=row[3]||'';$('#remove').hidden=fixed||!row[0];$('#error').textContent='';dlg.showModal()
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
async function save(del){if(editing[1]<'2026-12-31'||$('#day').value<'2026-12-31')return;
 if(busy)return;
 const text=$('#what').value.trim();
 if(!del&&!text)return;
 if(del&&!confirm('Удалить событие из календаря?'))return;
 busy=true;$('#error').textContent='Сохранение…';
 let written=false;
 try{
  const id=editing[0]||crypto.randomUUID();
  if(editing[0]&&JSON.stringify((await read()).get(id))!==JSON.stringify(editing))throw Error('Запись уже изменили. Скопируйте свой текст, закройте окно и обновите календарь.');
  await request([id,$('#day').value,$('#when').value,text,del?'DELETE':'SET',$('#note')?.value.trim()||'']);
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
