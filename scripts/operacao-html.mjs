import {mkdir, lstat, realpath, writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join, relative, isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const esc = value => String(value ?? '—').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);

const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'USD',maximumFractionDigits:6});
const number = n => n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const identified = n => Number.isFinite(n) && n >= 0;
const sum = (rows,key) => rows.reduce((count,row) => count+(identified(row[key])?row[key]:0),0);
const field = (v,formatter=number) => identified(v)?esc(formatter(v)):'—';

// Only read optional, dated console observations. Never infer the account
// balance from classroom usage, which can be incomplete or cover one project.
export function readLimits(env) {
  const date=env.AULA_OPERACAO_DATA;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0,10)!==date || Date.parse(date)>Date.now()) return null;
  const amount = value => /^\d{1,10}(?:\.\d{1,6})?$/.test(value) ? Number(value) : null;
  const streams = amount(env.AULA_OPERACAO_CANAIS);
  const result = {date:date.split('-').reverse().join('/'),balance:amount(env.AULA_OPERACAO_SALDO_USD),
    spending:amount(env.AULA_OPERACAO_LIMITE_USD),streams:Number.isInteger(streams)?streams:null};
  return [result.balance,result.spending,result.streams].some(identified)?result:null;
}

// Private snapshot only, never an endpoint or public static asset. The
// Windows profile ACL is inherited. Unix permissions are operator-only.
export async function saveDashboard(html,home=homedir()) {
  const root = await realpath(fileURLToPath(new URL('../',import.meta.url)));
  const profile = await realpath(home);
  const privateDir = join(profile,'.aula-global-operacao');
  const rel = relative(root,privateDir);
  if (!isAbsolute(rel) && !/^\.\.(?:[\\/]|$)/.test(rel)) throw Error('Pasta pública ou do projeto.');
  await mkdir(privateDir,{recursive:true,mode:0o700});
  const stat=await lstat(privateDir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || await realpath(privateDir)!==privateDir ||
      (process.platform!=='win32' && (stat.uid!==process.getuid() || (stat.mode & 0o077)))) throw Error('Pasta não privada.');
  const path=join(privateDir,'operacao-'+randomUUID()+'.html');
  await writeFile(path,html,{flag:'wx',mode:0o600,encoding:'utf8'});
  return path;
}

function table(rows,columns) {
  if (!rows.length) return '<p class="empty">Sem registros nesta janela.</p>';
  const cells = rows.map(row => '<tr>'+columns.map(([key,,type])=>{
    const value=row[key];
    const badge={'Ativa':'good','Encerrada':'dim','Sem docente':'warn'};
    let text=esc(value);
    if(type==='status')text=`<span class="tag ${badge[value]||'dim'}">${text}</span>`;
    if(type==='cost')text=field(value,money);
    if(type==='num')text=field(value);
    if(type==='id')text=`<code>${text}</code>`;
    return `<td>${text}</td>`;
  }).join('')+'</tr>').join('');
  return `<div class="scroll" tabindex="0"><table><thead><tr>${columns.map(([key,title])=>'<th scope="col">'+esc(title||key)+'</th>').join('')}</tr></thead><tbody>${cells}</tbody></table></div>`;
}

const common=[['Entradas',null,'num'],['Online','Alunos online','num'],['Min áudio','Min de áudio','num'],['USD','Custo em USD','cost']];
const teacher=[['Docente','Professor','id'],['Salas','Aulas','num'],['Ativas',null,'num'],...common];
const room=[['Sala',null,'id'],['Docente','Professor','id'],['Início'],['Estado',null,'status'],...common];
const alert=[['Área'],['Alerta','Ocorrência'],['Eventos',null,'num']];
const metric = (label,value,note) => `<article><small>${label}</small><strong>${value}</strong><p>${note}</p></article>`;
const panel = (id,label,rows,columns) => `<section id="${id}"><h2>${label} <span>${number(rows.length)}</span></h2>${table(rows,columns)}</section>`;

