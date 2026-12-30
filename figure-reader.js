/* All entries are bound to a single record key. No network call to any model provider. */
;(function(scope){
'use strict'
const rules=[
[/ablation|without|w\/o\b/i,'消融实验','去掉哪个部分后，效果变化最大？','把完整版和只拿掉一个部件的版本放在一起看，差距越大，这个部件在当前任务中的作用越值得追查。','锁定数据集、模型规模与训练预算。若多项配置同时改变，差值只能解释组合效果。','完整配置','删减项','性能变化'],
[/retention|retentivity/i,'数据保持','写好的状态放久了还能区分吗？','先认清不同状态各自的读数，再看放置一段时间后，它们有没有越来越靠近。','比较时间、温度和读偏置一致时的分布间距。加速老化外推需要寿命模型和激活能依据。','初始状态','保持条件','读出裕量'],
[/enduranc|cycling|fatigue/i,'循环可靠性','反复写入后，原来的状态还能读准吗？','找到写入次数和每种状态的读数。即使平均值稳定，两种状态的边缘也可能先碰到一起。','按脉冲幅值、宽度、循环定义与失效判据核对耐久性，区分单器件轨迹和阵列尾部。','循环起点','状态变化','失效判据'],
[/hysteresis|polarization|coercive|ferroelectric loop/i,'极化与翻转','撤掉外加电场后，器件还记得先前的方向吗？','沿正扫和反扫各读一遍。回到相同电场时读数仍有差别，才有可能靠这个差别记录状态。','核对横轴是电压还是电场，比较剩余极化、矫顽场和测试频率。回线面积还可能受漏电贡献。','扫描方向','翻转位置','状态差异'],
[/current.voltage|I[–−-]V\b|resistive switching|reset voltage|forming voltage/i,'阻变特性','写入和擦除分别发生在什么条件下？','沿扫压方向找电流突然变化的位置，再回到同一个读电压比较两种状态。','要区分首次形成与后续 SET、RESET，核对限流、极性、读偏置与循环离散性。','偏置条件','切换过程','阻态窗口'],
[/TEM\b|SEM\b|micrograph|cross.section|diffraction|XRD\b|XPS\b|spectr(?:um|a)\b/i,'材料表征','哪些观察能支持作者对材料或界面的判断？','先找标尺、样品名或峰位，再对照作者标出的差异。颜色深浅本身不能确定元素成分。','区分直接观测与机理解释，检查空间分辨率、标定方法以及是否有独立表征交叉支持。','样品与尺度','表征特征','证据边界'],
[/circuit|transistor|word.?line|bit.?line|sense amplifier|crossbar|schematic of.*device/i,'器件与电路','读写信号经过哪些器件？','先找到施加信号的位置，再追踪信号经过的器件和最终读出位置。还要留意共享线路会不会影响其他单元。','区分选中、半选与未选路径，逐项核对偏置、串联电阻和有效读写窗口。','输入与偏置','内部路径','读出条件'],
[/speedup|throughput|latenc|runtime|tokens? per second|execution time|inference time/i,'运行性能','什么条件下，用户能真正感到更快？','先看作者比较的是完成同一件事要多久，还是相同时间能做多少件事。前者通常越低越好，后者通常越高越好。','核对吞吐或时延单位、批量、序列长度、硬件和基线。相对加速比还取决于归一化分母。','比较基准','负载变化','性能差距'],
[/energy|power consumption|power breakdown|joule/i,'功耗与能量','省的是瞬时功率，还是完成任务需要的总能量？','先认单位。功率较低的方案可能运行更久，所以还要比较完成相同工作量所需的时间。','区分 W、J、J/token 等口径及芯片、板卡、整机的边界。分项之和需与测量范围一致。','统计范围','主要开销','单位任务代价'],
[/memory (usage|consumption|footprint)|bandwidth|cache hit|memory access/i,'存储开销','数据占多少地方，实际又搬了多少次？','容量决定放不放得下，带宽决定搬得够不够快。找出图中改变的是哪一项。','区分常驻容量、逻辑访问量、物理传输量和有效带宽，核对复用率及峰值口径。','数据规模','读写路径','资源限制'],
[/attention map|attention weight|heatmap|heat map|confusion matrix/i,'矩阵与热图','较深或较亮的格子集中在哪里？','先认行列代表什么，再看色标。相同的颜色只有在刻度相同时才适合跨图比较。','核对归一化方向、色阶范围和样本覆盖。局部相关性无法直接确立因果关系。','行列对象','颜色聚集','色标与例外'],
[/training curve|training loss|convergen|learning curve|epoch|optimization traject/i,'训练过程','进步主要发生在早期，还是一直持续？','从开始、变化最快和接近结束三个位置读曲线。注意更快达到目标与最终达到更好结果之间的差别。','核对横轴是步数、样本量还是墙钟时间，并对齐学习率、算力预算与随机种子。','起始条件','变化速度','收敛表现'],
[/distribut|histogram|density plot|frequency of|percentile|cumulative/i,'分布特征','大部分样本在哪里，少数极端情况又在哪里？','找到集中出现的区间，再查看偏离这个区间的少数样本。只看平均数容易忽略这些例外。','比较计数、概率密度和累计概率的区别，确认分箱、样本量、截尾和对数坐标。','统计对象','集中范围','尾部样本'],
[/pipeline|timeline|schedule|stages? of|workflow|flowchart/i,'执行流程','哪一步必须等前一步完成？','按执行顺序追踪同一个对象，看看它经过哪些步骤。多条路径同时出现时，找出它们在哪里重新汇合。','区分数据依赖与资源竞争。两阶段存在并行关系仍需核对同步条件、缓冲容量与关键路径。','初始任务','依赖关系','完成条件'],
[/architecture|framework|overview|system design|schematic|topology|illustration of (our|the proposed)|block diagram/i,'系统架构','作者把关键工作安排在哪个模块？','选一个输入，跟着连线追到输出。特别留意哪些数据保留在原处，哪些必须交给下一个模块。','从模块接口检查输入输出的形状与状态归属，再核对跨模块传输、依赖与瓶颈。架构图本身无法证明性能增益。','输入与状态','核心处理','输出与交接'],
[/qualitative|examples?|case stud|visualiz|generated images|sample outputs/i,'实例对照','作者想用这个例子说明什么？','固定同一个输入或场景，再看不同处理方式产生了哪些可见差别。留意作者是否也展示了失败情况。','区分定性示例和总体指标，核对输入是否一致、样本如何选取，以及是否存在选择偏差。','输入情境','关键差异','适用范围'],
[/accurac|F1.score|precision|recall|mmlu|perplexity|benchmark|evaluation|performance|comparison|results?/i,'结果对比','在什么条件下，两种方案的差距最明显？','找出比较对象、变化的条件和评价尺度。只比较条件一致的结果，再看优势会不会随任务改变。','核对数据集、基线、评价方向和重复实验。百分比和百分点的区别会改变对提升幅度的判断。','对照对象','条件差异','结论范围'],
[/.*/,'图文对读','这张图为论文的哪一步推理提供了依据？','先从图注中找出研究对象，再回到图中核对标记、关系或变化。将能直接看到的事实与作者给出的原因分开。','结合图号对应的原文辨认研究变量、对象与约束。对未给出数据的部分保留不确定性。','研究对象','局部关系','适用条件']
]
const esc=t=>String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const safe=u=>{try{const x=new URL(u);if(x.protocol==='https:'&&!x.username&&!x.password&&!x.port)return x.href}catch{}return ''}
const canonical=x=>x.recordKey||x.id
function slot(id){let n=0;for(const c of id)n=(n*31+c.charCodeAt(0))&7;return n.toString(16).padStart(2,'0')}
const clean=t=>String(t||'').replace(/\s+/g,' ').trim()
function short(t,n=90){t=clean(t);return t.length>n?t.slice(0,n)+'…':t}
// Keep technical names and numeric evidence intact. Never infer an expansion for an abbreviation.
function faithful(raw,translated){
 const z=clean(translated).replaceAll('电荷喷射','电荷注入').replaceAll('能量波段','能带').replaceAll('铁电极化逆转','铁电极化翻转')
 if(!z||/(.{3,12})\1{2,}/.test(z))return ''
 const first=raw.split(/\.\s+(?=[A-Z(])/)[0].slice(0,155)
 const anchors=first.match(/\b(?:[A-Z]{2,}[A-Za-z0-9]*(?:[-‐][A-Za-z0-9]+)*|[A-Z][a-z]+[A-Z][a-zA-Z]*|\d+(?:\.\d+)?)\b/g)||[]
 if(anchors.some(a=>!z.toLowerCase().includes(a.toLowerCase())))return ''
 return z
}
const readings={
 'arxiv:2612.43098':[
 ['票价算对了吗','算式没有错，答案为什么还会错？','一家人出游五次。用题解假设的票价算，日票和年票分别要 570 和 450 美元。按参考票价重算，两项就变成 800 和 405 美元。问题出在一开始用了什么票价。','保持出游次数不变，只替换价格前提。两组输入都使年票更省钱，但差额从 120 变成 395 美元。只验算最后一步，会遗漏上游输入错误。'],
 ['定位出错步骤','系统如何从一串步骤里找出优先检查的那一步？','先看每一步做过什么，再用参考资料判断哪一步最可疑。几步并列时，优先追查时间靠前的一步。','AE-SCM 定义干预方式。排序器读取轨迹和参考资料，第二阶段将四个按排名归一化的信号加权，加入角色先验并把得分限制在 0 到 1 之间。第三阶段处理并列。优先级还需用干预结果验证。']
 ],
 'arxiv:2612.41434':[
 ['实机任务','机器人怎样从开始姿态走到完成任务？','每行是 ProDigi 在 Proception 1 上成功完成一次任务的过程。从左向右追踪同一物体，观察手和物体的相对位置。','每一行对应一次成功试验。连续帧能说明动作过程，无法据此估算成功率，还需失败次数和重复试验总数。'],
 ['从规划到执行','谁决定下一步，谁把它变成机器人动作？','接任务前，智能体先准备工具。执行时，它逐步规划动作，ProDigi 检查关节目标并交给控制器。动作完成后再根据新观察决定下一步。','区分工具准备、动作规划、关节目标检查和控制执行。观察反馈闭合了外层决策回路，控制器负责落实关节目标。'],
 ['一次决策的输入','机器人做一次决定能看到多少信息？','它会回看 0.8 秒内的四次观察。每次都能看到头部和两只手腕的画面，还能知道 57 个关节角度。图中旁观者视角只给读者看。','单次决策包含四个时刻的三路相机输入和关节测量。核对智能体实际可见的信息时，应排除仅作示意的外部视角。'],
 ['关节动作热图','六次决策为什么会发出 87 条指令？','上排把每次决策结束后的姿态定格，下排按指令展开。颜色越深，这组关节的目标角度变化越大。','香蕉任务的动作空间为 57 维。上图展示六次决策末端的实测姿态，下图每列是一条指令，共 87 列。色阶表示各组关节指令角度的平均变化，不能直接当作实测位移。']
 ],
 'doi:10.1002/advs.79192':[
 ['极化与电荷注入','为什么加在栅极上的电压会引起两种竞争效应？','把器件看成两个串联电容。相同电荷下，电容较小的一侧分到更高电压。读出变化可能同时受到铁电极化与电荷注入影响。','面内 MFMIS FeFET 可近似为 C1、C2 串联。C1 大于 C2 时，按 V=Q/C，C2 分压更高。需要结合偏压历史和器件结构判断哪种机制占主导。'],
 ['能带与电荷','怎样从器件位置读懂两套能带图？','先在显微照片中认出沟道和控制栅，再把同一位置对应到下方两组能带图，比较极化占主导和电荷注入占主导时的区别。','A1、A2 分别对应沟道区和控制栅区。图中标尺为 70 μm。显微图呈现几何关系，能带图用于解释电荷与极化演化，证据性质不同。'],
 ['面积比与转移曲线','两块区域的面积比例变了，读出的电流会怎样变化？','先按面积比 2、3、5 认出三组器件，再选相同的扫压范围，比较正扫和反扫曲线的相对位置。','图 a 至 c 在漏源电压 1 V 下测得双向扫描转移特性。分开比较 A1/A2 与栅压扫描范围的影响，避免把两项条件同时改变产生的差异归给单个变量。'],
 ['多级电导','写出多个电导档位后，能保持多久？','将面内结构与顶栅结构放在一起。先看脉冲怎样改变电导，再看各个档位随时间能否持续分开。','对照 MFMIS 与 MFS 器件的多级电导、保持特性和突触可塑性。铁电畴演化是对电导调制的机理解释，保持曲线用来检验状态是否稳定。'],
 ['一致性与存内计算','整片晶圆制成的器件都测过了吗？','照片展示了两英寸晶圆上的 500 个器件。转移曲线来自随机抽取的 108 个器件。读图时要把制造数量和实测样本数分清。','A1/A2 为 2 的面内 MFMIS FeFET 集成在两英寸晶圆上。比较 108 个抽样器件的转移曲线可评估离散性，应用层结果还要结合映射条件与误差模型。']
 ]
}

function interpret(r,x){
 let cap=clean(r.caption).replace(/^(?:Fig(?:ure)?\.?|图)\s*\d+\s*[:.、]?\s*/i,'')
 const [,kind,q,a,b,...labels]=rules.find(([re])=>re.test(cap))
 let ctx=short(x.review?.design||x.review?.summary||x.abstractZh||x.titleZh||x.title,118)
 const review=(!r.pageView&&['VERDICT','ProDigi','MFMIS'].some(k=>(String(x.original||x.title)+' '+cap).includes(k)))?readings[canonical(x)]?.[r.n-1]:null,zh=short(faithful(cap,r.zh),160),topic=zh||short(cap,85),note=short(r.ref,230)
 const nums=cap.match(/(?:\d+(?:\.\d+)?\s*(?:%|×|nm|mV|μs|ms|GB|GiB|MHz|GHz|TOPS|tokens?\b))/gi)||[]
 r={...r,refZh:faithful(r.ref||'',r.refZh)}
 const details=nums.length?'图注中的量值包括 '+[...new Set(nums)].slice(0,4).join('、')+'，需与各自单位和条件一起读。':''
 const parts=cap.split(/\s*\([a-zA-Z]\)\s*/).slice(1)
 const boxes=r.boxes||[[2,3,46,93],[52,3,46,93]]
 const spots=boxes.map((box,i)=>{
  let pos=boxes.length===1?'整体':(box[2]>70?(box[1]+box[3]/2>50?'下部':'上部'):(box[0]+box[2]/2<38?'左侧':box[0]+box[2]/2>62?'右侧':'中部'))
  let part=r.panels?.[i],seq=i===0?0:i===boxes.length-1?2:1
  let key=part?'子图 '+part[0]:pos+' · '+labels[seq]
  let ev=part?short(part[1],125):short((i===0?zh||cap:r.refZh||note||cap),155)
  const read=[a.split('。')[0]+'。',a.split('。')[1]?a.split('。')[1]+'。':a,'回看“'+labels[0]+'”，判断这一处能不能单独支持图注中的说法。']
  const reason=[b.split('。')[0]+'。',details||b,b.split('。')[1]?b.split('。')[1]+'。':b]
  return [key,box,(part?'图注在这里讨论 '+short(part[1],65)+'。':'对照图'+r.n+'的'+pos+'。')+read[seq],reason[seq]+(ev?' '+(part?'子图依据':'图文线索')+'「'+ev+'」':'')]
 })
 if(review&&!r.pageView){
  const [name,question,plain,pro]=review
  spots.forEach((s,i)=>{s[0]=s[0].split(' · ')[0]+' · '+(i===0?'读图线索':'证据核对');s[2]=i===0?plain:'对照图 '+r.n+' 复核这个问题。'+question;s[3]=i===0?'原图注「'+short(cap,162)+'」':pro})
  return {...r,kind:'图文对读',name,q:question,plain,pro,spots}
 }
 let evidence=r.refZh?' 正文机译「'+short(r.refZh,160)+'」':note?' 正文对照「'+note+'」':' 论文背景「'+ctx+'」'
 if(r.pageView){spots[0][0]='原页 · 图注上方';spots[1][0]='原页 · 图注位置'}
 return {...r,kind,name:short(topic,20),q,plain:(zh?'图注机译':'图注线索')+'「'+topic+'」 '+a,pro:evidence+' '+b+details,spots}
}
function normalize(payload,x){
 const by=x.review?.authors||x.byline||x.authors?.slice?.(0,2)?.join?.('、')||x.src||''
 const d={...payload,author:short(payload.author||by,75),key:canonical(x)}
 d.figs=(payload.figs||[]).map(f=>{
  if(!f.spots)f=interpret(f,x)
  return {...f,name:esc(f.name),kind:esc(f.kind),q:esc(f.q),plain:esc(f.plain),pro:esc(f.pro),spots:f.spots.map(([t,box,a,b])=>[esc(t),box,esc(a),esc(b)])}
 })
 return d
}
const validate=d=>d.figs.length>0&&d.figs.every(f=>Number.isInteger(f.n)&&!!(f.src||f.pics?.length||f.clip)&&f.plain.length>12&&f.pro.length>12&&f.plain!==f.pro&&f.spots.length>0&&f.spots.every(([label,[x,y,w,h],a,b])=>label&&a&&b&&a!==b&&x>=0&&y>=0&&w>0&&h>0&&x+w<=100.01&&y+h<=100.01))
async function load(x,options){
 const id=canonical(x),file=options.root+slot(id)+'.gz'
 const res=await fetch(file,{credentials:'same-origin',signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('资料分片不可用')
 const buf=new Uint8Array(await res.arrayBuffer())
 const payload=buf[0]===31?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(buf))
 const d=payload[id]
 if(!d||id.startsWith('arxiv:')&&x.version&&d.ar&&!d.ar.endsWith(x.version))return null
 return d
}
function captionN(t){return Number((clean(t).match(/^(?:Fig(?:ure)?\.?|图)\s*(\d+)\b/i)||[])[1])}
async function publicFile(url,limit=10000000){
 const r=await fetch(url,{signal:AbortSignal.timeout(14000),credentials:'omit',referrerPolicy:'no-referrer'})
 if(!r.ok||+r.headers.get('content-length')>limit)throw Error('没有可读取的开放来源')
 return r
}
async function pmcLookup(id,x){
 const base='https://www.ebi.ac.uk/europepmc/webservices/rest/',doi=id.slice(4).toLowerCase()
 let p=x.pmcid||''
 if(!/^PMC\d+$/.test(p)){
  const data=await (await publicFile(base+'search?query='+encodeURIComponent('DOI:"'+doi+'"')+'&format=json')).json()
  p=data.resultList?.result?.find(r=>r.doi?.toLowerCase()===doi&&r.pmcid)?.pmcid
 }
 if(!/^PMC\d+$/.test(p))return []
 const bucket='https://pmc-oa-opendata.s3.amazonaws.com/'+p+'.1/'
 let xml=await (await publicFile(bucket+p+'.1.xml').catch(()=>publicFile(base+p+'/fullTextXML'))).text()
 if(xml.length>10000000)return []
 const doc=new DOMParser().parseFromString(xml,'application/xml'),list=[]
 if(clean(doc.querySelector('article-id[pub-id-type="doi"]')?.textContent).toLowerCase()!==doi)return []
 const refs=new Map()
 for(const a of doc.querySelectorAll('xref[ref-type="fig"]'))if(a.closest('p'))refs.set(a.getAttribute('rid'),clean(a.closest('p').textContent))
 for(const f of doc.querySelectorAll('fig')){
  const caption=clean(f.querySelector('label')?.textContent)+' '+clean(f.querySelector('caption')?.textContent)
  const file=f.querySelector('graphic')?.getAttribute('xlink:href')
  if(!captionN(caption)||!file||!/^[\w.-]+\.(png|jpe?g|gif)$/i.test(file))continue
  list.push({src:bucket+file,caption,url:'https://pmc.ncbi.nlm.nih.gov/articles/'+p+'/#'+encodeURIComponent(f.id),ref:refs.get(f.id)})
 }
 return list
}
async function readRemote(x,opt){
 const key=canonical(x),ax=/^arxiv:\d{4}\.\d{4,5}$/.test(key)
 let url=''
 if(ax)url='https://arxiv.org/pdf/'+key.slice(6)+(/^v\d+$/.test(x.version)?x.version:'')
 else if(/^doi:10\./i.test(key)){
  const doi=key.slice(4).toLowerCase()
  const w=await (await publicFile('https://api.openalex.org/works/https://doi.org/'+encodeURI(doi)+'?select=doi,best_oa_location')).json()
  if(w.doi?.toLowerCase()!=='https://doi.org/'+doi)return
  url=safe(w.best_oa_location?.pdf_url)
  if(!url||!(/^(arxiv\.org|europepmc\.org|www\.nature\.com|link\.springer\.com|pmc\.ncbi\.nlm\.nih\.gov|aclanthology\.org|openreview\.net|proceedings\.mlr\.press|journals\.plos\.org|www\.frontiersin\.org|www\.mdpi\.com|ieeexplore\.ieee\.org|dl\.acm\.org)$/.test(new URL(url).hostname)))return
 }
 if(!url)return
 let r=await publicFile(url,50000000).catch(()=>null)
 if(!r&&opt.site&&ax)r=await publicFile('/api/year/pdf?id='+encodeURIComponent(key),50000000)
 if(!r)return
 let data=await localPages(r,x,opt)
 data.local=false;data.sourcePage=true;data.figs.forEach(f=>{f.pdf=url;f.url=url+'#page='+f.pg})
 return data
}
async function discover(x,opt){
 const id=canonical(x),aid=/^arxiv:\d{4}\.\d{4,5}$/.test(id)?id.slice(6)+(/^v\d+$/.test(x.version)?x.version:''):''
 let list=[],base=aid?'https://arxiv.org/html/'+aid:''
 if(opt.direct)try{list=await opt.direct(x)}catch{}
 if(!list?.length&&id.startsWith('doi:'))try{list=await pmcLookup(id,x)}catch{}
 if(!list?.length&&aid){
  const res=await fetch(base,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
  if(res.ok){
   const html=await res.text()
   if(html.length<9000000){
    const doc=new DOMParser().parseFromString(html,'text/html')
    for(const f of doc.querySelectorAll('figure')){
     const caption=clean(f.querySelector('figcaption')?.textContent)
     if(!captionN(caption))continue
     const pics=[]
     for(const im of f.querySelectorAll('img[src],object[data]')){
      let v=im.getAttribute('src')||im.getAttribute('data')||''
      try{const u=new URL(v,v.startsWith(id.slice(6))?res.url:res.url+'/')
       if(u.origin==='https://arxiv.org'&&u.pathname.startsWith('/html/'+id.slice(6))&&safe(u.href))pics.push(u.href)}catch{}
     }
     if(pics.length)list.push({caption,src:pics[0],others:pics.slice(1),url:res.url+'#'+encodeURIComponent(f.id)})
    }
   }
  }
 }
 const seen=new Set(),figs=[]
 for(const y of list){
  const n=captionN(y.caption);if(!n||seen.has(n)||!safe(y.src))continue
  seen.add(n);figs.push({n,src:safe(y.src),others:(y.others||[]).map(safe).filter(Boolean),url:safe(y.url)||base,caption:short(y.caption,600),ref:short(y.ref,240)})
 }
 return {ar:aid,figs:figs.slice(0,24),fresh:true}
}
async function pdfDoc(input,opt){
 const lib=await opt.pdf()
 const bytes=new Uint8Array(await input.arrayBuffer())
 if(bytes.length>50000000||String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('需要可读取的 50 MB 内 PDF')
 const doc=await lib.getDocument({data:bytes,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true}).promise
 if(doc.numPages>500){await doc.destroy();throw Error('页数超过本机解析范围')}
 return doc
}
async function localPages(file,x,opt){
 if(file.size>50000000)throw Error('文件过大')
 let doc=await pdfDoc(file,opt),figs=[],seen=new Set()
 try{
 for(let i=1;i<=Math.min(doc.numPages,120);i++){
  const page=await doc.getPage(i),vs=page.getViewport({scale:1}),text=await page.getTextContent()
  let rows=[]
  for(const o of text.items){
   if(!o.str)continue
   const [px,py]=vs.convertToViewportPoint(o.transform[4],o.transform[5])
   let prev=rows.at(-1)
   if(!prev||Math.abs(prev.y-py)>3)rows.push({x:px,y:py,t:o.str})
   else prev.t+=' '+o.str
  }
  if(i===1){
   const line=rows.map(r=>r.t).join(' ').toLowerCase(),id=canonical(x).split(':').slice(1).join(':').toLowerCase()
   const words=[...new Set(String(x.original||x.review?.original||x.title).toLowerCase().match(/[a-z0-9]{4,}/g)||[])]
   if(!line.includes(id)&&(!words.length||words.filter(t=>line.includes(t)).length<words.length*.67))throw Error('此 PDF 首页与当前论文题录不一致')
  }
  for(let j=0;j<rows.length;j++){
   const l=rows[j],n=captionN(l.t);if(!n||seen.has(n)||l.y<vs.height*.12||/^(?:Fig(?:ure)?\.?)\s*\d+\s+(shows|depicts|illustrates|presents|is)\b/i.test(l.t))continue
   let caption=clean(l.t);if(caption.length<28&&rows[j+1])caption+=' '+rows[j+1].t
   if(caption.length<12)continue
   seen.add(n)
   const col=l.x/vs.width>.47?.5:0,cy=l.y/vs.height*100
   const boxes=[[col*100+2,Math.max(1,cy-32),46,Math.min(27,cy-4)],[col*100+2,Math.max(0,cy-2),46,Math.min(6,101-cy)]]
   figs.push({n,pg:i,clip:[0,0,1,1],caption,boxes,url:safe(x.url),pageView:true})
  }
  page.cleanup()
 }
 if(!figs.length)throw Error('未识别出可靠图号')
 return {figs,doc,local:true}
 }catch(e){await doc.destroy();throw e}
}
async function pdfPic(doc,f){
 const page=await doc.getPage(+f.pg),[x,y,w,h]=f.clip,unit=page.getViewport({scale:1})
 const scale=Math.min(3,1650/(unit.width*w),2000/(unit.height*h)),view=page.getViewport({scale})
 const c=document.createElement('canvas')
 c.width=Math.ceil(view.width*w);c.height=Math.ceil(view.height*h)
 await page.render({canvasContext:c.getContext('2d'),viewport:view,transform:[1,0,0,1,-view.width*x,-view.height*y]}).promise
 const uri=c.toDataURL('image/png');c.width=c.height=0;page.cleanup();return uri
}

const css="\n*{box-sizing:border-box}.zhroot{margin:0;background:#f3f6f7;color:#172f3c;font:16px/1.65 -apple-system,BlinkMacSystemFont,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei\",\"Noto Sans CJK SC\",sans-serif;--green:#006c60;--mut:#536b77;--line:#dae4e7;--mint:#e6f5f1;--blue:#345779}button,a{font:inherit;color:inherit;cursor:pointer;text-decoration:none;touch-action:manipulation}button{background:white;border:1px solid var(--line);border-radius:7px;padding:6px 11px;font-size:14px;line-height:1.5}button:disabled{opacity:.4;cursor:default}button:not(:disabled):hover,a:hover{color:var(--green);background:#eff8f5}button:focus-visible,a:focus-visible,[tabindex]:focus-visible{outline:3px solid #df902a;outline-offset:2px}a{color:var(--green);font-size:14px}h1,h2,h3,h4,p{margin:0}h1{font-size:clamp(21px,2vw,29px);line-height:1.4;letter-spacing:-.4px}h2{font-size:21px}h3{font-size:18px}small,.small{font-size:13px;color:var(--mut)}.row,.tools,nav,.logo,.between{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.between{justify-content:space-between}.wrap{max-width:1390px;margin:auto;width:94%}header{background:white;border-bottom:1px solid var(--line)}.top{min-height:69px}.logo{font-size:21px;font-weight:700;gap:8px}.logo span{padding-left:14px;margin-left:8px;border-left:1px solid var(--line);font-size:14px;font-weight:500;color:var(--mut)}nav{gap:6px}nav button{padding:9px 16px;color:var(--mut);border-color:transparent;background:none}nav b{color:#1a3646;margin-right:10px;font-size:15px}nav [aria-pressed=true],.calls [aria-pressed=true],.opts [aria-pressed=true]{color:var(--green);background:var(--mint);border-color:#b4ddd3}nav [aria-pressed=true] b{color:var(--green)}.status{font-size:13px;color:var(--mut)}.status:before{content:\"\";display:inline-block;background:#349983;width:7px;height:7px;border-radius:50%;margin-right:8px}.intro{margin:23px 2px 20px}.intro p{font-size:14px;color:var(--mut);margin-top:4px}.intro .tools{gap:15px}.card,details{background:white;border:1px solid var(--line);border-radius:15px;box-shadow:0 3px 12px #11354004}.card{padding:20px 25px 17px}.count{font-size:13px;background:#edf3f4;color:var(--mut);border-radius:5px;padding:2px 8px}.modes{display:flex;background:#edf2f4;padding:3px;border-radius:9px}.modes button{background:transparent;color:var(--mut);border-color:transparent;padding:5px 14px}.modes button[aria-pressed=true]{background:white;color:var(--green);font-weight:650;box-shadow:0 1px 4px #0e38481c}.list{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:15px 0 18px}.list button{display:flex;flex-direction:column;align-items:start;gap:3px;font-size:15px;font-weight:600;text-align:left;padding:9px 12px;background:#f9fbfc}.list small{font-size:12px;font-weight:500}.list [aria-pressed=true],.solid{color:#fff;background:var(--green);border-color:var(--green)}.list [aria-pressed=true] small{color:#d1f6ea}.list [aria-pressed=true]:hover,.solid:hover:not(:disabled){color:white;background:#005948}.q{border-top:1px solid var(--line);padding:16px 0 12px}.q h3{flex:1;min-width:240px}.num,.caps{color:var(--green);font-size:14px;font-weight:650}.q .num{border-right:1px solid var(--line);padding-right:12px}.reading{display:grid;grid-template-columns:minmax(0,2.28fr) minmax(310px,1fr);gap:18px}.stage{border:1px solid var(--line);background:#fff;border-radius:10px;min-height:248px;padding:19px 15px;display:grid;place-items:center}.paper{width:100%;position:relative;display:flex;align-items:center;justify-content:center;margin:auto}.paper img{width:100%;height:auto;display:block;user-select:none}.paper.two img{width:50%}.hot{position:absolute;display:block;border:1.4px dashed #007765a6;background:#00836b03;padding:0;border-radius:5px;overflow:visible}.hot:before,.badge{display:inline-grid;place-items:center;border-radius:50%;width:21px;height:21px;background:white;color:var(--green);border:1px solid #007765;line-height:1;font-size:12px;font-weight:700;font-style:normal}.hot:before{position:absolute;content:attr(data-i);top:-10px;left:-8px;box-shadow:0 1px 3px #0002}.hot[aria-pressed=true],.hot:hover:not(:disabled){background:#0bad8a0e;border:2px solid #00836c;box-shadow:0 0 0 1px #fff8;z-index:1}.hot[aria-pressed=true]:before,.calls [aria-pressed=true] i,.focus .badge{background:var(--green);color:white}.calls{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0 6px}.calls button{display:flex;gap:6px;align-items:center;padding:5px 9px}.footline{margin-top:10px}.focus{background:#f4f9f8;border:1px solid #d5e8e4;border-radius:10px;padding:15px 18px}.focus h3{margin:7px 0 10px;display:flex;align-items:center;gap:8px}.focus .small{letter-spacing:.5px}.vers{display:grid;gap:13px}.vers p{line-height:1.78}.vers em{font-style:normal;font-size:13px;font-weight:650;background:#dcf1ea;color:var(--green);border-radius:4px;padding:2px 6px;margin-right:7px;white-space:nowrap}.vers .technical em{background:#e5ecf6;color:var(--blue)}.whole{border-top:1px solid var(--line);margin-top:17px;padding:14px 0}.whole .vers,.summary .vers{grid-template-columns:repeat(auto-fit,minmax(min(370px,100%),1fr));gap:25px}.whole h4,.summary h3{margin-bottom:8px}.credit{border-top:1px solid var(--line);padding-top:12px}.credit .row{gap:18px}.summary{margin-top:13px;padding:17px 20px;background:white;border-left:3px solid var(--green);border-radius:4px}.summary .small{margin-top:10px}.exp{margin:16px auto;padding:18px 24px;display:grid;grid-template-columns:1.25fr 1fr;gap:28px;align-items:center}.exp .caps{margin-bottom:3px}.exp .opts{margin-top:10px}.result{padding:10px 18px;background:#f4f7fb;border-radius:9px}.result b{color:var(--blue);font-size:20px}.result p{font-size:14px;color:#3f5769}footer{margin:12px auto 25px}dialog{width:97vw;max-width:1790px;height:96dvh;max-height:96dvh;padding:0;border:none;border-radius:12px;color:inherit}dialog::backdrop{background:#102c3bc9}dialog[open] .never{overflow:hidden}dialog .card{border:0;box-shadow:none;padding-top:0}dialog .q{position:sticky;top:0;background:white;z-index:5;border-top:none;border-bottom:1px solid var(--line);margin-bottom:12px}dialog .stage{display:block;place-items:normal;overflow:auto;height:clamp(265px,51dvh,780px);padding:0;min-height:0;overscroll-behavior:contain}.pad{display:grid;align-items:center;min-height:100%;padding:20px}dialog .reading{grid-template-columns:minmax(0,1fr) 325px}.onlyzoom{display:none}.exp h3{margin-bottom:3px}.subtle{border:0;background:transparent;padding:3px 5px;color:var(--green)}.step{min-width:38px;text-align:center;font-size:13px;color:var(--mut)}.intro .english{max-width:880px}.figtools{color:#355666}.zoomnum{min-width:56px}kbd{font:inherit;color:#435867}button svg{vertical-align:-3px;margin-right:6px}.hint{font-size:12px}.focus:focus{outline:0}\n@media(max-width:1120px){.status{display:none}.list{grid-template-columns:repeat(3,1fr)}.list button{flex-direction:row;align-items:center;gap:8px}.list small{white-space:nowrap}.reading,dialog .reading{grid-template-columns:minmax(0,1fr) 295px}.hint{display:none}.top{padding:9px 0}.q h3{font-size:17px}}\n@media(max-width:900px){.reading,dialog .reading,.exp{grid-template-columns:1fr}.top{gap:6px}.logo span{display:none}nav button{padding:7px 9px}.list button{flex-direction:column;align-items:start;gap:2px;padding:7px 8px}.stage{min-height:0}.focus .vers{grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}.exp{gap:13px}.card{padding:15px}.intro{margin:14px 0}.whole .vers,.summary .vers{gap:12px}.q{flex-wrap:wrap}.q h3{min-width:70%}dialog .stage{height:40dvh}dialog .q{position:static}}\n@media(max-width:650px){.wrap{width:96%}.top{justify-content:center}.logo{font-size:18px}.logo span{display:inline}.logo svg{width:24px;height:24px}nav{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:4px}nav button{padding:4px 1px;font-size:12px}nav b{display:block;margin:0;font-size:14px}.card{padding:12px}.intro{padding:0 5px}.intro p{font-size:12px}.modes button{font-size:13px;padding:5px 9px}.list{gap:5px;margin:10px 0}.list button{font-size:13px}.count{font-size:12px}.stage{padding:16px 10px}.footline{gap:4px}.footline .tools,.q .tools{gap:5px}.tools button,.calls button{font-size:13px;padding:6px 8px}.focus{padding:12px}.hot:before{width:17px;height:17px;font-size:11px}.exp{padding:14px}.reading{gap:8px}.whole{margin-top:10px}.q .num{padding-right:7px}.q{padding-top:10px}.vers p{font-size:14px}.credit small{font-size:12px}dialog .stage{height:33dvh}dialog .q h3{font-size:15px}.hint{display:none}h2{font-size:19px}.small{font-size:12px}}\n.focus{display:flex;flex-direction:column}.focus .route{margin-top:auto;padding-top:17px}.route button{display:flex;align-items:center;gap:8px;color:var(--green);font-size:13px;width:100%;text-align:left;justify-content:space-between;padding:10px 11px;border-color:#d4e6e3}.route b{flex:none}.focused{font-size:13px;margin-left:auto;white-space:nowrap;font-weight:400}.focus h3{flex-wrap:wrap}.focus h3 .focused svg{width:14px}.focus h3{gap:6px}.focus .route button span{font-size:18px}.focus .route button:hover{background:#e1f4ee}.focus .route button:focus-visible{outline:2px solid #df902a}.focus .route button i{font-style:normal;flex:1}.stage{position:relative}dialog .modes{width:max-content}\n\n:host{display:block;scroll-margin-top:16px;min-width:0;margin:18px 0 26px}.zhroot{background:white;overflow-wrap:anywhere}.bar{margin-bottom:10px}.bar strong{font-size:21px}.state{flex:1;min-width:145px}.file{cursor:pointer;font-size:14px;color:var(--green);padding:6px}.card{padding:16px}.list{grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr))}.list button{flex-direction:column;align-items:start;font-size:14px}.reading{grid-template-columns:minmax(0,2fr) minmax(260px,1fr)}.stage{min-height:160px;position:relative}.loadstate{position:absolute;left:5%;right:5%;top:38%;z-index:3;background:#f9fcfc;padding:8px;color:#315364;font-size:14px}.missing,details{padding:14px 16px;background:#f7faf9;margin:9px 0}.missing p,details p{margin:8px 0;font-size:15px;line-height:1.75}summary{color:var(--green);cursor:pointer;font-size:14px}.paper img{min-width:0}.paper{align-items:start}.reading .calls{align-items:flex-start}.calls button{max-width:100%;text-align:left}.calls i{flex:none}.exp:empty{display:none}.intro{display:none}.technical,.easy,.question{white-space:normal}dialog .paper{max-width:none!important}.stage:has(.loadstate:not([hidden])) .paper{visibility:hidden}.caption{margin:10px 0;color:var(--mut)}@container (max-width:760px){.reading{grid-template-columns:1fr}.list{grid-template-columns:repeat(3,1fr)}.card{padding:10px}.focus{padding:12px}.list button{padding:7px}.stage{padding:14px 10px}.q .tools{margin-left:auto}.modes button{padding:6px 10px}.hint{display:none}.exp{grid-template-columns:1fr}}.zhroot{container-type:inline-size}@media(max-width:460px){.list{grid-template-columns:repeat(2,1fr)}.bar{gap:4px}.tools button{padding:6px}.modes{max-width:100%}.modes button{padding:6px 9px}.card{padding:9px}.state{min-width:100%;order:4}}"
async function mount(host,x,opt={}){
 if(!host||typeof host.attachShadow!=='function'||x?.kind!=='论文')return
 const shadow=host.shadowRoot||host.attachShadow({mode:'open'})
 const generation=Symbol();host.guideGeneration=generation
 const live=()=>host.guideGeneration===generation&&host.isConnected
 shadow.innerHTML='<style>'+css+'</style><div class="zhroot"><div class="tools bar"><strong>原图导读</strong><small class="state" role="status">正在核对原图与图注…</small><button data-act="retry">重新取图</button><label class="file">本机 PDF 对照<input type="file" accept="application/pdf,.pdf" hidden></label></div><div id="view"></div></div>'
 const msg=shadow.querySelector('.state'),view=shadow.querySelector('#view')
 let run=0,cleanup=()=>{}
 async function start(file,retry=false){
  const stamp=++run;const ok=()=>live()&&stamp===run
  msg.textContent=file?'正在本机识别图号，文件不会上传…':retry?'正在重新读取论文出处…':'正在加载导读…'
  try{
   let d=file?await localPages(file,x,opt):!retry?await load(x,opt).catch(()=>null):null
   if(!d?.figs?.length){
    try{d=await discover(x,opt)}catch{}
    if(ok()&&!d?.figs?.length&&opt.pdf){msg.textContent='正在核对开放 PDF 与题录…';try{d=await readRemote(x,opt)}catch{}}
   }
   if(!ok()){d?.doc?.destroy();return}
   if(!d?.figs?.length){
    if(!view.firstChild)view.innerHTML='<div class="missing"><h3>待补原图</h3><p>当前没有可核对的带图号原图。可重新读取开放来源，或在本机选择本篇 PDF，按图号查看原页与图注。</p>'+(safe(x.url)?'<a target="_blank" rel="noreferrer" href="'+esc(safe(x.url))+'">打开论文出处</a>':'')+'</div>'
    msg.textContent=retry?'来源暂不可用，保留原有内容':'暂未取得带图注的原图'
    return
   }
   const entry=normalize(d,x)
   if(!validate(entry))throw Error('导读内容校验未通过')
   cleanup()
   const frame=document.createElement('div');view.replaceChildren(frame)
   msg.textContent=d.local?'本机 PDF · 自动定位原页，未上传':d.sourcePage?'开放 PDF · 自动定位原页，需核对':d.curated?'精编导读 · 原图与逐区讲解':'自动导读 · 按图注和版面分区，解释与标注待复核'
   if(d.ar&&canonical(x).startsWith('doi:'))msg.textContent+=' · 对照预印本 '+d.ar
   cleanup=render(frame,x,entry,opt)
  }catch(e){if(ok())msg.textContent=file?'未载入 · '+short(e.message,65):'导读暂不可用，请重新取图'}
 }
 shadow.querySelector('[data-act]').onclick=()=>start(null,true)
 const inp=shadow.querySelector('input');inp.onchange=()=>{if(inp.files[0])start(inp.files[0]);inp.value=''}
 const observer=new MutationObserver(()=>{if(!live()){cleanup();observer.disconnect()}})
 observer.observe(document.body,{childList:true,subtree:true})
 await start()
}
function render(frame,x,entry,opt){
 const D=[entry],p=0
 frame.innerHTML='<article class="card" id="guide"></article><div class="evidence"></div><section class="card exp"></section><dialog aria-label="放大查看原图"><div class="card" id="large"></div></dialog>'
 const $=s=>frame.querySelector(s),dlg=$('dialog'),main=$('#guide'),large=$('#large')
 let j=0,i=0,mode=2,marked=true,z=100,summary=false,optIndex=0,task,disposed=false
 const name=esc(short(x.titleZh||x.title,70))
 const intro=()=>{}
 function evidence(f){
 $('.evidence').innerHTML=(f.caption?'<details><summary>核对图注与正文依据</summary><p>'+esc(f.caption)+'</p>'+(f.ref?'<p>'+esc(f.ref)+'</p>':'')+'</details>':'')
 }
 async function documentFor(f){
  if(entry.doc)return entry.doc
  if(!task)task=(async()=>{
   let address=safe(f.pdf||(entry.ar?'https://arxiv.org/pdf/'+entry.ar:''))
   if(!address)throw Error('无可用 PDF')
   let res=await fetch(address,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)}).catch(()=>null)
   if((!res?.ok||/html/i.test(res.headers.get('content-type')||''))&&opt.site)res=await fetch('/api/figure-pdf?id='+encodeURIComponent(canonical(x)),{signal:AbortSignal.timeout(30000)}).catch(()=>null)
   if(!res?.ok&&opt.site&&canonical(x).startsWith('arxiv:'))res=await fetch('/api/year/pdf?id='+encodeURIComponent(canonical(x)),{signal:AbortSignal.timeout(35000)})
   if(!res?.ok||Number(res.headers.get('content-length'))>50000000)throw Error('PDF 未响应')
   let doc=await pdfDoc(res,opt)
   if(entry.ar){
    const first=(await (await doc.getPage(1)).getTextContent()).items.map(o=>o.str).join(' ').replace(/\s/g,'')
    const ver=first.match(/arXiv:(\d{4}\.\d{4,5}v\d+)/i)
    if(ver&&ver[1]!==entry.ar&&entry.ar.includes('v')){await doc.destroy();throw Error('论文稿次不同')}
   }
   return doc
  })().catch(e=>{task=null;throw e})
  return task
 }
 function paint(root,f){
  const el=root.querySelector('.paper'),busy=root.querySelector('.loadstate')
  const current=()=>!disposed&&el.isConnected&&f===cur()
  const fail=()=>{if(!current())return
    busy.hidden=false;busy.textContent='此图暂时无法载入，可重新取图、打开出处或用本机 PDF 对照。'
    el.style.visibility='hidden';root.querySelectorAll('.hot').forEach(b=>b.disabled=true)
    root.querySelectorAll('[data-a="zoomIn"],[data-a="detail"]').forEach(b=>b.disabled=true)
  }
  let pics=f.pics||[f.src,...(f.others||[])]
  const show=async list=>{
   if(!current())return
   let imgs=list.map((src,k)=>{
    const im=document.createElement('img');im.draggable=false;im.referrerPolicy='no-referrer';im.alt=(f.pageView?'原页':'原图')+' '+f.n+(list.length>1?' · '+(k+1):'')+' '+f.name
    if(f.dw&&f.dh){im.width=f.dw;im.height=f.dh}
    im.src=/^data:image\/(?:png|jpeg|webp);base64,/.test(src)?src:safe(src)
    im.style.width=(100/list.length)+'%';el.insertBefore(im,el.querySelector('.hot'));return im
   })
   await Promise.all(imgs.map(im=>im.decode()))
   if(!current())return
   if(imgs.some(im=>!im.naturalWidth||!im.naturalHeight))throw Error('空图')
   busy.hidden=true;el.dataset.loaded='true'
   if(dlg.open&&z>100)center()
  }
  busy.textContent=f.clip&&!f.pics?'正在定位 PDF 原图…':'正在载入原图…'
  if(f.clip&&!f.pics){
    if(!f.pending)f.pending=documentFor(f).then(doc=>pdfPic(doc,f)).then(src=>{f.pics=[src];return f.pics}).catch(e=>{f.pending=null;throw e})
    f.pending.then(show).catch(fail)
  }else show(pics).catch(fail)
 }
const cur=()=>D[p].figs[j], active=()=>dlg.open?large:main;
const btn=(a,t,v='',sel=null,dis=false,cls='',label='')=>`<button data-a="${a}" data-v="${v}" class="${cls}" ${sel===null?'':'aria-pressed="'+sel+'"'} ${dis?'disabled':''} ${label?'aria-label="'+label+'"':''}>${t}</button>`;
const link=(u,t)=>`<a target="_blank" rel="noopener noreferrer" href="${u}">${t}</a>`;
const multi=(a,b)=>`<div class="vers">${mode===1?'':'<p class="easy"><em>通俗版</em>'+a+'</p>'}${mode===0?'':'<p class="technical"><em>专业版</em>'+b+'</p>'}</div>`;
const modes=()=>'<div class="modes" role="group" aria-label="讲解版本">'+['通俗版','专业版','双版对照'].map((t,x)=>btn('mode',t,x,x===mode)).join('')+'</div>';
const lens='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M6 10h8M10 6v8"/></svg>';
function guide(){
 const d=D[p],f=cur(),big=dlg.open,root=active(),u=f.pdf||((d.ar&&f.pg)?'https://arxiv.org/pdf/'+d.ar+'#page='+f.pg:'');
 root.innerHTML=`${big?'':'<div class="between"><div class="row"><h2>'+(d.curated?"逐图精读":"逐图阅读")+'</h2><span class="count">'+d.figs.length+' 张'+(f.pageView?' · 原页对照':'')+'</span></div>'+modes()+'</div><div class="list" role="group" aria-label="选择原图">'+d.figs.map((h,x)=>btn('fig','<small>图 '+h.n+' · '+h.kind+'</small>'+h.name,x,x===j)).join('')+'</div>'}
 <div class="row q"><span class="num">图 ${f.n}</span><h3>${f.q}</h3><div class="tools figtools">${big?btn('zoom','−',-50,null,z<=100,'','缩小')+btn('reset',z+'%','',null,false,'zoomnum','恢复原始比例')+btn('zoom','＋',50,null,z>=400,'','放大一级')+btn('close','关闭并返回','',null,false,'solid'):btn('zoomIn',lens+'放大原图')}</div></div>
 <div class="reading"><div style="min-width:0"><div class="stage" tabindex="0" aria-label="论文原图">${big?'<div class="pad">':''}<div class="loadstate" role="status"></div><div class="paper" style="${!big&&f.dh>f.dw*.7?'max-width:530px':''}"></div>${big?'</div>':''}</div>
 <div class="between footline"><div class="tools">${btn('marks',marked?'隐藏标注':'显示标注','',marked)}<small class="hint">点击图中编号或下方标签</small></div><div class="tools">${btn('prev','上一图','',null,j===0)}<span class="step">${j+1} / ${d.figs.length}</span>${btn('next','下一图','',null,j===d.figs.length-1)}</div></div>
 <div class="calls" role="group" aria-label="图中细节"></div>${big?modes():''}</div>
 <section class="focus" aria-live="polite"></section></div>
 <section class="whole"><h4>整图解读</h4>${multi(f.plain,f.pro)}</section><div class="between credit"><small>${esc(d.author)} · ${esc(d.ar||d.key)} · Fig. ${f.n}</small><div class="row">${link(esc(safe(f.url||x.url)),'论文出处')}${u&&safe(u)?link(esc(safe(u)),'PDF 第 '+f.pg+' 页'):''}</div></div>`;
 if(!big)evidence(f);paint(root,f)
 spots();if(big){scale();dlg.scrollTop=0}
}
function scale(){
 const el=large.querySelector('.pad');el.style.width=z+'%';large.querySelector('.zoomnum').textContent=z+'%';
 large.querySelector('[data-v="-50"]').disabled=z<=100;large.querySelector('[data-v="50"]').disabled=z>=400;
}
function spots(){
 let r=active(),f=cur(),s=f.spots[i],el=r.querySelector('.paper');
 el.querySelectorAll('.hot').forEach(t=>t.remove());
 if(marked)el.insertAdjacentHTML('beforeend',f.spots.map(([t,[x,y,w,h]],k)=>`<button class="hot" title="${t}" data-a="spot" data-v="${k}" data-i="${k+1}" aria-label="图内 ${k+1} ${t}" aria-pressed="${i===k}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></button>`).join(''));
 r.querySelector('.calls').innerHTML=f.spots.map(([t],k)=>btn('tag','<i class="badge">'+(k+1)+'</i>'+t,k,k===i)).join('');
 r.querySelector('.focus').innerHTML=`<div class="between"><span class="small">图中细节　${i+1} / ${f.spots.length}</span>${btn('step',i+1===f.spots.length?'回到第 1 处 ↺':'下一处','',null,false,'subtle')}</div><h3><i class="badge">${i+1}</i>${s[0]}${dlg.open?'':btn('detail',lens+'放大此处','',null,false,'focused')}</h3>${multi(s[2],s[3])}`;
 if(!dlg.open&&j+1<entry.figs.length)r.querySelector('.focus').insertAdjacentHTML('beforeend','<div class="route">'+btn('route','<b>图 '+entry.figs[j+1].n+'</b><i>'+entry.figs[j+1].name+'</i>',j+1)+'</div>')
 if(el.style.visibility==='hidden'){r.querySelectorAll('.hot,[data-a=detail]').forEach(t=>t.disabled=true)}const m=r.querySelector('[data-a=marks]');m.textContent=marked?'隐藏标注':'显示标注';m.setAttribute('aria-pressed',marked)
}
function experiment(){
 if(!entry.test)return
 let [q,txt,opts,vals,n,note]=entry.test,x=vals[optIndex],p=entry.sample
 let res=p===0?x[0].toFixed(1)+' ÷ '+x[1].toFixed(1)+' ≈ '+(x[0]/x[1]).toFixed(2)+' 倍':p===1?x[0]+' − '+x[1]+' = '+(x[0]-x[1])+' μs，降低 '+((1-x[1]/x[0])*100).toFixed(1)+'%':'r* ≈ '+x+'　先测 '+Math.floor(x)+'∶1 和 '+Math.ceil(x)+'∶1';
 $('.exp').innerHTML=`<div><div class="row"><span class="caps">读图练习</span>${btn('tofig','定位图 '+n+'',n,null,false,'subtle')}</div><h3>${q}</h3><small>${txt}</small><div class="opts row">${opts.split('|').map((o,v)=>btn('opt',o,v,v===optIndex)).join('')}</div></div><div class="result" aria-live="polite"><b>${res}</b><p>${note}</p><small>${p===2?'论文图例与相邻整数':'按图中标注值复算'} · 未运行硬件仿真</small></div>`
}
function go(x){if(x<0||x>=entry.figs.length)return;j=x;i=0;marked=true;z=100;guide()}
function zoomTo(next){
 let st=large.querySelector('.stage'),box=large.querySelector('.paper'),a=st.getBoundingClientRect(),b=box.getBoundingClientRect();
 let cx=(a.left+a.width/2-b.left)/b.width,cy=(a.top+a.height/2-b.top)/b.height;
 z=Math.max(100,Math.min(400,next));scale();b=box.getBoundingClientRect();st.scrollLeft=box.offsetLeft+b.width*cx-st.clientWidth/2- st.offsetLeft;st.scrollTop=box.offsetTop+b.height*cy-st.clientHeight/2-st.offsetTop;
}
function center(){
 if(!dlg.open)return;
 let st=large.querySelector('.stage'),b=large.querySelector('.hot[aria-pressed=true]')?.getBoundingClientRect(),a=st.getBoundingClientRect();
 if(b)st.scrollBy({left:b.left+b.width/2-a.left-a.width/2,top:b.top+b.height/2-a.top-a.height/2})
}
function closeLarge(){dlg.close();large.innerHTML='';intro();guide();main.querySelector('[data-a=zoomIn]').focus({preventScroll:true})}
dlg.oncancel=e=>{e.preventDefault();closeLarge()};
frame.addEventListener('click',e=>{
 let b=e.target.closest('button[data-a]');if(!b)return;
 const a=b.dataset.a,v=+b.dataset.v;
 switch(a){
 case 'mode':mode=v;if(!dlg.open)intro();active().querySelectorAll('.modes button').forEach((t,k)=>t.setAttribute('aria-pressed',k===mode));active().querySelector('.whole').innerHTML='<h4>整图解读</h4>'+multi(cur().plain,cur().pro);spots();break;
 case 'fig':go(v);break;
 case 'tag':case 'spot':case 'step':i=a==='step'?(i+1)%cur().spots.length:v;marked=true;spots();if(a!=='spot')center();break;
 case 'prev':go(j-1);break;case 'next':go(j+1);break;
 case 'marks':marked=!marked;spots();break;
 case 'route':go(v);main.querySelector('.q').scrollIntoView({block:'start'});break;
 case 'detail': case 'zoomIn':{
 z=100;if(a==='detail')marked=true;
 dlg.showModal();guide();large.querySelector('[data-a=close]').focus();
 if(a==='detail'){
 let b=large.querySelector('.hot[aria-pressed=true]').getBoundingClientRect(),view=large.querySelector('.stage');
 z=!b.width?200:Math.min(400,Math.max(150,Math.floor(1.8*Math.min(view.clientWidth/Math.max(1,b.width),view.clientHeight/Math.max(1,b.height)))*50));scale();center();
 }break;}
 case 'close':closeLarge();break;
 case 'reset':zoomTo(100);large.querySelector('.stage').scrollTo(0,0);break;
 case 'zoom':zoomTo(z+v);break;
 case 'opt':optIndex=v;experiment();break;
 case 'tofig':go(D[p].figs.findIndex(f=>f.n===v));main.scrollIntoView();break;
 case 'top':window.scrollTo(0,0);break;
 }
 if(e.detail===0&&a!=='zoomIn'&&a!=='detail'&&a!=='close'){(dlg.open?large:frame).querySelector('[data-a="'+a+'"][data-v="'+b.dataset.v+'"]')?.focus({preventScroll:true})}
});
frame.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){if(dlg.open&&z>100)return;e.preventDefault();go(j+(e.key==='ArrowRight'?1:-1))}});
guide();experiment()
return ()=>{disposed=true;if(dlg.open)dlg.close();if(entry.doc)entry.doc.destroy().catch(()=>{});if(task)task.then(doc=>doc.destroy()).catch(()=>{})}
}
scope.ZFigure={mount,slot,normalize,validate,discover,render,interpret,load}
})(globalThis);
