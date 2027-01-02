import {supportedLanguage} from './languages.mjs';

// Technical events only. Only the private operator tool can open device labels.
const allowed=new Set(('join leave mic_on mic_off mic_error asr_start asr_ready asr_error asr_timeout asr_network asr_balance asr_retry asr_unavailable asr_dropped vad_unavailable audio no_audio no_tokens speech missing_translation preview_in preview_pair preview_error displayed displayed_single save_failed saved network_down network_up rtc_failed rtc_connected rtc_restart rtc_relay audio_playing audio_blocked deck_loaded deck_failed deck_limit camera_error camera_busy camera_permission screen_requested screen_waiting screen_received screen_sending screen_declined screen_selected screen_timeout screen_stopped blur_start blur_ready blur_error blur_fallback share_error client_error').split(' '));
const alerts=new Set(('mic_error mic_ended mic_permission mic_missing mic_busy mic_muted mic_test_quiet mic_test_error no_audio send_stall receive_stall playback_stall audio_loss audio_report audio_blocked rtc_failed rtc_disconnected rtc_signal_error rtc_turn_error stats_error camera_busy camera_permission asr_error asr_timeout asr_network asr_balance asr_unavailable vad_unavailable missing_translation preview_error displayed_single save_failed network_down camera_error share_error screen_timeout blur_error blur_fallback client_error deck_failed deck_limit').split(' '));
for(const code of 'rtc_path_failed rtc_degraded rtc_cpu rtc_video_stall asr_loop_retry asr_write_failed stage_failed sfu_fallback'.split(' '))alerts.add(code);
for(const code of (
 'asr_finalize asr_segment asr_loop_source asr_loop_translation asr_retracted asr_loop_retry asr_late_translation asr_write_failed asr_boundary_timeout asr_quiet asr_loop_rate asr_loop_phrase asr_loop_number asr_loop_temporal asr_loop_noise asr_loop_held asr_stop asr_video_ready asr_video_end '+
 'rtc_quality rtc_degraded rtc_recovered rtc_adapt rtc_ice_retry rtc_cpu rtc_cpu_recovered rtc_video_stall rtc_route_change rtc_usage rtc_regions '+
 'stage_first stage_translation stage_final stage_crypto stage_local stage_save stage_retry stage_repaired stage_failed stage_preview sfu_ready sfu_usage sfu_fallback sfu_egress'
).split(' '))allowed.add(code);
export const diagnosticAlert=code=>alerts.has(code);
for(const code of [...alerts,...'mic_device mic_resumed mic_test_ok audio_path send_resumed receive_resumed playback_resumed loss_cleared audio_retry'.split(' ')])allowed.add(code);
const metrics=['inputMs','sentMs','responses','tokens','translations','count','seq','delayMs','http','tx','rx','lost','captureSignal','receivedSignal','playing','intervalMs','elapsedMs','micEnabled','remoteEnabled','relay',
 ...'rttMs jitterMs lossPermille sendLossPermille outKbps inKbps availableKbps cameraFps screenFps receivedFps freezes droppedFrames cpuLimited bandwidthLimited roomSize qualityLevel cameraKbps screenKbps cameraHeight screenHeight effectLevel audioLossPermille videoLossPermille audioSendLossPermille videoSendLossPermille audioJitterMs videoJitterMs receivedScreenFps rxBytes probeHkMs probeJpMs probeSgMs probeBrMs probeUsMs probeSuccessMask probeBest probeRounds sfuPath channelNo'.split(' ')];