const metricColumns = {
  quality:['Sala','Pessoa','Papel','Amostras','RTT ms','RTT p95 ms','Jitter ms','Perda ↓ %','Perda ↑ %','↓ kb/s','↑ kb/s',
    'Recepção fps','Câmera fps','Tela fps','CPU limitada %','Banda limitada %','TURN %','Saída disponível kb/s','Perda áudio %','Perda vídeo %','SFU %'],
  regions:['Sala','Pessoa','Papel','Saída','Hong Kong','Japão','Singapura','Brasil','EUA','Menor média'],
  pipeline:['Sala','Pessoa','Papel','Etapa','Eventos','Média ms','P95 ms'],
  events:['Sala','Pessoa','Papel','Tipo','Detalhe','Eventos'],
  costs:['Docente','Sala','Min de canal','TURN GB','SFU GB','Voz USD','Rede USD']
};
function operationalPanels(metrics){
  if(!metrics)return '';
  const {streams:s,monthUsage:m,cloudflare:cf}=metrics;
  const block=(key,title)=>panel(key,title,metrics[key]||[],metricColumns[key].map(label=>[label,null,label.endsWith('USD')?'cost':'']));
  const percent=n=>identified(n)?field(n)+'%':'—';
  const tag=n=>identified(n)?`<strong class="tag ${n>=80?'warn':'good'}">${n>=100?'Limite atingido':n>=80?'Atenção à capacidade':'Dentro do limite'}</strong>`:'';
  return `<div class="pair" id="capacidade">
  <section><h2>Canais de reconhecimento · estimativa</h2><div class="service">
    <dl><div><dt>Pico no período</dt><dd>${field(s.peak)}</dd></div><div><dt>Vídeos nesse pico</dt><dd>${s.peak?field(s.videos):'—'}</dd></div>
    <div><dt>Cota utilizada</dt><dd>${percent(s.percent)}</dd></div></dl>
    <p>${tag(s.percent)} Microfones e vídeos somados. Limite informado de ${field(s.limit)} canais. Encerramentos aproximados em ${field(s.unclosed)} sessões.</p>
    <p>${s.truncated?'Janela parcial de 50.000 eventos. ':''}Sem confirmação de encerramento, conto até a última atividade mais 45 segundos ou o fim da sala.</p>
  </div></section>
  <section><h2>Transferência estimada · ${esc(m.period)} UTC</h2><div class="service">
    <dl><div><dt>TURN · GB</dt><dd>${esc(m.turn)}</dd></div><div><dt>SFU · GB</dt><dd>${esc(m.sfu)}</dd></div>
    <div><dt>Franquia usada</dt><dd>${percent(m.percent)}</dd></div></dl>
    <p>${tag(m.percent)} ${esc(m.gb)} GB de ${field(m.allowance)} GB compartilhados. Excedente estimado em USD ${field(m.excessUSD,money)}.</p>
    <p>Bytes recebidos nos navegadores desde o início do mês UTC, com até 30 dias de retenção. Pode haver lacunas. A cobrança oficial é a do provedor.</p>
  </div></section></div>
  ${cf?`<section><h2>Cloudflare Analytics · ${esc(cf.period)} UTC</h2><div class="service">
  <strong class="tag ${cf.status==='consultado'?'good':'warn'}">Provedor · ${esc(cf.status)}</strong>
  <dl><div><dt>TURN · GB</dt><dd>${esc(cf.turn)}</dd></div><div><dt>SFU · GB</dt><dd>${esc(cf.sfu)}</dd></div>
  <div><dt>Total bruto · GB</dt><dd>${esc(cf.gb)}</dd></div></dl>
  <p>${tag(cf.percent)} Volume bruto em relação à franquia compartilhada de ${field(m.allowance)} GB · ${percent(cf.percent)}.</p>
  <p>Saída agregada da chave TURN e do aplicativo SFU configurados. Os dados do provedor podem ser amostrados e incluir tráfego isento. Não some à estimativa dos navegadores. A fatura da conta confirma o valor cobrado.</p>
  </div></section>`:''}
  ${block('quality','Qualidade média da conexão')}
  ${block('regions','País de saída e sondas HTTPS por região (ms)')}
  <p>Os tempos das sondas ajudam a comparar caminhos de rede. A chamada mede a própria latência. O país de saída pode ser o da VPN.</p>
  ${block('pipeline','Etapas das legendas')}
  ${block('events','Sinais de qualidade e falhas')}
  ${block('costs','Estimativa bruta por professor e aula')}
  <section><h2>Como ler as medições</h2><div class="service">
  <p>As linhas gerais já incluem as individuais. RTT mede ida e volta. O P95 é o valor abaixo do qual ficam 95% das medições. CPU, banda e TURN indicam a parcela de amostras nessa condição. As etapas podem se sobrepor.</p>
  <p>O custo bruto considera o tempo de canal aberto e a rede antes da franquia. Tarifas opcionais em AULA_OPERACAO_HORA_USD e AULA_OPERACAO_GB_USD. Um traço indica falta de dados ou tarifa. As estimativas não são somadas aos valores do provedor.</p>
  </div></section>`;
}

