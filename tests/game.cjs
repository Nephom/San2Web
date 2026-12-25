// Provide your own local archive. No game files are part of this test.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 const page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('dialog',d=>d.accept())
 page.setDefaultTimeout(15000)
 const shortcut=async(screen,label)=>{
  await page.waitForFunction(s=>stage===s&&!sending&&!transfer,screen)
  await page.locator('#shortcuts button').filter({hasText:label}).first().tap()
 }
 async function turn(){
  for(let i=0;i<35;i++){
   await page.waitForTimeout(750)
   const state=await page.evaluate(()=>sending||transfer||initial||requestedSave?'busy':stage)
   if(state==='commands')return
   if(!state)await page.locator('#basic button').first().tap()
  }
  throw Error('No command prompt')
 }
 async function snapshot(){
  await turn()
  await page.tap('#toEditor')
  await page.waitForFunction(()=>!transfer)
  assert(await page.evaluate(()=>paused&&liveEdit))
  assert.equal(await page.evaluate(()=>city),3)
  await page.tap('#viewList')
  await page.tap('#cities button:nth-child(4)')
  return page.locator('#army button').filter({hasText:'劉備'})
 }
 try{
  await page.goto('http://127.0.0.1:8794/')
  await page.waitForFunction(()=>!!state)
  await page.tap('#auth')
  await page.fill('#username',process.env.TEST_ACCOUNT)
  const password='Local simulation only '+process.env.TEST_SUFFIX
  await page.fill('#password',password)
  if(await page.isVisible('#activation')){
   await page.fill('#repeat',password)
   await page.setInputFiles('#activation',process.env.TEST_KEY)
  }
  await page.tap('#submitLogin')
  await page.waitForFunction(()=>state?.manage&&!busy)
  if(!await page.evaluate(()=>!!state.pack)){
   await page.tap('#options')
   await page.setInputFiles('#archive',process.env.GAME_ZIP)
   await page.waitForFunction(()=>state.pack&&!busy)
   await page.tap('#closeSettings')
  }
  await page.waitForFunction(()=>stage==='start')
  await page.tap('#toEditor')
  assert(await page.evaluate(()=>!paused&&!$('workspace').open))
  await shortcut('start','開始新遊戲')
  await shortcut('scenario','189')
  await shortcut('players',/^1 人$/)
  await shortcut('lords','劉備')
  await shortcut('level','中級')
  await shortcut('watch','略過')
  await shortcut('history','史實')
  await shortcut('confirm','開始遊戲')
  if(process.env.TEST_CONTROLS){
   await turn()
   await page.tap('#expandGame')
   for(const [width,height] of [[390,844],[844,390],[1180,820],[820,1180]]){
    await page.setViewportSize({width,height})
    const size=async()=>page.locator('#screen').boundingBox()
    const base=await size()
    assert(base.width>300&&Math.abs(base.width/base.height-4/3)<0.01)
    for(const scale of [1.5,2,1]){
     await page.tap('#magnify')
     assert(Math.abs((await size()).width-base.width*scale)<2)
     assert(await page.evaluate(()=>$('play').scrollWidth<=$('play').clientWidth))
    }
   }
   await page.tap('#magnify')
   const r=await page.locator('#screen').boundingBox()
   await page.touchscreen.tap(r.x+r.width*330/640,r.y+r.height*185/400)
   await shortcut('numericMenu','取消返回')
   await shortcut('commands',/^1 遷移$/)
   await page.waitForFunction(()=>stage==='numericMenu')
   await page.keyboard.press('3')
   await page.waitForTimeout(300)
   await page.keyboard.press('Escape')
   await shortcut('commands',/^3 作戰$/)
   await page.waitForFunction(()=>stage==='numericMenu')
   await page.locator('#basic button').getByText('取消',{exact:true}).tap()
   await shortcut('commands',/^19 其他$/)
   await shortcut('other','取消返回')
   await page.waitForFunction(()=>stage==='commands')
   await page.tap('#expandGame')
   assert(await page.isVisible('#stop'))
   assert.deepEqual(errors,[])
   console.log('PASS: zoom, touch coordinates, cancel and keyboard return')
   return
  }
  if(process.env.TEST_BATTLE){
  await turn()
  await page.tap('#toEditor')
  await page.tap('[data-stat="gold"]')
  await page.check('#lockField')
  await page.tap('#apply')
  await page.tap('#commitLive')
  await page.waitForFunction(()=>!paused&&!transfer)
  const command=async n=>{
   await page.evaluate(n=>n<0?press([-n]):choose(n),n)
   await page.waitForTimeout(500)
  }
  for(const n of [3,3,1,2,-257,456,16789,-89])await command(n)
  for(let i=0;i<12;i++){
   await page.waitForTimeout(950)
   if(await page.evaluate(async()=>!!(await liveRequest(ci)).battle))break
   await command(-257)
  }
  await page.tap('#toEditor')
  await page.locator('.side1').waitFor()
  assert.equal(await page.evaluate(()=>stats.gold.get(view,3)),1000)
  assert.equal(await page.evaluate(()=>stats.warFood.get(view,1)),16789)
  assert.equal(await page.evaluate(()=>stats.warGold.get(view,1)),456)
  assert.match(await page.innerText('.side1'),/關羽/)
  assert.match(await page.innerText('.side0'),/公孫瓚/)
  await page.tap('.side1 [data-stat="warFood"]')
  await page.tap('[data-key="max"]')
  await page.check('#lockField')
  await page.tap('#apply')
  // The defending AI can spend gold before the player's first turn.
  const defenderGold=await page.evaluate(()=>stats.warGold.get(view,0))
  assert(defenderGold>0)
  await page.tap('.side0 [data-stat="warGold"]')
  await page.tap('[data-key="-100"]')
  await page.tap('#apply')
  await page.tap('.side1 [data-slot="40"]')
  await page.tap('[data-key="max"]')
  await page.check('#lockField')
  await page.tap('#apply')
  await page.tap('#commitLive')
  await page.waitForFunction(()=>!paused&&!transfer)
  await page.tap('#toEditor')
  await page.locator('.side1').waitFor()
  await page.setViewportSize({width:390,height:844})
  assert(await page.evaluate(()=>$('workspace').scrollWidth<=$('workspace').clientWidth))
  assert.deepEqual(await page.evaluate(()=>[stats.warFood.get(view,1),stats.warGold.get(view,0),troops(40),draftLocks.size]),[3000000,Math.max(0,defenderGold-100),10000,3])
  await page.tap('[data-tab="officers"]')
  await page.fill('#query','關羽')
  assert.equal(await page.locator('#army button').count(),1)
  await page.tap('[data-tab="locks"]')
  await page.tap('.lockRow button:last-child')
  await page.tap('#editUndo')
  assert.equal(await page.locator('.lockRow').count(),3)
  await page.tap('.lockRow button:last-child')
  await page.tap('#commitLive')
  await page.waitForFunction(()=>!paused&&!transfer)
  assert.equal(await page.evaluate(()=>activeLocks.length),2)
  await page.tap('#lockBadge')
  await page.locator('.lockRow').first().waitFor()
  assert.equal(await page.locator('.lockRow').count(),2)
  await page.tap('#backGame')
  assert.deepEqual(errors,[])
  console.log('PASS: original deployment, locked treasury, both armies, supplies and lock release')
  return
  }
  await page.evaluate(()=>window.firstEngine=ci)
  const officer=await snapshot()
  assert.match(await officer.innerText(),/10,000/)
  await officer.tap()
  await page.tap('[data-key="-100"]')
  await page.tap('#apply')
  const officerValues={intellect:96,war:97,charm:98,training:89,arms:8765,loyalty:93}
  const cityValues={gold:23456,food:2345678,people:456700,support:86,land:87,flood:88,horses:91,rice:62,trust:76}
  await officer.tap()
  for(const [id,value] of Object.entries(officerValues).filter(([id])=>id!=='loyalty')){
   await page.tap('[data-stat="'+id+'"]')
   for(const digit of String(value))await page.locator('#keys button').getByText(digit,{exact:true}).tap()
  }
  await page.tap('#apply')
  await page.locator('#army button').filter({hasText:'關羽'}).tap()
  await page.tap('[data-stat="loyalty"]')
  for(const digit of String(officerValues.loyalty))await page.locator('#keys button').getByText(digit,{exact:true}).tap()
  await page.tap('#apply')
  for(const [id,value] of Object.entries(cityValues)){
   await page.tap('[data-stat="'+id+'"]')
   for(const digit of String(value))await page.locator('#keys button').getByText(digit,{exact:true}).tap()
  }
  await page.tap('#apply')
  const checkFields=async()=>{
   const values=await page.evaluate(()=>{
    const liu=roster(3).find(i=>officerName(i)==='劉備')
    const guan=roster(3).find(i=>officerName(i)==='關羽')
    return Object.fromEntries(Object.keys(stats).filter(id=>stats[id].kind!=='battle').map(id=>[id,stats[id].get(view,id==='loyalty'?guan:stats[id].kind==='officer'?liu:stats[id].kind==='city'?3:1)]))
   })
   assert.deepEqual(values,{troops:9900,...officerValues,...cityValues})
  }
  await checkFields()
  await page.tap('#commitLive')
  await page.waitForFunction(()=>!paused&&!transfer)
  assert(await page.evaluate(()=>window.firstEngine===ci&&stage==='commands'))
  assert.match(await (await snapshot()).innerText(),/9,900/)
  await checkFields()
  await page.setViewportSize({width:390,height:844})
  assert(await page.evaluate(()=>$('workspace').scrollWidth<=$('workspace').clientWidth))
  await page.locator('#army button').filter({hasText:'劉備'}).tap()
  await page.tap('[data-key="-100"]')
  await page.tap('#apply')
  await page.tap('#backGame')
  await page.setViewportSize({width:820,height:1180})
  const download=page.waitForEvent('download')
  await page.tap('#save')
  const path=await (await download).path()
  assert.equal(require('fs').statSync(path).size,30752)
  await checkFields()
  assert(await page.evaluate(()=>!paused&&data.length===30752&&roster(3).some(i=>officerName(i)==='劉備'&&troops(i)===9900)))
  console.log('Same session and native export passed')
  await page.tap('#playSave')
  await page.waitForFunction(()=>!paused&&!starting&&ci)
  assert.match(await (await snapshot()).innerText(),/9,900/)
  await checkFields()
  assert.deepEqual(errors,[])
  console.log('PASS: live edit, same session, native save and reload')
 }catch(e){
  console.error(await page.evaluate(()=>[stage,$('gameStatus').textContent,$('shortcuts').textContent]),errors)
  throw e
 }finally{await browser.close()}
})()
