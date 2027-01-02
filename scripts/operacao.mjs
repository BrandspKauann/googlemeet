// Operator terminal only. Do not import from dist/, api/ or an HTTP handler.
import {pathToFileURL} from 'node:url';
import {diagnosticAlert} from '../cloud/history.mjs';
import {cloudflareUsage} from './operacao-cloudflare.mjs';
import {readMetrics,readRates} from './operacao-metricas.mjs';
import {messages} from './diagnostic-messages.mjs';
import {renderDashboard, saveDashboard, readLimits} from './operacao-html.mjs';

const DAY = 86_400_000;
const help = 'node scripts/operacao.mjs [--dias=1..30] [--consumo] [--cloudflare] [--estado] [--todos] [--painel]';
const date = new Intl.DateTimeFormat('pt-BR', {timeZone:'America/Sao_Paulo', dateStyle:'short', timeStyle:'short'});
const label = id => /^[a-f0-9]{48}$/.test(id) ? id.slice(0, 10) : '—';
const empty = () => ({sessions:0, audioMs:0, usd:0});

function group(code) {
  if (/^(rtc_|network_|stats_)/.test(code)) return 'Conexão';
  if (/^(camera_|blur_)/.test(code)) return 'Câmera';
  if (/^(mic_|no_audio)/.test(code)) return 'Microfone';
  if (/^(send_|receive_|playback_|audio_)/.test(code)) return 'Áudio';
  if (/^(asr_|vad_|missing_|preview_|displayed_)/.test(code)) return 'Legendas';
  if (/^(screen_|deck_|share_)/.test(code)) return 'Materiais';
  return 'Outros';
}

// Match the same presence timeout used in the classroom. Only operational
// metadata leaves the database. User fields and lesson content are not selected.
const lessons = `
 WITH selected AS (
   SELECT id, owner_id, started_at, ended_at FROM ag_rooms
   WHERE started_at >= $1::timestamptz AND started_at < $2::timestamptz
 ), counts AS (
   SELECT r.id, r.owner_id, r.started_at, r.ended_at,
     count(*) FILTER (WHERE p.role='student')::int AS students,
     count(*) FILTER (WHERE p.role='student' AND p.online AND p.last_seen > now()-interval '45 seconds' AND r.ended_at IS NULL)::int AS present,
     coalesce(bool_or(p.role='teacher' AND p.online AND p.last_seen > now()-interval '45 seconds' AND r.ended_at IS NULL),false) AS active
   FROM selected r LEFT JOIN ag_participants p ON p.room_id=r.id AND p.status='accepted'
   GROUP BY r.id, r.owner_id, r.started_at, r.ended_at
 )
 SELECT u.id AS owner, c.id AS room, c.started_at, c.ended_at, c.students, c.present, c.active
 FROM ag_users u LEFT JOIN counts c ON u.id=c.owner_id
 ORDER BY c.started_at DESC NULLS LAST, u.id`;
const incidents = `
 SELECT e->>'code' AS code, count(*)::int AS total
 FROM ag_diagnostics d CROSS JOIN LATERAL jsonb_array_elements(d.events) e
 WHERE d.received_at >= $1::timestamptz AND d.received_at < $2::timestamptz
 GROUP BY e->>'code' ORDER BY total DESC`;

