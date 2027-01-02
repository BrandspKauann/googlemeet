// Local-only reporting. SQL returns numeric summaries and channel edges, never
// the original event objects, user-supplied names, media or lesson content.
import {diagnosticAlert} from '../cloud/history.mjs';
import {messages} from './diagnostic-messages.mjs';

const GB=1e9;
const valid=n=>Number.isFinite(n)&&n>=0;
const number=v=>v!=null&&valid(Number(v))?Number(v):null;
const fixed=(n,places=2)=>valid(n)?Number(n.toFixed(places)):null;
const id=v=>/^[0-9a-f]{48}$/.test(v)?v.slice(0,10):'—';
const stages={stage_first:'Primeiro resultado',stage_preview:'Prévia',stage_translation:'Tradução',
  stage_final:'Texto final',stage_crypto:'Criptografia',stage_local:'Registro local',stage_save:'Gravação remota',
  stage_retry:'Nova tentativa',stage_repaired:'Tradução recuperada',stage_failed:'Falha na etapa',asr_segment:'Bloco de fala'};
const signals={asr_loop_source:'Repetição no original',asr_loop_translation:'Repetição na tradução',
  asr_retracted:'Prévia cancelada',asr_loop_rate:'Velocidade anormal',asr_loop_number:'Números repetidos',
  asr_loop_temporal:'Frases repetidas em sequência',asr_loop_retry:'Reinício por repetição',asr_quiet:'Silêncio',
  asr_loop_noise:'Repetição com sinal fraco',asr_loop_held:'Repetição didática mantida',asr_loop_phrase:'Palavras ou frases repetidas',
  asr_boundary_timeout:'Limite de espera da tradução',asr_late_translation:'Tradução após fechamento',
  rtc_cpu:'Carga elevada',rtc_degraded:'Conexão degradada',rtc_adapt:'Qualidade ajustada',rtc_ice_retry:'Nova rota solicitada',
  rtc_recovered:'Conexão recuperada',rtc_route_change:'Rota alterada',rtc_video_stall:'Vídeo travado',
  rtc_cpu_recovered:'Carga normalizada',sfu_fallback:'Retorno ao modo direto'};
export function readRates(env={}) {
  const amount=v=>/^\d{1,9}(?:\.\d{1,8})?$/.test(v)?Number(v):null;
  return {hour:amount(env.AULA_OPERACAO_HORA_USD),gb:amount(env.AULA_OPERACAO_GB_USD),
    allowance:amount(env.AULA_OPERACAO_FRANQUIA_GB)??1000};
}

// Browser observations are batched. Use ingest times for report boundaries
// and local event times for spacing on a device. Month is a UTC calendar month.
const value=k=>`CASE WHEN e->>'${k}' ~ '^[0-9]{1,15}$' THEN (e->>'${k}')::double precision END`;
const who=k=>k.startsWith('probe')?"code='rtc_regions'":k==='elapsedMs'?"(code LIKE 'stage_%' OR code='asr_segment')":"code='rtc_quality'";
const avg=k=>`avg(${value(k)}) FILTER (WHERE in_period AND ${who(k)}) AS "${k}"`;
const p95=k=>`percentile_cont(0.95) WITHIN GROUP (ORDER BY ${value(k)}) FILTER (WHERE in_period AND ${who(k)}) AS "p95_${k}"`;
const observations=`
 WITH samples AS (
   SELECT r.owner_id AS owner, d.room_id AS room, d.member_id AS member, p.role,
          d.received_at >= $1::timestamptz AS in_period, d.received_at >= $3::timestamptz AS in_month,
          e->>'code' AS code, e
   FROM ag_diagnostics d JOIN ag_rooms r ON r.id=d.room_id
   JOIN ag_participants p ON p.id=d.member_id AND p.room_id=d.room_id
   CROSS JOIN LATERAL jsonb_array_elements(d.events) e
   WHERE d.received_at >= least($1::timestamptz,$3::timestamptz) AND d.received_at < $2::timestamptz
     AND (d.received_at >= $1::timestamptz OR e->>'code' IN ('sfu_usage','rtc_usage'))
 )
 SELECT owner,room,member,role,code, count(*) FILTER (WHERE in_period)::int AS total,
   sum(${value('rxBytes')}) FILTER (WHERE in_month) AS month_bytes,
   sum(${value('rxBytes')}) FILTER (WHERE in_period) AS period_bytes,
   ${['elapsedMs','rttMs','jitterMs','lossPermille','sendLossPermille','receivedFps','cameraFps','screenFps','inKbps','outKbps','cpuLimited','bandwidthLimited','relay','availableKbps','audioLossPermille','videoLossPermille','sfuPath',
   'probeHkMs','probeJpMs','probeSgMs','probeBrMs','probeUsMs'].map(avg).join(', ')},
   max(e->>'country') FILTER (WHERE in_period AND code='rtc_regions' AND e->>'country' ~ '^[A-Z]{2}$') AS country,
   ${p95('elapsedMs')}, ${p95('rttMs')}
 FROM samples
 GROUP BY GROUPING SETS ((owner,room,member,role,code),(code))
 ORDER BY room NULLS FIRST, member, code`;

