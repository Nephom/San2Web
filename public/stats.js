// One allowlist for the browser editor and the DOSBox worker.
// Fields are relative to DS:0038 and the start of a native save.
const stats=Object.create(null)
function group(kind,base,stride,count,fields){
 for(const [id,label,offset,width,max,min=0,scale=1] of fields){
  stats[id]={label,kind,max,min,scale,
   valid:(slot,value)=>Number.isInteger(slot)&&slot>=0&&slot<count&&Number.isInteger(value)&&value>=min&&value<=max&&value%scale===0,
   get:(view,slot)=>view['getUint'+width*8](base+slot*stride+offset,true)*scale,
   set:(view,slot,value)=>view['setUint'+width*8](base+slot*stride+offset,value/scale,true)}
 }
}
group('officer',32,43,255,[
 ['troops','兵力',18,2,10000],['intellect','才智',4,1,100],
 ['war','武力',5,1,100],['charm','魅力',6,1,100],
 ['loyalty','忠誠',11,1,100],['training','訓練',22,1,100],
 ['arms','武器',20,2,10000]
])
group('city',0x2d8c,35,41,[
 ['gold','黃金',8,2,30000],['food','糧食',10,4,3000000],
 ['people','人口',14,2,1000000,100,100],['support','民忠誠度',23,1,100],
 ['land','地價',22,1,100],['flood','治水度',24,1,100],
 ['horses','良馬',25,1,100],['rice','米價',27,1,100,1]
])
group('ruler',0x2afc,41,16,[['trust','君主信任度',6,1,100]])
// Only live snapshots append two treasury words and two grain dwords.
// The native save has unrelated data here and never uses these fields.
group('battle',0x3364,2,2,[['warGold','軍資',0,2,30000]])
group('battle',0x3368,4,2,[['warFood','兵糧',0,4,3000000]])
