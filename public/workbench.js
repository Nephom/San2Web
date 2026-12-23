// Session-only locks. Save files never contain lock rules or field supplies.
let section='places',focusCity=0,battle=null,encounter='',activeLocks=[],draftLocks=new Map()
const lockKey=(id,i)=>id+':'+i
const isLocked=(id,i)=>liveEdit&&draftLocks.has(lockKey(id,i))
function setLock(id,i,enabled,value){
 const k=lockKey(id,i)
 if(enabled)draftLocks.set(k,[id,i,value]);else draftLocks.delete(k)
}
function targetName(id,i){
 switch(stats[id].kind){
  case 'officer':return officerLabel(i)
  case 'city':return region(i)+' '+(i+1)+' 城'
  case 'battle':return i?'攻方':'守方'
  case 'ruler':{
   const leader=(read(0x2afc+i*41)-88)/43
   return Number.isInteger(leader)&&leader>=0&&leader<255?officerLabel(leader):'勢力 '+(i+1)
  }
 }
}
function officerStatus(i){
 const locked=officerStats.filter(k=>isLocked(k,i)).map(k=>stats[k].label)
 if(locked.length)return '已鎖定 '+locked.join('、')
 const count=officerStats.filter(id=>changed(id,i)).length
 return count?'已改 '+count+' 項':'編輯能力與部隊 ›'
}
function filteredRoster(){
 const list=roster(city),q=$('query').value.trim()
 return list&&section==='officers'&&q?list.filter(i=>officerLabel(i).includes(q)||String(i).padStart(3,'0').includes(q)):list
}
function startSection(tab){
 section=tab
 if(tab==='officers'){city=-1;$('query').value=''}
 else city=focusCity
 render()
 $('workspace').scrollTop=0
}
function setupWorkbench(){
 for(const b of $('sections').children)b.onclick=()=>startSection(b.dataset.tab)
 $('query').oninput=render
 $('localRoster').onclick=()=>{city=city<0?focusCity:-1;render()}
}
function addText(el,tag,text){
 const node=document.createElement(tag);node.textContent=text;el.append(node);return node
}
function lockList(el){
 if(!draftLocks.size){
  addText(el,'h2','沒有鎖定項目')
  addText(el,'p','點選數值，勾選「鎖定此值」，套用後按「寫回並繼續」。')
  return
 }
 for(const [id,i,value] of draftLocks.values()){
  const row=addText(el,'div','');row.className='lockRow'
  const change=button(row,'',()=>edit(i,id))
  addText(change,'span',targetName(id,i)+' · '+stats[id].label)
  addText(change,'strong',fmt(value))
  button(row,'解除',()=>{
   stack.push([id,i,stats[id].get(view,i),true])
   setLock(id,i,false);render()
  })
 }
}
function battleCards(el){
 if(!battle){
  addText(el,'h2','目前未偵測到交戰部隊')
  addText(el,'p','進入原版戰場後開啟修改器，可調整兩軍補給與出戰武將。')
  return
 }
 for(const side of [1,0]){
  const {city:home,units}=battle[side]
  const card=addText(el,'section','');card.className='side side'+side
  addText(card,'h2',(side?'攻方':'守方')+' · '+ruler(home))
  addText(card,'p',region(home)+' '+(home+1)+' 城　'+units.length+' 隊　'+fmt(units.reduce((n,i)=>n+troops(i),0))+' 兵')
  const supply=addText(card,'div','');supply.className='supply'
  for(const id of ['warGold','warFood'])statButton(supply,id,side)
  for(const i of units){
   const unit=button(card,'',()=>edit(i))
   unit.dataset.slot=i;unit.className='unit'
   addText(unit,'strong',officerLabel(i))
   addText(unit,'span',fmt(troops(i))+' 兵')
   addText(unit,'small',officerStatus(i))
   unit.disabled=free.slots.has(i)
  }
 }
}
function renderSections(){
 const extra=section==='battle'||section==='locks',search=section==='officers'
 $('pending').textContent=stack.length?(liveEdit?'待寫回 ':'已修改 ')+new Set(stack.map(([id,i])=>lockKey(id,i))).size+' 項':''
 $('lockCount').textContent=draftLocks.size
 for(const b of $('sections').children){
  b.hidden=!liveEdit&&['battle','locks'].includes(b.dataset.tab)
  b.setAttribute('aria-pressed',String(section===b.dataset.tab))
 }
 $('layout').hidden=extra
 $('extra').hidden=!extra
 $('extra').replaceChildren()
 $('extra').className=section
 $('findOfficer').hidden=!search
 $('localRoster').textContent=city<0?'本城':'全部'
 $('mapTabs').hidden=search
 $('layout').classList.toggle('searching',search)
 $('mapView').hidden=search||!$('viewMap').classList.contains('on')
 $('cities').hidden=search||!$('viewList').classList.contains('on')
 $('legend').hidden=search
 if(section==='battle')battleCards($('extra'))
 if(section==='locks')lockList($('extra'))
 return extra
}