// Include channels opened before the requested interval. Bound the edge scan
// and flag truncation instead of claiming an authoritative peak.
const edges=`
 WITH activity AS (
  SELECT d.room_id,d.member_id,r.owner_id,r.ended_at,d.seq,d.events,
    max(received_at) OVER (PARTITION BY d.room_id,d.member_id) AS last_seen
  FROM ag_diagnostics d JOIN ag_rooms r ON r.id=d.room_id
  WHERE received_at >= $1::timestamptz-interval '24 hours' AND received_at < $2::timestamptz
 )
 SELECT room_id AS room,member_id AS member,owner_id AS owner,ended_at,last_seen,
   e->>'code' AS code, ${value('channelNo')} AS channel_no, ${value('at')} AS at_ms
 FROM activity CROSS JOIN LATERAL jsonb_array_elements(events) WITH ORDINALITY AS event(e,idx)
 WHERE e->>'code' IN ('asr_ready','asr_stop','asr_video_ready','asr_video_end','leave','mic_off')
 ORDER BY at_ms,seq,idx LIMIT 50001`;

const empty=()=>({rtc:null,sfu:null,audio:null});
function estimateStreams(log,start,now,add) {
  const open=new Map(),changes=[];
  let unclosed=0;
  function finish(queue,at,estimated=false,channel=queue[0]?.channel_no){
    const index=queue.findIndex(item=>(item.channel_no??null)===(channel??null));
    if(index<0)return;
    const row=queue.splice(index,1)[0], begin=Math.max(start,number(row.at_ms));
    const end=Math.min(now,at,row.ended_at?Date.parse(row.ended_at):now);
    if(end<=begin||!Number.isFinite(end))return;
    if(estimated)unclosed++;
    const video=row.code==='asr_video_ready';
    changes.push({at:begin,delta:1,video},{at:end,delta:-1,video});
    add(row,'audio',end-begin);
  }
  for(const row of log.slice(0,50000)){
    const at=number(row.at_ms);
    if(at===null||at>now)continue;
    const key=row.room+'/'+row.member;
    if(!open.has(key))open.set(key,{mic:[],video:[]});
    const {mic,video}=open.get(key);
    // Legacy telemetry didn't include a stream id or stop; a reconnect
    // supersedes that socket. Current microphone drains may genuinely overlap.
    if(row.code==='asr_ready'||row.code==='asr_video_ready'){
      const queue=row.code==='asr_ready'?mic:video;
      finish(queue,at,true,row.channel_no??null);
      queue.push(row);
    }
    if(row.code==='mic_off')finish(mic,at,true,null);
    if(row.code==='asr_stop')finish(mic,at,false,row.channel_no??null);
    if(row.code==='asr_video_end')finish(video,at,false,row.channel_no??null);
    if(row.code==='leave')for(const q of [mic,video])while(q.length)finish(q,at,true);
  }
  for(const {mic,video} of open.values())for(const q of [mic,video]){
    while(q.length)finish(q,Date.parse(q[0].last_seen)+45000,true);
  }
  let total=0,videos=0,peak=null,atPeak=0;
  for(const e of changes.sort((a,b)=>a.at-b.at||a.delta-b.delta)){
    total+=e.delta;
    if(e.video)videos+=e.delta;
    if(total>peak){peak=total;atPeak=videos;}
  }
  return {peak,videos:atPeak,unclosed,truncated:log.length>50000};
}

