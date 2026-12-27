(() => {
  const definitions=Object.freeze({
    zh:Object.freeze({name:'Mandarim',engine:'browser',locale:'zh-CN'}),
    pt:Object.freeze({name:'Português',engine:'browser',locale:'pt-BR'}),
    en:Object.freeze({name:'Inglês',engine:'browser',locale:'en-US'}),
    es:Object.freeze({name:'Espanhol',engine:'browser',locale:'es-ES'}),
    th:Object.freeze({name:'Tailandês',engine:'browser',locale:'th-TH'}),
    ru:Object.freeze({name:'Russo',engine:'browser',locale:'ru-RU'}),
    ja:Object.freeze({name:'Japonês',engine:'browser',locale:'ja-JP'}),
    fr:Object.freeze({name:'Francês',engine:'browser',locale:'fr-FR'}),
    ko:Object.freeze({name:'Coreano',engine:'browser',locale:'ko-KR'}),
    hi:Object.freeze({name:'Hindi',engine:'browser',locale:'hi-IN'}),
    ar:Object.freeze({name:'Árabe',engine:'browser',locale:'ar-SA'}),
    bn:Object.freeze({name:'Bengali',engine:'browser',locale:'bn-BD'}),
    de:Object.freeze({name:'Alemão',engine:'browser',locale:'de-DE'}),
    it:Object.freeze({name:'Italiano',engine:'browser',locale:'it-IT'}),
    id:Object.freeze({name:'Indonésio',engine:'browser',locale:'id-ID'}),
    vi:Object.freeze({name:'Vietnamita',engine:'browser',locale:'vi-VN'}),
    tr:Object.freeze({name:'Turco',engine:'browser',locale:'tr-TR'}),
    ur:Object.freeze({name:'Urdu',engine:'browser',locale:'ur-PK'}),
    yue:Object.freeze({name:'Cantonês',engine:'browser',locale:'zh-HK'})
  });
  const capabilities={browser:Object.keys(definitions).filter(language=>language!=='yue'),device:['zh','pt','en','es'],paraformer:[],local:['zh','pt','en','es']};
  const storageKey='aulaRecognitionSimpleV2';
  let choices={};try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object')for(const [language,engine]of Object.entries(saved))if(definitions[language]&&capabilities[engine]?.includes(language))choices[language]=engine;}catch{}
  // Remove only the retired model cache, leaving transcripts and other models intact.
  window.caches?.delete('aula-paraformer-1.12.33').catch(()=>{});
  function recognition(language){const definition=definitions[language];if(!definition)throw Error('Idioma de reconhecimento não suportado.');return {...definition,language,engine:choices[language]||definition.engine};}
  function setRecognition(language,engine){if(!definitions[language]||!capabilities[engine]?.includes(language))throw Error('Esse motor não reconhece o idioma desta aula.');choices[language]=engine;try{localStorage.setItem(storageKey,JSON.stringify(choices));}catch{}return recognition(language);}
  // Translation is independently routed by language pair; ASR never translates.
  function translation(source,target){if(!definitions[source]||!definitions[target])throw Error('Par de tradução não suportado.');return {source,target,provider:source===target?'identity':'browser',pivot:'en'};}
  window.languageRouting={labels:Object.freeze({"pt":"Português","en":"English","es":"Español","zh":"中文 — Mandarim","th":"ไทย — Tailandês","ru":"Русский — Russo","ja":"日本語 — Japonês","fr":"Français — Francês","ko":"한국어 — Coreano","yue": "粵語 — Cantonês", "hi": "हिन्दी — Hindi", "ar": "العربية — Árabe", "bn": "বাংলা — Bengali", "de": "Deutsch — Alemão", "it": "Italiano — Italiano", "id": "Bahasa Indonesia — Indonésio", "vi": "Tiếng Việt — Vietnamita", "tr": "Türkçe — Turco", "ur": "اردو — Urdu"}),providerLanguage:code=>code==='yue'?'zh':code,recognition,setRecognition,translation,supports:(engine,language)=>!!capabilities[engine]?.includes(language)};
})();
