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
  await page.setInputFiles('#archive',process.env.GAME_ZIP)
  await page.tap('#boot')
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
  await page.evaluate(()=>window.firstEngine=ci)
  const officer=await snapshot()
  assert.match(await officer.innerText(),/10,000/)
  await officer.tap()
  await page.tap('[data-key="-100"]')
  await page.tap('#apply')
  const officerValues={intellect:96,war:97,charm:98,training:89,arms:8765,loyalty:93}
  const cityValues={gold:23456,food:2345678,people:456700,support:86,land:87,flood:88,horses:91,rice:62,trust:76}
  for(const [id,value] of Object.entries({...officerValues,...cityValues})){
   if(id in officerValues){
    await (id==='loyalty'?page.locator('#army button').filter({hasText:'關羽'}):officer).tap()
   }
   await page.tap('[data-stat="'+id+'"]')
   for(const digit of String(value))await page.locator('#keys button').getByText(digit,{exact:true}).tap()
   await page.tap('#apply')
  }
  const checkFields=async()=>{
   const values=await page.evaluate(()=>{
    const liu=roster(3).find(i=>officerName(i)==='劉備')
    const guan=roster(3).find(i=>officerName(i)==='關羽')
    return Object.fromEntries(Object.keys(stats).map(id=>[id,stats[id].get(view,id==='loyalty'?guan:stats[id].kind==='officer'?liu:stats[id].kind==='city'?3:1)]))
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
