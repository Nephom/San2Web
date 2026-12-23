const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const live=vm.runInNewContext(fs.readFileSync('public/stats.js','utf8')+';('+fs.readFileSync('live-worker.js','utf8')+')')
const heap=new Uint8Array(0x10000)
function fixture(base){
 const view=new DataView(heap.buffer,base)
 heap.set([0xd1,0xa8,0x55,0x93,0x43,0x9e,0x59,0xad],base+0x3422)
 for(const [p,value] of [[12,189],[0x2da8,264],[0x2daa,55],[0x3362,0x2e2d],[50,10000]])view.setUint16(p,value,true)
}
function request(expected,changes){
 let result
 live(heap,{port:{postMessage:r=>{result=r}},expected,changes})
 return result
}
assert(request().error)
fixture(0x1000)
const snapshot=request().bytes
const before=heap.slice()
for(const patch of [[[0,1],[255,1]],[[0,10001]],[[-1,0]],[[1,0.5]]]){
 assert(request(snapshot,patch.map(pair=>['troops',...pair])).error)
 assert.deepEqual(heap,before)
}
const expected=before.slice()
new DataView(expected.buffer).setUint16(0x1000+50,9900,true)
assert(request(snapshot,[['troops',0,9900]]).bytes)
assert.deepEqual(heap,expected)
assert(request(snapshot,[['troops',0,500]]).error)
assert.deepEqual(heap,expected)
fixture(0x8000)
assert(request().error)
console.log('PASS: unique session, stale data, slot bounds, atomic two-byte troop write')
// Check raw offsets independently of the UI schema, including the two halves of food.
heap.fill(0)
fixture(0x1000)
const start=request().bytes
for(const change of [['constructor',0,7],['food',41,4],['food',0,3000001],['people',0,101],['trust',16,5],['rice',2,0],['war',0,101]]){
 assert(request(start,[['intellect',1,50],change]).error)
 assert.deepEqual(request().bytes,start)
}
const patches=[
 ['intellect',254,94],['war',254,95],['charm',254,96],['loyalty',254,97],
 ['training',254,98],['arms',254,9876],['gold',40,30000],['food',40,3000000],
 ['people',40,456700],['support',40,43],['land',40,42],['flood',40,44],
 ['horses',40,45],['rice',40,47],['trust',15,100]
]
const raw=start.slice(),v=new DataView(raw.buffer)
const officer=32+254*43,city=0x2d8c+40*35
raw.set([94,95,96],officer+4)
raw[officer+11]=97;raw[officer+22]=98;v.setUint16(officer+20,9876,true)
v.setUint16(city+8,30000,true);v.setUint32(city+10,3000000,true);v.setUint16(city+14,4567,true)
raw.set([42,43,44,45],city+22);raw[city+27]=47;raw[0x2afc+15*41+6]=100
assert.deepEqual(request(start,patches).bytes,raw)
console.log('PASS: officer, city, faction, population scale, 32-bit food and adjacent bytes')

// Two independent linked lists of deployed units with separate supply pools.
heap.fill(0)
const base=0x1000,ds=base-56,game=new DataView(heap.buffer,ds),state={}
fixture(base)
function send(body={}){
 let response
 live(heap,{port:{postMessage:r=>{response=r}},...body},state)
 return response
}
const put=(at,n)=>game.setUint16(at,n,true)
for(const [pointer,n] of [[0xb002,0x2e0a],[0xb0dc,0x2ca5],[0xb0de,0x2e0a],[0xb0e0,0x1db],
 [0xb0f0,0x2b5d],[0xb0f2,0x2e2d],[0xb0f4,0x83],[0x83,0x710],[0xb009,1000],[0xb00b,456]])put(pointer,n)
game.setUint8(0x2e0a+16,9);game.setUint8(0x2e2d+16,1)
game.setUint8(0x710+28,12)
game.setUint32(0xb011,16789,true)
const field=send()
assert.equal(field.battle[1].units[1],40)
const locks=[['gold',3,1000],['warGold',0,1200],['warFood',1,500001],['troops',40,10000]]
const commit=(snap,changes,locks)=>send({expected:snap.bytes,encounter:snap.encounter,changes,locks})
assert.equal(commit(field,locks,locks).locks.length,4)
put(0x710+18,321);put(0xb009,543);put(0x2e2d+8,100)
game.setUint32(0xb011,800,true)
assert.equal(send({action:'tick'}).locks.length,4)
assert.equal(game.getUint16(0x710+18,true),10000)
assert.equal(game.getUint16(0xb009,true),1200)
assert.equal(game.getUint16(0xb00b,true),456)
assert.equal(game.getUint32(0xb011,true),500001)
assert.equal(game.getUint16(0x2e2d+8,true),1000)
assert.equal(commit(send(),[],locks.slice(0,3)).locks.length,3)
put(0x710+18,400)
send({action:'tick'})
assert.equal(game.getUint16(0x710+18,true),400)
assert.equal(commit(send(),locks,locks).locks.length,4)
game.setUint8(0x710+28,18)
assert.equal(send({action:'tick'}).locks.length,3)
put(0x2e0a+2,0x1db)
put(0xb009,90)
assert.equal(send({action:'tick'}).locks.length,1)
assert.equal(game.getUint16(0xb009,true),90)
assert.equal(send().battle,null)
assert(commit(send(),[['warGold',1,111]],[]).error)
put(0x2e0a+2,0)
assert.equal(commit(send(),locks,locks).locks.length,4)
assert.equal(send({action:'endBattle'}).locks.length,1)
assert.equal(send({action:'clear'}).locks.length,0)
console.log('PASS: battle inventory, lock tick, release, recycled identity and end of battle')
