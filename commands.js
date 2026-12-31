const sites = {
  instagram: ['www.instagram.com', /insta(?:\s?gram)?|ഇൻസ്റ്റ(?:ാഗ്രാം|ഗ്രാം|ാ ഗ്രാം|ാ)?|ഇന്‍സ്റ്റാഗ്രാം|ഇൻസ്റാഗ്രാം/],
  whatsapp: ['web.whatsapp.com', /whats\s?app(?: web)?|വാട്സാപ്പ്|വാട്ട്സ്ആപ്പ്|വാട്സ്ആപ്പ്|വാട്ട്സാപ്പ്/],
  facebook: ['www.facebook.com', /face\s?book|ഫേസ്ബുക്ക്|ഫേസ് ബുക്ക്/],
  telegram: ['web.telegram.org', /telegram|ടെലഗ്രാം|ടെലിഗ്രാം/],
  discord: ['discord.com', /discord|ഡിസ്കോർഡ്/],
  github: ['github.com', /git\s?hub|ഗിറ്റ്ഹബ്|ഗിറ്റ് ഹബ്/],
  drive: ['drive.google.com', /google drive|drive|ഗൂഗിൾ ഡ്രൈവ്|ഡ്രൈവ്/],
  maps: ['maps.google.com', /google maps|maps|ഗൂഗിൾ മാപ്സ്|മാപ്സ്/],
  spotify: ['open.spotify.com', /spotify|സ്പോട്ടിഫൈ/],
  netflix: ['www.netflix.com', /netflix|നെറ്റ്ഫ്ലിക്സ്/],
  amazon: ['www.amazon.in', /amazon|ആമസോൺ/],
  flipkart: ['www.flipkart.com', /flipkart|ഫ്ലിപ്കാർട്ട്/],
  linkedin: ['www.linkedin.com', /linkedin|ലിങ്ക്ഡിൻ/],
  reddit: ['www.reddit.com', /reddit|റെഡിറ്റ്/],
  canva: ['www.canva.com', /canva|കാൻവ/]
}
const aliases = {
  ...Object.fromEntries(Object.entries(sites).map(([name,entry])=>[name,entry[1]])),
  gmail: /g\s?mail|ജി\s?മെയി?ൽ|ജിമെയിൽ|ജിമെയില്/,
  youtube: /you\s?tube|യൂ\s?ട്യൂബ്|യൂടൂബ്/,
  chatgpt: /chat\s?gpt|ചാറ്റ്\s?ജി\s?പി\s?ടി/,
  gemini: /gemini|ജെമിനി|ജെമിനൈ/,
  google: /google|ഗൂഗിൾ|ഗൂഗിള്/,
  calculator: /calculator|കാൽക്കുലേറ്റർ|കാൽക്കുലേറ്റര്|കാൽക്കുലേറ്റ|കാൽകുലേറ്റർ|കണക്കുകൂട്ടി/,
  notepad: /note\s?pad|നോട്ട്\s?പാഡ്/,
  downloads: /downloads?|ഡൗൺലോഡ്/,
  chrome: /chrome|ക്രോം/
}
export const names = Object.keys(aliases)
export function parse(input) {
  const raw = input.normalize('NFC').trim().replace(/[.!?।]+$/u,'').trim()
  const s = raw.toLowerCase().replace(/(?:google|ഗൂഗിൾ) (drive|maps|ഡ്രൈവ്|മാപ്സ്)/gu,'$1').replace(/ഇൻസ്റ്റ(?:ാഗ്രാമ|ഗ്രാമ)(?:ിൽ|ിലേക്ക്|ിലോട്ട്)/gu,'instagram ').replace(/\s+/g,' ')
  if (/^(stop|cancel|മതി|നിർത്തൂ?|നിർത്തുക|nirthu|വേണ്ട)$/.test(s)) return {stop:true}
  if (/വേണ്ട|അരുത്|തുറക്കണ്ട|വരുത്|രുത്|ണ്ടാ|ല്ലേ|വേണ്ടാ|venda|anda\b|aruth|don't|don’t|do not|\b(no|never|not|cancel|stop|avoid|close|delete)\b/.test(s)) return null
  const click=raw.match(/^(?:please\s+)?(?:click(?: on)?|press|ക്ലിക്ക് ചെയ്യൂ|അമർത്തൂ)\s+(.+?)$/iu)
    ||raw.match(/^(?:എടാ |മിന്നലേ |ഒന്ന് )?(.+?)\s+(?:ബട്ടൺ |button |ഒന്ന് )?(?:ക്ലിക്ക് ചെയ്യൂ|ക്ലിക്ക് ചെയ്യ്|ക്ലിക്ക് ചെയ്യു|ഞെക്ക്|ഞെക്കൂ|അമർത്ത്|അമർത്തൂ|click cheyyu|click cheyy)$/iu)
  if(click&&/^[\p{L}\p{M}\p{N} .+_-]{1,24}$/u.test(click[1]))return {click:click[1]}
  const search = raw.match(/^(youtube|യൂട്യൂബ്|google|ഗൂഗിൾ)?\s*(?:search(?: for)?|സെർച്ച്|തിരയൂ)\s+(.+)$/i)
    || raw.match(/^(youtube|യൂട്യൂബിൽ|യൂട്യൂബ്|google|ഗൂഗിളിൽ|ഗൂഗിൾ)(?:ൽ|il)?\s+(.+?)\s+(?:search cheyyu|തിരയൂ|സെർച്ച് ചെയ്യൂ|സെർച്ച് ചെയ്യ്)$/i)
  if (search) return {target: /youtube|യൂട്യൂബ/i.test(search[1])?'youtube':'google',query:search[2]}
  // Match navigation only when the whole utterance is a single destination request.
  const nav=s.replace(/^(?:എടാ |മിന്നലേ |hey |minnal )+/u,'')
    .replace(/^(?:നീ |ഒന്ന് |എന്റെ |എനിക്ക് |please |nee |onnu |go to |open )+/u,'')
    .replace(/(?:യൂ\s?ട്യൂബ|യൂടൂബ|യുട്യൂബ|യൂ ടൂബ)(?:ിൽ|ില്|ിലേക്ക്|ിലോട്ട്|ിൽക്ക്|ിലേക്കു|്)/gu,'youtube ')
    .replace(/\b(youtube|gmail|google)(?:il|ilekku|ilottu)\b/g,'$1')
    .replace(/ജിമെയില(?:ിൽ|ിലേക്ക്|ിലോട്ട്)/gu,'gmail')
    .replace(/ഗൂഗിള(?:ിൽ|ിലേക്ക്|ിലോട്ട്)/gu,'google')
    .replace(/\s+/g,' ').trim()
  const go=nav.match(/^(youtube|you tube|gmail|google|chrome|chatgpt|gemini|instagram|whatsapp|facebook)(?: (?:ൽ |il )?(?:ഒന്ന് |onnu )?(?:കയറ്|കയറി|കേറ്|കേറൂ|കയറൂ|കയറുക|കയറിയേ|കേറിയേ|കയറാമോ|കയറണം|കയറിക്കോ|കയറിയിട്ട്|പോ|പോകൂ|പോവൂ|പോകണം|പോകാമോ|പോയേ|പോയി|തുറക്ക്|തുറക്കൂ|തുറക്കാമോ|തുറന്നേ|എടുത്തേ|എടുക്ക്|ഓപ്പൺ ചെയ്യ്|ഓപ്പൺ ചെയ്യൂ|keru|kayeru|kayar|keri|poku|po|poyi|open cheyyu))?$/u)
  if(go)return {target:go[1].replace(' ','')}
  if(/^(youtube|gmail|google) (കയറിയത്|കയറിയതു|കേറിയത്|കയറിയതാ|കേറിയതാ|കയറിയത്‌|കയറിയതോ|കേറിയതോ|കയറിയതാണോ)$/u.test(nav))
    return {suggest:nav.split(' ')[0]}
  const hits = names.filter(k=>aliases[k].test(s))
  if(hits.length!==1) return null
  const target = hits[0]
  const rest = s.replace(/^(എടാ|eda|ഹേയ്|hey)?[ ,]*(minnal|മിന്നൽ|മിന്നലേ)[ ,]+/,'').replace(aliases[target],' ').trim()
  if(!rest) return {target}
  const filler = /^(please|can|could|you|my|the|for|me|ഒന്ന്|ഒന്നു|മോനേ|എടാ|ഒന്നങ്ങ്|നീ|എനിക്ക്|എനിക്കൊന്ന്|വേഗം|ഇപ്പൊ|ഇപ്പോൾ|വേഗത്തിൽ|എന്നാ|എന്റെ|ആ|ഒന്ന്‌|onnu|enikku|enikk|thaa|tharu|tharamo|ente|eda|ചെയ്യുന്നു|ചെയ്യണം|ചെയ്യൂ|ചെയ്യു|ചെയ്യാമോ|ചെയ്യ്|cheyyu|cheyy|ചെയ്തേ|ചെയ്യണം|ചെയ്തു|തരൂ|തരുമോ|താ|തരാമോ|തന്നേ|തന്ന്|തരണം|തരിക|ഒന്ന്)$/u
  const verb = /^(open|launch|start|show|ഓപ്പൺ|ഓപ്പൻ|തുറക്ക്|ഒന്നെടുത്തേ|ഒന്നുതുറക്ക്|തുറന്നുതരാമോ|തുറന്നുതാ|തുറന്നുതരൂ|തുറക്കുവോ|തുറന്നിട്|തുറന്നിടാം|തുറന്നിടൂ|തുറന്നിടണം|തുറന്നിടാമോ|തുറന്നിട്ടേ|തുറന്നുതരാമോ|തുറക്കാം|തുറന്നേടാം|തുറന്നിടാൻ|തുറന്നിടുക|തുറന്നിടുമോ|തുറന്നുതരുമോ|തുറക്കൂ|തുറക്കുക|തുറക്കാമോ|തുറന്നേ|തുറന്നു|തുറന്ന്|തുറക്കണം|എടുക്ക്|എടുക്കൂ|എടുത്തേ|എടുക്കാമോ|thurannu|thurann|eduthu|eduth|thurakku|thurakk|thurakko|thurakkamo|edukk|edukku|eduthe)$/u
  const words = rest.replace(/(?:തുറന്നു|തുറന്ന്) (ഇടാം|ഇടൂ|ഇടാമോ)/gu,'തുറന്നിട്').split(/[\s,]+/).filter(Boolean)
  return words.some(w=>verb.test(w)) && words.every(w=>verb.test(w)||filler.test(w)) ? {target} : null
}
export function validate(a) {
  if(a?.target==='website')return validHost(a.host)&&a.query===undefined
  return !!a && names.includes(a.target) && (a.query===undefined ||
    (['google','youtube'].includes(a.target) && typeof a.query==='string' && a.query.length>0 && a.query.length<=500))
}
export function url(a) {
  if(!validate(a)) throw Error('Unsupported command')
  if(a.target==='website')return 'https://'+a.host+'/'
  if(a.query) return (a.target==='youtube'?'https://www.youtube.com/results?search_query=':'https://www.google.com/search?q=')+encodeURIComponent(a.query)
  if(Object.hasOwn(sites,a.target))return 'https://'+sites[a.target][0]+'/'
  return {gmail:'https://mail.google.com/',google:'https://www.google.com/',youtube:'https://www.youtube.com/',chatgpt:'https://chatgpt.com/',gemini:'https://gemini.google.com/'}[a.target]
}

export function validHost(host){
  return typeof host==='string'&&host.length<=253&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(host)
    && !/\.(?:local|localhost|internal|home|lan|test|invalid|example|onion)$/i.test(host)
    && !host.includes('xn--')
}
export function directDomain(text){
  const match=text.toLowerCase().trim().match(/^(?:(?:please )?(?:open|visit|go to|launch|ഓപ്പൺ) )?(?:https:\/\/)?([a-z0-9.-]+)\/?(?: (?:open|തുറക്കൂ|തുറക്ക്|ഓപ്പൺ|ഓപ്പൺ ചെയ്യൂ))?[!?]?$/u)
  return validHost(match?.[1])?{target:'website',host:match[1]}:null
}
