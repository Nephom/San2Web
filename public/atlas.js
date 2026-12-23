// Decode the active record; slots are reassigned between scenarios.
function officerName(i) {
 const offset=60+43*i
 let label=''
 for(let j=0;j<14;j+=2){
  const hi=data[offset+j],lo=data[offset+j+1]
  if(!hi)break
  label+=hanzi[hi*256+lo]||'□'
 }
 return label
}
function officerLabel(i){
 const label=officerName(i)
 return label&&!label.includes('□')?label:(label?'待辨識':'未具名')+' #'+String(i).padStart(3,'0')
}
function region(i){
 const p=data[0x2d8c+i*35+34]
 return provinces[p===positions[i][2]?p:positions[i][2]]+'州'
}
function ruler(i){
 const owner=data[0x2d8c+i*35+16]
 if(owner===255)return '空城'
 if(owner>=16)return '勢力未明'
 const slot=(read(0x2afc+41*owner)-88)/43
 return Number.isInteger(slot)&&slot>=0&&slot<255&&officerName(slot)?officerLabel(slot):'勢力 '+(owner+1)
}
function point(i){
 const base=0x2d8c+35*i
 const x=2*read(base+28),y=read(base+30)
 const [refX,refY]=positions[i]
 return x===refX&&y===refY?[x,y]:[refX,refY]
}
// Clip a selection cell against the perpendicular bisectors of the other cities.
// These are touch targets, not the original battle or adjacency boundaries.
function cell(i){
 const [x,y]=point(i)
 let poly=[[0,0],[580,0],[580,380],[0,380]]
 for(let j=0;j<41;j++){
  if(i===j)continue
  const [u,v]=point(j)
  const side=([a,b])=>(2*a-x-u)*(u-x)+(2*b-y-v)*(v-y)
  const next=[]
  poly.forEach((a,k)=>{
   const b=poly[(k+1)%poly.length],da=side(a),db=side(b)
   if(da<=0)next.push(a)
   if((da<=0)!==(db<=0))next.push(a.map((n,t)=>n+(b[t]-n)*da/(da-db)))
  })
  poly=next
 }
 return poly.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')
}
const palette=['#2865ba','#279856','#d84031','#ffcb41','#9557bd','#3dbcd8','#e77c2d','#c94c97','#536278','#88b734','#83502d','#008582','#8b2537','#cb99f3','#277d9b','#d5b47c']
const svgNS='http://www.w3.org/2000/svg'
function svg(parent,tag,attrs,text=''){
 const el=document.createElementNS(svgNS,tag)
 for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value)
 if(text)el.textContent=text
 parent.append(el)
 return el
}
function buildAtlas(){
 const land=$('districts'),markers=$('markers')
 land.replaceChildren();markers.replaceChildren()
 $('legend').replaceChildren()
 const owners=new Set()
 for(let i=0;i<41;i++){
  const o=data[0x2d8c+35*i+16]
  if(owners.has(o))continue
  owners.add(o)
  const label=button($('legend'),ruler(i),()=>select(i))
  const dot=document.createElement('span')
  dot.className='swatch';dot.style.background=palette[o]||'#ded8bd'
  label.prepend(dot)
 }
 for(let i=0;i<41;i++){
  const [x,y]=point(i)
  const fill=palette[data[0x2d8c+35*i+16]]||'#ded8bd'
  const area=svg(land,'polygon',{points:cell(i),fill,'data-city':i})
  const pin=svg(markers,'g',{transform:'translate('+x+' '+y+')','data-city':i,role:'button',tabindex:0,
   'aria-label':region(i)+' 第 '+(i+1)+' 城 '+ruler(i)})
  svg(pin,'title',{},pin.getAttribute('aria-label'))
  svg(pin,'circle',{r:12.6})
  svg(pin,'text',{y:4.6},String(i+1))
  pin.onclick=area.onclick=()=>select(i)
  pin.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i)}}
 }
}
function highlightCity(){
 document.querySelectorAll('#atlas [data-city]').forEach(el=>{
  const selected=Number(el.dataset.city)===city
  el.classList.toggle('selected',selected)
  if(el.hasAttribute('role'))el.setAttribute('aria-pressed',String(selected))
 })
 $('faction').textContent=city<0?'依存檔槽位排列':ruler(city)+(ruler(city)==='空城'?'':' · '+region(city))
}
function setupAtlas(){
$('viewMap').onclick=()=>{
 $('mapView').hidden=false;$('cities').hidden=true
 $('viewMap').className='on';$('viewList').className=''
}
$('viewList').onclick=()=>{
 $('mapView').hidden=true;$('cities').hidden=false
 $('viewList').className='on';$('viewMap').className=''
}
$('zoom').onclick=()=>{
 const zoomed=$('atlas').classList.toggle('zoomed')
 $('zoom').textContent=zoomed?'全圖':'放大'
 if(zoomed&&city>=0){
  const [x,y]=point(city),parent=$('atlas').parentElement
  parent.scrollLeft=x/580*parent.scrollWidth-parent.clientWidth/2
  parent.scrollTop=y/380*parent.scrollHeight-parent.clientHeight/2
 }
}

}
function freeChain(){
 let p=read(0x2af6)
 const slots=new Set()
 while(p){
  const i=(p-88)/43
  if(!Number.isInteger(i)||i<0||i>=255||slots.has(i))return {slots,invalid:true}
  slots.add(i)
  p=read(32+i*43)
 }
 return {slots,invalid:false}
}
function practiceMap(w){
 // Fictional deployment for the editable tutorial. No original save is bundled.
 const names='公孫瓚 趙雲 張遼 張郃 高覽 袁紹 顏良 孔融 曹操 董卓 呂布 李傕 張魯 馬騰 馬超 陶謙 袁術 紀靈 關羽 劉表 劉備 張飛 黃忠 孫策 孫權 周瑜 黃蓋 魯肅 劉璋 張任 諸葛亮 龐統 嚴顏 法正 魏延 姜維 太史慈 甘寧 周倉 馬岱 孟達 夏侯惇 夏侯淵 荀彧 郭嘉 孫堅 張昭 文醜 徐晃'.split(' ')
 const codes=new Map(Object.entries(hanzi).map(([num,ch])=>[ch,Number(num)]))
 const owners=[0,0,1,1,1,1,1,1,2,3,3,3,4,4,4,2,5,5,6,7,6,6,6,8,8,8,8,8,9,9,6,9,9,9,9,9,8,6,6,9,9]
 ;[0,5,8,9,13,16,20,19,23,28].forEach((i,j)=>w.setUint16(0x2afc+41*j,88+43*i,true))
 positions.forEach(([x,y,p],i)=>{
  const base=0x2d8c+35*i
  w.setUint16(base+2,88+43*i,true)
  w.setUint8(base+16,owners[i])
  w.setUint16(base+28,x/2,true);w.setUint16(base+30,y,true);w.setUint8(base+34,p)
 })
 names.forEach((name,i)=>{
  w.setUint16(at(i),100*(1+(i*37+28)%100),true)
  Array.from(name).forEach((ch,j)=>w.setUint16(60+43*i+2*j,codes.get(ch)||0xffff,false))
 })
 for(const chain of [[8,41,42,43,44],[23,45,46],[5,47],[0,48]]){
  for(let j=1;j<chain.length;j++)w.setUint16(32+43*chain[j-1],88+43*chain[j],true)
 }
}