export async function writeDiagnostics(query,room,member,b,fail,country){
 if(room.ended_at&&Date.now()-new Date(room.ended_at).getTime()>300000)fail(409,'Aula encerrada.');
 const invalid=()=>fail(400,'Diagnóstico inválido.');
 if(typeof b?.batch!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.batch)||!Array.isArray(b.events)||!b.events.length||b.events.length>60)invalid();
 const events=b.events.map(e=>{
  if(!allowed.has(e?.code)||!Number.isSafeInteger(e.at))invalid();
  const clean={code:e.code,alert:diagnosticAlert(e.code),at:Math.abs(Date.now()-e.at)>86400000?Date.now():e.at};
  for(const k of metrics)if(Number.isSafeInteger(e[k])&&e[k]>=0)clean[k]=e[k];
  if(e.code==='rtc_path_failed')for(const k of ['iceFailed','dtlsFailed','failedPairs','localRelay','remoteRelay']){
   if(Number.isSafeInteger(e[k])&&e[k]>=0&&e[k]<=10000)clean[k]=e[k];
  }
  for(const k of ['source','target'])if(supportedLanguage(e[k]))clean[k]=e[k];
  if(e.code==='rtc_regions'&&typeof country==='string'&&/^[A-Z]{2}$/.test(country))clean.country=country;
  if(typeof e.peer==='string'&&/^[a-f0-9]{6}$/.test(e.peer))clean.peer=e.peer;
  if(typeof e.mic==='string'&&/^[a-f0-9]{8}$/.test(e.mic))clean.mic=e.mic;
  if(clean.mic&&e.code==='mic_device'&&typeof e.deviceBox==='string'&&/^[A-Za-z0-9+/]{512}$/.test(e.deviceBox))clean.deviceBox=e.deviceBox;
  return clean;
 });
 const [limit]=await query("INSERT INTO ag_rate_limits(key,window_start,count) VALUES($1,now(),1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN 1 ELSE ag_rate_limits.count+1 END,window_start=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN now() ELSE ag_rate_limits.window_start END RETURNING count",['diag:'+member.id]);
 if(limit.count>20)fail(429,'Aguarde para reenviar.');
 await query("WITH expired AS (DELETE FROM ag_diagnostics WHERE seq IN (SELECT seq FROM ag_diagnostics WHERE received_at<now()-interval '30 days' LIMIT 100)) INSERT INTO ag_diagnostics(room_id,member_id,batch_id,events) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(member_id,batch_id) DO NOTHING",[room.id,member.id,b.batch,JSON.stringify(events)]);
 return {ok:true};
}
export async function readHistory(query,owner,route,params,fail){
 if(route==='history/template'){
  const selected=params.get('lesson');
  if(selected!==null&&!/^[a-f0-9]{48}$/.test(selected))fail(400,'Aula inválida.');
  // Copy only the title and language pair. No invitation, key, participants or permissions.
  const [lesson]=await query(`SELECT r.title,r.student_language,
   (SELECT language FROM ag_participants p WHERE p.room_id=r.id AND p.role='teacher' LIMIT 1) AS teacher_language
   FROM ag_rooms r WHERE r.owner_id=$1 AND ($2::text IS NULL OR r.id=$2)
   ORDER BY r.started_at DESC,r.id DESC LIMIT 1`,[owner,selected]);
  if(selected&&!lesson)fail(404,'Aula não encontrada.');
  return {lesson:lesson||null};
 }
 if(route==='history'){
  const offset=Number(params.get('offset')||0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>1e6)fail(400,'Página inválida.');
  const rows=await query(`SELECT r.id,r.title,r.started_at,r.ended_at,r.student_language,
   (SELECT language FROM ag_participants p WHERE p.room_id=r.id AND role='teacher' LIMIT 1) AS teacher_language,
   ARRAY(SELECT DISTINCT p.name FROM ag_participants p WHERE p.room_id=r.id
    AND p.role='student' AND p.status='accepted' AND btrim(p.name)<>'' ORDER BY p.name) AS students,
   (SELECT count(*)::int FROM ag_transcripts t WHERE t.room_id=r.id) AS total
   FROM ag_rooms r WHERE r.owner_id=$1 ORDER BY r.started_at DESC,r.id DESC LIMIT 21 OFFSET $2`,[owner,offset]);
  return {rooms:rows.slice(0,20),more:rows.length>20};
 }
 const match=route.match(/^history\/([a-f0-9]{48})\/texts$/);
 if(!match)fail(404,'Histórico não encontrado.');
 const [,id]=match;
 const after=params.get('after')||'0';
 if(!/^[0-9]{1,18}$/.test(after))fail(400,'Página inválida.');
 if(!(await query('SELECT id FROM ag_rooms WHERE id=$1 AND owner_id=$2',[id,owner])).length)fail(404,'Histórico não encontrado.');
 const rows=await query(
  'SELECT t.seq::text AS cursor,t.member_id AS "memberId",p.name,p.language,t.client_id AS "clientId",t.captured_at AS at,t.payload FROM ag_transcripts t JOIN ag_participants p ON p.id=t.member_id WHERE t.room_id=$1 AND t.seq>$2::bigint ORDER BY t.seq LIMIT 100',[id,after]);
 return {rows,more:rows.length===100};
}
