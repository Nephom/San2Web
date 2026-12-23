const fs=require('node:fs')
const target='public/runtime/'
fs.mkdirSync(target,{recursive:true})
for(const file of ['emulators.js','wdosbox.js','wdosbox.wasm']){
 fs.copyFileSync('node_modules/emulators/dist/'+file,target+file)
}
fs.copyFileSync('node_modules/fflate/umd/index.js',target+'fflate.js')
for(const lib of ['fflate','emulators'])fs.copyFileSync('node_modules/'+lib+'/LICENSE',target+lib+'-LICENSE.txt')
// Add the local game's narrow editing interface to the pinned DOSBox worker.
const worker=target+'wdosbox.js'
const source=fs.readFileSync(worker,'utf8')
const hook='switch(data.name){case"wc-run":'
if(source.split(hook).length!==2)throw Error('Unexpected DOSBox worker version')
const schema=fs.readFileSync('public/stats.js','utf8')
const handler=fs.readFileSync('live-worker.js','utf8')
fs.writeFileSync(worker,source.replace(hook,()=>`if(data.name==="wc-san2"){${schema};(${handler})(Module.HEAPU8,data.props,Module.san2State||={});return}${hook}`))