export function renderDashboard({period,health,billing,staff,classes,faults,metrics},{limits=null,demo=false}={}) {
  const active=sum(staff,'Ativas');
  const completed=classes.filter(c=>c.Estado==='Encerrada').length;
  const total=sum(faults,'Eventos');
  const loading = !['consultado','parcial'].includes(billing);
  const cost = loading || !staff.some(t=>identified(t.USD)) ? '—' : field(sum(staff,'USD'),money);
  const minutes = loading || !staff.some(t=>identified(t['Min áudio'])) ? '—' : field(sum(staff,'Min áudio'));
  const groups = ['Conexão','Microfone','Câmera','Áudio','Legendas','Materiais','Outros'].map(area=>[area,sum(faults.filter(f=>f.Área===area),'Eventos')]);
  const top = Math.max(...groups.map(([,n])=>n),1);
  const dateNote = limits?'Anotação do operador em '+esc(limits.date):'Sem leitura de saldo e limites';
  const healthText = health?esc(health):'Estado dos serviços não consultado.';
  const rateText = billing==='parcial'?'Consumo parcial. Não use para cobrança.':'Consumo '+esc(billing)+'.';
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aula Global | Operação privada</title><style>${css}</style></head><body>
<header><div><b><i aria-hidden="true"></i>Aula<em>Global</em></b><span class="private">${demo?'Demonstração · dados fictícios':'Restrito à operação'}</span></div></header>
<main><div class="intro"><div><h1>Visão da operação</h1><p>${esc(period)}</p></div><nav aria-label="Seções do painel"><a href="#docentes">Professores</a><a href="#aulas">Aulas</a><a href="#alertas">Falhas</a><a href="#servicos">Serviços</a>${metrics?'<a href="#capacidade">Capacidade</a>':''}</nav></div>
<div class="cards">
${metric('Professores',field(staff.length),field(staff.filter(r=>r.Ativas).length)+' com aulas ativas')}
${metric('Aulas em andamento',field(active),field(completed)+' encerradas · '+field(classes.length)+' no período')}
${metric('Alunos online',field(sum(staff,'Online')),field(sum(staff,'Entradas'))+' entradas aceitas')}
${metric('Áudio processado',minutes,'Minutos de voz e vídeo')}
${metric('Custo de tradução',cost,'Sessões vinculadas às aulas')}
</div>
<div class="pair"><section id="servicos"><h2>Infraestrutura</h2>
<div class="service"><strong class="tag good">Banco consultado</strong><p>${healthText}</p><hr>
<strong class="tag ${billing==='consultado'?'good':'warn'}">${rateText}</strong>
<p>${dateNote} · <a href="https://console.soniox.com/" rel="noreferrer noopener" target="_blank">Consultar no provedor ↗</a></p>
<dl><div><dt>Saldo</dt><dd>${field(limits?.balance,money)}</dd></div><div><dt>Limite mensal</dt><dd>${field(limits?.spending,money)}</dd></div><div><dt>Canais simultâneos</dt><dd>${field(limits?.streams)}</dd></div></dl></div></section>
<section><h2>Eventos de falha <span>${number(total)}</span></h2><div class="bars">${groups.map(([name,n])=>`<div><span>${name}</span><progress value="${n}" max="${top}" aria-label="${name}"></progress><b>${number(n)}</b></div>`).join('')}</div></section></div>
${panel('docentes','Professores cadastrados',staff,teacher)}
${panel('aulas','Aulas abertas no período',classes,room)}
${panel('alertas','Detalhes das falhas',faults,alert)}
${operationalPanels(metrics)}
<footer><p>Atualize os dados gerando outro painel. Horários de São Paulo. Códigos abreviados identificam professores e salas. A contagem de entradas pode incluir a mesma pessoa mais de uma vez.</p>
<p>Valores em dólares dos canais de áudio finalizados e identificados. Um traço indica dado ausente. Eventos repetidos podem se referir ao mesmo incidente. Os serviços indicados pela configuração ainda dependem da conexão de cada usuário.</p></footer>
</main></body></html>`;
}

const css = `
*{box-sizing:border-box}html{scroll-padding-top:18px}body{margin:0;background:#f5f6fb;color:#211e40;font:15px/1.5 "Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
main,header>div{width:min(1240px,94vw);margin:auto}header{background:white;border-bottom:1px solid #e7e6f1}
header>div,.intro,nav,.bars div,dl{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header>div{padding:18px 0}header b{display:flex;align-items:center;letter-spacing:-1.4px;font-size:24px}
i{width:35px;height:35px;background:#5b45ef;border-radius:12px;display:grid;place-items:center;margin-right:9px}i:before{content:"";width:14px;height:10px;border:2px solid white;border-radius:4px}
em,a{color:#5542db;font-style:normal}nav a{text-decoration:none;margin:0 6px;font-weight:600}a:hover{text-decoration:underline}
.private,.tag,h2 span{display:inline-block;padding:5px 10px;font-size:13px;letter-spacing:0;background:#efecff;color:#5141c4;border-radius:12px;font-weight:600}
.intro{margin:32px 0 24px}h1,h2,dd,p{margin:0}h1{font-size:clamp(24px,4vw,33px);letter-spacing:-1.2px}p,small,dt{color:#67667f}
.cards,.pair{display:grid;gap:16px;grid-template-columns:repeat(5,1fr)}.pair{grid-template-columns:1.25fr 1fr}
article,section{background:white;border:1px solid #e7e6f1;border-radius:20px;box-shadow:0 4px 20px #2a225d05;min-width:0}
article{padding:20px;overflow-wrap:anywhere}article strong{display:block;margin:6px 0;font-size:clamp(22px,2.1vw,32px);letter-spacing:-1px}
article:first-child{background:linear-gradient(120deg,#513bd6,#7255fa);color:white;border:none}
article:first-child :is(small,p){color:#f1f0ff}small{font-size:14px;font-weight:600}article p,footer{font-size:13px}
section{margin-top:20px;overflow:hidden}h2{font-size:18px;letter-spacing:-.3px;padding:19px 23px}h2 span{margin-left:4px;padding:2px 8px}
.good{background:#e6f7f1;color:#006149}.warn{background:#fff1de;color:#935000}.dim{background:#eef1f7;color:#555b7b}
.service,.bars{padding:0 23px 22px;font-size:14px}.service p{margin:7px 0;white-space:pre-line}hr{border:none;border-top:1px solid #eeeef4;margin:16px 0}
dt{font-size:13px}dd{font-size:17px;font-weight:600}dl{margin:14px 0 0}
.bars div{display:grid;grid-template-columns:90px 1fr 40px;margin-bottom:12px}.bars b{text-align:right}progress{display:block;width:100%;height:11px;border:0;border-radius:10px;overflow:hidden;background:#eeeffa;accent-color:#6852e9}progress::-webkit-progress-bar{background:#eeeffa}progress::-webkit-progress-value{background:#6852e9;border-radius:10px}
.scroll{overflow:auto;max-height:460px}table{width:100%;border-spacing:0;text-align:left;font-size:14px}th,td{padding:12px 22px;white-space:nowrap;border-bottom:1px solid #f2f1f7}
th{position:sticky;top:0;background:#f9f9fd;font-size:13px;color:#67667f}tbody tr:hover{background:#f6f4ff}code{font:600 13px Consolas,monospace}.empty{padding:0 22px 22px}footer{padding:23px 6px 44px}footer p{margin-bottom:8px}
@media(max-width:1050px){.cards{grid-template-columns:repeat(3,1fr)}}@media(max-width:760px){.cards{grid-template-columns:repeat(2,1fr);gap:10px}.pair{display:block}article{padding:14px}.cards article:last-child{grid-column:1/-1}.private{font-size:12px}nav{gap:8px;font-size:13px}nav a{margin:0 4px}.bars div{grid-template-columns:78px 1fr 25px}th,td{padding:11px}.intro{margin-top:18px}.intro p{font-size:14px}header>div{padding:10px 0}}
`;