// One bounded scan for all rooms, not one call per room. Never output provider
// errors, project-wide billing records, client references or credentials.
async function collectUsage(rooms, range, key, request) {
  if (!key) return 'indisponível';
  if (!rooms.size) return 'sem aulas';
  const url = new URL('https://api.soniox.com/v1/usage-logs');
  url.search = new URLSearchParams({start_time:range[0], end_time:range[1], limit:'1000', sort:'end_time_desc'});
  const seen = new Set();
  let partial = false;
  for (let page=0; page<5; page++) {
    const response = await request(url.href, {redirect:'error', headers:{Authorization:'Bearer '+key}, signal:AbortSignal.timeout(5000)});
    if (!response.ok) return page ? 'parcial' : 'indisponível';
    const data = await response.json();
    if (!Array.isArray(data?.usage_logs)) return page ? 'parcial' : 'indisponível';
    for (const row of data.usage_logs) {
      const id = /^aula:([a-f0-9]{48}):[a-f0-9]{48}$/.exec(row?.client_reference_id)?.[1];
      const usage = rooms.get(id);
      if (!usage || seen.has(row.uuid)) continue;
      const cost = Number(row.cost_usd), ms = Number(row.input_audio_duration_ms);
      if (!row.uuid || typeof row.uuid!=='string' || row.cost_usd==null || row.input_audio_duration_ms==null ||
          !Number.isFinite(cost) || cost<0 || !Number.isSafeInteger(ms) || ms<0) { partial=true; continue; }
      seen.add(row.uuid);
      usage.usd+=cost;
      usage.audioMs+=ms;
      usage.sessions++;
    }
    if (!data.next_page_cursor) return partial ? 'parcial' : 'consultado';
    if (typeof data.next_page_cursor!=='string') return 'parcial';
    url.searchParams.set('cursor',data.next_page_cursor);
  }
  return 'parcial';
}

async function publicStatus(request) {
  try {
    const response = await request('https://googlemeet-two.vercel.app/api/config', {redirect:'error',signal:AbortSignal.timeout(5000)});
    if (!response.ok) return 'API de produção indisponível';
    const data = await response.json();
    const flag = v => v === true ? 'sim' : v === false ? 'não' : 'desconhecido';
    return 'API de produção respondeu · configuração informada pela aplicação\n'+
      'Banco '+flag(data.databaseConfigured)+' · voz remota '+flag(data.remoteASR)+' · tradução remota '+flag(data.remoteTranslation)+
      ' · notificações '+flag(data.roomUpdates)+' · TURN gerenciado '+flag(data.managedTurn);
  } catch {return 'API de produção indisponível';}
}

export async function report({query, days=1, now=Date.now(), usage=false, key, status=false, request=fetch, rates, channels, cloudflare}) {
  if (!Number.isInteger(days) || days<1 || days>30) throw Error(help);
  const range = [new Date(now-days*DAY).toISOString(), new Date(now).toISOString()];
  const rows = await query(lessons, range);
  const metrics = await readMetrics(query,range,{rates,channels});
  if(cloudflare)metrics.cloudflare=await cloudflareUsage(cloudflare,now,metrics.monthUsage.allowance,{request});
  const faults = (await query(incidents,range)).filter(row=>diagnosticAlert(row.code))
    .map(row => ({Área:group(row.code), Alerta: messages[row.code]?.[0] || row.code, Eventos:Number(row.total)}));
  const rooms = new Map(rows.filter(r=>r.room).map(r=>[r.room,empty()]));
  let billing = 'não consultado';
  if (usage) {
    try { billing = await collectUsage(rooms,range,key,request); }
    catch { billing = 'indisponível'; }
  }
  const figures = ({sessions,audioMs,usd}) => {
    if (billing!=='consultado' && billing!=='parcial') return {};
    if (!sessions) return {'Min áudio':'—', USD:'—'};
    return {'Min áudio':Number((audioMs/60000).toFixed(2)),USD:Number(usd.toFixed(6))};
  };
  const teachers = new Map(), classes = [];
  for (const row of rows) {
    if (!teachers.has(row.owner)) teachers.set(row.owner,{Docente:label(row.owner),Salas:0,Ativas:0,Entradas:0,Online:0,...empty()});
    if (!row.room) continue;
    const t = teachers.get(row.owner), item = rooms.get(row.room);
    t.Salas++;
    if (row.active) t.Ativas++;
    t.Entradas+=row.students;
    t.Online+=row.present;
    t.audioMs+=item.audioMs;
    t.usd+=item.usd;
    t.sessions+=item.sessions;
    classes.push({Sala:label(row.room),Docente:t.Docente,Início:date.format(new Date(row.started_at)),
      Estado:row.ended_at?'Encerrada':row.active?'Ativa':'Sem docente',Entradas:row.students,Online:row.present,...figures(item)});
  }
  const staff = [...teachers.values()].map(({sessions,usd,audioMs,...info})=>({...info,...figures({sessions,usd,audioMs})}));
  return {
    period:date.format(new Date(range[0]))+' a '+date.format(new Date(range[1]))+' (São Paulo)',
    health:status ? await publicStatus(request) : '', billing, staff, classes, faults, metrics
  };
}

