'use strict'
const screenCanvas=$('screen'),ctx=screenCanvas.getContext('2d',{alpha:false})
const noteGame=text=>{$('gameStatus').textContent=text}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let transfer=false
let files=null,ci=null,frame=null,stage='',paused=false,sending=false
let numericEntry=''
let audio,master,nextSound=0,paint=false,initial=true,requestedSave=null
let chosenScenario=0,saveNumber=0,starting=false,observed='',stableAt=0
const labels={
 start:['開始新遊戲','裝入數據','結束'],
 scenario:['189 董卓進洛陽','194 奪權競爭','201 劉備時期','208 曹操篡位','215 三國鼎立','220 三方競爭'],
 level:['初級','中級','高級'], history:['史實方式','虛構方式'],
 commands:['休息','遷移','補給','作戰','軍事','人事','外交','間諜','觀看','開墾','治水','獎賞','供給','商人','徵稅','地圖','代理','棄守','建言','其他'],
 other:['等待','圖示','音樂','音效','暫存','觀戰','停止','終了']
}
const options={
 start:'選擇開始新遊戲，或載入已匯入的存檔。',scenario:'選擇劇本',players:'選擇玩家人數',lords:'直接點選原版畫面上的君主肖像，或點下方君主姓名。',level:'遊戲等級',history:'遊戲類型',watch:'觀看其他勢力的戰爭？',confirm:'確認開局設定？',
 battle:'方向鍵移動一格，部署時按 0 配備。數字不會自動確認。',numericMenu:'輸入數字後按「確定」送出；退格可修改，或點「取消返回」。',commands:'點「修改器」可直接修改本局數值。',other:'其他指令',save:'輸入存檔編號後按「確定」；可輸入多位數。',load:'可讀取目前匯入的存檔。'
}
function showFiles(){
 $('boot').disabled=!files||starting
 showSaveTools()
}
let fetchingPack=false
async function acquireGame(){
 if(!state?.account||files||fetchingPack||starting)return
 $('retry').hidden=true
 if(!state.pack){
  noteGame(state.manage?'請在右上角「設定」上傳遊戲資源包。':'尚未提供遊戲資源，請稍後再試。')
  $('retry').hidden=false
  return
 }
 fetchingPack=true
 noteGame('正在載入遊戲資源…')
 try{
  const buffer=await api('package',{account:state.account})
  const parsed=await decodePack(buffer)
  if(leaving)return
  if(!state?.pack)throw Error('尚未提供遊戲資源。')
  files=parsed
  await bootGame(null)
 }catch(err){
  noteGame(err.message)
  $('retry').hidden=false
 }finally{fetchingPack=false}
}
$('retry').onclick=async()=>{await refresh();await acquireGame()}
showFiles()
document.addEventListener('pointerdown',()=>{
 if(ci&&!paused&&audio?.state!=='running')enableAudio().catch(()=>{})
})
for(const id of ['volume','silent','fastIntro']){
 const el=$(id)
 try{
  const old=localStorage.getItem('game.'+id)
  if(old!==null){if(id==='volume')el.value=old;else el.checked=old==='true'}
 }catch{}
 el.oninput=()=>{
  try{localStorage.setItem('game.'+id,id==='volume'?el.value:el.checked)}catch{}
  adjust()
 }
}
function adjust(){
 if(master)master.gain.value=$('silent').checked||paused?0:Number($('volume').value)/100
}
async function enableAudio(){
 if(!audio){
  audio=new AudioContext()
  master=audio.createGain();master.connect(audio.destination);adjust()
 }
 if(audio.state!=='running')audio.resume().catch(()=>{})
}
function playAudio(samples){
 if(!audio||paused||audio.state!=='running'||!samples.length||!ci)return
 const rate=ci.soundFrequency()
 if(!rate||nextSound>audio.currentTime+.35)return
 const buffer=audio.createBuffer(1,samples.length,rate)
 buffer.copyToChannel(samples,0)
 const source=audio.createBufferSource();source.buffer=buffer;source.connect(master)
 if(nextSound<audio.currentTime)nextSound=audio.currentTime+.055
 source.start(nextSound);nextSound+=buffer.duration
}
function paintFrame(rgb,rgba){
 if(!ci)return
 const width=ci.width(),height=ci.height()
 if(!width||!height||(!rgb&&!rgba))return
 if(frame?.width!==width||frame.height!==height){
  screenCanvas.width=width;screenCanvas.height=height
  frame=ctx.createImageData(width,height)
 }
 if(rgba)frame.data.set(rgba)
 else{
  const pixels=frame.data
  for(let i=0,j=0;i<rgb.length;i+=3,j+=4){
   pixels[j]=rgb[i];pixels[j+1]=rgb[i+1];pixels[j+2]=rgb[i+2];pixels[j+3]=255
  }
 }
 if(!paint){
  paint=true
  requestAnimationFrame(()=>{paint=false;if(frame)ctx.putImageData(frame,0,0)})
 }
}
async function press(keys){
 if(!ci||paused||sending)return
 const active=ci
 sending=true
 try{
  for(const key of keys){
   if(active!==ci||paused)return
   ci.simulateKeyPress(key)
   await delay(85)
  }
 }finally{sending=false}
}
const chars=str=>Array.from(str,x=>x.charCodeAt(0))
function updateNumericEntry(){noteGame(numericEntry?`輸入數字：${numericEntry}，按「確定」送出。`:'輸入數字後按「確定」送出；可輸入多位數。')}
function numericEntryStage(){return stage==='numericMenu'||stage==='save'}
function enterNumericDigit(digit){
 if(!numericEntryStage())return press(chars(digit))
 if(numericEntry.length>=6)return
 numericEntry+=digit
 updateNumericEntry()
}
function confirmNumericEntry(){
 if(!numericEntryStage())return press([257])
 const value=numericEntry
 numericEntry=''
 if(!value)return press([257])
 return press([...chars(value),257])
}
function eraseNumericDigit(){
 if(!numericEntryStage())return press([259])
 numericEntry=numericEntry.slice(0,-1)
 updateNumericEntry()
}
function choose(n){
 if(stage==='scenario')chosenScenario=n-1
 return press([...chars(String(n)),257])
}
function gameButton(id,title,run,style){
 const el=button($(id),title,run)
 if(style)el.className=style
 return el
}
function cancelCommand(){
 // DOS ignores Esc here. Clear up to two digits before submitting a blank.
 const current=detect(frame)
 if(current==='numericMenu')numericEntry=''
 if(current==='numericMenu'||current==='other')return press([259,259,257])
 return press([256])
}
for(const [title,key] of [['確定',257],['取消',256],['繼續',32],['是',89],['否',78],['退格',259]]){
 gameButton('basic',title,key===256?cancelCommand:key===257?confirmNumericEntry:key===259?eraseNumericDigit:()=>press([key]),key===257?'primary':'')
}
function numberPad(id,directions){
 const arrows={7:'↖',8:'↑',9:'↗',1:'↙',2:'↓',3:'↘'}
 for(const key of '789456123'){
  const arrow=directions&&arrows[key]
  const el=gameButton(id,arrow?arrow+' '+key:key,()=>enterNumericDigit(key))
  el.dataset.digit=key
  if(arrow)el.className='hexDirection'
 }
 gameButton(id,'退格',eraseNumericDigit)
 gameButton(id,'0',()=>enterNumericDigit('0')).dataset.digit='0'
 gameButton(id,'確定',confirmNumericEntry,'primary')
}
numberPad('numbers',false)
for(const [title,key] of [['Tab',258],['.',46]])gameButton('numbers',title,()=>press([key]))
for(const key of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')gameButton('letters',key,()=>press(chars(key)))
for(let i=1;i<=12;i++)gameButton('letters','F'+i,()=>press([289+i]))
function lordCount(){return Math.min(12,files['SCENARIO.DAT'][chosenScenario*13231+5]+1)}
function drawControls(){
 const panel=$('shortcuts')
 panel.replaceChildren();panel.className=''
 if(stage==='battle'){
  panel.className='combat'
  numberPad('shortcuts',true)
  add('修改器',openEditor,'long')
  return
 }
 if(stage==='scenario')panel.className='wide'
 if(stage==='commands')panel.className='commands'
 const add=(label,fn,style)=>gameButton('shortcuts',label,fn,style)
 if(stage==='numericMenu'||stage==='other')add('取消返回',cancelCommand,'primary long')
 if(stage==='commands'||stage==='other'||stage==='save')add('儲存本局副本（供匯出）',saveFromGame,'primary long')
 if(inGame)add('修改器',openEditor,'primary long')
 if(labels[stage]){
  labels[stage].forEach((label,i)=>{
   const n=stage==='commands'?i:i+1
   add(stage==='commands'?n+' '+label:label,()=>choose(n))
  })
 }else if(stage==='players'){
  for(let i=1;i<=lordCount();i++)add(i+' 人',()=>choose(i))
  add('觀看電腦對戰',()=>choose(0),'long')
 }else if(stage==='lords'){
  const scenario=files['SCENARIO.DAT']
  const offset=chosenScenario*13231
  const count=lordCount()
  for(let i=0;i<count;i++){
   const p=offset+scenario[offset+0x2af2+i*41]+256*scenario[offset+0x2af3+i*41]-38
   let text=''
   for(let j=0;j<6&&scenario[p+j];j+=2)text+=hanzi[scenario[p+j]*256+scenario[p+j+1]]||'□'
   add((i+1)+' '+(i===count-1?'新諸侯':text.replace('趙范','趙範')),()=>choose(i+1))
  }
  if(count>6)add('下一頁',()=>choose(0),'long')
 }else if(stage==='confirm'||stage==='watch'){
  add(stage==='confirm'?'開始遊戲':'觀看',()=>press([89]),'primary long')
  add(stage==='confirm'?'重新選擇':'略過',()=>press([78]),'long')
 }else if(stage==='load'){
  if(requestedSave||data)add('讀取目前匯入的存檔',loadIntoGame,'primary long')
 }else if(initial)add('跳過片頭',()=>press([257]),'long')
 else{
  for(let i=1;i<=9;i++)add(String(i),()=>choose(i))
  add('0',()=>choose(0))
 }
}
function pauseGame(value){
 if(!ci)return
 paused=value
 if(value)ci.pause();else{ci.resume();nextSound=0;enableAudio().catch(()=>{})}
 adjust()
 $('hold').textContent=paused?'繼續遊戲':'暫停'
 $('pad').inert=paused||transfer
}
$('hold').onclick=()=>pauseGame(!paused)
let previousFile,wasPaused=false,inGame=false
function showSaveTools(){
 if(liveEdit)return
 $('source').textContent=data?name+' · '+read(12)+' 年'+(stack.length?' · '+stack.length+' 次修改':''):''
 $('undo').disabled=!stack?.length||transfer
 $('playSave').hidden=!data
 $('playSave').disabled=!files||!state?.pack||starting||transfer
 $('save').disabled=(!ci&&!data)||transfer
 $('upload').disabled=busy||$('save').disabled
 $('toEditor').disabled=(!ci&&!data)||starting||transfer||busy
 $('toEditor').textContent=ci||!data?'修改器':'修改存檔'
}
function lockBadge(){
 $('lockBadge').hidden=!activeLocks.length
 $('lockBadge').textContent='已鎖定 '+activeLocks.length
}
let ticking=false
setInterval(async()=>{
 if(!ci||!inGame||paused||sending||liveEdit||transfer||!activeLocks.length||ticking)return
 const active=ci
 ticking=true
 try{
  const result=await liveRequest(active,null,'tick')
  if(ci===active&&!paused){activeLocks=result.locks;lockBadge()}
 }catch{
  if(ci===active){activeLocks=[];lockBadge();noteGame('鎖定連線中斷，請重新開啟修改器。')}
 }finally{ticking=false}
},250)
function liveRequest(active,changes,action){
 return new Promise((resolve,reject)=>{
  const {port1,port2}=new MessageChannel()
  const timer=setTimeout(()=>{port1.close();reject(Error('修改器連線逾時，請重新整理網站。'))},3500)
  port1.onmessage=event=>{
   clearTimeout(timer);port1.close()
   const {error}=event.data
   if(error)reject(Error(error))
   else resolve(event.data)
  }
  active.transport.sendMessageToServer('wc-san2',{
   sessionId:active.transport.sessionId,port:port2,changes,action,encounter,locks:changes?[...draftLocks.values()]:undefined,expected:changes?original:null
  },[port2])
 })
}
function restoreFile(){
 if(!liveEdit)return
 liveEdit=false;section='places';battle=null;encounter='';draftLocks.clear()
 ;({data,view,original,stack,city,name,free,exported}=previousFile)
 previousFile=null
 showSaveTools()
}
async function openEditor(tab){
 if(transfer||busy||starting||$('workspace').open)return
 if(ci){
  if(!inGame){noteGame('請先進入本局的城市指令畫面，再點修改器。');return}
  const active=ci
  wasPaused=paused
  setTransfer(true)
  if(!paused)pauseGame(true)
  try{
   const result=await liveRequest(active)
   if(ci!==active)throw Error('遊戲已結束。')
   previousFile={data,view,original,stack,city,name,free,exported}
   liveEdit=true
   battle=result.battle;encounter=result.encounter
   activeLocks=result.locks;lockBadge()
   draftLocks=new Map(activeLocks.map(t=>[lockKey(t[0],t[1]),t]))
   section=tab==='locks'?'locks':battle?'battle':'places'
   load(result.bytes,'本局')
   focusCity=city
  }catch(error){
   restoreFile()
   if(!wasPaused&&ci===active)pauseGame(false)
   noteGame(error.message)
   return
  }finally{setTransfer(false)}
 }else if(!data)return
 else{section='places';focusCity=Math.max(0,city);city=focusCity;buildAtlas();render()}
 $('commitLive').hidden=!liveEdit
 $('backGame').textContent=liveEdit?'取消':'完成'
 $('editStatus').textContent=free.invalid?'回收串列異常，請先備份存檔。':battle?'本場新增的補給與出戰武將鎖定，戰鬥結束後會解除。':liveEdit?'鎖定只在本局有效。寫回後生效，讀檔時解除。':'編輯本機存檔。完成後可匯出或讀取。'
 $('workspace').showModal()
 $('workspace').scrollTop=0
}
function closeEditor(applied=false){
 if(liveEdit&&stack.length&&!applied&&!confirm('放棄這次尚未寫回的修改？'))return
 $('workspace').close()
 if(liveEdit){
  restoreFile()
  if(applied||!wasPaused)pauseGame(false)
  noteGame(applied?'修改已寫回本局。原版重繪時會更新顯示。':'已返回本局。')
 }
}
$('toEditor').onclick=openEditor
$('lockBadge').onclick=()=>openEditor('locks')
$('backGame').onclick=()=>closeEditor()
$('workspace').oncancel=e=>{e.preventDefault();if(!transfer)closeEditor()}
$('commitLive').onclick=async()=>{
 if(!liveEdit||transfer||!ci)return
 setTransfer(true)
 $('commitLive').disabled=$('editUndo').disabled=true
 $('layout').inert=$('extra').inert=$('sections').inert=true
 try{
  const unique=new Map()
  for(const [id,slot] of stack)unique.set(id+':'+slot,[id,slot,stats[id].get(view,slot)])
  const changes=Array.from(unique.values())
  const {bytes,locks}=await liveRequest(ci,changes)
  activeLocks=locks;lockBadge()
  if(!bytes.every((v,i)=>v===data[i]))throw Error('本局資料有變動，請重新確認數值。')
  closeEditor(true)
 }catch(error){$('editStatus').textContent=error.message}
 finally{
  $('layout').inert=$('extra').inert=$('sections').inert=false
  setTransfer(false)
  if(liveEdit)render()
 }
}
function expandGame(on){
 $('play').classList.toggle('expanded',on)
 document.documentElement.classList.toggle('gameExpanded',on)
 $('expandGame').textContent=on?'縮回':'放大畫面'
 $('expandGame').setAttribute('aria-expanded',String(on))
 $('magnify').hidden=!on
 setMagnification(1)
}
function setMagnification(scale){
 const box=$('screenBox')
 const x=(box.scrollLeft+box.clientWidth/2)/(box.scrollWidth||1)
 const y=(box.scrollTop+box.clientHeight/2)/(box.scrollHeight||1)
 box.style.setProperty('--scale',scale)
 $('magnify').textContent=scale+'×'
 box.scrollLeft=x*box.scrollWidth-box.clientWidth/2
 box.scrollTop=y*box.scrollHeight-box.clientHeight/2
}
$('expandGame').onclick=()=>expandGame(!$('play').classList.contains('expanded'))
$('magnify').onclick=()=>setMagnification(({1:1.5,1.5:2,2:1})[parseFloat($('magnify').textContent)])
async function stopGame(){
 expandGame(false)
 const current=ci;ci=null;activeLocks=[];lockBadge()
 inGame=false;paused=false;frame=null;initial=true;requestedSave=null;stage='';observed=''
 $('pad').inert=false
 $('expandGame').hidden=$('console').hidden=$('hold').hidden=$('stop').hidden=true
 $('boot').hidden=false
 $('hold').textContent='暫停'
 if(current)await current.exit().catch(()=>{})
 if(!state?.pack){files=null;$('retry').hidden=false}
 showFiles();noteGame('已結束遊戲。')
}
$('stop').onclick=()=>{if(confirm('結束原版？未暫存的進度將消失。'))stopGame()}
async function bootGame(save){
 if(!files||starting||!state?.pack||leaving)return
 if(ci&&!confirm('使用這份進度重新啟動？原版內未暫存的變更會消失。'))return
 starting=true
 try{
  // Safari may defer audio until the first tap. Video can start immediately.
  enableAudio().catch(()=>{})
  if(ci)await stopGame()
  requestedSave=save;initial=true;chosenScenario=0;nextSound=0;saveNumber=0
  showFiles();noteGame('載入原版引擎中…')
  ci=await launch(files)
  ci.events().onFrame(paintFrame)
  ci.events().onSoundPush(playAudio)
  frame=await ci.screenshot().catch(()=>null)
  if(frame){screenCanvas.width=frame.width;screenCanvas.height=frame.height;ctx.putImageData(frame,0,0)}
  $('expandGame').hidden=$('console').hidden=$('hold').hidden=$('stop').hidden=false
  $('boot').hidden=true
  drawControls();noteGame('原版啟動中。點畫面可繼續。')
  $('play').scrollIntoView()
  const active=ci
  if($('fastIntro').checked||requestedSave)setTimeout(()=>{
   if(active===ci&&initial&&stage===''&&!paused)press([257])
  },1800)
 }catch(e){
  await stopGame()
  noteGame('啟動失敗，請重新整理後再試。'+e.message)
 }finally{starting=false;showFiles()}
}
$('boot').onclick=()=>bootGame(null)
$('playSave').onclick=()=>{if(data)bootGame(data.slice())}
async function waitForStage(expected,active){
 const until=Date.now()+5500
 while(ci===active&&!paused&&Date.now()<until){
  if(stage===expected&&detect(frame)===expected&&!sending)return
  await delay(80)
 }
 throw Error('畫面已變更，已停止自動操作。')
}
function setTransfer(value){
 transfer=value
 $('pad').inert=value||paused
 for(const id of ['hold','toEditor','stop','playSave','backGame'])$(id).disabled=value
 $('file').disabled=value||busy
 $('auth').disabled=value||busy
 $('download').disabled=value||busy||!state?.revision
 showSaveTools()
}
async function prepareSave(){
 if(!ci)return !!data
 return saveFromGame()
}
async function saveFromGame(){
 if(transfer||liveEdit||!ci||sending||paused||!['commands','other','save'].includes(stage)||detect(frame)!==stage){
  $('warn').textContent='請先回到遊戲的主指令畫面並解除暫停，再儲存本局。'
  noteGame($('warn').textContent)
  return false
 }
 if(data&&!exported&&stack.length&&!confirm('以遊戲進度取代修改器尚未匯出的變更？'))return false
 $('warn').textContent=''
 $('info').textContent='正在讀取本局存檔…'
 const active=ci
 setTransfer(true)
 try{
  if(stage==='commands'){await choose(19);await waitForStage('other',active)}
  if(stage==='other'){await choose(5);await waitForStage('save',active)}
  await waitForStage('save',active)
  const filename='WEB'+String(++saveNumber).padStart(4,'0')
  await press([...chars(filename),257])
  await waitForStage('other',active)
  const bytes=await active.fsReadFile(filename)
  if(!valid(bytes)||active!==ci)throw Error('存檔格式不符。')
  load(bytes.slice(),'SAV')
  exported=false
  $('info').textContent='已取出本局存檔。可於頁首匯出或儲存至雲端。'
  noteGame($('info').textContent)
  return true
 }catch(error){$('info').textContent='尚未取出存檔。'+error.message;noteGame($('info').textContent);return false}
 finally{setTransfer(false)}
}
async function loadIntoGame(){
 if(transfer||!ci||paused||sending)return
 const bytes=requestedSave||(data&&data.slice())
 if(!bytes){noteGame('請先在頁首匯入存檔。');return}
 const active=ci
 setTransfer(true)
 try{
  await active.fsWriteFile('RESUME',bytes.slice())
  await waitForStage('load',active)
  requestedSave=null
  await press([...chars('RESUME'),257])
 }catch(error){noteGame('未載入進度。'+error.message)}
 finally{setTransfer(false)}
}
function checkDisplay(){
 if(!ci||paused||sending)return
 const now=performance.now(),next=detect(frame)
 if(next!==observed){observed=next;stableAt=now;return}
 if(stage===next||now-stableAt<100)return
 stage=next
 if(!numericEntryStage())numericEntry=''
 if(stage==='battle'||stage==='numericMenu')inGame=true
 if(stage==='commands'){
  inGame=true
  const active=ci
  if(activeLocks.length)liveRequest(active,null,'endBattle').then(r=>{
   if(ci===active&&!liveEdit){activeLocks=r.locks;lockBadge()}
  }).catch(()=>{})
 }
 if(['start','scenario','players','lords','load'].includes(stage)){
  if(inGame)liveRequest(ci,null,'clear').catch(()=>{})
  inGame=false;activeLocks=[];lockBadge()
 }
 if(stage==='prompt'&&initial){
  initial=false
  press([257])
  return
 }
 if(stage==='start')initial=false
 if(stage==='start'&&requestedSave){choose(2);return}
 if(stage==='load'&&requestedSave){loadIntoGame();return}
 drawControls()
 if(stage==='battle'||stage==='numericMenu')$('pad').scrollTop=0
 noteGame(options[stage]||'點畫面繼續。數字捷徑會自動確認；多位數請展開按鍵並按「確定」。')
}
setInterval(checkDisplay,90)
screenCanvas.onclick=e=>{
 if(!ci||paused||sending||transfer)return
 const r=screenCanvas.getBoundingClientRect()
 const x=(e.clientX-r.left)*640/r.width,y=(e.clientY-r.top)*400/r.height
 if(stage==='start'&&y>=64&&y<256)return choose(1+Math.floor((y-64)/64))
 if(stage==='scenario'&&y>=94&&y<286)return choose(1+Math.floor((y-94)/32))
 if(stage==='lords'&&x>=320&&x<608&&y>=25&&y<283){
  const page=ink(frame.data,336,122,16,28)===2467506273?6:0
  const slot=1+page+Math.floor((x-320)/96)+3*Math.floor((y-25)/129)
  if(slot<=lordCount())return choose(slot)
  return
 }
 if(stage==='commands'&&x>=304&&x<624&&y>=140&&y<268)return choose(4*Math.floor((x-304)/64)+Math.floor((y-140)/32))
 if(stage==='other'&&x>=302&&x<622&&y>=294&&y<358)return choose(1+Math.floor((x-302)/80)+4*Math.floor((y-294)/32))
 if(stage==='level'&&x>=304&&x<544&&y>=294&&y<328)return choose(1+Math.floor((x-304)/80))
 if(stage==='history'&&x>=304&&x<530&&y>=294&&y<328)return choose(x<392?1:2)
 if(!stage)press([257])
}
document.addEventListener('keydown',event=>{
 if(event.target.closest('input,textarea,dialog')||!ci||paused||sending||transfer||event.metaKey||event.ctrlKey||event.altKey||document.querySelector('dialog[open]'))return
 const code=({Escape:256,Enter:257,Tab:258,Backspace:259,ArrowRight:262,ArrowLeft:263,ArrowDown:264,ArrowUp:265})[event.key]||
 (/^F([1-9]|1[0-2])$/.test(event.key)?289+Number(event.key.slice(1)):event.key.length===1?event.key.toUpperCase().charCodeAt(0):0)
 if(code===256){event.preventDefault();if(!event.repeat)cancelCommand();return}
 if(stage==='numericMenu'&&event.key>='0'&&event.key<='9'){
  event.preventDefault();if(!event.repeat)enterNumericDigit(event.key);return
 }
 if(stage==='numericMenu'&&code===259){event.preventDefault();if(!event.repeat)eraseNumericDigit();return}
 if(stage==='numericMenu'&&code===257){event.preventDefault();if(!event.repeat)confirmNumericEntry();return}
 if(code){event.preventDefault();ci.simulateKeyPress(code)}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ci&&!paused)pauseGame(true)})
