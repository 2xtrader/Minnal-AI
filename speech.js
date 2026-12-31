import {parse,validHost,directDomain} from './commands.js'

// Normalize the command, leaving original dictation available for the AI.
export function normalizeSpoken(text){
  return text.normalize('NFC').toLowerCase()
    .replace(/[\u200b\u200c\u200d]/g,'')
    .replace(/[,!?.।]+/g,' ')
    .replace(/യ[ുൂ]\s*(?:ട്യ|റ്റ്യ|ട|റ്റ|ട്ട്യ)[ുൂ]ബ(?:്|ിൽ|ില്|ിലേക്ക്|ിലോട്ട്|ിലേക്കു|്ൽ)?/gu,' youtube ')
    .replace(/\b(?:you\s*tube|utube|u tube|youtub|yutub|youtoob|yt|youtubilekku|youtubeil)\b/g,'youtube')
    .replace(/ജി\s*മ(?:െ|േ|ൈ)യി?ല(?:്|ിൽ|ിലേക്ക്)|ജി\s*മ(?:െ|േ|ൈ)യി?ൽ|ജി\s*മെയിൽ|\bg mail\b/gu,' gmail ')
    .replace(/(?:ഓപ്പ|ഓപ|ഒപ്പ|ഒപ)(?:ൺ|ൻ|ന്|ണു|നു|ണ്)/gu,' open ')
    .replace(/(ചെയ്തുതാ|ചെയ്തുതരൂ|ചെയ്തുതരാമോ|ചെയ്തു താ|ചെയ്യാമോ|ചെയ്തേ|ചെയ്യണം|ചെയ്യുക|ചെയ്‌തേ|ചെയ്തിട്|ചെയ്തു തരാമോ|ചെയ്തു തരുമോ|ചെയ്യുവോ|ചെയ്യോ|cheythu thaa|cheythu tharamo|cheyyamo|cheyyuka|cheythu|cheyyuo|cheyyo|cheyyu|cheyy|chey)($|\s)/gu,' ചെയ്യൂ ')
    .replace(/\s+/g,' ').trim()
}

const negative=/അല്ല|ഇല്ല|വേണ്ട|രുത്|ണ്ടാ|ണ്ടല്ലോ|ക്കണ്ട|കയറണ്ട|ല്ലേ|റണ്ട|അടയ്|നിർത്ത|വയ്യ|ചെയ്യണ്ട|venda|aruth|alla|illa|cheyyanda|\b(?:no|never|not|don't|don’t|stop|cancel|close|delete|avoid)\b/i
const fillers=/^(?:എടാ|ഡാ|മോനെ|മോനേ|നീ|ഒന്ന്|ഒന്നു|എനിക്കൊരു|എനിക്ക്|എനിക്കൊന്ന്|എന്റെ|ആ|ഒരിക്കൽ|വേഗം|ഇപ്പൊ|ഇപ്പോൾ|ഇപ്പം|ഒക്കെ|പ്ലീസ്|മിന്നൽ|മിന്നലേ|ബ്രോ|ചേട്ടാ|താ|തരൂ|തരാമോ|തരുമോ|തരണം|തന്നേ|ചെയ്യൂ|ചെയ്യ്|ചെയ്യു|ചെയ്ത്|ചെയ്തു|ചെയ്ത|കൊടുക്കൂ|ഒന്നങ്ങ്|hey|bro|eda|da|please|minnal|nee|enikku|enikk|ente|onnu|onn|oru|thaa|tharu|tharamo|tharuo|can|could|you|for|me|my|the)$/u
const verbs=/^(?:open|launch|show|start|go|to|visit|തുറക്ക്|തുറന്നേ|തുറന്നുതാ|തുറന്ന്|തുറന്നു|തുറക്കൂ|തുറക്കാമോ|തുറക്കണം|തുറക്കുക|എടുക്കൂ|എടുക്കാമോ|എടുക്ക്|എടുത്തേ|എടുത്തുതാ|എടുത്ത്|കേറ്|കേറൂ|കയറൂ|കയറ്|കയറാമോ|കേറാമോ|കയറിക്കേ|കേറിയേ|കയറിയേ|പോ|പോകൂ|പോയേ|പോകാമോ|പോവാം|പോവുക|തുറക്കുവോ|തുറന്നുതരൂ|thurakk|thurakku|thurannu|thura|edukk|edukku|edukkamo|keru|kayar|kayaru|kayeru|poku|po)$/u
function infer(text){
  const direct=directDomain(text)||parse(text)
  if(direct)return direct
  const clean=normalizeSpoken(text)
  if(negative.test(clean))return null
  const normalized=parse(clean)
  if(normalized&&!normalized.query&&!normalized.click)return normalized
  const words=clean.split(' ').filter(w=>!fillers.test(w)&&!verbs.test(w))
  if(words.length!==1)return null
  const single=parse(words[0])
  return single?.target&&!single.query?single:null
}
export function choose(text,other=[]){
  const top=infer(text)
  if(top||negative.test(text)||text.trim().split(/\s+/).length>6)return top
  // A disagreement or unclear first transcript must not silently launch an app.
  const candidates=other.map(infer).filter(a=>a?.target&&!a.query)
  const targets=new Set(candidates.map(a=>a.target))
  if(targets.size===1&&!targets.has('website'))return {suggest:candidates[0].target}
  return null
}

// The model can resolve a new site name, never supply a path, action or arguments.
export function resolveLaunch(text,proposal){
  if(negative.test(text)||!proposal)return null
  const norm=normalizeSpoken(text)
  if(/\b(?:and|or|then|send|delete|buy|pay|login|post|install|download|why|what|how)\b|അയക്ക|വാങ്ങ|എന്ത്|എങ്ങനെ|എന്താണ്|അല്ലെങ്കിൽ|എന്നിട്ട്|പിന്നെ|[;@:/]/iu.test(norm))return null
  const words=norm.split(' ')
  if(!words.some(w=>verbs.test(w)))return null
  const subject=words.filter(w=>!verbs.test(w)&&!fillers.test(w)&&!['site','website','app','വെബ്സൈറ്റ്','ആപ്പ്'].includes(w)).join(' ')
  if(!subject||subject.split(' ').length>4)return null
  if(proposal.target&&!proposal.query){
    const local=parse(subject)
    if(local?.target===proposal.target)return local
  }
  const host=proposal.website?.toLowerCase?.()
  if(!validHost(host))return null
  const base=host.replace(/^www\./,'').split('.')
  if(base.length!==2&&!(base.length===3&&['co','com','org'].includes(base[1])&&base[2].length===2))return null
  if(base[0].length<3||base[0].replaceAll('-','')!==subject.replace(/[ -]/g,''))return null
  return {target:'website',host}
}