function print({period,health,billing,staff,classes,faults,metrics},all) {
  const sum = key => staff.reduce((n,row)=>n+row[key],0);
  console.log('\nAULA GLOBAL  ·  Operação\n'+period);
  console.log('Banco consultado · '+staff.length+' docentes cadastrados · '+staff.filter(row=>row.Ativas).length+' docentes online');
  console.log(classes.length+' salas abertas no período · '+sum('Ativas')+' ativas · '+sum('Entradas')+' entradas de alunos · '+sum('Online')+' alunos online');
  if (health) console.log(health);
  console.log('Consumo '+billing+' · somente sessões finalizadas e vinculadas às salas do período.');
  if (billing==='parcial') console.log('Atenção! Valores incompletos. Não use para cobrança.');
  console.log('Pico estimado de canais de voz e vídeo',metrics.streams);
  console.log('Tráfego mensal estimado em GB · TURN e SFU compartilhados · UTC',metrics.monthUsage);
  if(metrics.cloudflare){
    console.log('Cloudflare Analytics · saída agregada em GB, mês UTC',metrics.cloudflare);
    console.log('Amostragem do provedor. Não some aos dados do navegador. O volume bruto pode incluir tráfego isento.');
  }
  console.log('Estimativas de diagnóstico sujeitas a lacunas. Voz por minuto de canal aberto e rede antes da franquia. Não use para cobrança.');
  console.log('P95 indica o valor abaixo do qual ficam 95% das medições. As linhas gerais já incluem as individuais.');
  for (const [heading,items] of [['Docentes',staff],['Salas',classes],['Alertas recebidos',faults],
      ['Qualidade por participante',metrics.quality],['Sondas por região em ms',metrics.regions],['Etapas das legendas',metrics.pipeline],
      ['Sinais e alertas',metrics.events],['Estimativas brutas por docente e sala',metrics.costs]]) {
    console.log('\n'+heading+(items.length>25&&!all?' (25 de '+items.length+', use --todos)':''));
    if (items.length) console.table(all?items:items.slice(0,25));
    else console.log('Nenhum registro no período.');
  }
  console.log('\nSaldo e limites do projeto · https://console.soniox.com/');
}

async function main(args) {
  if (args.includes('--ajuda') || args.includes('--help')) return console.log(help);
  if (args.some(a=>!/^--(dias=([1-9]|[12]\d|30)|consumo|cloudflare|estado|todos|painel)$/.test(a))) throw Error();
  const limits = readLimits(process.env);
  if (!process.env.DATABASE_URL) throw Error();
  const {neon} = await import('@neondatabase/serverless');
  const client = neon(process.env.DATABASE_URL);
  const data = await report({
    query:(sql,params)=>client.query(sql,params),
    rates:readRates(process.env), channels:limits?.streams,
    cloudflare:args.includes('--cloudflare')?process.env:null,
    days:Number(args.find(a=>a.startsWith('--dias='))?.slice(7) || 1),
    usage:args.includes('--consumo'), key:process.env.SONIOX_API_KEY, status:args.includes('--estado')
  });
  if (args.includes('--painel')) {
    const file = await saveDashboard(renderDashboard(data,{limits}));
    console.log('Painel privado gerado. Abra o arquivo no navegador deste computador.');
    console.log(pathToFileURL(file).href);
  } else print(data,args.includes('--todos'));
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(()=>{
    console.error('Não foi possível montar o painel. Confira o acesso ao banco, a pasta privada e os parâmetros.\n'+help);
    process.exitCode=1;
  });
}
