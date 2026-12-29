'use strict'
const assets = {"app.bin":"bb92e3658170ee7a764eb6092a60c86fed10b4d7b9f77d5ac7d5769b3bcb0a42","app.webmanifest":"636110269b86ee0ed82c190b1008a3fe90614e7cde3a7ae729612c26676abcb7","index.html":"6ad4088d5fb5553197cb745c2f1f935f84a126965dee6d95d7242075cab66217","icon-192.png":"e6c6c1b9c2abd9ded55edcef6c90b48196cb9efeaf57a64586cc4fdaa3fe5f00","icon-512.png":"4fee359e62ee0ba21d2d980f341cca39068799ccd63f2f9dc39f7a356a194063"}
const prefix = 'aib-preview-static-v021-'
const current = prefix + '62eca4cffcac82a1'
const root=self.registration.scope
const href=file=>new URL(file,root).href
const known=new Set(Object.keys(assets).map(href))
const normalize=url=>{
  if(url===root||url===root+'?v=4')return href('index.html')
  if(url===href('app.bin')+'?v=4')return href('app.bin')
  return url
}
async function verified(file){
  const request=new Request(href(file),{cache:'reload',credentials:'omit',redirect:'error'})
  const r=await fetch(request)
  if(!r.ok||r.type!=='basic')throw Error('asset unavailable')
  const buf=await r.clone().arrayBuffer()
  const sum=await crypto.subtle.digest('SHA-256',buf)
  const hex=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('')
  if(hex!==assets[file])throw Error('incomplete build')
  return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const entries=await Promise.all(Object.keys(assets).map(async file=>[href(file),await verified(file)]))
  const c=await caches.open(current)
  await Promise.all(entries.map(([url,r])=>c.put(url,r)))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim()
  const old=(await caches.keys()).filter(n=>n.startsWith(prefix)&&n!==current)
  await Promise.all(old.map(n=>caches.delete(n)))
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=normalize(e.request.url)
  if(!known.has(url))return
  e.respondWith((async()=>{
    const c=await caches.open(current)
    const r=await c.match(url)
    if(r)return r
    const file=Object.keys(assets).find(file=>href(file)===url)
    const remote=await verified(file)
    await c.put(url,remote.clone())
    return remote
  })())
})
