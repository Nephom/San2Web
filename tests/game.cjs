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
  await page.waitForFunction(()=>paused&&!transfer&&!demo)
  await page.tap('#viewList')
  await page.tap('#cities button:nth-child(4)')
  return page.locator('#army button').filter({hasText:'劉備'})
 }
 try{
  await page.goto('http://127.0.0.1:8794/')
  await page.setInputFiles('#archive',process.env.GAME_ZIP)
  await page.tap('#boot')
  await shortcut('start','開始新遊戲')
  await shortcut('scenario','189')
  await shortcut('players',/^1 人$/)
  await shortcut('lords','劉備')
  await shortcut('level','中級')
  await shortcut('watch','略過')
  await shortcut('history','史實')
  await shortcut('confirm','開始遊戲')
  const officer=await snapshot()
  assert.match(await officer.innerText(),/10,000/)
  await officer.tap()
  await page.tap('[data-key="-100"]')
  await page.tap('#apply')
  await page.tap('#playSave')
  await page.waitForFunction(()=>!paused&&!starting&&ci)
  assert.match(await (await snapshot()).innerText(),/9,900/)
  assert.deepEqual(errors,[])
  console.log('PASS: touch, DOS save, edit, DOS reload and second save')
 }catch(e){
  console.error(await page.evaluate(()=>[stage,$('gameStatus').textContent,$('shortcuts').textContent]),errors)
  throw e
 }finally{await browser.close()}
})()
