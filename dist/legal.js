(() => {
  let lang;
  try {lang=localStorage.getItem('aulaInterfaceLanguage');}catch{}
  const control=document.getElementById('translate');
  function change(zh){
    document.documentElement.lang=zh?'zh-CN':'pt-BR';
    document.title=document.querySelector('h1 span[lang="'+document.documentElement.lang+'"]').textContent+' · Aula Global';
    control.setAttribute('aria-label',zh?'切换到葡萄牙语':'Mudar para chinês');
    document.querySelector('footer a:last-child').search='lang='+(zh?'zh':'pt');
  }
  const preferred=new URLSearchParams(location.search).get('lang')||lang||'zh';
  change(preferred==='zh');
  control.onclick=()=>change(document.documentElement.lang!=='zh-CN');
})();
