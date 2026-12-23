const fs=require('node:fs')
const target='public/runtime/'
fs.mkdirSync(target,{recursive:true})
for(const file of ['emulators.js','wdosbox.js','wdosbox.wasm']){
 fs.copyFileSync('node_modules/emulators/dist/'+file,target+file)
}
fs.copyFileSync('node_modules/fflate/umd/index.js',target+'fflate.js')
for(const lib of ['fflate','emulators'])fs.copyFileSync('node_modules/'+lib+'/LICENSE',target+lib+'-LICENSE.txt')
