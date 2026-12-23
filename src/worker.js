import { DurableObject } from 'cloudflare:workers'
import { activationDigest } from './activation.js'

const encode = value => new TextEncoder().encode(value)
const hex = buf => Array.from(new Uint8Array(buf), n => n.toString(16).padStart(2,'0')).join('')
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const digest = async value => hex(await crypto.subtle.digest('SHA-256',encode(value)))
const week = 7 * 86400
const cookie = (value, age) => '__Host-san2='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age
const reply = (value,status=200,headers={}) => Response.json(value,{status,headers:{'Cache-Control':'private, no-store',...headers}})
const fail = (message,status=400) => reply({error:message},status)
const denied = () => fail('帳號、密碼或啟用資料不正確。',401)
const disabled = () => fail('雲端存檔已關閉，請使用匯出。',403)

async function verifier(proof,salt) {
  const key=await crypto.subtle.importKey('raw',encode(proof),'PBKDF2',false,['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode(salt),iterations:100000},key,256))
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url)
    if(!url.pathname.startsWith('/api/'))return new Response('Not found',{status:404})
    if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||
       request.headers.get('Content-Type')!=='application/json')return fail('請由本站操作。',403)
    const length=Number(request.headers.get('Content-Length'))
    if(!length||length>45000)return fail('請求大小不符。',413)
    try {
      return await env.VAULT.getByName('production').fetch(request)
    } catch {
      return fail('雲端暫時無法使用，請先匯出副本。',503)
    }
  }
}

export class SaveVault extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env)
    this.sql=ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (
        name TEXT PRIMARY KEY, salt TEXT NOT NULL, verifier TEXT NOT NULL,
        manager INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0, updated INTEGER, save BLOB
      );
      CREATE UNIQUE INDEX IF NOT EXISTS single_manager ON users(manager) WHERE manager=1;
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
      CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, enabled INTEGER NOT NULL);
      INSERT OR IGNORE INTO settings VALUES (1,1);
      CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, count INTEGER, until INTEGER);
      CREATE INDEX IF NOT EXISTS cutoff ON attempts(until);
    `)
  }
  one(query,...args) {return this.sql.exec(query,...args).toArray()[0]}
  ready(){return !!this.one('SELECT 1 FROM users WHERE manager=1')}
  enabled(){return !!this.one('SELECT enabled FROM settings WHERE id=1').enabled}
  session(id){
    return this.one(`SELECT u.name,u.manager,u.revision,u.updated FROM users u
      JOIN sessions s ON u.name=s.name WHERE s.id=? AND s.expires>?`,id,Date.now())
  }
  status(user){
    const ready=this.ready(),enabled=this.enabled()
    return {ready,enabled,account:user?.name||null,manage:!!user?.manager,
      revision:enabled&&user?user.revision:0,updated:enabled&&user?user.updated:null}
  }
  async fetch(request) {
    let body
    try { body=await request.json() } catch {return fail('格式錯誤。')}
    if(!body||typeof body!=='object')return fail('格式錯誤。')
    const path=new URL(request.url).pathname.slice(5)
    const raw=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-san2=([a-f0-9]{64})(?:;|$)/)?.[1]
    const id=raw?await digest(raw):''
    if(path==='login'||path==='register'){
      const ip=request.headers.get('CF-Connecting-IP')||'local'
      return this.authenticate(body,path==='register',id,ip)
    }
    const user=this.session(id)
    if(path==='status')return reply(this.status(user))
    if(path==='logout'){
      this.sql.exec('DELETE FROM sessions WHERE id=?',id)
      return reply(this.status(null),200,{'Set-Cookie':cookie('',0)})
    }
    if(!user||user.name!==body.account)return fail('請重新登入。',401)
    if(path==='settings'){
      if(!user.manager||typeof body.enabled!=='boolean')return fail('沒有操作權限。',403)
      this.sql.exec('UPDATE settings SET enabled=? WHERE id=1',Number(body.enabled))
      return reply(this.status(user))
    }
    if(!this.enabled())return disabled()
    if(path==='load'){
      if(!user.revision)return fail('還沒有雲端存檔。',404)
      const {save}=this.one('SELECT save FROM users WHERE name=?',user.name)
      return reply({...this.status(user),data:btoa(String.fromCharCode(...new Uint8Array(save)))})
    }
    if(path!=='save')return fail('找不到操作。',404)
    if(body.revision!==user.revision)return fail('其他裝置已有新版，請先匯出本機副本，再讀取雲端。',409)
    let rawSave
    try {rawSave=atob(body.data)} catch {return fail('存檔格式錯誤。')}
    if(rawSave.length!==30752||!rawSave.startsWith('1990.02.19\0'))return fail('存檔版本不符。')
    const bytes=Uint8Array.from(rawSave,c=>c.charCodeAt(0))
    this.sql.exec('UPDATE users SET save=?,revision=revision+1,updated=? WHERE name=?',bytes.buffer,Date.now(),user.name)
    return reply(this.status(this.session(id)))
  }
  async authenticate({name,proof,key},register,previous,ip){
    if(typeof name!=='string'||!/^[a-z0-9_]{3,32}$/.test(name)||
       typeof proof!=='string'||!/^[0-9a-f]{64}$/.test(proof))return denied()
    const now=Date.now()
    this.sql.exec('DELETE FROM attempts WHERE until<=?',now)
    this.sql.exec('DELETE FROM sessions WHERE expires<=?',now)
    const rate=this.one(`INSERT INTO attempts VALUES (?,1,?)
      ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count`,ip,now+60000)
    if(rate.count>15)return fail('操作過於頻繁，請稍後再試。',429)
    const first=!this.ready()
    if(register&&(first||!this.enabled()))return disabled()
    if(first){
      if(typeof key!=='string'||!/^[0-9a-f]{64}$/.test(key)||
         await digest(name+':'+key)!==activationDigest)return denied()
    }
    const existing=this.one('SELECT salt,verifier FROM users WHERE name=?',name)
    const salt=existing?.salt||random()
    const hash=await verifier(proof,salt)
    const token=random(),sid=await digest(token)
    // No awaits between policy recheck, initial claim and session issuance.
    if(first||register){
      if(first&&this.ready())return denied()
      if(register&&!this.enabled())return disabled()
      const inserted=this.one('INSERT OR IGNORE INTO users(name,salt,verifier,manager) VALUES (?,?,?,?) RETURNING name',name,salt,hash,Number(first))
      if(!inserted)return fail('此帳號無法註冊。',409)
    }else if(!existing||!crypto.subtle.timingSafeEqual(encode(hash),encode(existing.verifier)))return denied()
    this.sql.exec('DELETE FROM sessions WHERE id=?',previous)
    this.sql.exec('INSERT INTO sessions VALUES (?,?,?)',sid,name,Date.now()+week*1000)
    return reply(this.status(this.session(sid)),200,{'Set-Cookie':cookie(token,week)})
  }
}
