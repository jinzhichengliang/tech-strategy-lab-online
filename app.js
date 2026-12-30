'use strict';
// Public reader: all data from a single sanitized mirror; no user/service credentials.
const DATA_ROOT='https://raw.githubusercontent.com/jinzhichengliang/tech-strategy-lab-online/data/'
const SUBJECTS=['全部资料','服务器侧芯片','端侧芯片','AI 大模型','端侧模型','RRAM','FeRAM']
const GROUPS=[['AI 算力与模型','AI 算力与模型技术',SUBJECTS.slice(1,5)],['存储技术','存储技术',SUBJECTS.slice(5)]]
const inSubject=(x,s)=>s==='全部资料'||x.sub===s||GROUPS.some(([g,,subs])=>s===g&&subs.includes(x.sub))
const isNews=x=>['资讯','产品','研究','规格'].includes(x.kind)
const isArxiv=x=>x.arxiv===true
const cutoff=()=>{const now=new Date();now.setFullYear(now.getFullYear()-1);return now.toISOString().slice(0,10)}
const dateKey=x=>/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(x.date||'')?x.date:''
const isRecent=x=>dateKey(x).length===10&&dateKey(x)>=cutoff()
const typeMatch=(x,k)=>!k||k==='资讯'&&isNews(x)||k==='论文资讯'&&(x.kind==='论文'||isNews(x))||k==='其他'&&x.kind!=='论文'&&!isNews(x)||x.kind===k
const REVIEW_FIELDS=[['problem','问题与指标'],['design','方案与机制'],['effect','效果与测试条件'],['merit','创新亮点'],['limit','局限与不适用条件'],['apply','可借鉴方案与实验']]
const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=v=>Number(v||0).toLocaleString('zh-CN')
const date=v=>v?new Date(v).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'待同步'
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:''}catch{return ''}}
const link=(u,t)=>safeURL(u)?'<a href="'+esc(safeURL(u))+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+esc(t)+'</a>':''
const articleURL=x=>'#article='+encodeURIComponent(x.recordKey)
const displayName=x=>x.review?.title||x.titleZh||x.title
const original=x=>x.review?.original||x.original||x.title
const by=x=>x.review?.authors||x.byline||(Array.isArray(x.authors)?x.authors.join('、'):x.authors)||x.source||x.src||''
const org=x=>x.review?.organization||x.organization||''
const read=x=>x.read===true&&x.review?.fullRead===true
const automatic=x=>read(x)&&x.review.automatic===true
const norm=v=>String(v??'').toLowerCase().normalize('NFKC').replace(/reram|阻变存储器/g,'rram').replace(/铁电存储器|f-ram|fram\b/g,'feram')
const storage=(k, fallback)=>{try{return JSON.parse(localStorage.getItem('zh-public-'+k))??fallback}catch{return fallback}}
const save=(k,v)=>{try{localStorage.setItem('zh-public-'+k,JSON.stringify(v));return true}catch{return false}}
let favorites=new Set(storage('favorites',[])),notes=storage('notes',{}),rows=[],manifest=null,warning='',loading=false,subject='全部资料',query='',kind='',stage='',sort='review',month='',arxivOnly=false,recentOnly=false,page=1,onlyFavorites=false,current=null,activeTab='review',guide=null,pdf=null,guideRequest=0,pdfLibrary=null
const pageSize=12
let dbPromise=null
function cacheDB(){return dbPromise??=new Promise((resolve,reject)=>{try{const r=indexedDB.open('zhiheng-public-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)}catch(e){reject(e)}})}
async function cached(){try{const db=await cacheDB();return await new Promise((resolve,reject)=>{const r=db.transaction('snapshots').objectStore('snapshots').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}catch{return null}}
async function persist(s){try{const db=await cacheDB();await new Promise((resolve,reject)=>{const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').put(s,'current');t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}catch{}}
const hex=a=>[...new Uint8Array(a)].map(x=>x.toString(16).padStart(2,'0')).join('')
const sha=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes))
function checkManifest(m){if(m?.schema!==1||!Number.isInteger(m.count)||m.count<1||m.count>100000||!Number.isInteger(m.reviewCount)||m.reviewCount>m.count||!Array.isArray(m.parts)||m.parts.length!==128||!Number.isFinite(Date.parse(m.syncedAt))||! /^[a-f0-9]{64}$/.test(m.dataVersion))throw Error('公开资料清单格式错误')}
async function getPart(spec,i){
 const key='https://raw.githubusercontent.com/jinzhichengliang/tech-strategy-lab-online/data/'+i+'?sha='+spec.sha256
 let cache
 try{cache=await caches.open('zh-public-parts-1')}catch{}
 if(cache)try{
  const r=await cache.match(key)
  if(r)return await verifiedPart(spec,i,0,r)
 }catch{}
 for(let attempt=0;attempt<6;attempt++){
  try{return await verifiedPart(spec,i,attempt,null,cache,key)}catch(e){
   if(attempt===5||/HTTP (403|429)/.test(e.message))throw e
   await new Promise(resolve=>setTimeout(resolve,1200*2**attempt+Math.random()*500))
  }
 }
}
async function verifiedPart(spec,i,attempt,cachedPart,cache,key){
 if(spec.path!=='parts/'+String(i).padStart(3,'0')+'.b64'||!Number.isInteger(spec.count)||spec.count<0||! /^[a-f0-9]{64}$/.test(spec.sha256))throw Error('分片清单错误')
 const r=cachedPart||await fetch(DATA_ROOT+spec.path+(attempt?'?v='+spec.sha256+'&retry='+attempt:''),{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('第 '+(i+1)+' 个分片读取失败，HTTP '+r.status)
 const s=(await r.text()).trim();if(s.length>3_000_000||! /^[A-Za-z0-9+/=]+$/.test(s))throw Error('分片编码错误')
 const b=Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
 if(await sha(b)!==spec.sha256)throw Error('分片核验失败，可能正在同步新版本')
 const data=JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text())
 if(!Array.isArray(data)||data.length!==spec.count)throw Error('分片数量不一致')
 if(cache)try{await cache.put(key,new Response(s))}catch{}
 return data
}
async function readManifest(){
 for(let retry=0;retry<4;retry++){
  try{
   const r=await fetch(DATA_ROOT+'manifest.json?t='+Date.now(),{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)})
   if(!r.ok)throw Error('清单暂不可访问，HTTP '+r.status)
   const m=await r.json();checkManifest(m)
   if(await sha(new TextEncoder().encode(m.parts.map(x=>x.sha256).join('')))!==m.dataVersion)throw Error('清单校验失败')
   return m
  }catch(e){
   if(retry===3||/HTTP (403|429)/.test(e.message))throw e
   await new Promise(resolve=>setTimeout(resolve,1000*2**retry))
  }
 }
}
const LIVE_ROOT='https://zhiheng-public-data.jinzhichengliang0533.chatgpt.site/'
async function readLive(old,signal){
 async function get(path){
  const res=await fetch(LIVE_ROOT+path,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(60000)]):AbortSignal.timeout(60000)})
  if(!res.ok)throw Error('实时资料读取失败，HTTP '+res.status)
  return res
 }
 const head=async()=>await (await get('manifest.json?t='+Date.now())).json()
 const m=await head()
 if(m?.schema!==2||!Number.isSafeInteger(m.at)||Date.parse(m.syncedAt)!==m.at||!Number.isSafeInteger(m.count)||m.count<1||m.count>100000||!Number.isSafeInteger(m.size)||m.size<1||m.size>50000000||!/^[a-f0-9]{64}$/.test(m.dataVersion))throw Error('公开版本清单格式错误')
 if(old&&m.at<Date.parse(old.syncedAt))throw Error('版本时间异常，保留原数据')
 if(m.at===old?.at&&m.dataVersion===old?.dataVersion)return null
 const bytes=await (await get('snapshot/'+m.dataVersion+'.gz')).arrayBuffer()
 if(bytes.byteLength!==m.size||await sha(bytes)!==m.dataVersion)throw Error('公开数据校验失败')
 const rs=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 const keys=new Set()
 if(!Array.isArray(rs)||rs.length!==m.count)throw Error('资料数量不一致')
 let n=0
 for(const x of rs){
  if(!x||typeof x.recordKey!=='string'||keys.has(x.recordKey)||typeof x.title!=='string'||!/^https:\/\//.test(x.url)||typeof x.read!=='boolean'||(x.read&&x.review?.fullRead!==true))throw Error('资料记录校验失败')
  keys.add(x.recordKey);if(x.read)n++
 }
 if(n!==m.reviewCount)throw Error('研读数量不一致')
 const verify=await head()
 if(verify.at!==m.at||verify.dataVersion!==m.dataVersion)throw Error('核验期间版本变更，请重试')
 return {manifest:m,rows:rs}
}

async function newest(){
 try{return await readLive(manifest)}
 catch(e){
  if(manifest||String(e.message).includes('核验期间'))throw e
  const backup=await fromBranch()
  backup.backup=true
  return backup
 }
}
async function fromBranch(){
 const m=await readManifest()
 if(manifest&&Date.parse(m.syncedAt)<Date.parse(manifest.syncedAt))throw Error('正在等待新版本')
 if(m.dataVersion===manifest?.dataVersion)return null
 let n=0,complete=0
 const out=new Array(128),failures=[]
 async function worker(){
  while(n<128){
   const i=n++
   try{out[i]=await getPart(m.parts[i],i);complete++}catch(e){failures.push(e);if(/HTTP (403|429)/.test(e.message))n=128}
   for(const id of ['progress','syncStatus','retry']){
    const p=$(id)
    if(p)p.textContent='校验中 '+complete+' / 128'
   }
  }
 }
 await Promise.all(Array.from({length:5},worker))
 if(failures.length)throw failures[0]
 const rs=out.flat(),keys=new Set()
 for(const x of rs){if(!x||typeof x.recordKey!=='string'||keys.has(x.recordKey)||typeof x.title!=='string'||!safeURL(x.url)||(x.read&&!x.review?.fullRead))throw Error('资料记录校验失败');keys.add(x.recordKey)}
 if(rs.length!==m.count||rs.filter(read).length!==m.reviewCount)throw Error('资料总数不一致')
 const verify=await readManifest()
 if(verify.dataVersion!==m.dataVersion)throw Error('分片核验期间更新，请重试')
 try{
  const c=await caches.open('zh-public-parts-1'),keys=await c.keys()
  if(keys.length>160)for(const key of keys)if(!m.parts.some(p=>key.url.endsWith('?sha='+p.sha256)))await c.delete(key)
 }catch{}
 return {manifest:m,rows:rs}
}
// Only a signed-in owner can confirm changes in the first-party update window.
// Never send the reading history, search, local notes or credentials to this window.
const OWNER_SITE='https://jin-tech-strategy-lab.jinzhichengliang0533.chatgpt.site'
let ownerWindow=null,ownerHint='',ownerAction=''
function changeHint(msg){
 ownerHint=msg
 const el=$('requestState')
 if(el)el.textContent=msg
}
function requestUpdate(action='run'){
 const dest=OWNER_SITE+'/update?via=github&action='+action
 if(ownerWindow&&!ownerWindow.closed&&ownerAction===action){ownerWindow.focus();return}
 ownerAction=action;ownerWindow=window.open(dest,'_blank','popup,width=610,height=740,resizable=yes,scrollbars=yes')
 if(!ownerWindow){
  changeHint('浏览器未打开确认窗口。')
  const el=$('requestState')
  if(el){const a=document.createElement('a');a.href=dest;a.target='_blank';a.rel='noopener noreferrer';a.textContent='打开所有者确认页 ↗';el.append(a)}
  return
 }
 changeHint('请在身份确认窗口操作。仅打开窗口不会采集或同步。')
}
window.addEventListener('message',e=>{
 if(e.origin!==OWNER_SITE||!ownerWindow||e.source!==ownerWindow||e.data?.type!=='zh-mirror-v1')return
 const key=e.data.state
 if(key==='publishing'||key==='queued')changeHint('正在发布并核验，完成后自动刷新。')
 if(key==='running')changeHint('正在检查来源。请保持确认窗口打开。')
 if(key==='check')changeHint('请在确认窗口查看详情，暂未确认同步。')
 if(key==='verified'){changeHint('两端已核验，正在读取公开版本。');sync(true)}
})
function status(){
 const el=$('syncStatus'),button=$('refresh')
 if(el){el.textContent=loading?'正在检查公开镜像…':warning?'同步暂不可用，保留上次数据':manifest?'最近同步：'+date(manifest.syncedAt):'尚未同步';el.title=warning||''}
 if($('railRefresh'))$('railRefresh').disabled=loading
 if(button){button.disabled=loading;button.textContent=loading?'检查中…':'检查最新数据'}
}
let refreshAgain=false
async function sync(force=false){
 const previousWarning=warning
 if(loading){if(force)refreshAgain=true;return}loading=true;if(force||!manifest)status();if($('retry')){$('retry').disabled=true;$('retry').textContent='检查中…'}
 try{
  if(!manifest){const old=await cached();if(old?.manifest?.count===old?.rows?.length&&old?.rows?.length){manifest=old.manifest;rows=old.rows;renderRoute()}}
  let next
  try{next=await newest()}catch(e){if(!String(e.message).includes('核验期间'))throw e;next=await newest()}
  warning=next?.backup?'实时服务暂不可用，显示 Git 快照。':''
  if(next){manifest=next.manifest;rows=next.rows;await persist(next);if(!current||!document.querySelector('.reader'))renderRoute()}
  if(!warning&&ownerHint.startsWith('两端已核验'))changeHint('已核验公开资料 '+fmt(rows.length)+' 条。')
  if(!current&&(force||previousWarning!==warning))renderList()
 }catch(e){warning='最新数据暂无法读取（'+String(e.message).slice(0,120)+'）。'+(rows.length?'当前保留上次成功校验的数据。':'请检查网络并点击重试。');if(!rows.length)$('main').innerHTML='<div class="empty"><h2>暂时无法加载研究资料</h2><p>'+esc(warning)+'</p><button id="retry">重试</button> <button id="ownerRetry">更新与同步 ↗</button><p role="status" id="requestState"></p></div>', $('retry').onclick=()=>sync(true),$('ownerRetry').onclick=()=>requestUpdate();else if(!current&&(force||previousWarning!==warning))renderList()}
 finally{loading=false;status();if(refreshAgain){refreshAgain=false;sync(true)}}
}
function countSummary(rs){return [rs.length,rs.filter(read).length,rs.filter(x=>!read(x)).length]}
function selectSubject(s){subject=s;onlyFavorites=false;page=1;goHome()}
function nav(){
 const active=s=>!onlyFavorites&&subject===s?'active':''
 $('subjects').innerHTML=GROUPS.map(([g,,subs],i)=>'<button class="navbutton '+active(g)+'" data-sub="'+esc(g)+'"><span class="nav-icon">'+(i?'▤':'▦')+'</span>'+esc(g)+'</button>'+subs.map(s=>'<button class="navbutton subnav '+active(s)+'" data-sub="'+esc(s)+'">'+esc(s)+'<span class="nav-count">'+fmt(rows.filter(x=>x.sub===s).length)+'</span></button>').join('')).join('')
 for(const b of $('subjects').querySelectorAll('button'))b.onclick=()=>selectSubject(b.dataset.sub)
 $('overviewNav').classList.toggle('active',!onlyFavorites&&subject==='全部资料')
 $('favoritesNav').classList.toggle('active',onlyFavorites);$('favoritesCount').textContent=fmt(favorites.size)
 $('crumb').textContent=current?'图文解读':onlyFavorites?'我的收藏':subject==='全部资料'?'研究概览':subject
 $('headerQuery').value=query
}
function goHome(){if(location.hash){location.hash='';return}renderRoute()}
function toggleStar(key){if(favorites.has(key))favorites.delete(key);else favorites.add(key);save('favorites',[...favorites]);nav();for(const b of document.querySelectorAll('[data-star]'))if(b.dataset.star===key){b.textContent=favorites.has(key)?'★':'☆';b.classList.toggle('saved',favorites.has(key));b.setAttribute('aria-label',favorites.has(key)?'取消收藏':'收藏资料')}if(onlyFavorites&&!current)applyFilters()}
function star(x){const yes=favorites.has(x.recordKey);return '<button class="icon-btn '+(yes?'saved':'')+'" data-star="'+esc(x.recordKey)+'" aria-label="'+(yes?'取消收藏':'收藏资料')+'">'+(yes?'★':'☆')+'</button>'}
function badges(x){return '<span class="pill">'+esc(x.label||x.kind)+'</span><span>'+esc(x.source||x.src||'')+'</span><span class="pill '+(read(x)&&!automatic(x)?'good':'wait')+'">'+(automatic(x)?'自动整理 · 待核验':read(x)?'有研读记录':'待研读')+'</span><span class="pill tech">'+esc(x.sub)+'</span>'}
// Source abstracts are independent of editorial reviews.
const abstractCache=new Map(),translations=new Map()
function doiFor(x){
 try{const u=new URL(x.url);if(u.hostname!=='doi.org')return ''
 const doi=decodeURIComponent(u.pathname.slice(1));return /^10\.\d{4,9}\/[^\s]+$/i.test(doi)?doi:''}catch{return ''}
}
function bilingual(x){
 const doi=doiFor(x),zh=x.abstractZh||translations.get(x.recordKey)||'',raw=x.abstract||'',known=!!(raw||doi)
 const label=x.kind==='论文'?'作者摘要':x.kind==='专利'?'专利摘要':'来源简介'
 return '<section class="source-abstract" data-key="'+esc(x.recordKey)+'"><div class="abstract-label">'+label+' · 中文<span class="zh-origin">'+(x.abstractZh?'机译':zh?'本机翻译':'')+'</span></div><p class="zh-text" lang="zh-CN">'+esc(zh||(known?'暂无中文译文。':'来源暂未提供可用摘要。'))+'</p>'+
 (known&&!zh?'<button class="small-btn translate-abstract" type="button">本机翻译摘要</button>':'')+
 (known?'<details class="english"><summary>英文原文 · '+label+'</summary><p lang="en" class="source-en">'+esc(raw||'展开后读取来源摘要。')+'</p></details>':'')+
 '<div class="abstract-source">'+link(x.url,'查看来源')+'</div></section>'
}
async function fetchAbstract(x){
 if(x.abstract)return x.abstract
 const doi=doiFor(x);if(!doi)return ''
 if(!abstractCache.has(doi))abstractCache.set(doi,(async()=>{
 const r=await fetch('https://api.crossref.org/works/'+encodeURIComponent(doi),{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('读取失败')
 const m=(await r.json()).message
 if(m?.DOI?.toLowerCase()!==doi.toLowerCase()||typeof m.abstract!=='string'||m.abstract.length>64000)return ''
 return m.abstract.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
 })().catch(e=>{abstractCache.delete(doi);throw e}))
 return abstractCache.get(doi)
}
let localTranslator
function bindAbstracts(root,items){
 for(const box of root.querySelectorAll('.source-abstract')){
 const x=items.find(v=>v.recordKey===box.dataset.key);if(!x)continue
 const details=box.querySelector('.english'),en=box.querySelector('.source-en'),zh=box.querySelector('.zh-text'),btn=box.querySelector('.translate-abstract')
 async function source(){
 if(!x.abstract)en.textContent='正在向 Crossref 读取摘要…'
 try{const t=await fetchAbstract(x);en.textContent=t||'来源未返回摘要，请查看原站。';return t}
 catch{en.textContent='摘要暂时无法读取，请查看原站或重新展开。';return ''}
 }
 if(details)details.ontoggle=()=>{if(details.open&&!x.abstract)source()}
 if(!btn)continue
 async function translate(manual){
 if(btn.disabled)return
 btn.disabled=true
 try{
 if(typeof Translator==='undefined')throw Error('当前浏览器不支持本机翻译，可展开英文摘要或查看来源。')
 const opts={sourceLanguage:'en',targetLanguage:'zh'},state=await Translator.availability(opts)
 if(state==='unavailable')throw Error('本机英中翻译不可用，可展开英文摘要或查看来源。')
 if(!manual&&state!=='available')return
 zh.textContent='正在准备中文译文…'
 const tr=await (localTranslator??=Translator.create(opts).catch(e=>{localTranslator=null;throw e}))
 const raw=await source();if(!raw)throw Error('未取得来源摘要，暂时无法翻译。')
 const t=await tr.translate(raw)
 if(!/[一-龥]/.test(t))throw Error('未能生成中文译文，请对照来源。')
 translations.set(x.recordKey,t);zh.textContent=t;box.querySelector('.zh-origin').textContent='本机翻译';btn.hidden=true
 }catch(e){zh.textContent=e.message&&/^(当前浏览器|本机英中|未取得|未能生成)/.test(e.message)?e.message:'本机翻译暂不可用，请展开英文摘要或查看来源。'}
 finally{btn.disabled=false}
 }
 btn.onclick=()=>translate(true)
 if(typeof Translator!=='undefined'&&x.abstract)translate(false)
 }
}

function card(x){
 const r=x.review,source=SourceGuide.plan(x)
 return '<article class="card"><div class="row"><div class="cardmeta">'+badges(x)+'<span>'+esc(dateKey(x)||'日期待核验')+'</span></div>'+star(x)+'</div><h3><a href="'+articleURL(x)+'">'+esc(displayName(x))+'</a></h3><div class="byline">'+esc(by(x)||'来源未提供完整署名')+'</div>'+
 (original(x)!==displayName(x)?'<details><summary>英文原文 · Title（来源原题）</summary><p>'+esc(original(x))+'</p></details>':'')+
 bilingual(x)+(source.pdf?'<div class="links">'+link(source.pdf,'论文 PDF')+'</div>':'')+
 '<div class="row"><div class="muted">'+esc(org(x).slice(0,200))+'</div><div class="links"><a class="readlink" href="'+articleURL(x)+'">'+(read(x)?'查看图文解读':'查看题录与原文')+' →</a></div></div></article>'
}
function filtered(){
 let r=rows.filter(x=>(onlyFavorites?favorites.has(x.recordKey):inSubject(x,subject))&&typeMatch(x,kind)&&(!stage||stage==='read'&&read(x)||stage==='automatic'&&automatic(x)||stage==='pending'&&!read(x))&&(!month||dateKey(x).startsWith(month))&&(!arxivOnly||isArxiv(x))&&(!recentOnly||isRecent(x)))
 const t=norm(query.trim());if(t)r=r.filter(x=>norm([x.title,x.original,x.titleZh,x.abstractZh,x.abstract,x.review?.title,x.review?.abstract,x.review?.summary,x.review?.design,x.review?.apply,x.review?.problem,x.review?.organization,by(x),org(x),x.source,x.sub].join(' ')).includes(t))
 return r.sort((a,b)=>sort==='arxiv'?Number(isArxiv(b))-Number(isArxiv(a))||dateKey(b).localeCompare(dateKey(a)):sort==='review'?Number(read(b))-Number(read(a))||Number(read(b)&&!automatic(b))-Number(read(a)&&!automatic(a))||Number(isArxiv(b))-Number(isArxiv(a))||dateKey(b).localeCompare(dateKey(a)):dateKey(b).localeCompare(dateKey(a))||Number(isArxiv(b))-Number(isArxiv(a)))
}
function applyFilters(){
 const r=filtered(),n=Math.max(1,Math.ceil(r.length/pageSize));page=Math.max(1,Math.min(page,n));$('resultCount').textContent='筛选结果 '+fmt(r.length)+' 篇';$('pages').textContent='第 '+page+' / '+n+' 页';$('prev').disabled=page<=1;$('next').disabled=page>=n;$('cards').innerHTML=r.slice((page-1)*pageSize,page*pageSize).map(card).join('')||'<div class="empty">没有符合当前条件的资料。</div>';
 bindAbstracts($('cards'),r.slice((page-1)*pageSize,page*pageSize));for(const b of $('cards').querySelectorAll('[data-star]'))b.onclick=()=>toggleStar(b.dataset.star)
 for(const b of document.querySelectorAll('[data-filter]')){const v=b.dataset.value,k=b.dataset.filter,selected=k==='stage'?stage===v:k==='kind'?kind===v:k==='arxiv'?arxivOnly:recentOnly;b.setAttribute('aria-pressed',String(selected))}
}
const filterButton=(k,v,label)=>'<button data-filter="'+k+'" data-value="'+esc(v)+'" aria-pressed="false">'+esc(label)+'</button>'
function renderList(){
 current=null;nav();const total=countSummary(rows),subset=rows.filter(x=>onlyFavorites?favorites.has(x.recordKey):inSubject(x,subject)),stats=countSummary(subset),latest=rows.filter(isRecent),arxiv=latest.filter(isArxiv).length,news=latest.filter(isNews).length,monthOptions=[...new Set(rows.map(x=>dateKey(x).slice(0,7)).filter(t=>/^\d{4}-\d{2}$/.test(t)))].sort().reverse()
 const title=onlyFavorites?'我的收藏':subject==='全部资料'?'研究概览':subject
 const tile=GROUPS.map(([g,title,subs],i)=>'<section class="tile '+(i?'mem':'')+'"><div class="eyebrow">'+(i?'MEMORY TECHNOLOGY':'AI COMPUTING')+'</div><h2>'+esc(title)+'</h2><div class="tile-num"><strong>'+fmt(rows.filter(x=>inSubject(x,g)).length)+'</strong>条研究资料</div><div class="tile-chips">'+subs.map(s=>'<button data-tile="'+esc(s)+'" class="'+(!onlyFavorites&&subject===s?'active':'')+'">'+esc(s)+'</button>').join('')+'</div></section>').join('')
 const filterStatus=filterButton('stage','','全部资料 '+fmt(stats[0]))+filterButton('stage','read','有研读记录 '+fmt(stats[1]))+filterButton('stage','automatic','自动整理待核验 '+fmt(subset.filter(automatic).length))+filterButton('stage','pending','待研读 '+fmt(stats[2]))
 const filterKinds=[['','全部来源'],['论文','仅论文'],['资讯','仅资讯'],['论文资讯','论文＋资讯'],['专利','专利'],['其他','其他']].map(([k,l])=>filterButton('kind',k,l)).join('')
 const rail='<div class="library-side"><section class="side-panel" id="syncPanel"><h2>采集状态</h2><div class="status-dot '+(warning?'warn':'')+'">'+(warning?'暂未取得新镜像':'公开数据镜像')+'</div><p>'+esc(date(manifest?.syncedAt))+'</p><div class="side-row"><span>公开研究资料</span><strong>'+fmt(total[0])+'</strong></div><div class="side-row"><span>有研读记录</span><strong>'+fmt(total[1])+'</strong></div><div class="side-row"><span>其中自动整理待核验</span><strong>'+fmt(rows.filter(automatic).length)+'</strong></div><div class="side-row"><span>待研读</span><strong>'+fmt(total[2])+'</strong></div><p class="local-info">站点所有者可手动采集或仅同步现有资料。手动确认后立即采集、同步。每天北京时间 22:30 仅检查来源，不入库、不发布。「检查最新数据」只刷新本页。</p><button class="outline" id="syncOnly" style="width:100%;margin-bottom:8px">只同步已有资料</button><button class="outline" id="railRefresh">检查最新数据</button></section><section class="side-panel"><h2>主要公开来源</h2><div class="side-row"><span>arXiv</span><strong>'+fmt(rows.filter(isArxiv).length)+'</strong></div><div class="side-row"><span>其他论文</span><strong>'+fmt(rows.filter(x=>x.kind==='论文'&&!isArxiv(x)).length)+'</strong></div><div class="side-row"><span>产品与机构资讯</span><strong>'+fmt(rows.filter(isNews).length)+'</strong></div><div class="side-row"><span>专利</span><strong>'+fmt(rows.filter(x=>x.kind==='专利').length)+'</strong></div></section></div>'
 $('main').innerHTML='<div class="intro"><div><h1>'+esc(title)+'</h1><p class="muted">全库公开资料 '+fmt(total[0])+' 篇 · 手动更新，核验后同步</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="outline" id="refresh">检查最新数据</button><button id="requestUpdate" style="background:#076658;color:white;border-radius:8px;padding:10px 14px" title="仅站点所有者可确认采集">立即更新并同步 ↗</button></div></div><div role="status" class="muted" id="requestState" style="margin-bottom:12px">'+esc(ownerHint||'仅所有者可提交更新。公开版保留最近一次核验通过的数据。')+'</div><section class="updatebar '+(warning?'warning':'')+'"><strong>'+(warning?esc(warning):'有研读记录 '+fmt(total[1])+' 篇（其中自动整理待核验 '+fmt(rows.filter(automatic).length)+' 篇） · 待研读 '+fmt(total[2])+' 篇')+'</strong><small id="syncStatus" role="status"></small></section><section class="overview-strip"><div class="row"><b>近一年公开资料 '+fmt(latest.length)+' 篇 · arXiv '+fmt(arxiv)+' 篇 · 资讯 '+fmt(news)+' 篇</b><div class="filter-row">'+filterButton('recent','1','近一年')+'</div></div><p class="muted">按公开资料日期统计，未核验日期不计入近一年。</p></section><div class="tiles">'+tile+'</div><div class="library-grid"><section class="library-panel"><div class="listhead"><h2 id="resultCount"></h2><span class="muted">公开研究资料</span></div><div class="filter-controls"><div class="filter-row">'+filterStatus+'</div><div class="filter-row" role="group" aria-label="资料来源">'+filterKinds+'</div><div class="filter-row"><select id="month" aria-label="月份"><option value="">全部月份</option>'+monthOptions.map(m=>'<option>'+esc(m)+'</option>').join('')+'</select>'+filterButton('arxiv','1','仅 arXiv')+'<select id="sort" aria-label="排序"><option value="arxiv">arXiv 优先</option><option value="recent">最新优先</option><option value="review">研读记录优先</option></select></div></div><div class="cards" id="cards"></div><div class="pagination"><button class="outline" id="prev">上一页</button><span id="pages"></span><button class="outline" id="next">下一页</button></div></section>'+rail+'</div>'
 $('month').value=month;$('sort').value=sort
 $('requestUpdate').onclick=()=>requestUpdate()
 $('syncOnly').onclick=()=>requestUpdate('send')
 $('refresh').onclick=$('railRefresh').onclick=()=>sync(true)
 $('month').onchange=e=>{month=e.target.value;page=1;applyFilters()}
 $('sort').onchange=e=>{sort=e.target.value;page=1;applyFilters()}
 for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{const k=b.dataset.filter,v=b.dataset.value;if(k==='stage')stage=v;if(k==='kind')kind=v;if(k==='arxiv')arxivOnly=!arxivOnly;if(k==='recent')recentOnly=!recentOnly;page=1;applyFilters()}
 for(const b of document.querySelectorAll('[data-tile]'))b.onclick=()=>selectSubject(b.dataset.tile)
 $('prev').onclick=()=>{page--;applyFilters();window.scrollTo({top:0,behavior:'smooth'})};$('next').onclick=()=>{page++;applyFilters();window.scrollTo({top:0,behavior:'smooth'})}
 applyFilters();status()
}
function reviewPanel(x){if(!read(x))return '<div class="empty"><h2>暂无全文解读 · 待研读</h2><p>每轮仅精选 3 篇做全文解读。您可以阅读上方摘要，或自行打开原文。</p>'+link(x.url,'前往原始来源')+'　<button class="primary" id="pendingGuide">原文精读</button></div>';const r=x.review;return '<div class="summarybox"><h3>内容总结</h3><p>'+esc(r.summary)+'</p><p class="muted">'+esc(r.automatic?'自动整理 · 待核验：内容可能是正文摘译，作者及单位、图表与完整性仍需对照原文；不能视为严格全文精读。':'研读记录 · 请结合证据与原文核对。')+(r.summaryBasis?' · '+esc(r.summaryBasis):'')+'</p></div><h2>研读摘要</h2><p>'+esc(r.abstract)+'</p><div class="reviewgrid">'+REVIEW_FIELDS.map(([k,v])=>'<div class="reviewblock"><h3>'+esc(v)+'</h3><p>'+esc(r[k])+'</p></div>').join('')+'</div><div class="reviewblock" style="margin-top:14px"><h3>研读范围与证据</h3><p>'+esc(r.scope)+'\n'+esc(r.loc)+'\n研读日期：'+esc(r.readAt)+'</p><div class="links">'+link(r.fullUrl,'核对全文')+'</div></div>'}
function routeLinks(x){const route=SourceGuide.plan(x);return [link(x.url,'原始出处'),link(x.review?.fullUrl,'研读全文'),link(route.url,'来源正文'),link(route.pdf,'原始 PDF')].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('　')}
function renderArticle(x){
 current=x;guide=null;guideRequest++;if(pdf){pdf.destroy().catch(()=>{});pdf=null}activeTab='review';nav();window.scrollTo(0,0)
 const authorTitle=x.kind==='专利'?'发明人':['产品','规格','研究'].includes(x.kind)?'作者／发布者':'作者'
 const orgTitle=x.kind==='专利'?'申请人':'单位／机构'
 $('main').innerHTML='<div class="reader"><a class="back" href="#">← 返回资料库</a><section class="article-header"><div class="row"><div class="cardmeta">'+badges(x)+'<span>'+esc(dateKey(x)||'日期待核验')+'</span></div>'+star(x)+'</div><h1 class="article-title">'+esc(displayName(x))+'</h1><div class="original">'+(original(x)!==displayName(x)?esc(original(x)):'')+'</div><div class="credit"><span>'+authorTitle+'</span><span>'+esc(by(x)||'来源未完整提供')+'</span><span>'+orgTitle+'</span><span>'+esc(org(x)||'待核验')+'</span></div><div class="links">'+routeLinks(x)+'</div>'+bilingual(x)+'</section><div class="tabs" role="tablist">'+(x.kind==='论文'?'<button data-tab="original" role="tab" aria-selected="false">原图导读</button>':'')+'<button data-tab="review"  role="tab" aria-selected="true">'+(read(x)?'研究解读':'未做全文解读')+'</button><button data-tab="guide" role="tab" aria-selected="false">原文精读</button><button data-tab="figures" role="tab" aria-selected="false">原图与表格</button><button data-tab="notes" role="tab" aria-selected="false">本机批注</button></div><section class="panel" id="articlePanel"></section></div>'
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab)
 for(const b of document.querySelectorAll('[data-star]'))b.onclick=()=>toggleStar(x.recordKey)
 bindAbstracts($('main'),[x]);selectTab(x.kind==='论文'?'original':'review')
}
function selectTab(tab){activeTab=tab;for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===tab?'true':'false');const out=$('articlePanel');if(!out||!current)return;if(tab==='original'&&current.kind==='论文'){
 out.innerHTML='<div id="original-guide"></div>'
 ZFigure.mount($('original-guide'),current,{root:'./figure-data/',pdf:lazyPDF,direct:async item=>{
  const g=guide||await SourceGuide.download(item)
  return g.sections.flatMap(sec=>sec.blocks).filter(b=>b.type==='fig'&&b.images?.length).map(b=>({caption:b.caption,src:b.images[0].src,others:b.images.slice(1).map(z=>z.src),url:g.url}))
 }})
 return
 }
 if(tab==='review'){out.innerHTML=reviewPanel(current);const pg=$('pendingGuide');if(pg)pg.onclick=()=>selectTab('guide');return}if(tab==='notes'){out.innerHTML='<h2>本机阅读批注</h2><p class="muted">批注仅保存在当前浏览器，不会上传或同步到公共资料库。</p><textarea id="noteInput" class="notes" placeholder="记录你的研究想法…">'+esc(notes[current.recordKey]||'')+'</textarea><div class="row"><span class="muted" id="noteStatus"></span><button id="saveNote">保存本机批注</button></div>';$('saveNote').onclick=()=>{notes[current.recordKey]=$('noteInput').value;$('noteStatus').textContent=save('notes',notes)?'已保存在本机':'浏览器存储空间不足'};return}renderGuidePanel()}
function renderGuidePanel(){
 const x=current,figures=activeTab==='figures';$('articlePanel').innerHTML='<h2>'+(figures?'原图与表格':'原文章节与逐段精读')+'</h2><p class="muted">由 V2.1 原文解析引擎按可访问的公开来源抽取章节、段落、图注和原图。浏览器跨域或版权限制会影响读取；不能获取全文时不冒充完整精读。可在原站下载 PDF 并在本机解析（不上传）。</p><div class="source-tools"><button class="primary" id="readSource">读取公开原文</button><label class="filelabel">选择本机 PDF<input type="file" id="localPDF" accept="application/pdf,.pdf"></label>'+routeLinks(x)+'</div><div id="guideState" class="muted"></div><div id="guideContent"></div>'
 $('readSource').onclick=()=>getGuide();$('localPDF').onchange=e=>{if(e.target.files[0])getGuide(e.target.files[0])}
 if(guide)renderGuideContent();else if(!figures)getGuide();else $('guideState').textContent='先读取公开原文或选择本机 PDF，再查看实际获取的原图。'
}
async function lazyPDF(){
 if(!pdfLibrary)pdfLibrary=(async()=>{
  const spec=await (await fetch('./pdf/manifest.json',{credentials:'omit'})).json()
  const readBlock=async name=>{const list=spec[name];const chunks=await Promise.all(list.map(p=>fetch('./pdf/'+p,{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('PDF 解析组件暂不可用');return r.text()})));return URL.createObjectURL(new Blob([Uint8Array.from(atob(chunks.join('')),c=>c.charCodeAt(0))],{type:'text/javascript'}))}
  const [lib,worker]=await Promise.all([readBlock('pdfCode'),readBlock('pdfWorker')]);const mod=await import(lib);mod.GlobalWorkerOptions.workerSrc=worker;return mod
 })().catch(e=>{pdfLibrary=null;throw e})
 return pdfLibrary
}
async function pdfGuide(x,file){
 const plan=SourceGuide.plan(x),url=plan.pdf||safeURL(x.review?.fullUrl)||x.url
 const input=file||await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000)})
 if(file?.size>50000000||!file&&!input.ok||Number(input.headers?.get('content-length'))>50000000)throw Error('PDF 无法读取或超过 50 MB')
 const bytes=new Uint8Array(await input.arrayBuffer());if(bytes.length>50000000||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('不是可读 PDF')
 const lib=await lazyPDF(),task=lib.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true}),doc=await task.promise
 try{if(doc.numPages>500)throw Error('PDF 超过 500 页')
 const pages=[];for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i),c=await p.getTextContent();pages.push(c.items.map(b=>b.str+(b.hasEOL?'\n':' ')).join(''));p.cleanup()}
 const result=SourceGuide.fromPages(x,pages,url);result.local=!!file;return {result,doc}
 }catch(e){await doc.destroy();throw e}
}
async function getGuide(file){
 const token=++guideRequest,x=current;if(!x)return;const state=$('guideState');if(state)state.textContent=file?'正在本机解析 PDF…':'正在读取来源并核验章节、段落和图片…'
 if($('readSource'))$('readSource').disabled=true
 try{
  let g,doc
  if(file){const res=await pdfGuide(x,file);g=res.result;doc=res.doc}
  else {try{g=await SourceGuide.download(x)}catch(e){if(!SourceGuide.plan(x).pdf)throw e;const res=await pdfGuide(x);g=res.result;doc=res.doc}}
  if(token!==guideRequest||current!==x){doc?.destroy();return}
  if(pdf&&pdf!==doc)pdf.destroy().catch(()=>{});pdf=doc||null;guide=g
  if(['guide','figures'].includes(activeTab))renderGuideContent()
 }catch(e){if(token===guideRequest&&$('guideState'))$('guideState').innerHTML='<div class="error">当前浏览器未能完整读取来源。'+esc(String(e.message||'').slice(0,140))+'。请打开原始出处，或下载 PDF 后通过“选择本机 PDF”解析。</div>'}
 finally{if(token===guideRequest&&$('readSource'))$('readSource').disabled=false}
}
function blockHTML(b){
 if(b.type==='p')return '<div class="paragraph"><small>'+esc(b.n)+'</small><div><p data-segment="'+esc(b.n)+'">'+esc(b.gist||b.zh||b.text)+'</p>'+(b.raw&&b.raw!==b.text?'<details><summary>对照原段</summary><p>'+esc(b.raw)+'</p></details>':'')+(b.ref?'<div class="muted">'+link(b.ref,'原文定位')+'</div>':'')+'</div></div>'
 if(b.type==='fig'){const imgs=(b.images||[]).filter(i=>safeURL(i.src)&&SourceGuide.check(i.src,guide.url,true));return '<figure class="figure">'+imgs.map(i=>'<img src="'+esc(safeURL(i.src))+'" alt="'+esc(b.caption||'来源原图')+'" loading="lazy" referrerpolicy="no-referrer">').join('')+(b.page&&pdf?'<button data-page="'+b.page+'" class="outline">显示 PDF 原页 '+b.page+'</button><div id="canvas-'+b.page+'"></div>':'')+'<figcaption>'+esc(b.caption||'原文配图')+'　'+link(b.ref,'原页定位')+'</figcaption></figure>'}
 if(b.type==='table')return '<figure class="figure"><div class="source-table"><table>'+((b.rows||[]).map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join(''))+'</table></div><figcaption>'+esc(b.caption||'原文表格')+'</figcaption></figure>'
 return ''
}
function renderGuideContent(){
 if(!guide||!$('guideContent'))return;const g=guide,a=SourceGuide.audit(g),fig=activeTab==='figures';$('guideState').innerHTML='<div class="audit"><span>章节 <b>'+fmt(a.sections)+'</b></span><span>段落 <b>'+fmt(a.paragraphs)+'</b></span><span>图示 <b>'+fmt(a.figures)+'</b></span><span>'+esc(a.status)+'</span></div><p class="muted">'+esc(a.issues?.join('；')||'仍请核对原始来源。')+'</p>';const parts=g.sections.map(s=>{const bs=s.blocks.filter(b=>!fig||b.type==='fig'||b.type==='table');if(!bs.length)return '';return '<details class="guide-section" '+(fig?'open':'')+'><summary>'+esc(s.title)+' · '+bs.length+' 项</summary><div class="guide-blocks">'+(!fig&&s.summary?'<p>'+esc(s.summary)+'</p>':'')+bs.map(blockHTML).join('')+'</div></details>'}).join('')
 $('guideContent').innerHTML=(!fig&&g.paragraphs?'<p class="muted">逐段显示原文代表句。'+(typeof Translator!=='undefined'?'<button id="translate" class="small-btn">本机英中翻译</button>':'')+'</p>':'')+(parts||'<div class="empty">此来源尚未提取到'+(fig?'图表':'正文')+'。请核对原站或 PDF 原页。</div>')
 if($('translate'))$('translate').onclick=translateGuide
 for(const b of $('guideContent').querySelectorAll('[data-page]'))b.onclick=()=>renderPDFPage(Number(b.dataset.page),b)
 for(const img of $('guideContent').querySelectorAll('img'))img.onerror=()=>{const label=document.createElement('p');label.className='muted';label.textContent='原图加载失败，请访问原页。';img.replaceWith(label)}
}
async function renderPDFPage(n,button){if(!pdf)return;const host=$('canvas-'+n);if(!host||host.querySelector('canvas'))return;button.disabled=true;try{const p=await pdf.getPage(n),viewport=p.getViewport({scale:Math.min(1.7,1100/p.getViewport({scale:1}).width)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);host.appendChild(canvas);await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise;p.cleanup()}catch{host.textContent='原页渲染失败，请打开本机 PDF。'}finally{button.disabled=false}}
async function translateGuide(){const g=guide;if(!g||typeof Translator==='undefined')return;const b=$('translate');if(b)b.disabled=true;try{const state=await Translator.availability({sourceLanguage:'en',targetLanguage:'zh'});if(state==='unavailable')throw Error('本浏览器尚未提供英中翻译');const t=await Translator.create({sourceLanguage:'en',targetLanguage:'zh'});for(const s of g.sections)for(const p of s.blocks){if(guide!==g||!$('guideContent'))return;if(p.type==='p'&&!p.zh&&p.text&&!/^[\s\p{Script=Han}，。]+$/u.test(p.text)){const zh=await t.translate(p.text);if(typeof zh==='string'&&/[\u4e00-\u9fff]/.test(zh)){p.zh=zh;const el=document.querySelector('[data-segment="'+p.n+'"]');if(el)el.textContent=zh}}}}catch(e){if($('guideState'))$('guideState').insertAdjacentHTML('beforeend','<p class="muted">'+esc(e.message||'翻译暂不可用，保留原文')+'</p>')}finally{if($('translate'))$('translate').disabled=false}}
function renderRoute(){let key='';try{if(location.hash.startsWith('#article='))key=decodeURIComponent(location.hash.slice(9))}catch{}if(key){const x=rows.find(x=>x.recordKey===key);if(x){renderArticle(x);return}if(rows.length){current=null;$('main').innerHTML='<div class="empty"><h2>资料未找到</h2><a href="#">返回资料库</a></div>';return}}if(current&&pdf){pdf.destroy().catch(()=>{});pdf=null}guideRequest++;renderList()}
$('overviewNav').onclick=()=>selectSubject('全部资料')
$('favoritesNav').onclick=()=>{onlyFavorites=true;subject='全部资料';page=1;goHome()}
$('syncNav').onclick=()=>{if(current){goHome();setTimeout(()=>$('syncPanel')?.scrollIntoView({behavior:'smooth',block:'start'}),100)}else $('syncPanel')?.scrollIntoView({behavior:'smooth',block:'start'})}
$('globalSearch').onsubmit=e=>{e.preventDefault();query=$('headerQuery').value;page=1;if(current){subject='全部资料';onlyFavorites=false;goHome()}else if(rows.length)applyFilters()}
$('headerQuery').oninput=e=>{query=e.target.value;page=1;if(!current&&rows.length)applyFilters()}
window.addEventListener('hashchange',renderRoute)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},15000)
sync()


