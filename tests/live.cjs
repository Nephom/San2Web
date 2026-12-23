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
