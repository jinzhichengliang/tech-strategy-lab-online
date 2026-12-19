// The same walker runs in the Worker, the single file and the regression tests.
// It never appends remote DOM to the document. Only text, positions and checked URLs leave it.
const SourceGuide=(()=>{
 const version=4
 const key=x=>x.recordKey||(/^https?:\/\/(?:www\.)?arxiv\.org\/(?:pdf|abs|html)\/(\d{4}\.\d{4,5})/.test(x.url)?'arxiv:'+x.url.match(/\/(\d{4}\.\d{4,5})/)[1]:x.id)
 const compact=s=>String(s||'').replace(/\s+/gu,' ').trim()
 const decode=s=>s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(e,s)=>{
  if(s.startsWith('#')){const n=Number(s.slice(1).replace(/^x/i,'0x'));return n>0&&n<=1114111?String.fromCodePoint(n):' '}
  return ({amp:'&',lt:'<',gt:'>',nbsp:' ',thinsp:' ',ensp:' ',emsp:' ',quot:'"',apos:"'",ndash:'–',mdash:'—',times:'×',plusmn:'±',micro:'µ',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',shy:''})[s]??e
 })
 const allowed=/^(?:[\w-]+\.)*(?:apple\.com|apple-dns\.net|nvidia\.com|nvidia\.cn|nvidianews\.com|deepmind\.google|blog\.google|googleblog\.com|amd\.com|samsung\.com|skhynix\.com|openai\.com|arm\.com|micron\.com|ramxeed\.com|imec-int\.com|ime\.cas\.cn|mdpi\.com|isca-archive\.org|patents\.google\.com)$/i
 function check(url,base,media=false){
  try{
   const u=new URL(url,base)
   if(!url||u.protocol!=='https:'||u.username||u.password||u.port)return ''
   if(media&&u.hostname==='arxiv.org')return u.pathname.startsWith('/html/'+new URL(base).pathname.split('/')[2]+'/')?u.href:''
   if(allowed.test(u.hostname)||media&&/(^|\.)(?:ncbi\.nlm\.nih\.gov|europepmc\.org|googleusercontent\.com|gstatic\.com|googleapis\.com|oaiusercontent\.com|openaiassets\.com|ctfassets\.net|samsungnewsroom\.com|samsungmobilepress\.com|wp\.com|storage\.googleapis\.com|patentimages\.storage\.googleapis\.com|wpenginepowered\.com|armcommunity\.com|mdpi-res\.com|google\.com|google|apple-cloudkit\.com|cloudfront\.net)$/.test(u.hostname))return u.href
  }catch{}
  return ''
 }
 function plan(x){
  const id=key(x),v=/^v\d+$/.test(x.version)?x.version:''
  if(/^arxiv:\d{4}\.\d{4,5}$/.test(id)){
   const aid=id.slice(6)+(v||(['arxiv:2407.10466','arxiv:2509.17963'].includes(id)?'v1':''))
   return {kind:'html',url:'https://arxiv.org/html/'+aid,pdf:id==='arxiv:2502.14051'&&x.editionPdf?'https://proceedings.mlr.press/v267/behnam25a/behnam25a.pdf':'https://arxiv.org/pdf/'+aid}
  }
  if(/^PMC\d+$/.test(x.pmcid))return {kind:'xml',url:'https://www.ebi.ac.uk/europepmc/webservices/rest/'+x.pmcid+'/fullTextXML',page:'https://pmc.ncbi.nlm.nih.gov/articles/'+x.pmcid+'/'}
  const src=[x.url,x.review?.fullUrl].map(u=>check(u)).find(Boolean)
  if(src)return /\.pdf(?:[?#]|$)/i.test(src)?{kind:'pdf',pdf:src}:{kind:'press',url:src}
  if(/^doi:10\.\d{4,9}\/[a-z0-9./_()\-:]+$/i.test(id))return {kind:'doi',lookup:'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&pageSize=5&query='+encodeURIComponent('DOI:"'+id.slice(4)+'" AND OPEN_ACCESS:Y')}
  return {kind:'unknown'}
 }
 const names=x=>[x.id==='M12'?'A Novel 3D 2TnC FeRAM Architecture and Operation Scheme with Improved Disturbance for High-Bit-Density Dynamic Random-Access Memory':'',x.review?.original,x.original,x.more?.split(' · ')[0],x.title,x.titleZh].filter(Boolean)
 function matches(x,txt){
  const norm=s=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\d]/gu,'')
  const t=norm(txt)
  return names(x).some(s=>{
   const n=norm(s)
   if(n.length>=3&&t.includes(n))return true
   const w=s.normalize('NFKD').toLowerCase().match(/[a-z0-9]{2,}/g)||[]
   return w.length>=5&&w.filter(v=>t.includes(v)).length>=Math.ceil(w.length*.82)
  })
 }
 // Score complete clauses, preserving the conditions and quantitative statements.
 function digest(raw){
  const sentences=compact(raw).split(/(?<=[。！？])\s*|(?<!\b(?:Dr|Mr|Ms|Fig|Eq|Sec|al|vs|e\.g|i\.e))(?<=[.?!])\s+(?=[A-Z0-9“(])/u).filter(Boolean)
  if(!sentences.length)return ''
  const score=(s,i)=>(i===0?1.6:0)+(i===sentences.length-1?.6:0)+
   2*Number(/\d\s*(%|x\b|[nuμm]?s\b|[kMGT]?[BWV]|×|倍|nm)|\d+\.\d/.test(s))+
   2*Number(/\b(?:we|our|propose|enable\w*|show\w*|find|observ\w+|achiev\w+|reduc\w+|improv\w+|result\w*|however|therefore|because|compared|requires?|unable|limitation\w*)\b|我们|提出|显示|因此|但是|实现|相比|降低|提高/i.test(s))-
   2*Number(s.length<21||s.length>550)
  const best=sentences.map((s,i)=>({s,i,w:score(s,i)})).sort((a,b)=>b.w-a.w)
  const keep=best.slice(0,raw.length>780&&best.length>3?2:1).sort((a,b)=>a.i-b.i)
  return keep.map(p=>p.s).join(' … ')
 }
 function summarize(section){
  const ps=section.blocks.filter(b=>b.type==='p')
  const ranked=ps.map((b,i)=>({i,b,w:Number(i===0)+Number(i===ps.length-1)+2*Number(/(?:we (?:show|propose|find|introduce)|proposed|achiev|significan|compared|higher|lower|limited|results?|发现|表明|因此|验证|提高|下降|提出)/i.test(b.text))+Number(/\d\s*(%|×|倍|[GM]B)/.test(b.text))}))
  const best=ranked.sort((a,b)=>b.w-a.w).slice(0,ps.length>5?2:1).sort((a,b)=>a.i-b.i)
  return best.map(({b})=>b.n)
 }
 function make(title,url,kind){
  let section,n=0,count=0,tables=0
  const sections=[],issues=new Set()
  const heading=(h,level=2,anchor='')=>{
   if(!compact(h))return
   section={title:compact(h),level,anchor,blocks:[]};sections.push(section)
  }
  function put(b){if(!section)heading('正文');section.blocks.push(b)}
  function paragraph(s,ref='',page=0){
   s=compact(s)
   if(!s)return
   put({type:'p',n:++n,text:digest(s),ref,page,raw:s})
  }
  function picture(images,caption,ref='',page=0){
   if(!images.length&&!page)issues.add('存在无法提取的原图')
   put({type:'fig',n:++count,images,caption,ref,page})
  }
  function table(rows,caption){if(rows.length)put({type:'table',n:++tables,rows,caption})}
  function done(meta={}){
   for(const s of sections)s.focus=summarize(s)
   if(!n)issues.add('未提取正文段落')
   if(!sections.some(s=>s.title!=='正文'))issues.add('未识别章节标题')
   if(!count)issues.add('未发现插图，须核对原文是否无图')
   return {version,kind,title,url,sections,issues:[...issues],paragraphs:n,figures:count,tables,checked:new Date().toISOString(),...meta}
  }
  return {heading,paragraph,picture,table,issues,done}
 }
 // Small non-executing markup parser. Body tokens have a stable order even with nested figures.
 function parse(doc){
  const root={name:'root',a:{},c:[]},stack=[root]
  const end=k=>{for(let i=stack.length-1;i>0;i--)if(stack[i].name===k){stack.length=i;break}}
  const voids=/^(?:br|img|source|meta|input|link|hr|wbr|area|base|col|embed|track|param)$/
  let num=0
  const clean=doc.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|noscript|template|annotation|annotation-xml|nav|footer|form|ref-list)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
  for(const m of clean.matchAll(/<\/?[\w:!-]+(?:[^"'<>]|"[^"]*"|'[^']*')*>|[^<]+|</g)){
   const token=m[0],tag=token.match(/^<(\/?)([\w:-]+)/)
   if(!tag){if(!token.startsWith('<!'))stack.at(-1).c.push(decode(token));continue}
   const name=tag[2].toLowerCase()
   if(tag[1]){end(name);continue}
   if(name==='p'&&stack.at(-1).name==='p')stack.pop()
   if(++num>230000||stack.length>300)throw Error('页面结构过大，需核对 PDF')
   const a=Object.create(null)
   for(const z of token.matchAll(/\s([:\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))a[z[1].toLowerCase()]=decode(z[2]??z[3]??z[4])
   const node={name,a,c:[],i:num}
   stack.at(-1).c.push(node)
   if(!voids.test(name)&&!token.endsWith('/>'))stack.push(node)
  }
  return root
 }
 const kids=t=>t.c.filter(c=>typeof c!=='string')
 function find(t,test){
  const out=[]
  function visit(n){if(test(n))out.push(n);for(const c of kids(n))visit(c)}
  visit(t);return out
 }
 const txt=t=>typeof t==='string'?t:t.name==='math'&&t.a.alttext?t.a.alttext:t.name==='br'?' ':t.c.map(txt).join('')
 const val=t=>t?compact(txt(t)):''
 const label=t=>t.a.class||''
 const match=re=>t=>re.test(t.name)
 function fromHTML(x,doc,route=plan(x),pmcDoc=''){
  if(!doc||doc.length>13500000||/<!ENTITY/i.test(doc))throw Error('原文为空或超过解析范围')
  const xml=route.kind==='xml',ax=route.kind==='html',press=route.kind==='press',url=route.page||route.url
  if(!doc.match(xml?/<\/article\s*>/i:/<\/(?:html|article|main)\s*>/i))throw Error('原文不完整，未找到正文结束标记')
  const root=parse(doc),heads=find(root,match(xml?/^article-title$/:/^(?:h1|title)$/))
  const title=heads.map(val).find(t=>matches(x,t))
  if(!title||xml&&key(x).startsWith('doi:')&&!doc.toLowerCase().includes(key(x).slice(4).toLowerCase()))throw Error('题名或 DOI 未通过核对')
  const body=find(root,match(xml?/^body$/:/^article$/)).sort((a,b)=>val(b).length-val(a).length)[0]||find(root,match(/^main$/))[0]||find(root,match(/^body$/))[0]||root
  const out=make(title,url,route.kind)
  const base=ax?route.url.replace(/\/$/,'')+'/':url
  const ref=id=>id?url.split('#')[0]+'#'+encodeURIComponent(id):url
  const pmcImgs=new Map()
  if(xml&&pmcDoc){
   const tree=parse(pmcDoc)
   for(const f of find(tree,t=>t.a.id&&(/^(?:figure|fig)$/.test(t.name)||/^fig/i.test(t.a.id)))){
    const src=find(f,match(/^img$/)).map(t=>check(t.a.src||t.a['data-src'],url,true)).filter(Boolean)
    if(src.length)pmcImgs.set(f.a.id.toLowerCase(),src)
   }
  }
  let found=0,expected=0,at=0,unresolved=0
  const figNos=new Set()
  const isVisual=match(/^(?:img|object|svg|graphic|picture|canvas|iframe|video)$/)
  const seen=new Set()
  function collect(node,anchor='',cap=''){
   const media=[]
   const add=(raw,alt='')=>{
    if(!raw)return
    const origin=ax&&raw.replace(/^\.\//,'').startsWith(base.split('/').at(-2)+'/')?route.url:base
    const src=check(raw,origin,true)
    if(src&&!media.some(o=>o.src===src))media.push({src,alt})
   }
   function walk(t){
    const a=t.a
    if(t.name==='math'||t.name==='inline-formula')return
    if(t.name==='object'&&a.data){const before=media.length;add(a.data,a.title);if(media.length>before)return}
    if(t.name==='svg'&&find(t,match(/^(?:path|rect|line|text|image|use|circle|polyline)$/)).length){out.issues.add('内嵌矢量图需核对原页');unresolved++;return}
    if(t.name==='img'||t.name==='source'||t.name==='graphic'||t.name==='video'){
     if(t.name==='source'&&a.type?.startsWith('video'))return
     if((a.width==='1'&&a.height==='1')||/\b(?:avatar|social-icon|site-logo|tracking-pixel|spacer\.gif)\b/i.test(label(t)+' '+a.src))return
     const set=a['data-srcset']||a.srcset
     const best=set?.split(',').at(-1)?.trim().split(/\s/)[0]
     const raw=a['data-original']||a['data-lazy-src']||a['data-src']||a['data-full-src']||a.poster||best||a.src||a['xlink:href']
     if(t.name==='graphic'&&xml&&!/^https:/.test(raw||'')){
      const arr=pmcImgs.get(anchor.toLowerCase())||[]
      if(arr.length)for(const src of arr)add(src,cap)
      else if(raw&&/^[\w.-]+$/.test(raw)){
       add('https://europepmc.org/articles/'+x.pmcid+'/bin/'+raw+(/\.(png|gif|jpe?g|svg)$/i.test(raw)?'':'.jpg'),cap)
       out.issues.add('期刊图像文件名待核实')
      }
     }else add(raw,a.alt||a.title||'')
     return
    }
    if(t.name==='picture'){
     const candidates=kids(t).filter(c=>c.name==='img').concat(kids(t).filter(c=>c.name==='source'))
     for(const c of candidates){const n=media.length;walk(c);if(media.length>n)break}
     return
    }
    if(t.name==='iframe'||t.name==='canvas'||a.style?.includes('background-image')){
     const bg=a.style?.match(/url\(["']?([^'")]+)["']?\)/)?.[1]
     if(bg)add(bg,a.title);else out.issues.add('交互图或外嵌媒体需在原页查看')
    }
    kids(t).forEach(walk)
   }
   walk(node)
   return media
  }
  function visual(t,anchor){
   if(seen.has(t.i))return
   seen.add(t.i)
   const captions=find(t,match(/^(?:caption|figcaption|label)$/)).map(val)
   const cap=[...new Set(captions)].join(' · ')||t.a.alt||t.a.title||''
   const media=collect(t,anchor,cap)
   if(!media.length&&/^(?:img|svg)$/.test(t.name)&&/avatar|icon|logo|sprite/.test(label(t)+' '+(t.a.src||'')))return
   expected++
   if(!media.length)unresolved++
   const id=cap.match(/^(?:fig(?:ure)?\.?|图)\s*(\d+)/i)
   if(id)figNos.add(Number(id[1]))
   out.picture(media,cap||media[0]?.alt||'',ref(anchor))
  }
  const isFig=match(/^(?:figure|fig)$/)
  const isBlock=match(/^(?:h[1-6]|title|p|li|div|blockquote|ol|ul|section|sec|table|fig|figure|tr|dl|dd|dt|pre|abstract|article|main|body|header|aside|app|app-group|disp-formula|formula)$/)
  function visit(t,anchor='',depth=1){
   const a=t.a,parent=anchor
   anchor=a.id||a.name||anchor
   if(/^(?:head|meta|button|address|author-notes|kwd-group|permissions|ref-list|bibitem|contrib-group|aff|license)$/.test(t.name)||/\b(?:ltx_bibliography|ltx_authors|ltx_page_footer|ltx_page_header|ltx_page_navbar|ltx_role_affiliation|cookie-banner|social-share|related-posts|breadcrumb|press-contacts|footnote-popover)\b/i.test(label(t)))return
   if(t.name==='h1'&&matches(x,val(t)))return
   if(/^h[1-6]$/.test(t.name)||xml&&t.name==='title'){
    const v=val(t)
    if(!v||/^(?:report github issue|references|bibliography)$/i.test(v))return
    out.heading(v,xml?Math.min(6,depth):Number(t.name[1]),ref(anchor));at++;return
   }
   if(t.name==='table'){
    const rows=find(t,match(/^tr$/)).map(row=>kids(row).filter(match(/^(?:td|th)$/)).map(val)).filter(row=>row.some(Boolean))
    out.table(rows,val(find(t,match(/^caption$/))[0]))
    for(const im of find(t,match(/^(?:img|graphic|object)$/)))visual(im,anchor)
    return
   }
   if(isFig(t)&&find(t,match(/^table$/)).length){for(const c of kids(t))visit(c,anchor,depth);return}
   if(isFig(t)||isVisual(t)||a.style?.includes('background-image:')&&!kids(t).length){visual(t,anchor);return}
   if(t.name==='sec'||t.name==='section'||t.name==='app')depth++
   if(t.name==='abstract')out.heading('Abstract',2,ref(anchor))
   let buf=''
   function flush(){
    const v=compact(buf);buf=''
    if(!v||/^(?:share|facebook|linkedin|x\.com|copy link|previous|next|tweet|同意|返回顶部|订阅|read more|learn more)$/i.test(v))return
    if(!/[\p{L}\d]/u.test(v))return
    if(t.name==='p'||t.name==='li'||t.name==='dd'||t.name==='dt'||t.name==='pre'||t.name==='blockquote'||t.name==='disp-formula'||press||v.length>25){
     found++;out.paragraph(v,ref(anchor||parent))
    }
   }
   for(const c of t.c){
    if(typeof c==='string'){buf+=c;continue}
    if(isVisual(c)||isBlock(c)||c.a.style?.includes('background-image')||kids(c).length&&find(c,k=>k!==c&&(isBlock(k)||isVisual(k))).length){
     flush();visit(c,anchor,depth)
    }else if(!/^(?:button|script|style|annotation)$/.test(c.name))buf+=txt(c)
   }
   flush()
  }
  if(xml){
   const abs=find(root,match(/^abstract$/))[0]
   if(abs)visit(abs)
  }
  visit(body)
  if(xml)for(const t of find(root,match(/^(?:app|fig|floats-group)$/))){
   if(t.name==='app'&&!find(body,k=>k===t).length)visit(t)
   if(t.name==='fig'&&!seen.has(t.i))visual(t,t.a.id||'')
  }
  if((ax||xml)&&(!at||found<4)||!found)out.issues.add('正文或章节可能不完整')
  if(figNos.size&&Math.max(...figNos)>figNos.size)out.issues.add('图号存在间断')
  if(/ltx_ERROR|ltx_missing|conversion (?:failed|error)|There were .* that failed to convert/i.test(doc))out.issues.add('HTML 转换存在缺失')
  if(unresolved)out.issues.add('有图示尚未取得原文件')
  const result=out.done({expected,found})
  // Compare against the original element inventory, independent of the reader traversal.
  const rawP=find(body,match(/^p$/)).filter(t=>val(t))
  const rawFig=find(body,match(/^(?:fig|figure)$/)).filter(t=>!find(t,match(/^table$/)).length||find(t,isVisual).length)
  const media=find(body,match(/^(?:img|object|graphic|svg|canvas|iframe|video)$/))
  const blocks=result.sections.flatMap(s=>s.blocks)
  const rawText=new Map()
  for(const b of blocks.filter(b=>b.type==='p'))rawText.set(b.raw,(rawText.get(b.raw)||0)+1)
  function recorded(t){
   const raw=val(t),left=rawText.get(raw)||0
   if(!left)return false
   rawText.set(raw,left-1);return true
  }
  result.inventory={paragraphs:rawP.length,matched:rawP.filter(recorded).length,figures:rawFig.length,assets:media.length}
  const imgs=blocks.flatMap(b=>b.images||[])
  const targets=new Set(imgs.map(b=>b.src))
  const rawHeads=find(body,t=>/^h[2-6]$/.test(t.name)||xml&&t.name==='title').map(val).filter(s=>s&&!/^(?:report github issue|references|bibliography)$/i.test(s))
  if(rawHeads.some(h=>!result.sections.some(s=>s.title===h)))result.issues.push('存在未定位的章节标题')
  const srcs=media.map(t=>t.a['data-src']||t.a.src||t.a.data||t.a['xlink:href']||t.a.poster).map(u=>check(u,ax&&u?.startsWith(base.split('/').at(-2)+'/')?route.url:base,true))
  if(result.inventory.matched<rawP.length)result.issues.push('部分段落与原标签不能一一对应')
  if(expected<rawFig.length||imgs.length<media.length)result.issues.push('原始图示标签数与提取结果需比对')
  result.independent=!!(rawP.length&&rawP.length===result.inventory.matched&&rawFig.length===expected&&expected>0&&media.length===imgs.length&&srcs.every(s=>s&&targets.has(s))&&at&&result.sections.some(s=>s.blocks.some(b=>b.type==='p')&&!/abstract|摘要/i.test(s.title)))

  if(result.issues.includes('正文或章节可能不完整')&&result.paragraphs<2)throw Error('只有摘要或目录，未取得可核对的正文')
  return result
 }
 function fromPages(x,pages,url){
  if(!pages.length||!matches(x,pages[0].slice(0,5200))&&!/^M0[34]$/.test(x.id))throw Error('PDF 首页与题名不符')
  if(/^M0[34]$/.test(x.id)&&!pages[0].includes(x.id==='M03'?'MB85AS8MT':'MB85RS4MT'))throw Error('数据手册型号不符')
  const out=make(names(x)[0],url,'pdf')
  out.issues.add('PDF 按版面推断段落，原图保留在对应整页，图数待核对')
  let sectionCount=0
  const marker=/^(?:abstract|introduction|conclusions?|references|acknowledg\w+|limitations|discussion|methodology|appendix\b.*|evaluation|related work|results|background)$/i
  const roman=pages.some(p=>/(?:^|\n)I\.\s+INTRODUCTION/i.test(p))
  const sheet=/^M0[34]$/.test(x.id)
  const header=s=>{
   if(sheet)return /^[■]/.test(s)
   if(marker.test(s))return true
   if(/^\d[\d.]*\s+(?:DuoAttention|SnapKV|Speedup over|HSA|Quest|SparQ|RocketKV|MoE$|Full-KV|StreamingLLM|H2O\b)/i.test(s))return false
   if(x.editionPdf&&/^\d/.test(s)&&!/^\d[\d.]*\.\s/.test(s))return false
   if(!sectionCount&&/^[A-Z]\.\s+/.test(s))return false
   if(s.length>105||/[,;.!?。]$|[\[\]{}=]|\b(?:University|Institute|School of|et al|Ltd)\b/.test(s))return false
   if(/^[A-Z]\.\s+(?:[A-Z][\w-]{2,}|\d+[A-Z])/.test(s)&&!s.includes(', '))return true
   return roman?/^[IVX]+\.\s+[A-Z]{2}/.test(s):/^(?:[1-9](?:\.\d{1,2}){0,3}|[A-E]\.\d{1,2})\.?\s+[A-Z][a-zA-Z-]{2,}/.test(s)
  }
  for(let i=0;i<pages.length;i++){
   const text=pages[i],page=i+1,ref=url+'#page='+page
   if(!text.trim())out.issues.add('第 '+page+' 页缺少可读文字')
   let para=''
   if(!i)out.heading('首页与摘要',2,ref)
   const flush=()=>{if(para)out.paragraph(para,ref,page);para=''}
   const lines=text.replace(/\f/g,'\n').replace(/-\n(?=[a-z])/g,'').replace(/^([1-9](?:\.\d+)*|[IVX]+\.)\n(?=[A-Z][\w :–-]{2,69}\n)/gm,'$1 ').split('\n')
   for(const raw of lines){
    const line=compact(raw)
    if(!line){flush();continue}
    if(header(line)){flush();out.heading(line.replace(/^[■]\s*/,''),/\d\.\d/.test(line)?3:2,ref);sectionCount++;continue}
    if(/^(?:Fig(?:ure)?\.?\s*\d+[:.]|Table\s+\w+[:.]|图\s*\d+|[•▪])/.test(line)||para.length>175&&/[.?!。]$/.test(para)||para.length>1500)flush()
    para+= (para?' ':'')+line
   }
   flush()
   out.picture([],'PDF 第 '+page+' 页 · 原页含图示与表格',ref,page)
  }
  if(!sectionCount)out.issues.add('章节边界待核对')
  return {...out.done({pages:pages.length}),figures:null}
 }
 function audit(g){
  if(!g)return {status:'待获取原文',pass:false}
  const issues=new Set(g.issues),blocks=g.sections.flatMap(s=>s.blocks),p=blocks.filter(b=>b.type==='p'),f=blocks.filter(b=>b.type==='fig'&&(g.kind!=='pdf'||!b.page))
  const images=f.flatMap(b=>b.images)
  const ok=images.filter(i=>i.loaded===true).length
  if(g.kind!=='pdf'&&g.figures===0&&!issues.size)issues.add('无图待核')
  if(!p.length||p.length!==g.paragraphs||p.some((b,i)=>i+1!==b.n||!b.text?.trim()))issues.add('段落索引或段意缺失')
  if(!g.sections.length||g.sections.some(s=>!s.title||s.blocks.some(b=>b.type==='p')&&!s.focus?.length&&!s.summary))issues.add('章节归纳缺失')
  if(g.figures!==f.length||f.some(b=>!b.images.length)||g.expected!=null&&g.expected!==f.length)issues.add('图示数量待核对')
  if(g.kind==='edition'&&!g.aligned&&!g.lineReview)issues.add('相关短段合并，需逐段比对')
  if(g.baseline>p.length)issues.add('段数少于旧版提取数，需核对边界')
  if(ok!==images.length)issues.add(images.some(i=>i.loaded===false)?'部分原图加载失败':'原图未全部验证')
  if(g.kind!=='edition'&&p.some(b=>!b.gist))issues.add('尚有原段仅提供关键句')
  if(g.sections.some(s=>s.blocks.some(b=>b.type==='p')&&!s.summary))issues.add('尚有章节只有代表段')
  const pass=!issues.size&&g.independent===true&&g.kind!=='pdf'
  return {status:pass?'结构与加载检查通过':issues.size?'待补核':'已生成，需比对原文',pass,paragraphs:p.length,sections:g.sections.length,figures:g.figures,images:images.length,ok,issues:[...issues]}
 }
 async function download(x,read=fetch){
  let route=plan(x)
  const get=async url=>{
   const r=await read(url,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(23000)})
   if(!r.ok)throw Error('来源返回 HTTP '+r.status)
   if(Number(r.headers.get('content-length'))>13500000)throw Error('原文超过单次读取上限')
   return r
  }
  if(route.lookup){
   const j=await (await get(route.lookup)).json()
   const item=j.resultList?.result?.find(z=>z.doi?.toLowerCase()===key(x).slice(4).toLowerCase()&&/^PMC\d+$/.test(z.pmcid))
   if(!item)throw Error('未找到与 DOI 一致的开放全文')
   x={...x,pmcid:item.pmcid};route=plan(x)
  }
  if(!route.url)throw Error(route.pdf?'请使用 PDF 原页':'来源暂不支持自动提取')
  const r=await get(route.url)
  const doc=await r.text()
  if(route.kind==='html'){
   const v=doc.match(/(?:arXiv:|\/html\/)(\d{4}\.\d{4,5}v\d+)/i)?.[1]
   if(v&&v.replace(/v\d+$/,'')===key(x).slice(6)&&!x.version)route.url='https://arxiv.org/html/'+v
  }
  const pmc=route.page?await get(route.page).then(r=>r.text()).catch(()=>''):''
  const g=fromHTML(x,doc,route,pmc)
  g.baseline=x.studyEvidence?.paragraphs||x.guideBase?.paragraphs||0
  return g
 }
 return {version,key,plan,check,make,fromHTML,fromPages,audit,download,digest,matches}
})()

