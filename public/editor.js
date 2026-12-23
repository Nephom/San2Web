const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US')
let free,data,view,original,stack,city,index,draft,fresh,name,demo,exported
const read=p=>view.getUint16(p,true),at=i=>50+43*i,troops=i=>read(at(i))
function load(bytes,label,example=false){
 data=bytes;view=new DataView(bytes.buffer);original=bytes.slice();name=label;demo=example;stack=[];exported=true;city=0
 free=freeChain()
 buildAtlas()
 $('warn').textContent=free.invalid?'回收串列異常，請先備份存檔。':''
 render()
}
function button(el,text,click,active){
 const b=document.createElement('button');b.textContent=text;b.onclick=click
 if(active)b.className='on';el.append(b);return b
}
function roster(c){
 if(c<0)return Array.from({length:255},(_,i)=>i).filter(i=>!free.slots.has(i)&&officerName(i))
 const list=[];let p=read(0x2d8e+35*c)
 while(p){
  const i=(p-88)/43
  if(!Number.isInteger(i)||i<0||i>=255||list.includes(i))return null
  list.push(i);p=read(32+43*i)
 }
 return list
}
function select(c){
 city=c;render()
 const heading=$('heading').getBoundingClientRect()
 if(heading.top<0||heading.bottom>innerHeight-140)$('heading').scrollIntoView({block:'start'})
}
$('all').onclick=()=>select(-1)
for(let i=0;i<41;i++)button($('cities'),provinces[positions[i][2]]+' '+String(i+1).padStart(2,'0'),()=>select(i))
function render(){
 $('source').textContent=name+'　'+read(12)+' 年'+(demo?' · 示範資料':'')+(stack.length?' · '+stack.length+' 次修改':'')
 $('undo').disabled=!stack.length;$('save').disabled=demo
 $('upload').disabled=demo
 $('playSave').hidden=demo
 $('all').className=city<0?'on':''
 Array.from($('cities').children).forEach((b,i)=>b.className=city===i?'on':'')
 highlightCity()
 $('heading').textContent=city<0?'全部武將':region(city)+' · 第 '+(city+1)+' 城'
 $('rosterNote').textContent=city<0?'已排除空白與已回收的槽位。編號只適用目前存檔。':'點武將修改兵力，右上角為本局槽號。'
 const list=roster(city),el=$('army');el.replaceChildren();$('total').textContent=''
 if(!list){el.textContent='這座城的武將鏈結異常，已停止讀取。';return}
 if(!list.length){el.textContent='此城沒有駐軍。';return}
 $('total').textContent=list.length+' 人　共 '+fmt(list.reduce((s,i)=>s+troops(i),0))+' 兵'
 for(const i of list){
  const b=button(el,'',()=>edit(i))
  const slot=document.createElement('small');slot.className='slot';slot.textContent='#'+String(i).padStart(3,'0');b.append(slot)
  const label=document.createElement('span');label.className='officer';label.textContent=officerLabel(i);b.append(label)
  b.disabled=free.slots.has(i)
  const old=original[at(i)]+256*original[at(i)+1]
  if(old!==troops(i))b.className='edited'
  const n=document.createElement('strong');n.textContent=fmt(troops(i))+' 兵';b.append(n)
  const note=document.createElement('small');note.textContent=b.disabled?'已回收，停止修改':old===troops(i)?'點選修改 ›':'原有 '+fmt(old);b.append(note)
 }
}
function edit(i){
 index=i;draft=String(troops(i));fresh=true
 $('title').textContent=officerLabel(i)+' · 兵力';show();$('panel').showModal()
}
function show(){
 $('value').textContent=fmt(+draft);$('apply').disabled=+draft>10000||+draft===troops(index)
 $('hint').textContent=+draft>10000?'超過上限，請重新輸入':'原有 '+fmt(troops(index))+' 兵　可輸入 0 至 10,000'
}
function key(k){
 if(k==='max')draft='10000'
 else if(k==='清除')draft='0'
 else if(k==='⌫')draft=draft.slice(0,-1)||'0'
 else if(k.length>1)draft=String(Math.max(0,Math.min(10000,+draft+Number(k))))
 else if(fresh||draft.length<5)draft=String(Number((fresh?'':draft)+k))
 fresh=false;show()
}
for(const b of document.querySelectorAll('[data-key]'))b.onclick=()=>key(b.dataset.key)
for(const k of [...'123456789','清除','0','⌫'])button($('keys'),k,()=>key(k))
$('cancel').onclick=()=>$('panel').close()
$('apply').onclick=()=>{stack.push([index,troops(index)]);view.setUint16(at(index),+draft,true);exported=false;$('panel').close();render()}
$('undo').onclick=()=>{const [i,t]=stack.pop();view.setUint16(at(i),t,true);exported=false;render()}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 if(!demo&&!exported&&!confirm('放棄未匯出的修改？'))return
 try{
  if(f.size!==30752)throw Error()
  const bytes=new Uint8Array(await f.arrayBuffer())
  if(!valid(bytes))throw Error()
  load(bytes,f.name);$('info').textContent='已開啟，修改後請儲存或匯出。'
 }catch{$('warn').textContent='無法辨識，請選此版本的 SAV、SAV1 或 Game.dat。原資料已保留。'}
}
$('save').onclick=async()=>{
 if(demo)return
 const fileName=/^(SAV[0-9]*|game\.dat)$/i.test(name)?name:'SAV'
 const blob=new Blob([data],{type:'application/octet-stream'})
 const current=data.slice()
 try{
  if(window.showSaveFilePicker&&/Mac/.test(navigator.platform)&&navigator.maxTouchPoints===0){
   const handle=await window.showSaveFilePicker({suggestedName:fileName,startIn:'desktop'})
   const writable=await handle.createWritable()
   await writable.write(blob)
   await writable.close()
   $('info').textContent='已匯出存檔。'
  }else{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download=fileName
   document.body.append(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   $('info').textContent='已送出下載，請確認檔案已儲存。'
  }
  exported=data.every((v,i)=>v===current[i])
 }catch(error){
  if(error.name!=='AbortError')$('warn').textContent='匯出失敗，請確認儲存位置。'
 }
}
const sample=new Uint8Array(30752),w=new DataView(sample.buffer)
w.setUint16(12,196,true)
practiceMap(w)
let db, saved
function valid(bytes){
 return bytes instanceof Uint8Array && bytes.length===30752 && String.fromCharCode(...bytes.slice(0,11))==='1990.02.19\0'
}
function localDraft(action){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('draft',action==='get'?'readonly':'readwrite')
  const store=tx.objectStore('draft')
  const request=store[action](1)
  tx.oncomplete=()=>resolve(request.result)
  tx.onabort=()=>reject(tx.error)
 })
}
// Allow a one-time recovery of old local drafts without creating new saves.
async function recoverLegacy(){
 try{
  if(!indexedDB.databases||!(await indexedDB.databases()).some(item=>item.name==='san2web'))return
  db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('san2web',1)
   request.onsuccess=()=>resolve(request.result)
   request.onerror=()=>reject(request.error)
  })
  saved=await localDraft('get')
  if(!valid(saved?.bytes))return
  $('legacy').hidden=false
  $('resume').onclick=()=>{
   if(!exported&&!confirm('放棄目前修改？'))return
   load(saved.bytes.slice(),saved.name)
   $('settings').close()
   $('info').textContent='已載入舊草稿，請匯出備份。'
  }
  $('remove').onclick=async()=>{
   if(!confirm('永久刪除舊草稿？'))return
   try{await localDraft('delete');$('legacy').hidden=true}
   catch{$('settingsError').textContent='無法刪除草稿。'}
  }
 }catch{}
}
setupAtlas()
load(sample,'練習局',true)
recoverLegacy()
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js')
  .then(()=>navigator.serviceWorker.ready)
  .then(()=>{$('offline').textContent='可離線開啟'})
  .catch(()=>{$('offline').textContent='需連線開啟'})
}
