const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const live=vm.runInNewContext('('+fs.readFileSync('live-worker.js','utf8')+')')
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
 assert(request(snapshot,patch).error)
 assert.deepEqual(heap,before)
}
const expected=before.slice()
new DataView(expected.buffer).setUint16(0x1000+50,9900,true)
assert(request(snapshot,[[0,9900]]).bytes)
assert.deepEqual(heap,expected)
assert(request(snapshot,[[0,500]]).error)
assert.deepEqual(heap,expected)
fixture(0x8000)
assert(request().error)
console.log('PASS: unique session, stale data, slot bounds, atomic two-byte troop write')
