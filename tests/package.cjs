// Run after tests/touch.cjs on a disposable local database.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const assert=require('node:assert/strict')
const origin='http://127.0.0.1:8794'
const owner=process.env.TEST_ACCOUNT
const player='player_'+Date.now()
const password='Local simulation only '+process.env.TEST_SUFFIX
async function login(page,name,create=false){
 await page.goto(origin)
 await page.waitForFunction(()=>state?.ready)
 await page.tap('#auth')
 if(create)await page.tap('#mode')
 await page.fill('#username',name)
 await page.fill('#password',password)
 if(create)await page.fill('#repeat',password)
 await page.tap('#submitLogin')
 await page.waitForFunction(()=>state?.account&&!busy)
}
async function post(page,path,account,bytes){
 return page.request.post(origin+'/api/'+path,{
  headers:{Origin:origin,'Content-Type':bytes?'application/octet-stream':'application/json','X-Account':account},
  data:bytes||{account}
 })
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
 const errors=[]
 async function device(){
  const page=await browser.newPage({hasTouch:true,viewport:{width:320,height:568}})
  page.on('dialog',d=>d.accept())
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(15000)
  return page
 }
 try{
  const a=await device(),b=await device()
  await login(a,owner)
  await a.tap('#options')
  assert(await a.evaluate(()=>$('settings').scrollWidth<=$('settings').clientWidth))
  const upload=async()=>{
   const ready=a.waitForResponse(r=>r.url().endsWith('/api/package-upload'))
   await a.setInputFiles('#archive',process.env.GAME_ZIP)
   assert.equal((await ready).status(),200)
   await a.waitForFunction(()=>state.pack&&!busy)
  }
  await upload()
  const previous=await a.evaluate(()=>state.pack)
  await upload()
  assert(await a.evaluate(t=>state.pack>t,previous))
  const bad=Buffer.alloc(1330096)
  assert.equal((await post(a,'package-upload',owner,bad)).status(),400)
  await a.tap('#cloudToggle')
  await a.waitForFunction(()=>!state.enabled&&!busy)
  await login(b,player,true)
  await b.waitForFunction(()=>stage==='start')
  assert(await b.isHidden('#adminSettings')&&await b.isHidden('#cloud'))
  const pack=await post(b,'package',player)
  assert.match(pack.headers()['cache-control'],/no-store/)
  assert.equal((await pack.body()).length,bad.length)
  assert.equal((await post(b,'package-upload',player,bad)).status(),403)
  assert.equal((await post(b,'package-remove',player)).status(),403)
  await b.tap('#auth')
  await b.waitForFunction(()=>state&&!state.account&&!ci&&!files)
  assert(await b.isHidden('#members'))
  assert.equal((await post(b,'package',player)).status(),401)
  assert(await b.evaluate(async()=>!(await indexedDB.databases()).some(db=>db.name==='san2-resources')))
  await a.tap('#removePack')
  await a.waitForFunction(()=>!state.pack&&!busy)
  assert.equal((await post(a,'package',owner)).status(),404)
  await a.tap('#cloudToggle')
  await a.waitForFunction(()=>state.enabled&&!busy)
  assert.deepEqual(errors,[])
  console.log('PASS: shared package, roles, update validation, independent switches, auto-start, logout, removal')
 }finally{await browser.close()}
})()