// Amounts shown per teacher/class are gross estimates, before any shared
// allowance. Missing metering or rates never turn into a zero-dollar bill.
export async function readMetrics(query,range,{rates=readRates(),channels=null}={}){
  const start=Date.parse(range[0]),now=Date.parse(range[1]);
  const month=range[1].slice(0,7)+'-01T00:00:00.000Z';
  const samples=await query(observations,[...range,month]);
  const log=await query(edges,range);
  const quality=[],regions=[],pipeline=[],events=[],costs=[],rooms=new Map(),staff=new Map();
  const all=empty();
  function add(row,key,n) {
    if(!valid(n))return;
    if(!rooms.has(row.room))rooms.set(row.room,{owner:row.owner,...empty()});
    if(!staff.has(row.owner))staff.set(row.owner,empty());
    for(const item of [rooms.get(row.room),staff.get(row.owner)])item[key]=(item[key]??0)+n;
  }
  const streams=estimateStreams(log,start,now,add);
  streams.limit=valid(channels)&&channels>0?channels:null;
  streams.percent=streams.limit&&streams.peak?fixed(100*streams.peak/streams.limit,1):null;
  for(const row of samples){
    const {code}=row;
    const key=code==='rtc_usage'?'rtc':code==='sfu_usage'?'sfu':null;
    if(key){
      if(row.room)add(row,key,number(row.period_bytes));
      else all[key]=number(row.month_bytes);
      continue;
    }
    const count=number(row.total);
    if(!count)continue;
    const identity={Sala:row.room?id(row.room):'Geral',Pessoa:row.room?id(row.member):'Todas',
      Papel:!row.room?'Todos':row.role==='teacher'?'Docente':'Aluno'};
    const metric=(k,scale=1)=>number(row[k])===null?null:fixed(Number(row[k])*scale);
    if(code==='rtc_regions'&&row.room){
      const samples={'Hong Kong':metric('probeHkMs'),'Japão':metric('probeJpMs'),'Singapura':metric('probeSgMs'),
       Brasil:metric('probeBrMs'),EUA:metric('probeUsMs')};
      const best=Object.keys(samples).filter(name=>samples[name]!=null).sort((a,b)=>samples[a]-samples[b])[0];
      regions.push({...identity,Saída:row.country||'—',...samples,'Menor média':best||'—'});
    }
    if(code==='rtc_quality'){
      quality.push({...identity,Amostras:count,'RTT ms':metric('rttMs'),'RTT p95 ms':metric('p95_rttMs'),
        'Jitter ms':metric('jitterMs'),'Perda ↓ %':metric('lossPermille',.1),'Perda ↑ %':metric('sendLossPermille',.1),
        '↓ kb/s':metric('inKbps'),'↑ kb/s':metric('outKbps'),'Recepção fps':metric('receivedFps'),
        'Câmera fps':metric('cameraFps'),'Tela fps':metric('screenFps'),'CPU limitada %':metric('cpuLimited',100),
        'Banda limitada %':metric('bandwidthLimited',100),'TURN %':metric('relay',100),'Saída disponível kb/s':metric('availableKbps'),'Perda áudio %':metric('audioLossPermille',.1),'Perda vídeo %':metric('videoLossPermille',.1),'SFU %':metric('sfuPath',100)});
    }
    if(Object.hasOwn(stages,code)){
      pipeline.push({...identity,Etapa:stages[code],Eventos:count,'Média ms':metric('elapsedMs'),'P95 ms':metric('p95_elapsedMs')});
    }
    if(diagnosticAlert(code)||Object.hasOwn(signals,code)){
      events.push({...identity,Tipo:diagnosticAlert(code)?'Alerta':'Sinal',Detalhe:signals[code]||messages[code]?.[0]||code,Eventos:count});
    }
  }
  function costRow(owner,room,n){
    const traffic=n.rtc==null&&n.sfu==null?null:((n.rtc??0)+(n.sfu??0))/GB;
    return {Docente:id(owner),Sala:room?id(room):'Total',
      'Min de canal':n.audio==null?null:fixed(n.audio/60000),
      'TURN GB':n.rtc==null?null:fixed(n.rtc/GB,6),'SFU GB':n.sfu==null?null:fixed(n.sfu/GB,6),
      'Voz USD':n.audio==null||!valid(rates.hour)?null:fixed(n.audio/3600000*rates.hour,6),
      'Rede USD':traffic==null||!valid(rates.gb)?null:fixed(traffic*rates.gb,6)};
  }
  for(const [owner,item] of staff)costs.push(costRow(owner,null,item));
  for(const [room,item] of rooms)costs.push(costRow(item.owner,room,item));
  const gb=all.rtc==null&&all.sfu==null?null:((all.rtc??0)+(all.sfu??0))/GB;
  const allowance=rates.allowance;
  const monthUsage={period:month.slice(0,7),allowance,
    turn:all.rtc==null?null:fixed(all.rtc/GB,6),sfu:all.sfu==null?null:fixed(all.sfu/GB,6),
    gb:gb==null?null:fixed(gb,6),percent:gb!=null&&allowance?fixed(gb*100/allowance,1):null,
    excessUSD:gb==null||!valid(rates.gb)?null:fixed(Math.max(0,gb-allowance)*rates.gb,6)};
  return {quality,regions,pipeline,events,costs,streams,monthUsage};
}
