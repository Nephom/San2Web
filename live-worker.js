// Injected only into this project's pinned DOSBox worker by build.cjs.
// The caller can request named field changes by slot, never a memory address.
function live(heap,{port,changes,expected}){
 const size=0x3364
 const word=p=>heap[p]|heap[p+1]<<8
 const matches=[]
 // MAIN.EXE's in-memory character table at DS:345A survives DOS load.
 // Derive the record base at DS:0038, independent of the DOS segment.
 for(let p=heap.indexOf(0xd1,0x3422);p>=0;p=heap.indexOf(0xd1,p+1)){
  if(word(p)!==0xa8d1||word(p+2)!==0x9355||word(p+4)!==0x9e43||word(p+6)!==0xad59)continue
  const base=p-0x3422
  const year=word(base+12)
  if(year<189||year>999)continue
  if(word(base+0x2d8c+28)!==264||word(base+0x2d8c+30)!==55)continue
  const city=(word(base+0x3362)-0x2dc4)/35
  if(!Number.isInteger(city)||city<0||city>=41)continue
  matches.push(base)
 }
 if(matches.length!==1)return port.postMessage({error:'請進入本局的城市指令畫面後再開啟修改器。'})
 const base=matches[0]
 if(changes){
  if(expected?.length!==size||!heap.subarray(base,base+size).every((v,i)=>v===expected[i]))
   return port.postMessage({error:'遊戲狀態已改變，請重新開啟修改器。'})
  const view=new DataView(heap.buffer,heap.byteOffset+base,size)
  if(!Array.isArray(changes)||!changes.every(change=>Array.isArray(change)&&change.length===3&&
    typeof change[0]==='string'&&stats[change[0]]?.valid(change[1],change[2])))
   return port.postMessage({error:'欄位、槽號或數值超出範圍。'})
  for(const [id,slot,value] of changes)stats[id].set(view,slot,value)
 }
 port.postMessage({bytes:heap.slice(base,base+size)})
}
