const $=id=>document.getElementById(id)
const field=$('prompt'), provider=$('provider'), result=$('result'), mic=$('mic'), approve=$('approve')
let speech, active, pending
const tag=new URLSearchParams(location.search).get('app')
const headers={'Content-Type':'application/json','X-Minnal':location.hash.slice(1)}
const post=(url,body={})=>fetch(url,{method:'POST',headers,body:JSON.stringify(body)})
let quota='Local · no usage cap'
function status(state='Minnal AI',busy=false){
  $('meter').textContent=quota
  if(tag)post('/status',{state,quota,busy}).catch(()=>{})
}
async function refresh(){
  if(provider.value!=='codex')return
  try{
    const data=await (await post('/usage')).json()
    if(provider.value==='codex'){
      quota=data.quota||'Codex · unknown'
      $('meter').textContent=quota
      if(!active&&!speech&&!pending)status()
    }
  }catch{}
}
async function events(){
  try{
    const r=await post('/events')
    if(!r.ok)throw Error()
    let buffer=''
    for await(const chunk of r.body.pipeThrough(new TextDecoderStream())){
      buffer+=chunk
      const parts=buffer.split('\n\n')
      buffer=parts.pop()
      for(const m of parts){
        if(m.startsWith('data: type|')){
          field.value=new TextDecoder().decode(Uint8Array.from(atob(m.slice(11)),c=>c.charCodeAt(0)))
          run()
        }
        if(m==='data: mic')mic.click()
        if(m==='data: stop')$('stop').click()
        if(m==='data: ready')status()
      }
    }
  }catch{}
  setTimeout(events,1200)
}
if(tag){
  document.title='Minnal AI '+tag
  $('mini').hidden=false
  $('mini').onclick=()=>post('/status',{mini:true})
  events()
}
setInterval(()=>{if(!active&&!speech)refresh()},120000)
function idle(){
  $('state').textContent=$('lang').value!=='en-IN'?'പറയൂ':'Tap to speak'
  mic.classList.remove('on')
}
function stop(){
  $('choices').replaceChildren()
  const old=speech
  speech=null
  old?.abort()
  active?.abort()
  active=null
  pending=null
  approve.hidden=true
  idle()
  status()
}
async function run(confirmed,alternatives=[]){
  const text=field.value.trim()
  const reply=text.toLowerCase().replace(/[.!?]+$/,'').trim()
  if(!confirmed&&pending&&Date.now()<pending.expires){
    if(/^(yes|ok|okay|അതെ|ശരി|വേണം|തുറക്കൂ|തുറക്ക്|ആ|athe|sheri|venam)$/.test(reply))confirmed=pending.action
    else if(/^(no|cancel|വേണ്ട|ഇല്ല|വേണ്ടാ|അല്ല|venda)$/.test(reply)){
      stop();result.textContent='Cancelled';return
    }
  }
  stop()
  if(!text)return
  const current=active=new AbortController()
  const progress=setTimeout(()=>{
    if(active===current)result.textContent='Waiting for a reply · Esc to cancel'
  },1500)
  const deadline=setTimeout(()=>{
    if(active!==current)return
    stop()
    result.textContent='Request timed out. Try a shorter command or check your connection.'
  },52000)
  result.textContent='Working…'
  status('Working...',true)
  try{
    const res=await fetch('/command',{method:'POST',signal:current.signal,
      headers:{'Content-Type':'application/json','X-Minnal':location.hash.slice(1)},
      body:JSON.stringify({text,confirmed,alternatives,provider:provider.value,key:provider.value==='gemini'?$('key').value:undefined})})
    const data=await res.json()
    if(active!==current)return
    if(!data.target&&/^(?:യൂട്യൂബ്|യൂ ട്യൂബ്|youtube) തുറക്കണോ[?]?$/i.test(data.answer?.trim()||''))data.target='youtube'
    if(data.target){
      pending={action:data,expires:Date.now()+30000}
      const proposal=pending
      setTimeout(()=>{if(pending===proposal){pending=null;approve.hidden=true;if(!speech){status();result.textContent='Confirmation expired'}}},30000)
      result.textContent='Open '+data.target+(data.query?' · '+data.query:'')+'? · മൈക്കിൽ അതെ / വേണ്ട പറയൂ · Yes / No'
      approve.hidden=false
      status('Review action',true)
    }else {
      if(/limit reached/i.test(data.answer))quota=data.answer
      result.textContent=(data.answer||'Restart Minnal from Start.cmd')+(data.ms!=null?'  ·  '+data.ms.toFixed(2)+' ms parsing':'')
      status(data.ms!=null?data.answer:'Answer ready')
      if(provider.value==='codex'&&data.ms==null)refresh()
    }
  }catch{if(active===current){result.textContent='Connection lost. Restart Minnal.';status('Disconnected')}}
  finally{clearTimeout(progress);clearTimeout(deadline);if(active===current)active=null}
}
approve.onclick=()=>{if(pending&&Date.now()<pending.expires)run(pending.action)}
$('stop').onclick=()=>{stop();status('Stopped');result.textContent='Stopped. Launched apps stay open.'}
document.onkeydown=e=>{if(e.key==='Escape')$('stop').click()}
document.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
field.oninput=()=>{if(pending&&!speech){approve.hidden=true;return}if(active||speech)result.textContent='Cancelled';stop()}
$('lang').onchange=stop
provider.onchange=()=>{
  stop()
  quota={local:'Local · no usage cap',codex:'Codex · checking',gemini:'Gemini · quota unknown'}[provider.value]
  status()
  refresh()
  $('settings').hidden=provider.value!=='gemini'
  $('key').value=''
  $('notice').textContent='Chrome may send audio for recognition. '+({
    local:'Local commands skip AI.',codex:'Other requests go to Codex. Run Connect-ChatGPT.cmd first.',
    gemini:'Other requests go to Gemini. API charges may apply.'
  })[provider.value]
}
document.querySelectorAll('footer button').forEach(b=>b.onclick=()=>{field.value=b.textContent;run()})
mic.onclick=()=>{
  if(speech){speech.stop();return}
  const proposal=pending
  stop()
  pending=proposal
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!Recognition){result.textContent='Open in Google Chrome for voice.';return}
  const r=speech=new Recognition()
  const smart=$('lang').value==='auto'
  r.lang=smart?'ml-IN':$('lang').value
  r.interimResults=true
  r.maxAlternatives=5
  r.onresult=e=>{
    if(speech!==r)return
    field.value=e.results[0][0].transcript
    if(e.results[0].isFinal&&!$('auto').checked){
      const box=$('choices');box.replaceChildren()
      for(const alt of Array.from(e.results[0]).slice(1)){
        const b=document.createElement('button');b.textContent=alt.transcript
        b.onclick=()=>{field.value=b.textContent;box.replaceChildren();field.focus()}
        box.append(b)
      }
    }
    if(e.results[0].isFinal){
      speech=null
      idle()
      if($('auto').checked)run(undefined,smart?Array.from(e.results[0]).slice(1).map(x=>x.transcript.slice(0,340)):[])
      else {result.textContent='Check the transcript and press Run.';status('Answer ready')}
    }
  }
  r.onerror=e=>{if(speech===r){speech=null;idle();result.textContent='Voice · '+e.error+'. Check microphone and network.';status('Answer ready')}}
  r.onend=()=>{if(speech===r){speech=null;idle();status()}}
  try{r.start();status("Listening...",true);mic.classList.add('on');$('state').textContent='Listening…';result.textContent='Esc to cancel'}
  catch{stop();result.textContent='Microphone unavailable.'}
}
