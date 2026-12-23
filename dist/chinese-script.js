(() => {
 let choice='auto',viewer='zh',runtime,pending;
 const nodes=new Map();
 try{choice=localStorage.getItem('aulaChineseScript')||'auto';}catch{}
 if(!['auto','simplified','traditional'].includes(choice))choice='auto';
 const label=document.createElement('label');label.id='chineseScriptControl';label.hidden=true;
 const title=document.createElement('span');title.textContent='Caracteres chineses';
 const select=document.createElement('select');select.id='chineseScriptChoice';select.setAttribute('aria-label','Caracteres chineses');
 for(const [value,text]of [['auto','Automático'],['simplified','Simplificado · 简体'],['traditional','Tradicional · 繁體']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}select.value=choice;label.append(title,select);
 (document.querySelector('.caption-heading')||document.querySelector('.toolbar')).append(label);
 const isChinese=language=>['zh','yue'].includes(language);
 const script=language=>choice==='auto'?(viewer==='yue'||(viewer!=='zh'&&language==='yue')?'traditional':'simplified'):choice;
 function format(text,language){if(!text||!isChinese(language)||!runtime)return text||'';return runtime.convert(text,script(language));}
 function refresh(){for(const [node,data]of nodes){if(!node.isConnected){nodes.delete(node);continue;}node.textContent=format(data.text,data.language);}}
 function ready(){return pending||=(import('/chinese-runtime.js').then(module=>{runtime=module;refresh();return true;}).catch(()=>{pending=null;label.title='Conversão indisponível. O texto original foi preservado.';return false;}));}
 function bind(node,text,language){const raw=text||'';nodes.set(node,{text:raw,language});node.textContent=format(raw,language);if(raw&&isChinese(language)){label.hidden=false;ready();}}
 select.onchange=()=>{choice=select.value;try{localStorage.setItem('aulaChineseScript',choice);}catch{}ready().then(refresh);};
 window.chineseScript={format,bind,ready,configure(language,languages=[]){viewer=language||'zh';label.hidden=![language,...languages].some(isChinese);if(!label.hidden)ready();refresh();},get:()=>choice};
})();
