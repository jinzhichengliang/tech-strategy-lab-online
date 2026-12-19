'use strict';
// Public reader: all data from a single sanitized mirror; no user/service credentials.
const DATA_ROOT='https://raw.githubusercontent.com/jinzhichengliang/tech-strategy-lab-online/data/'
const SUBJECTS=['全部资料','服务器侧芯片','端侧芯片','AI 大模型','端侧模型','RRAM','FeRAM']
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
const norm=v=>String(v??'').toLowerCase().normalize('NFKC').replace(/reram|阻变存储器/g,'rram').replace(/铁电存储器|f-ram|fram\b/g,'feram')
const storage=(k, fallback)=>{try{return JSON.parse(localStorage.getItem('zh-public-'+k))??fallback}catch{return fallback}}
const save=(k,v)=>{try{localStorage.setItem('zh-public-'+k,JSON.stringify(v));return true}catch{return false}}
let favorites=new Set(storage('favorites',[])),notes=storage('notes',{}),rows=[],manifest=null,warning='',loading=false,subject='全部资料',query='',kind='',stage='',sort='recent',page=1,onlyFavorites=false,current=null,activeTab='review',guide=null,pdf=null,guideRequest=0,pdfLibrary=null
const pageSize=18
let dbPromise=null
function cacheDB(){return dbPromise??=new Promise((resolve,reject)=>{try{const r=indexedDB.open('zhiheng-public-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)}catch(e){reject(e)}})}
async function cached(){try{const db=await cacheDB();return await new Promise((resolve,reject)=>{const r=db.transaction('snapshots').objectStore('snapshots').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}catch{return null}}
async function persist(s){try{const db=await cacheDB();await new Promise((resolve,reject)=>{const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').put(s,'current');t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}catch{}}
const hex=a=>[...new Uint8Array(a)].map(x=>x.toString(16).padStart(2,'0')).join('')
const sha=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes))
function checkManifest(m){if(m?.schema!==1||!Number.isInteger(m.count)||m.count<1||m.count>100000||!Number.isInteger(m.reviewCount)||m.reviewCount>m.count||!Array.isArray(m.parts)||m.parts.length!==128||!Number.isFinite(Date.parse(m.syncedAt))||! /^[a-f0-9]{64}$/.test(m.dataVersion))throw Error('公开资料清单格式错误')}
async function getPart(spec,i){
 if(spec.path!=='parts/'+String(i).padStart(3,'0')+'.b64'||!Number.isInteger(spec.count)||spec.count<0||! /^[a-f0-9]{64}$/.test(spec.sha256))throw Error('分片清单错误')
 const r=await fetch(DATA_ROOT+spec.path,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('资料分片读取失败')
 const s=(await r.text()).trim();if(s.length>3_000_000||! /^[A-Za-z0-9+/=]+$/.test(s))throw Error('分片编码错误')
 const b=Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
 if(await sha(b)!==spec.sha256)throw Error('分片核验失败，可能正在同步新版本')
 const data=JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text())
 if(!Array.isArray(data)||data.length!==spec.count)throw Error('分片数量不一致')
 return data
}
async function newest(){
 const r=await fetch(DATA_ROOT+'manifest.json?t='+Date.now(),{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)})
 if(!r.ok)throw Error('公开镜像暂不可访问')
 const m=await r.json();checkManifest(m)
 if(await sha(new TextEncoder().encode(m.parts.map(x=>x.sha256).join('')))!==m.dataVersion)throw Error('清单校验失败')
 if(m.dataVersion===manifest?.dataVersion)return null
 let n=0;const out=new Array(128),workers=[]
 async function worker(){for(;;){const i=n++;if(i>=128)return;out[i]=await getPart(m.parts[i],i);const p=$('progress');if(p)p.textContent='已核验 '+fmt(out.filter(Boolean).length)+' / 128 个资料分片'}}
 for(let i=0;i<12;i++)workers.push(worker())
 await Promise.all(workers)
 const rs=out.flat(),keys=new Set()
 for(const x of rs){if(!x||typeof x.recordKey!=='string'||keys.has(x.recordKey)||typeof x.title!=='string'||!safeURL(x.url)||(x.read&&!x.review?.fullRead))throw Error('资料记录校验失败');keys.add(x.recordKey)}
 if(rs.length!==m.count||rs.filter(read).length!==m.reviewCount)throw Error('资料总数不一致')
 return {manifest:m,rows:rs}
}
function status(){const s=$('syncStatus');s.textContent=loading?'正在检查最新资料…':warning?'同步暂不可用，保留上次数据':manifest?'公开镜像 · '+date(manifest.syncedAt):'尚未同步';s.title=warning||'';$('refresh').disabled=loading;$('refresh').textContent=loading?'更新中…':'立即更新'}
async function sync(force=false){
 if(loading)return;loading=true;status()
 try{
  if(!manifest){const old=await cached();if(old?.manifest?.count===old?.rows?.length&&old?.rows?.length){manifest=old.manifest;rows=old.rows;renderRoute()}}
  let next
  try{next=await newest()}catch(e){if(!String(e.message).includes('分片核验'))throw e;next=await newest()}
  warning=''
  if(next){manifest=next.manifest;rows=next.rows;await persist(next);if(!current||!document.querySelector('.reader'))renderRoute()}
  if(!current)renderList()
 }catch(e){warning='最新数据暂无法读取；'+(rows.length?'当前保留上次成功校验的数据。':'请检查网络并点击立即更新。');if(!rows.length)$('main').innerHTML='<div class="empty"><h2>暂时无法加载研究资料</h2><p>'+esc(warning)+'</p><button id="retry">重试</button></div>', $('retry').onclick=()=>sync(true);else if(!current)renderList()}
 finally{loading=false;status()}
}
function countSummary(rs){return [rs.length,rs.filter(read).length,rs.filter(x=>!read(x)).length]}
function nav(){const html=SUBJECTS.map(s=>'<button class="navbutton '+(!onlyFavorites&&subject===s?'active':'')+'" data-sub="'+esc(s)+'">'+esc(s)+'<span>'+fmt(s==='全部资料'?rows.length:rows.filter(x=>x.sub===s).length)+'</span></button>').join('');$('subjects').innerHTML=html;for(const b of $('subjects').querySelectorAll('button'))b.onclick=()=>{subject=b.dataset.sub;onlyFavorites=false;page=1;goHome()};$('favoritesNav').classList.toggle('active',onlyFavorites);$('favoritesCount').textContent=fmt(favorites.size)}
function goHome(){if(location.hash){location.hash='';return}renderRoute()}
function toggleStar(key){if(favorites.has(key))favorites.delete(key);else favorites.add(key);save('favorites',[...favorites]);nav();for(const b of document.querySelectorAll('[data-star]'))if(b.dataset.star===key){b.textContent=favorites.has(key)?'★':'☆';b.classList.toggle('saved',favorites.has(key));b.setAttribute('aria-label',favorites.has(key)?'取消收藏':'收藏资料')}if(onlyFavorites&&!current)applyFilters()}
function star(x){const yes=favorites.has(x.recordKey);return '<button class="icon-btn '+(yes?'saved':'')+'" data-star="'+esc(x.recordKey)+'" aria-label="'+(yes?'取消收藏':'收藏资料')+'">'+(yes?'★':'☆')+'</button>'}
function badges(x){return '<span class="pill tech">'+esc(x.sub)+'</span><span class="pill">'+esc(x.label||x.kind)+'</span><span class="pill '+(read(x)?'good':'wait')+'">'+(read(x)?'全文研读':'待研读')+'</span>'}
function card(x){return '<article class="card"><div class="row"><div class="cardmeta">'+badges(x)+'<span>'+esc(x.date||'')+'</span><span>'+esc(x.source||x.src||'')+'</span></div>'+star(x)+'</div><h3><a href="'+articleURL(x)+'">'+esc(displayName(x))+'</a></h3>'+(original(x)!==displayName(x)?'<div class="original">'+esc(original(x))+'</div>':'')+(read(x)?'<p>'+esc(x.review.summary)+'</p>':'<p class="muted">已采集公开题录，尚无通过核验的全文研读成果。</p>')+'<div class="row"><div class="muted">'+esc(by(x).slice(0,180))+'</div><div class="links">'+link(x.url,'来源')+'<a href="'+articleURL(x)+'">图文精读 →</a></div></div></article>'}
const dateKey=x=>/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(x.date||'')?x.date:''
function filtered(){
 let r=rows.filter(x=>(subject==='全部资料'||x.sub===subject||onlyFavorites)&&(!onlyFavorites||favorites.has(x.recordKey))&&(!kind||x.kind===kind||(kind==='资讯'&&['产品','研究','规格'].includes(x.kind)))&&(!stage||stage==='read'&&read(x)||stage==='pending'&&!read(x)))
 const t=norm(query.trim());if(t)r=r.filter(x=>norm([x.title,x.original,x.titleZh,x.review?.title,x.review?.summary,x.review?.design,x.review?.apply,x.review?.problem,x.review?.organization,by(x),org(x),x.source,x.sub].join(' ')).includes(t))
 return r.sort((a,b)=>sort==='arxiv'?Number(!!b.arxiv)-Number(!!a.arxiv)||dateKey(b).localeCompare(dateKey(a)):sort==='review'?Number(read(b))-Number(read(a))||dateKey(b).localeCompare(dateKey(a)):dateKey(b).localeCompare(dateKey(a))||Number(!!b.arxiv)-Number(!!a.arxiv))
}
function applyFilters(){const r=filtered(),n=Math.max(1,Math.ceil(r.length/pageSize));page=Math.min(page,n);$('resultCount').textContent='找到 '+fmt(r.length)+' 条资料';$('pages').textContent='第 '+page+' / '+n+' 页';$('prev').disabled=page<=1;$('next').disabled=page>=n;$('cards').innerHTML=r.slice((page-1)*pageSize,page*pageSize).map(card).join('')||'<div class="empty">没有符合当前条件的资料。</div>';for(const b of $('cards').querySelectorAll('[data-star]'))b.onclick=()=>toggleStar(b.dataset.star)}
function renderList(){
 current=null;nav();const total=countSummary(rows)
 $('main').innerHTML='<div class="intro"><div><h1>'+esc(onlyFavorites?'我的收藏':subject==='全部资料'?'研究资料库':subject)+'</h1><p class="muted">公开学术论文、专利及官方产品资讯 · 自动同步研读成果</p></div></div><div class="stats"><div class="stat"><small>公开资料</small><strong>'+fmt(total[0])+'</strong></div><div class="stat"><small>已标记全文研读</small><strong class="accent">'+fmt(total[1])+'</strong></div><div class="stat"><small>待研读题录</small><strong>'+fmt(total[2])+'</strong></div></div>'+(warning?'<div class="error">'+esc(warning)+'</div>':'')+'<div class="toolbar"><input class="search" id="query" type="search" placeholder="搜索标题、作者、技术关键词…" aria-label="关键词搜索" value="'+esc(query)+'"><select id="kind" aria-label="资料类别"><option value="">全部类别</option><option>论文</option><option>资讯</option><option>专利</option></select><select id="stage" aria-label="研读状态"><option value="">全部状态</option><option value="read">全文研读</option><option value="pending">待研读</option></select><select id="sort" aria-label="排序"><option value="recent">最新优先</option><option value="arxiv">arXiv 优先</option><option value="review">全文研读优先</option></select></div><div class="results"><span id="resultCount"></span><span>上次镜像 · '+esc(date(manifest?.syncedAt))+'</span></div><div class="cards" id="cards"></div><div class="pagination"><button class="outline" id="prev">上一页</button><span id="pages"></span><button class="outline" id="next">下一页</button></div>'
 $('kind').value=kind;$('stage').value=stage;$('sort').value=sort
 $('query').oninput=e=>{query=e.target.value;page=1;applyFilters()}
 for(const id of ['kind','stage','sort'])$(id).onchange=e=>{if(id==='kind')kind=e.target.value;else if(id==='stage')stage=e.target.value;else sort=e.target.value;page=1;applyFilters()}
 $('prev').onclick=()=>{page--;applyFilters();window.scrollTo({top:0,behavior:'smooth'})};$('next').onclick=()=>{page++;applyFilters();window.scrollTo({top:0,behavior:'smooth'})};applyFilters()
}
function reviewPanel(x){if(!read(x))return '<div class="empty"><h2>此资料仍待研读</h2><p>已采集题录；尚未完成全文和署名核验。不生成推测性解读。</p>'+link(x.url,'前往原始来源')+'</div>';const r=x.review;return '<div class="summarybox"><h3>内容总结</h3><p>'+esc(r.summary)+'</p><p class="muted">'+esc(r.automatic?'自动整理，需对照原文。':'研读记录')+(r.summaryBasis?' · '+esc(r.summaryBasis):'')+'</p></div><h2>内容摘要</h2><p>'+esc(r.abstract)+'</p><div class="reviewgrid">'+REVIEW_FIELDS.map(([k,v])=>'<div class="reviewblock"><h3>'+esc(v)+'</h3><p>'+esc(r[k])+'</p></div>').join('')+'</div><div class="reviewblock" style="margin-top:14px"><h3>研读范围与证据</h3><p>'+esc(r.scope)+'\n'+esc(r.loc)+'\n研读日期：'+esc(r.readAt)+'</p><div class="links">'+link(r.fullUrl,'核对全文')+'</div></div>'}
function routeLinks(x){const route=SourceGuide.plan(x);return [link(x.url,'原始出处'),link(x.review?.fullUrl,'研读全文'),link(route.url,'来源正文'),link(route.pdf,'原始 PDF')].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('　')}
function renderArticle(x){
 current=x;guide=null;guideRequest++;if(pdf){pdf.destroy().catch(()=>{});pdf=null}activeTab='review';nav();window.scrollTo(0,0)
 const authorTitle=x.kind==='专利'?'发明人':['产品','规格','研究'].includes(x.kind)?'作者／发布者':'作者'
 const orgTitle=x.kind==='专利'?'申请人':'单位／机构'
 $('main').innerHTML='<div class="reader"><a class="back" href="#">← 返回资料库</a><section class="article-header"><div class="row"><div class="cardmeta">'+badges(x)+'<span>'+esc(x.date||'')+'</span><span>'+esc(x.source||x.src||'')+'</span></div>'+star(x)+'</div><h1 class="article-title">'+esc(displayName(x))+'</h1><div class="original">'+(original(x)!==displayName(x)?esc(original(x)):'')+'</div><div class="credit"><span>'+authorTitle+'</span><span>'+esc(by(x)||'来源未完整提供')+'</span><span>'+orgTitle+'</span><span>'+esc(org(x)||'待核验')+'</span></div><div class="links">'+routeLinks(x)+'</div></section><div class="tabs" role="tablist"><button data-tab="review" role="tab" aria-selected="true">研究解读</button><button data-tab="guide" role="tab" aria-selected="false">原文精读</button><button data-tab="figures" role="tab" aria-selected="false">原图与表格</button><button data-tab="notes" role="tab" aria-selected="false">本机批注</button></div><section class="panel" id="articlePanel"></section></div>'
 for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab)
 for(const b of document.querySelectorAll('[data-star]'))b.onclick=()=>toggleStar(x.recordKey)
 selectTab('review')
}
function selectTab(tab){activeTab=tab;for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===tab?'true':'false');const out=$('articlePanel');if(!out||!current)return;if(tab==='review'){out.innerHTML=reviewPanel(current);return}if(tab==='notes'){out.innerHTML='<h2>本机阅读批注</h2><p class="muted">批注仅保存在当前浏览器，不会上传或同步到公共资料库。</p><textarea id="noteInput" class="notes" placeholder="记录你的研究想法…">'+esc(notes[current.recordKey]||'')+'</textarea><div class="row"><span class="muted" id="noteStatus"></span><button id="saveNote">保存本机批注</button></div>';$('saveNote').onclick=()=>{notes[current.recordKey]=$('noteInput').value;$('noteStatus').textContent=save('notes',notes)?'已保存在本机':'浏览器存储空间不足'};return}renderGuidePanel()}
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
$('favoritesNav').onclick=()=>{onlyFavorites=true;subject='全部资料';page=1;goHome()};$('refresh').onclick=()=>sync(true);window.addEventListener('hashchange',renderRoute)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},300000)
sync()
