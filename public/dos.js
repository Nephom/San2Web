const config=`[dosbox]
machine=svga_s3
memsize=8
[cpu]
core=normal
cycles=fixed 5000
[mixer]
nosound=false
rate=44100
[sblaster]
sbtype=sb16
oplmode=opl2
[autoexec]
@echo off
mount c .
c:
simcga
fmdrv
rtk2
`
async function launch(files){
 emulators.pathPrefix='/runtime/'
 // Precompile in the page without evaluating scripts received as strings.
 window.compiled.WDOSBOX ||= WebAssembly.compileStreaming(fetch('/runtime/wdosbox.wasm')).then(wasmModule=>({wasmModule}))
 return emulators.dosboxWorker([config,...Object.entries(files).map(([path,bytes])=>({path,contents:bytes.slice()}))])
}

// Fingerprints of fixed prompt text in the 640x400 DOS framebuffer.
// Match ink only, excluding blinking cursors and dynamic player names.
const prompts=[
 ['prompt',8,44,110,28,124153465],
 ['start',264,80,96,93,747083888],
 ['scenario',232,98,123,60,2091601308],
 ['load',240,178,150,28,485384706],
 ['players',304,298,86,28,3957763998],
 ['lords',376,298,46,28,3706304429],
 ['level',305,298,137,28,4012296184],
 ['history',305,298,155,28,208779897],
 ['watch',305,298,128,28,2577490374],
 ['confirm',305,298,114,28,120113414],
 ['other',305,298,250,61,3419506133],
 ['save',305,298,154,28,2472650920],
 // Numeric submenus that return on an empty answer (move, attack,
 // military, personnel, diplomacy, espionage and inspection).
 ...[2568179767,3615758515,935061033,3867638198,1801534091,4102522612,2723948006]
  .map(hash=>['numericMenu',305,298,140,28,hash]),
 ['commands',313,144,290,128,2876243420]
]
function ink(frame,x,y,width,height){
 let hash=2166136261
 for(let row=y;row<y+height;row+=2){
  let pos=(row*640+x)*4
  for(let i=0;i<width;i++,pos+=4){
   const bit=(frame[pos]>90||frame[pos+1]>90||frame[pos+2]>90)?1:0
   hash=Math.imul(hash^bit,16777619)
  }
 }
 return hash>>>0
}
function detect(frame){
 if(!frame||frame.width!==640||frame.height!==400)return ''
 const pixels=frame.data
 for(const [key,x,y,w,h,expected] of prompts){
  if(ink(pixels,x,y,w,h)!==expected)continue
  if(key==='commands'&&![418,426,434,442].some(x=>ink(pixels,x,298,102,28)===3323486648))continue
  return key
 }
 return ''
}

async function readPackage(bytes){
 if(bytes.length>8000000)throw Error('請選擇 SAN2-Play.zip 或 IPAD.zip。')
 const seen=new Set()
 const unpacked=fflate.unzipSync(bytes,{filter(item){
  const name=item.name.toUpperCase().replace(/^SAN2\//,'')
  if(!Object.hasOwn(gameInventory,name)||seen.has(name)||gameInventory[name][0]!==item.originalSize)return false
  seen.add(name)
  return true
 }})
 const files=Object.create(null)
 for(const [path,contents] of Object.entries(unpacked)){
  const name=path.toUpperCase().replace(/^SAN2\//,'')
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',contents))
  if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==gameInventory[name][1])throw Error(name+' 版本不同。')
  files[name]=contents
 }
 for(const name in gameInventory)if(!files[name])throw Error('缺少或版本不符：'+name)
 return files
}

// Remove only the legacy game library. Saves and preferences are separate.
try{indexedDB.deleteDatabase('san2-resources')}catch{}
async function decodePack(buffer){
 const result=Object.create(null)
 let offset=0
 for(const [name,[size,expected]] of Object.entries(gameInventory)){
  const bytes=new Uint8Array(buffer,offset,size)
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==expected)throw Error('資源驗證失敗。')
  result[name]=bytes
  offset+=size
 }
 if(offset!==buffer.byteLength)throw Error('資源大小不符。')
 return result
}
