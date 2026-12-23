// Injected into the DOSBox worker. Only named fields cross the message port.
function live(heap,{port,changes,expected,locks,action,encounter},session={}){
 const size=0x3364
 const word=p=>heap[p]|heap[p+1]<<8
 const validCity=p=>p>=0x2dc4&&p<0x2dc4+41*35&&(p-0x2dc4)%35===0
 const fail=error=>port.postMessage({error})
 if(action==='clear'){session.locks=[];port.postMessage({locks:[]});return}
 if(action==='endBattle'){
  session.locks=(session.locks||[]).filter(lock=>!lock.scope)
  return port.postMessage({locks:session.locks.map(lock=>lock.tuple)})
 }
 const tick=action==='tick'
 function valid(p){
  return word(p)===0xa8d1&&word(p+2)===0x9355&&word(p+4)===0x9e43&&word(p+6)===0xad59&&
    word(p-0x3422+12)>=189&&word(p-0x3422+12)<=999&&word(p-0x3422+0x2da8)===264&&
    word(p-0x3422+0x2daa)===55&&validCity(word(p-0x3422+0x3362))
 }
 // Full scans only on demand. Validate the cached segment on every lock tick.
 let base=session.base
 if(tick){
  if(!valid(base+0x3422)){session.locks=[];return port.postMessage({locks:[]})}
 }else{
  const matches=[]
  for(let p=heap.indexOf(0xd1,0x3422);p>=0;p=heap.indexOf(0xd1,p+1))if(valid(p))matches.push(p-0x3422)
  if(matches.length!==1)return fail('請進入本局的城市指令畫面後再開啟修改器。')
  if(base!==matches[0])session.locks=[]
  base=session.base=matches[0]
 }
 const ds=base-56,ptr=offset=>word(ds+offset)
 const view=new DataView(heap.buffer,heap.byteOffset+base,size)
 function chain(head){
  const list=[]
  while(head){
   const i=(head-88)/43
   if(!Number.isInteger(i)||i<0||i>=255||list.includes(i))return null
   list.push(i);head=ptr(head)
  }
  return list
 }
 function armies(){
  // DS:B0DC and B0F0 contain the defence and attack descriptors.
  if(ds+0xb0f6>heap.length||ptr(0xb002)!==ptr(0xb0de))return null
  const sides=[]
  for(const p of [0xb0dc,0xb0f0]){
   const city=ptr(p+2),faction=(ptr(p)-0x2b34)/41
   if(!validCity(city)||!Number.isInteger(faction)||faction<0||faction>=16||heap[ds+city+16]!==faction)return null
   const units=chain(ptr(p+4)),home=chain(ptr(city+2))
   if(!units?.length||!home||units.some(i=>home.includes(i)))return null
   sides.push({city:(city-0x2dc4)/35,faction,units})
  }
  if(sides[0].faction===sides[1].faction||sides[0].units.some(i=>sides[1].units.includes(i)))return null
  return sides
 }
 const battle=armies()
 const key=battle?.map(s=>s.city+'-'+s.faction).join('/')||''
 const supplies=battle?new DataView(heap.buffer,heap.byteOffset+ds+0xb009-0x3364,0x3370):null
 function snapshot(){
  if(!battle)return heap.slice(base,base+size)
  const bytes=new Uint8Array(size+12)
  bytes.set(heap.subarray(base,base+size))
  bytes.set(heap.subarray(ds+0xb009,ds+0xb015),size)
  return bytes
 }
 const target=id=>stats[id].kind==='battle'?supplies:view
 const recycled=chain(ptr(0x2b2e))
 function identity(id,i){
  const kind=stats[id].kind
  if(kind==='battle')return key
  if(kind==='officer'){
   if(!recycled||recycled.includes(i))return ''
   const start=base+60+43*i
   return heap[start]?heap.subarray(start,start+14).join('.'):''
  }
  if(kind==='city')return 'city'+i
  return ptr(0x2b34+i*41)?'ruler'+ptr(0x2b34+i*41):''
 }
 const validField=tuple=>Array.isArray(tuple)&&tuple.length===3&&typeof tuple[0]==='string'&&
  stats[tuple[0]]?.valid(tuple[1],tuple[2])&&!!target(tuple[0])
 session.locks=(session.locks||[]).filter(({tuple:[id,i],who,scope})=>
  (!scope||scope===key)&&who===identity(id,i))
 const list=()=>session.locks.map(l=>l.tuple)
 if(tick){
  for(const {tuple:[id,i,value]} of session.locks)stats[id].set(target(id),i,value)
  return port.postMessage({locks:list()})
 }
 if(changes){
  const current=snapshot()
  if(expected?.length!==current.length||!current.every((v,i)=>v===expected[i])||(encounter||'')!==key)
   return fail('遊戲狀態已改變，請重新開啟修改器。')
  if(!Array.isArray(changes)||!changes.every(validField))return fail('欄位、槽號或數值超出範圍。')
  if(locks!==undefined){
   if(!Array.isArray(locks)||!locks.every(validField))return fail('鎖定項目已失效。')
   const next=locks.map(tuple=>{
    const [id,i]=tuple,old=session.locks.find(l=>l.tuple[0]===id&&l.tuple[1]===i)
    const onField=stats[id].kind==='officer'&&battle?.some(s=>s.units.includes(i))
    return {tuple,who:identity(id,i),scope:old?old.scope:(onField||stats[id].kind==='battle'?key:'')}
   })
   if(next.some(l=>!l.who))return fail('無法確認鎖定對象，請重新選擇。')
   session.locks=next
  }
  for(const [id,i,value] of changes)stats[id].set(target(id),i,value)
 }
 port.postMessage({bytes:snapshot(),battle,encounter:key,locks:list()})
}
