import test from 'node:test'
import assert from 'node:assert/strict'
import {layout,canva,pixels} from './design.js'
import {existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

test('AI layout accepts bounded Malayalam and ignores arbitrary commands',()=>{
  const plan=layout({layers:[{text:'മിന്നൽ',x:5,y:10,w:90,h:20,color:'red',url:'file:///test'}]})
  assert.equal(plan.layers[0].text,'മിന്നൽ')
  assert.equal(plan.layers[0].color,'#ffffff')
  assert.equal(plan.layers[0].url,undefined)
  assert.throws(()=>layout({layers:[{text:'error',x:95,y:5,w:30,h:4}]}))
})
test('Canva imports use only the fixed endpoint and allow only a Canva editor URL',async()=>{
  const file=Buffer.from('PKtest')
  const mock=link=>async(url,options)=>{
    assert.equal(url,'https://api.canva.com/rest/v1/imports')
    assert.equal(options.redirect,'error')
    assert.equal(options.body,file)
    return Response.json({job:{status:'success',result:{designs:[{urls:{edit_url:link}}]}}})
  }
  const link='https://www.canva.com/design/Example/edit'
  assert.equal((await canva(file,'sample',undefined,mock(link))).link,link)
  await assert.rejects(canva(file,'sample',undefined,mock('https://example.com/')))
  await assert.rejects(canva(file,'',undefined,mock(link)))
})
const built=existsSync('target/release/minnal-core.exe')||existsSync('target/release/minnal-core')
test('authenticated pixel service and offline isolation',{skip:!built},async t=>{
  const p=spawn(process.execPath,['server.js','--test-mode'])
  t.after(()=>p.kill())
  const [line]=await once(p.stdout,'data')
  const u=new URL(String(line).trim().split('\n').at(-1))
  const headers={origin:u.origin,'x-minnal':u.hash.slice(1)}
  const body=Buffer.concat([Buffer.from('1 1 1\n'),Buffer.from([255,0,0])])
  const request=(path,h=headers)=>fetch(u.origin+path,{method:'POST',headers:h,body})
  assert.equal((await request('/pixels',{})).status,403)
  const reply=await request('/pixels')
  assert.equal(reply.status,200)
  assert.deepEqual([...new Uint8Array(await reply.arrayBuffer())],Array(6).fill(53))
  assert.equal((await request('/canva')).status,403)
  assert.equal((await fetch(u.origin+'/studio.js')).status,200)
  await assert.rejects(pixels(Buffer.from('0 0 1\n')))
})
test('poster export stores Malayalam as editable text',async()=>{
  const {default:Pptx}=await import('pptxgenjs')
  const pptx=new Pptx()
  pptx.addSlide().addText('മിന്നൽ',{fontFace:'Nirmala UI',x:1,y:1,w:3,h:1})
  const data=await pptx.write({outputType:'blob'})
  const b=Buffer.from(await data.arrayBuffer())
  assert.equal(b.subarray(0,2).toString(),'PK')
  assert.ok(b.includes(Buffer.from('മിന്നൽ')))
})
