const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const data=Buffer.alloc(30752)
const api=vm.createContext({data,read:i=>data.readUInt16LE(i)})
for(const path of ['fields','atlas'])vm.runInContext(fs.readFileSync('public/'+path+'.js','utf8'),api)
const pointer=i=>88+43*i
for(const i of [40,123,57]){
 data.fill(0)
 data.writeUInt16LE(pointer(i),0x2afc+41)
 data.writeUInt16LE(pointer(0),0x2af6)
 data[0x2d8c+16]=1
 data.writeUInt16BE(0xad59,60+43*i)
 vm.runInContext("data.writeUInt16BE(Number(Object.keys(hanzi).find(k=>hanzi[k]==='羽')), "+(62+43*i)+")",api)
 assert.equal(api.officerName(i),'關羽')
 assert.equal(api.ruler(0),'關羽')
 assert.deepEqual([...api.freeChain().slots],[0])
 data.writeUInt16LE(pointer(0),32)
 assert(api.freeChain().invalid)
 data.writeUInt16LE(0x4c12,32)
 assert(api.freeChain().invalid)
}
for(let i=0;i<41;i++)assert(api.cell(i).split(' ').length>=3)
console.log('PASS: dynamic names, ruler offset, free list, 41 map cells')
