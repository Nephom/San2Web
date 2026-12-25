const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-US')
let free,data,view,original,stack,city,index,draft,fresh,name,exported=true,liveEdit=false
const read=p=>view.getUint16(p,true),at=i=>50+43*i,troops=i=>read(at(i))
function load(bytes,label){
 data=bytes;view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);original=bytes.slice();name=label;stack=[];exported=true
 const current=(read(0x3362)-0x2dc4)/35
 city=Number.isInteger(current)&&current>=0&&current<41?current:0
 free=freeChain()
 buildAtlas()
 $(liveEdit?'editStatus':'warn').textContent=free.invalid?'回收串列異常，請先備份存檔。':''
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
 city=c
 if(c>=0)focusCity=c
 render()
 const heading=$('heading').getBoundingClientRect()
 if(heading.top<0||heading.bottom>innerHeight-140)$('heading').scrollIntoView({block:'start'})
}
for(let i=0;i<41;i++)button($('cities'),provinces[positions[i][2]]+' '+String(i+1).padStart(2,'0'),()=>select(i))
function render(){
 $('editorTitle').textContent=(liveEdit?'本局':name)+' · '+read(12)+' 年'
 $('editUndo').disabled=!stack.length
 $('commitLive').disabled=!stack.length
 if(!liveEdit)showSaveTools()
 if(renderSections())return
 Array.from($('cities').children).forEach((b,i)=>b.className=city===i?'on':'')
 highlightCity();cityStats()
 $('heading').textContent=city<0?'全部武將':region(city)+' · 第 '+(city+1)+' 城'
 $('rosterNote').textContent=city<0?'已排除空白與已回收的槽位。編號只適用目前存檔。':'點武將修改能力、兵力與裝備，右上角為本局槽號。'
 const list=filteredRoster(),el=$('army');el.replaceChildren();$('total').textContent=''
 if(!list){el.textContent='這座城的武將鏈結異常，已停止讀取。';return}
 if(!list.length){el.textContent=section==='officers'?'找不到符合的武將。':'此城沒有駐軍。';return}
 $('total').textContent=list.length+' 人　共 '+fmt(list.reduce((s,i)=>s+troops(i),0))+' 兵'
 for(const i of list){
  const b=button(el,'',()=>edit(i))
  b.dataset.slot=i
  const slot=document.createElement('small');slot.className='slot';slot.textContent='#'+String(i).padStart(3,'0');b.append(slot)
  const label=document.createElement('span');label.className='officer';label.textContent=officerLabel(i);b.append(label)
  b.disabled=free.slots.has(i)
  if(officerStats.some(id=>changed(id,i)))b.className='edited'
  const n=document.createElement('strong');n.textContent=fmt(troops(i))+' 兵';b.append(n)
  const summary=document.createElement('span');summary.className='summary'
  summary.textContent=['intellect','war','charm'].map(id=>stats[id].label[0]+stats[id].get(view,i)).join(' · ')
  b.append(summary)
  const note=document.createElement('small');note.textContent=b.disabled?'已回收，停止修改':officerStatus(i);b.append(note)
 }
}
const officerStats=Object.keys(stats).filter(id=>stats[id].kind==='officer')
let field,staged=new Map()
function changed(id,i){
 return stats[id].get(view,i)!==stats[id].get(new DataView(original.buffer,original.byteOffset,original.byteLength),i)
}
function statButton(parent,id,i,active=false){
 const spec=stats[id]
 const b=button(parent,spec.label,()=>edit(i,id),active)
 b.dataset.stat=id
 if(isLocked(id,i))b.classList.add('locked')
 if(changed(id,i))b.classList.add('edited')
 const value=document.createElement('strong')
 const pending=staged?.get(id)
 value.textContent=fmt($('panel').open&&index===i&&pending?Number(pending.draft):spec.get(view,i));b.append(value)
 return b
}
function cityStats(){
 const grid=$('cityStats')
 grid.replaceChildren()
 if(city<0||section==='officers')return
 const faction=data[0x2d8c+35*city+16]
 for(const id in stats){
  if(stats[id].kind==='city')statButton(grid,id,city)
  if(stats[id].kind==='ruler'&&faction<16)statButton(grid,id,faction)
 }
}
function edit(i,id='troops'){
 staged=new Map()
 if(!$('panel').open)$('panel').showModal()
 openField(i,id)
}
function openField(i,id){
 const spec=stats[id]
 field=id;index=i;draft=String(spec.get(view,i));fresh=true
 if(!staged.has(id))staged.set(id,{draft,locked:isLocked(id,i)})
 else{draft=staged.get(id).draft;fresh=false}
 const tabs=$('statTabs')
 tabs.replaceChildren()
 if(['officer','city','battle'].includes(spec.kind)){
  const keys=Object.keys(stats).filter(key=>stats[key].kind===spec.kind)
  for(const key of keys){
   const tab=statButton(tabs,key,i,key===id)
   tab.onclick=()=>switchField(key)
  }
 }
 const target=targetName(id,i)
 $('lockControl').hidden=!liveEdit
 $('lockField').checked=staged.get(id).locked
 $('title').textContent=target+' · '+spec.label
 const step=spec.max<=100?1:spec.max>=1000000?10000:100
 for(const b of document.querySelectorAll('[data-key]')){
  if(b.dataset.key==='max')continue
  const plus=b.dataset.key.startsWith('+')
  b.dataset.key=(plus?'+':'-')+step
  b.textContent=(plus?'＋':'−')+fmt(step)
 }
 show()
 $('panel').scrollTop=0
}
function switchField(id){
 if(id===field)return
 staged.set(field,{draft,locked:$('lockField').checked})
 openField(index,id)
}
function hasStagedChanges(){
 let changed=false
 for(const [id,item] of staged){
  const spec=stats[id],value=Number(item.draft)
  if(!spec.valid(index,value))return false
  if(value!==spec.get(view,index)||item.locked!==isLocked(id,index))changed=true
 }
 return changed
}
function show(){
 const spec=stats[field],old=spec.get(view,index)
 $('value').textContent=fmt(+draft)
 const preview=$('statTabs').querySelector(`[data-stat="${field}"] strong`)
 if(preview)preview.textContent=fmt(+draft)
 staged.set(field,{draft,locked:$('lockField').checked})
 $('apply').disabled=!hasStagedChanges()
 $('hint').textContent='原有 '+fmt(old)+'　可輸入 '+fmt(spec.min)+' 至 '+fmt(spec.max)+
  (spec.scale>1?'，以 100 人為單位':'')+(field==='trust'?'，同勢力共用':'')+
  (field==='loyalty'?'，君主的忠誠不會顯示':'')
}
$('lockField').onchange=show
function key(k){
 const spec=stats[field]
 if(k==='max')draft=String(spec.max)
 else if(k==='清除')draft='0'
 else if(k==='⌫')draft=draft.slice(0,-1)||'0'
 else if(k.length>1)draft=String(Math.max(spec.min,Math.min(spec.max,+draft+Number(k))))
 else if(fresh||draft.length<String(spec.max).length)draft=String(Number((fresh?'':draft)+k))
 fresh=false;show()
}
for(const b of document.querySelectorAll('[data-key]'))b.onclick=()=>key(b.dataset.key)
for(const k of [...'123456789','清除','0','⌫'])button($('keys'),k,()=>key(k))
$('cancel').onclick=()=>$('panel').close()
$('apply').onclick=()=>{
 staged.set(field,{draft,locked:$('lockField').checked})
 for(const [id,item] of staged){
  const spec=stats[id],value=Number(item.draft)
  if(!spec.valid(index,value))continue
  const old=spec.get(view,index),wasLocked=isLocked(id,index)
  if(value===old&&item.locked===wasLocked)continue
  stack.push([id,index,old,wasLocked])
  if(liveEdit)setLock(id,index,item.locked,value)
  spec.set(view,index,value)
 }
 exported=false;$('panel').close();render()
}
$('editUndo').onclick=$('undo').onclick=()=>{
 if(!stack?.length)return
 const [id,i,value,locked]=stack.pop()
 if(liveEdit)setLock(id,i,locked,value)
 stats[id].set(view,i,value)
 exported=false;render()
}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 if(data&&!exported&&!confirm('放棄未匯出的修改？'))return
 try{
  if(f.size!==30752)throw Error()
  const bytes=new Uint8Array(await f.arrayBuffer())
  if(!valid(bytes))throw Error()
  load(bytes,f.name);$('info').textContent='已匯入。點「讀取這份存檔」載入遊戲。'
 }catch{$('warn').textContent='無法辨識，請選此版本的 SAV、SAV1 或 Game.dat。原資料已保留。'}
}
$('save').onclick=async()=>{
 if(!await prepareSave())return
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
setupWorkbench()

recoverLegacy()
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js')
  .then(()=>navigator.serviceWorker.ready)
  .then(()=>{$('offline').textContent='登入需連線'})
  .catch(()=>{$('offline').textContent='需連線開啟'})
}
