(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const labels=[];
  function text(pt,zh){return document.documentElement.lang.startsWith('zh')?zh:pt;}
  function localize(el,pt,zh){
    el.dataset.userContent='true';
    const refresh=()=>{el.textContent=text(pt,zh);};
    refresh();labels.push(refresh);
    return el;
  }
  function button(id,pt,zh){
    const b=document.createElement('button');b.type='button';b.id=id;
    return localize(b,pt,zh);
  }
  function links(){
    const el=document.createElement('div');el.className='ag-policy-links';
    for(const [href,pt,zh] of [['/privacidade.html','Política de Privacidade','隐私政策'],['/termos.html','Termos de Uso','使用条款']]){
      const a=localize(document.createElement('a'),pt,zh);
      a.href=href;a.target='_blank';a.rel='noopener noreferrer';el.append(a);
    }
    return el;
  }
  get('dueto').append(links());
  document.querySelector('.translation-privacy')?.append(links());
  new MutationObserver(()=>labels.forEach(fn=>fn())).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  function init(){
    const notices=document.querySelectorAll('.class-privacy');
    if(!notices.length)return;
    notices.forEach(n=>n.append(links()));
    const forgotten=button('forgotAccount','Esqueci minha senha','忘记密码');
    get('signupInvite').before(forgotten);
    const manage=button('manageAccount','Senha e recuperação','密码与账户恢复');
    get('createForm').querySelector('.history-notice').before(manage);
    const dialog=document.createElement('dialog');
    dialog.id='accountDialog';dialog.dataset.userContent='true';
    dialog.setAttribute('aria-labelledby','accountHeading');
    document.body.append(dialog);
    let pending=false;
    const close=button('closeAccount','Fechar','关闭');
    close.onclick=()=>{if(!pending)dialog.close();};
    dialog.oncancel=e=>{if(pending)e.preventDefault();};
    dialog.onclose=()=>dialog.replaceChildren();
    function node(tag,content,cls){
      const e=document.createElement(tag);if(cls)e.className=cls;
      if(content)e.textContent=content;
      return e;
    }
    function page(title){
      const heading=node('h2',title);heading.id='accountHeading';heading.tabIndex=-1;
      const head=node('div','','ag-account-head');
      head.append(node('span','Aula Global'),close);
      dialog.replaceChildren(head,heading);
      if(!dialog.open)dialog.showModal();
      heading.focus();
    }
    function field(form,id,label,type,autocomplete){
      const l=node('label',label),f=node('input');
      f.name=id;f.id='account-'+id;f.type=type;f.required=true;f.spellcheck=false;
      f.autocomplete=autocomplete;f.maxLength=200;f.autocapitalize='none';
      if(type==='password')f.minLength=8;
      l.append(f);form.append(l);return f;
    }
    function showCode(result){
      page(text('Guarde seu código','请保存恢复码'));
      const expires=new Date(result.expiresAt).toLocaleDateString(document.documentElement.lang);
      dialog.append(node('p',text('Este código aparece apenas uma vez. Guarde-o em um gerenciador de senhas. Não compartilhe com ninguém.','恢复码仅显示一次，请将其保存在密码管理器中，切勿分享给他人。')));
      const output=node('code',result.code);output.tabIndex=0;dialog.append(output);
      dialog.append(node('p',text('Uso único, válido até '+expires+'. O código anterior já foi cancelado.','仅限使用一次，有效期至 '+expires+'。旧恢复码已失效。')));
      const copy=node('button',text('Copiar código','复制恢复码'),'primary');
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(output.textContent);copy.textContent=text('Código copiado','已复制');}
        catch{const range=document.createRange();range.selectNodeContents(output);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);copy.textContent=text('Copie o texto selecionado','请复制已选内容');}
      };
      dialog.append(copy);
    }
    function show(mode){
      const reset=mode==='reset',issue=mode==='code';
      page(reset?text('Redefinir senha','重设密码'):text('Senha e recuperação','密码与账户恢复'));
      const form=node('form');
      if(!reset){
        const actions=node('div','','ag-account-tabs');
        const backup=node('button',text('Código de recuperação','恢复码')),change=node('button',text('Alterar senha','修改密码'));
        for(const [control,key] of [[backup,'code'],[change,'change']]){
          control.type='button';control.setAttribute('aria-pressed',String(mode===key));
          control.onclick=()=>{if(!pending)show(key);};actions.append(control);
        }
        dialog.append(actions);
      }
      const intro=issue?text('Gere um código de uso único para voltar à conta se esquecer a senha. Um novo código substitui o anterior.','生成一次性恢复码，以便忘记密码时找回账户。新恢复码将替换旧码。'):
        reset?text('Use o código que você salvou em Senha e recuperação. O código de convite serve apenas para criar uma conta.','请输入在“密码与账户恢复”中保存的恢复码。邀请码只能用于注册。'):
        text('A alteração encerra as sessões da conta e cancela o código de recuperação. Entre de novo e gere um novo código.','修改密码后，账户将从所有设备退出，旧恢复码也会失效。请重新登录并生成新的恢复码。');
      dialog.append(node('p',intro));
      if(reset){
        field(form,'email',text('E-mail','邮箱'),'email','username').value=get('email').value;
        field(form,'code',text('Código de recuperação','恢复码'),'text','off');
      }else field(form,'currentPassword',text('Senha atual','当前密码'),'password','current-password');
      if(!issue){
        field(form,'newPassword',text('Nova senha · 8 a 200 caracteres','新密码 · 8 至 200 个字符'),'password','new-password');
        field(form,'confirm',text('Repita a nova senha','确认新密码'),'password','new-password');
      }
      const result=node('p','','ag-account-error');result.setAttribute('role','alert');
      const submit=node('button',issue?text('Gerar código de recuperação','生成恢复码'):text('Salvar nova senha','保存新密码'),'primary');
      submit.type='submit';
      form.append(result,submit);dialog.append(form);
      if(reset){
        const tip=node('details');
        tip.append(node('summary',text('Não tenho o código','没有恢复码？')),node('p',text('Em um aparelho onde ainda tenha acesso, confira as senhas salvas no navegador. Com a senha atual, abra Senha e recuperação na tela de criar aula. O arquivo de acesso de uma aula não redefine sua senha.','请在曾使用的设备中查看浏览器已保存的密码。使用当前密码登录后，在创建课堂页打开“密码与账户恢复”。课堂访问文件不能用于重设密码。')));
        dialog.append(tip);
      }
      form.onsubmit=async e=>{
        e.preventDefault();if(pending)return;
        const data=Object.fromEntries(new FormData(form));
        if(!issue&&data.confirm!==data.newPassword){result.textContent=text('As senhas não coincidem.','两次输入的密码不一致。');return;}
        delete data.confirm;
        const normal=submit.textContent;
        pending=close.disabled=submit.disabled=true;
        result.textContent='';submit.textContent=text('Aguarde…','请稍候…');
        try{
          const value=await api('account/'+mode,data,true);
          form.reset();
          if(issue){showCode(value);return;}
          if(!reset){location.replace('/');return;}
          dialog.close();get('email').value=data.email;get('password').value='';
          const notice=get('accessError');
          notice.textContent=text('Senha alterada. Entre com a nova senha.','密码已重设，请使用新密码登录。');
          notice.classList.add('password-updated');
          const clear=()=>{notice.classList.remove('password-updated');notice.textContent='';};
          get('password').addEventListener('input',clear,{once:true});
          get('accessDialog').addEventListener('close',clear,{once:true});
          get('password').focus();
        }catch(err){
          result.textContent=err.status===429?text('Muitas tentativas. Aguarde cinco minutos.','尝试次数过多，请等待五分钟。'):
            err.status===403?(reset?text('Confira o e-mail e o código. Ele pode ter expirado ou já ter sido usado.','请检查邮箱和恢复码。恢复码可能已过期或已使用。'):text('Confira a senha atual.','请检查当前密码。')):
            err.status===401||err.status===409?text('Sua sessão expirou. Entre novamente.','登录已过期，请重新登录。'):
            text('Não foi possível concluir. Confira sua conexão e tente novamente.','操作未完成，请检查网络连接后重试。');
        }finally{pending=close.disabled=submit.disabled=false;submit.textContent=normal;}
      };
    }
    forgotten.onclick=()=>show('reset');manage.onclick=()=>show('code');
  }
  const observer=new MutationObserver(()=>{
    if(!get('authForm').querySelector('.class-privacy'))return;
    observer.disconnect();init();
  });
  if(get('authForm').querySelector('.class-privacy'))init();
  else observer.observe(get('authForm'),{childList:true});
})();
