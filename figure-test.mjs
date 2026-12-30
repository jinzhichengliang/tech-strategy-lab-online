import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import './figure-reader.js'
const {normalize,validate,discover,slot}=globalThis.ZFigure
let papers=0,figures=0,spots=0
const keys=new Set()
for(let i=0;i<8;i++){
 const name=i.toString(16).padStart(2,'0')
 const bucket=JSON.parse(gunzipSync(read(new URL('./figure-data/'+name+'.gz',import.meta.url))))
 for(const [id,d] of Object.entries(bucket)){
  assert.equal(slot(id),name)
  assert.ok(!keys.has(id));keys.add(id)
  const entry=normalize(d,{id,kind:'论文'})
  assert.ok(validate(entry),id)
  assert.equal(new Set(d.figs.map(f=>f.n)).size,d.figs.length)
  for(const f of entry.figs){
   assert.ok(f.n>0&&f.spots.length)
   if(f.clip){
    let [x,y,w,h]=f.clip
    assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<1.001&&y+h<1.001,id+' '+f.n)
    assert.ok(f.pg>0&&(f.pdf||d.ar))
   }
   if(f.src)assert.ok(/^https:\/\//.test(f.src))
   if(f.pdf)assert.ok(/^https:\/\//.test(f.pdf))
   assert.ok(!/<script/i.test(f.plain+f.pro))
   spots+=f.spots.length
  }
  figures+=d.figs.length;papers++
 }
}
const future={recordKey:'arxiv:9999.00001',version:'v2',kind:'论文',title:'新入库样本'}
const item=await discover(future,{direct:async()=>[
 {caption:'Figure 1. Token scheduling and runtime comparison',src:'https://arxiv.org/html/9999.00001v2/a.png'},
 {caption:'Figure 2. Ablation study at fixed batch size',src:'https://arxiv.org/html/9999.00001v2/b.png'},
 {caption:'Figure 3. Not a valid source',src:'javascript:void(0)'}]})
assert.equal(item.figs.length,2)
assert.equal(item.ar,'9999.00001v2')
assert.ok(validate(normalize(item,future)))
assert.notEqual(normalize(item,future).figs[0].q,normalize(item,future).figs[1].q)
console.log('PASS', {papers,figures,spots},'new paper, source filtering, unique figure numbers, bounds and dual explanations')
