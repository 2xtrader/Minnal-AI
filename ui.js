import {studio} from './studio.js'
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
  const version=revision
  if(provider.value!=='codex')return
  try{
    const data=await (await post('/usage')).json()
    if(version===revision&&provider.value==='codex'){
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
  studio.stop()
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
  if(!confirmed&&studio.ready()){
    stop()
    status('Designing...',true)
    try{await studio.analyze(text)}finally{status('Answer ready')}
    return
  }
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
      body:JSON.stringify({text,confirmed,alternatives,provider:provider.value})})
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
let poll, revision=0
async function sync(action='state',params={}){
  const id=++revision
  clearTimeout(poll)
  if(action!=='state')stop()
  const out=$('feedback')
  out.textContent='Checking…'
  try{
    const r=await post('/accounts',{action,...params})
    const v=await r.json()
    if(id!==revision)return
    if(!r.ok)throw Error(v.answer||'Could not check accounts')
    const current=v.accounts.find(a=>a.id===v.active)
    $('profile').replaceChildren(...v.accounts.map(a=>new Option(a.label,a.id,false,a.id===v.active)))
    $('login').hidden=current.connected||current.unavailable
    $('useChat').textContent='ChatGPT · '+(current.connected?'Signed in':current.unavailable?'Retry check':'Sign in')
    $('useGem').textContent='Gemini · '+(v.gemini?'Key saved':'Connect')
    $('useChat').setAttribute('aria-pressed',String(v.selected==='codex'))
    $('useGem').setAttribute('aria-pressed',String(v.selected==='gemini'))
    $('verifyGem').hidden=!v.gemini
    $('logout').hidden=!current.connected&&v.active==='main'
    $('login').disabled=$('add').disabled=!!v.login
    $('gemState').textContent=v.gemini?'Gemini API · Key saved':'Gemini API · Not connected'
    $('forget').hidden=!v.gemini
    $('save').textContent=v.gemini?'Replace key':'Verify & save'
    provider.value=v.selected
    $('lang').value=v.lang
    if(!speech&&!active)idle()
    const account=current.connected?'ChatGPT · '+current.label:!v.installed?'Codex not installed':current.label
    $('summary').textContent='Accounts · '+(v.selected==='local'?'Local only':v.selected==='gemini'?$('gemState').textContent:account)
    quota={local:'Local · no usage cap',codex:current.connected?'Codex · checking':'Codex · check account',gemini:v.gemini?'Gemini · key saved':'Gemini · connect first'}[provider.value]
    $('notice').textContent='Chrome may process audio online. '+({local:'Local commands only.',codex:'Unmatched requests go to ChatGPT via Codex.',gemini:'Unmatched requests go to Gemini. API fees may apply.'})[provider.value]
    if(!speech&&!active&&!pending)status()
    if(current.connected)refresh()
    out.textContent=v.login?'Complete sign-in in your browser.':action==='connect'?'Gemini key verified and saved.':action==='verifyGemini'?'Gemini model access verified.':current.unavailable?'Could not check ChatGPT. Refresh accounts to retry.':''
    if(v.login)poll=setTimeout(()=>sync(),3500)
  }catch(e){
    if(id!==revision)return
    out.textContent=e.message
    $('accounts').open=true
  }
}
const select=()=>sync('select',{provider:provider.value,profile:$('profile').value,lang:$('lang').value})
provider.onchange=()=>{ $('key').value='';if(provider.value==='gemini'&&$('forget').hidden)$('accounts').open=true;select() }
$('useChat').onclick=()=>{
  if($('login').hidden===false||$('useChat').textContent.includes('Retry')){
    $('accounts').open=true
    sync()
  }else{provider.value='codex';provider.onchange()}
}
$('useGem').onclick=()=>{
  if($('forget').hidden){$('accounts').open=true;$('key').focus();return}
  provider.value='gemini';provider.onchange()
}
$('verifyGem').onclick=()=>sync('verifyGemini')
$('lang').onchange=select
$('profile').onchange=()=>{provider.value='codex';select()}
$('login').onclick=()=>sync('login')
$('add').onclick=()=>sync('login',{add:true})
$('logout').onclick=()=>{if(confirm('Sign out of this Minnal ChatGPT profile?'))sync('remove')}
$('forget').onclick=()=>{if(confirm('Remove the saved Gemini key on this PC?'))sync('forget')}
$('reload').onclick=()=>sync()
$('save').onclick=()=>{const key=$('key').value.trim();$('key').value='';sync('connect',{key})}
$('checkStore').onclick=async()=>{
  $('feedback').textContent='Testing with a temporary value…'
  try{const v=await (await post('/storage-check')).json();$('feedback').textContent=v.ok?'Windows storage test passed.':'Windows protection unavailable.'}catch{$('feedback').textContent='Storage check failed.'}
}
for(const id of ['provider','lang','useGem','useChat'])$(id).disabled=true
sync().finally(()=>{for(const id of ['provider','lang','useGem','useChat'])$(id).disabled=false})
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
  r.continuous=false
  if('phrases' in r&&window.SpeechRecognitionPhrase&&r.processLocally===true){
    try{r.phrases=['YouTube','Gmail','Instagram','WhatsApp','യൂട്യൂബ്','ഇൻസ്റ്റാഗ്രാം','ജിമെയിൽ','വാട്ട്സ്ആപ്പ്','തുറക്കൂ','എടുത്തേ','ഓപ്പൺ','തിരയൂ'].map(word=>new SpeechRecognitionPhrase(word,2))}catch{}
  }
  r.onresult=e=>{
    if(speech!==r)return
    const items=Array.from(e.results)
    const utterance=items.map(x=>x[0].transcript).join(' ').trim()
    field.value=utterance
    if(!items.every(item=>item.isFinal)){result.textContent=utterance;return}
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
      if($('auto').checked)run(undefined,r.lang==='ml-IN'?items.flatMap((item,i)=>Array.from(item).slice(1).map(alt=>
        items.map((chunk,j)=>j===i?alt.transcript:chunk[0].transcript).join(' ').trim()
      )).filter(x=>x.length<350&&x!==utterance).slice(0,4):[])
      else {result.textContent='Check the transcript and press Run.';status('Answer ready')}
    }
  }
  r.onerror=e=>{if(speech===r){speech=null;idle();result.textContent='Voice · '+e.error+'. Check microphone and network.';status('Answer ready')}}
  r.onend=()=>{if(speech===r){speech=null;idle();status()}}
  try{r.start();status("Listening...",true);mic.classList.add('on');$('state').textContent='Listening…';result.textContent='Esc to cancel'}
  catch{stop();result.textContent='Microphone unavailable.'}
}
