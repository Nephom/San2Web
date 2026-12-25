'use strict'
let state=null,register=false,busy=false,version=0,epoch=0
const networkError='暫時無法連線，請稍後再試。'
let leaving=false
const sessions=typeof BroadcastChannel==='function'?new BroadcastChannel('san2-session'):null
function endSession(){
 if(leaving)return
 leaving=true
 $('members').hidden=true
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
 files=null
 stopGame().catch(()=>{})
 audio?.close().catch(()=>{})
 // Discard the emulator worker, canvas, editor state and any in-flight loads together.
 location.reload()
}
if(sessions)sessions.onmessage=()=>{if(state?.account)endSession();else refresh()}

async function api(path,body={}){
 const upload=path==='package-upload'
 const response=await fetch('/api/'+path,{
  method:'POST',headers:upload?{'Content-Type':'application/octet-stream','X-Account':state.account}:{'Content-Type':'application/json'},cache:'no-store',
  body:upload?body:JSON.stringify(body),signal:AbortSignal.timeout(upload||path==='package'?60000:15000)
 }).catch(()=>null)
 if(!response)throw Error(networkError)
 if(response.ok&&path==='package')return response.arrayBuffer()
 const result=await response.json().catch(()=>null)
 if(!result)throw Error(networkError)
 if(!response.ok){
  if(response.status===401&&state?.account)display(null)
  throw Error(result.error||networkError)
 }
 return result
}
function display(next,reset=false){
 if(leaving)return
 if(state?.account&&state.account!==next?.account){
  if(ci&&!next?.account){
   state=null
   noteGame('登入已逾期；本局仍在執行，請先匯出進度。')
  }else return endSession()
 }
 const changed=state?.account!==next?.account||state?.pack!==next?.pack
 if(reset||state?.account!==next?.account)version=next?.revision||0
 state=next
 const signed=!!state?.account
 $('auth').textContent=signed?'登出':state&&!state.registration?'登入':'註冊／登入'
 $('members').hidden=$('options').hidden=!signed&&!ci
 $('home').hidden=signed||!!ci
 $('welcome').textContent=state?'請登入以開始遊戲。':networkError
 $('registrationToggle').checked=!!state?.registration
 $('choosePack').textContent=state?.pack?'更新資源包':'上傳資源包'
 $('removePack').hidden=!state?.pack
 $('packageInfo').textContent=state?.pack?'上次更新 · '+new Date(state.pack).toLocaleString('zh-TW'):'尚未上傳'
 if(signed&&changed){
  if(!state.pack){
   if(!ci&&!starting)files=null
   showFiles()
   if(ci)noteGame('資源已移除，請先儲存本局進度。')
  }
  if(!ci)acquireGame()
 }
 $('adminSettings').hidden=!state?.manage
 $('cloudToggle').checked=!!state?.enabled
 $('availability').textContent=!state?networkError:!state.enabled?'雲端存檔已關閉，可登入及匯出。':
  signed?'雲端存檔已開啟。':'登入後即可使用雲端存檔。'
 $('cloud').hidden=!(signed&&state?.enabled)
 $('syncStatus').textContent=!state?.revision?'尚無雲端存檔':(state.revision!==version?'已有新版 · ':'上次儲存 · ')+new Date(state.updated).toLocaleString('zh-TW')
 $('download').disabled=!state?.revision
}
async function refresh(){
 if(busy)return
 const turn=++epoch
 try{
  const next=await api('status')
  if(turn===epoch)display(next)
 }catch{if(turn===epoch&&!state?.account)display(null)}
}
async function operation(target,action){
 if(busy)return
 busy=true;epoch++
 $(target).textContent=''
 const controls=['auth','submitLogin','mode','cancelLogin','upload','download','cloudToggle','registrationToggle','choosePack','removePack','archive','file']
 for(const id of controls)$(id).disabled=true
 try{await action()}
 catch(error){$(target).textContent=error.message||networkError}
 finally{
  busy=false
  for(const id of controls)$(id).disabled=false
  showSaveTools()
  $('download').disabled=!state?.revision
 }
}
function formMode(create){
 register=create
 const first=state?.ready===false
 $('authTitle').textContent=first?'首次登入':register?'註冊':'登入'
 $('submitLogin').textContent=first?'設定密碼並登入':register?'註冊並登入':'登入'
 $('mode').hidden=!state?.registration||first
 $('mode').textContent=register?'已有帳號，改用登入':'建立帳號'
 $('repeatField').hidden=!(first||register)
 $('activationField').hidden=!first
 $('activation').required=first
 $('password').autocomplete=first||register?'new-password':'current-password'
 $('authError').textContent=''
}
$('auth').onclick=()=>{
 if(state?.account){
  if((ci||data&&!exported)&&!confirm('登出會結束遊戲並清除未儲存的進度，確定登出？'))return
  operation('warn',async()=>{
   await api('logout')
   sessions?.postMessage('logout')
   endSession()
  })
 }else{
  formMode(false)
  $('account').showModal()
  if(!state)refresh().then(()=>{if($('account').open)formMode(false)})
 }
}
$('mode').onclick=()=>formMode(!register)
$('cancelLogin').onclick=()=>$('account').close()
$('account').onclose=()=>$('credentials').reset()
$('account').oncancel=e=>{if(busy)e.preventDefault()}
async function passwordProof(name,password){
 const bytes=text=>new TextEncoder().encode(text)
 const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits'])
 const buf=await crypto.subtle.deriveBits({
  name:'PBKDF2',salt:bytes('San2Web/v1/'+name),iterations:600000,hash:'SHA-256'
 },key,256)
 return Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
}
$('credentials').onsubmit=e=>{
 e.preventDefault()
 operation('authError',async()=>{
  const name=$('username').value.toLowerCase(),password=$('password').value
  if(!$('repeatField').hidden&&password!==$('repeat').value)throw Error('兩次密碼不同。')
  const file=$('activation').files[0]
  if(file&&file.size>128)throw Error('請選擇正確的啟用檔。')
  const key=file?(await file.text()).trim():undefined
  const proof=await passwordProof(name,password)
  const next=await api(register?'register':'login',{name,proof,key})
  $('account').close()
  display(next,true)
  sessions?.postMessage('login')
  $('info').textContent=next.enabled?'已登入。可讀取雲端進度或匯入本機存檔。':'已登入。雲端已關閉，請使用匯出。'
 })
}
$('options').onclick=()=>{
 $('settingsError').textContent=''
 $('settings').showModal()
 refresh()
}
$('closeSettings').onclick=()=>$('settings').close()
for(const setting of ['cloud','registration']){
 const toggle=$(setting+'Toggle')
 toggle.onchange=()=>{
  const enabled=toggle.checked
  if(!enabled&&!confirm(setting==='cloud'?'暫停雲端讀寫並保留既有存檔？':'停止新帳號註冊？既有帳號仍可登入。'))return display(state)
  operation('settingsError',async()=>{
   try{display(await api('settings',{account:state.account,setting,enabled}))}
   finally{display(state)}
  })
 }
}
$('choosePack').onclick=()=>$('archive').click()
$('archive').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(!file||!state?.manage)return
 if(state.pack&&!confirm('更新所有玩家共用的資源包？已開始的遊戲可繼續。'))return
 operation('settingsError',async()=>{
  const info=$('packageInfo')
  try{
   if(file.size>8000000)throw Error('遊戲包大小不符。')
   info.textContent='正在核對遊戲檔…'
   const parsed=await readPackage(new Uint8Array(await file.arrayBuffer()))
   const content=new Blob(Object.keys(gameInventory).map(name=>parsed[name]))
   info.textContent='正在上傳…'
   display(await api('package-upload',content))
  }finally{display(state)}
 })
}
$('removePack').onclick=()=>{
 if(!confirm('移除共用資源包？玩家將無法再啟動遊戲。既有存檔會保留。'))return
 operation('settingsError',async()=>display(await api('package-remove',{account:state.account})))
}
$('upload').onclick=()=>operation('warn',async()=>{
 if(!state?.account)return
 if(state.revision!==version)throw Error('其他裝置已有新版，請先匯出本機副本，再讀取雲端。')
 if(version&&!confirm('以目前進度覆蓋雲端存檔？'))return
 if(!await prepareSave())return
 const current=data.slice()
 const next=await api('save',{account:state.account,revision:version,data:btoa(String.fromCharCode(...current))})
 display(next,true)
 exported=data.every((v,i)=>v===current[i])
 $('info').textContent=exported?'已同步到雲端。':'已儲存先前版本，仍有修改待儲存。'
})
$('download').onclick=()=>operation('warn',async()=>{
 const result=await api('load',{account:state.account})
 const bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0))
 if(!valid(bytes))throw Error('雲端存檔格式不符，已保留畫面資料。')
 if(data&&!confirm('讀取雲端進度將取代目前畫面。確定繼續？'))return
 delete result.data
 display(result,true)
 load(bytes,'SAV')
 $('info').textContent='已載入雲端進度。'
})
window.addEventListener('DOMContentLoaded',refresh)
window.addEventListener('pageshow',event=>{if(event.persisted)refresh()})
setInterval(()=>{if(state?.account&&!document.hidden)refresh()},300000)
window.addEventListener('online',refresh)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!$('account').open)refresh()
})
