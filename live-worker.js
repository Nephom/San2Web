// Injected only into this project's pinned DOSBox worker by build.cjs.
// The caller can request troop changes by slot, never a memory address.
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
  for(const [i,value] of changes){
   if(!Number.isInteger(i)||i<0||i>=255||!Number.isInteger(value)||value<0||value>10000)
    return port.postMessage({error:'兵力或武將槽號超出範圍。'})
  }
  for(const [i,value] of changes){
   const p=base+50+43*i
   heap[p]=value&255
   heap[p+1]=value>>8
  }
 }
 port.postMessage({bytes:heap.slice(base,base+size)})
}
