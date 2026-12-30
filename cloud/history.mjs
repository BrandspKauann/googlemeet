import {supportedLanguage} from './languages.mjs';

// Only these codes and numeric measurements can enter the shared diagnostic log.
const allowed=new Set(('join leave mic_on mic_off mic_error asr_start asr_ready asr_error asr_timeout asr_network asr_balance asr_retry asr_unavailable asr_dropped vad_unavailable audio no_audio no_tokens speech missing_translation preview_in preview_pair preview_error displayed displayed_single save_failed saved network_down network_up rtc_failed rtc_connected rtc_restart rtc_relay audio_playing audio_blocked deck_loaded deck_failed deck_limit camera_error camera_busy camera_permission screen_requested screen_waiting screen_received screen_sending screen_declined screen_selected screen_timeout screen_stopped blur_start blur_ready blur_error blur_fallback share_error client_error').split(' '));
const metrics=['inputMs','sentMs','responses','tokens','translations','count','seq','delayMs','http'];
export async function writeDiagnostics(query,room,member,b,fail){
 if(room.ended_at&&Date.now()-new Date(room.ended_at).getTime()>300000)fail(409,'Aula encerrada.');
 const invalid=()=>fail(400,'Diagnóstico inválido.');
 if(typeof b?.batch!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.batch)||!Array.isArray(b.events)||!b.events.length||b.events.length>60)invalid();
 const events=b.events.map(e=>{
  if(!allowed.has(e?.code)||!Number.isSafeInteger(e.at))invalid();
  const clean={code:e.code,at:Math.abs(Date.now()-e.at)>86400000?Date.now():e.at};
  for(const k of metrics)if(Number.isSafeInteger(e[k])&&e[k]>=0)clean[k]=e[k];
  for(const k of ['source','target'])if(supportedLanguage(e[k]))clean[k]=e[k];
  return clean;
 });
 const [limit]=await query("INSERT INTO ag_rate_limits(key,window_start,count) VALUES($1,now(),1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN 1 ELSE ag_rate_limits.count+1 END,window_start=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN now() ELSE ag_rate_limits.window_start END RETURNING count",['diag:'+member.id]);
 if(limit.count>20)fail(429,'Aguarde para reenviar.');
 await query("WITH expired AS (DELETE FROM ag_diagnostics WHERE seq IN (SELECT seq FROM ag_diagnostics WHERE received_at<now()-interval '30 days' LIMIT 100)) INSERT INTO ag_diagnostics(room_id,member_id,batch_id,events) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(member_id,batch_id) DO NOTHING",[room.id,member.id,b.batch,JSON.stringify(events)]);
 return {ok:true};
}
export async function readHistory(query,owner,route,params,fail){
 if(route==='history'){
  const offset=Number(params.get('offset')||0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>1e6)fail(400,'Página inválida.');
  const rows=await query(`SELECT r.id,r.title,r.started_at,r.ended_at,r.student_language,
   (SELECT language FROM ag_participants p WHERE p.room_id=r.id AND role='teacher' LIMIT 1) AS teacher_language,
   (SELECT count(*)::int FROM ag_transcripts t WHERE t.room_id=r.id) AS total
   FROM ag_rooms r WHERE r.owner_id=$1 ORDER BY r.started_at DESC,r.id DESC LIMIT 21 OFFSET $2`,[owner,offset]);
  return {rooms:rows.slice(0,20),more:rows.length>20};
 }
 const match=route.match(/^history\/([a-f0-9]{48})\/(logs|texts)$/);
 if(!match)fail(404,'Histórico não encontrado.');
 const [,id,mode]=match;
 const after=params.get('after')||'0';
 if(!/^[0-9]{1,18}$/.test(after))fail(400,'Página inválida.');
 if(!(await query('SELECT id FROM ag_rooms WHERE id=$1 AND owner_id=$2',[id,owner])).length)fail(404,'Histórico não encontrado.');
 const rows=await query(mode==='logs'?
  "SELECT d.seq::text AS cursor,d.received_at,p.role,left(p.id,6) AS actor,p.language,d.events FROM ag_diagnostics d JOIN ag_participants p ON p.id=d.member_id WHERE d.room_id=$1 AND d.seq>$2::bigint AND d.received_at>=now()-interval '30 days' ORDER BY d.seq LIMIT 100":
  'SELECT t.seq::text AS cursor,t.member_id AS "memberId",p.name,p.language,t.client_id AS "clientId",t.captured_at AS at,t.payload FROM ag_transcripts t JOIN ag_participants p ON p.id=t.member_id WHERE t.room_id=$1 AND t.seq>$2::bigint ORDER BY t.seq LIMIT 100',[id,after]);
 return {rows,more:rows.length===100};
}
