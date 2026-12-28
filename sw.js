const BUILD="0.16.5", GAME="infinity-incremental";
const HASHES={"icon-180.png": "88fccc0746e6c7e735b2d2a46d53db8d05d89d7e3446395e85ebff1689ff123d", "icon-192.png": "6ed1cd26cadb86809a337a5aac209b4c4bbf5cf5cdf4626e0842ea312941b5da", "icon-512.png": "422e4c55efc796c03d13f7898be5ed76a7bc2e2d5ef799f2258b340701f65b79", "index.html": "69cd4b738b711a0059e2ad3a0d493fc31355da0df6ebb0e7c491c84c0953466d", "manifest.webmanifest": "743c6e3f664418d3f0b14a657ca6b4fe800cf193c691b1500aa4104dba1db9eb", "manual.js": "94f6a3924078f749b5e75b113b47db30b1d0aec7d18dde9ef0dd271f199e14dc", "version.json": "21b9cb49dc158984397b8f34ed934e06e8ed20b66ba9d19a6412bf42adc9786d"},PREFIX='infinity-'+self.registration.scope+'-',CACHE=PREFIX+BUILD;
const ROOT=self.registration.scope
const absolute=p=>new URL(p,ROOT).href
const files=new Map(Object.entries(HASHES).map(([f,h])=>[absolute(f),h]))
async function good(r,hash){
 if(!r||!r.ok||r.redirected||r.status!==200)return false
 const bytes=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')===hash
}
async function download(url,hash){
 for(let i=0;i<3;i++){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000)
 try{
 const r=await fetch(url,{cache:'no-store',redirect:'error',signal:ctl.signal})
 if(await good(r,hash))return r
 }catch{}finally{clearTimeout(timer)}
 if(i!==2)await new Promise(r=>setTimeout(r,400*(i+1)))
 }
 throw Error('取得・検証に失敗しました。通信を確認して再試行してください。')
}
async function refresh(progress){
 const todo=[...files],entries=[]
 async function collect(){
 while(todo.length){
 const [url,hash]=todo.shift()
 entries.push([url,await download(url,hash)])
 progress('検証済み '+entries.length+' / '+files.size)
 }}
 await Promise.all([collect(),collect(),collect()])
 const c=await caches.open(CACHE)
 for(const [url,res] of entries)await c.put(url,res)
}
self.addEventListener('install',e=>e.waitUntil(refresh(progress=>{
 clients.matchAll({includeUncontrolled:true,type:'window'}).then(list=>list.filter(c=>c.url.startsWith(ROOT)).forEach(c=>c.postMessage({diveBuild:BUILD,progress})))
})))
let fetching
self.addEventListener('message',e=>{
 const port=e.ports[0],action=e.data?.action
 if(!port||!action||!e.source?.url?.startsWith(ROOT))return
 e.waitUntil((async()=>{
 try{
 if(e.data.version!==BUILD)throw Error('更新を準備できません。少し待って再試行してください。')
 if(action==='refresh'){
 if(!fetching)fetching=refresh(progress=>port.postMessage({progress})).finally(()=>fetching=null)
 await fetching
 }else if(action==='apply'||action==='ready'){
 const c=await caches.open(CACHE)
 for(const url of files.keys())if(!await c.match(url))throw Error('準備が完了していません。再試行してください。')
 if(action==='apply'){
 const list=await clients.matchAll({type:'window',includeUncontrolled:true})
 if(list.some(w=>w.id!==e.source.id&&w.url.startsWith(ROOT)))throw Error('同じゲームの別画面を閉じて再試行してください。')
 await self.skipWaiting()
 }
 }else return
 port.postMessage({ok:true})
 }catch(err){port.postMessage({error:err.message||'更新失敗'})}
 })())
})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k)
 await clients.claim()
})()))
self.addEventListener('message',e=>{if(e.data==='version')e.ports[0]?.postMessage(BUILD)})
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(ROOT))return
 const u=new URL(r.url)
 if(u.pathname===new URL('version.json',ROOT).pathname&&(GAME!=='infinity-incremental'||u.search))return
 u.search='';u.hash=''
 const key=u.href===ROOT?absolute('index.html'):u.href
 if(!files.has(key))return
 e.respondWith((async()=>{
 const c=await caches.open(CACHE)
 const cached=await c.match(key)
 if(cached)return cached
 try{
 const res=await download(key,files.get(key))
 await c.put(key,res.clone())
 return res
 }catch{return new Response('起動ファイルが不足しています。通信できる場所で再試行してください。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
 })())
})
