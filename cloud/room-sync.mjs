import {publicLessonSettings} from './lesson-settings.mjs';
import {createHmac} from 'node:crypto';

export function iceServers(member,env=process.env){
 const ice=[{urls:'stun:stun.l.google.com:19302'}];
 if(member?.status!=='accepted'||!env.TURN_URL)return ice;
 const urls=env.TURN_URL.split(',').map(s=>s.trim()).filter(s=>/^turns?:[^\s]+$/.test(s));
 if(!urls.length)return ice;
 if(env.TURN_SECRET){
  // Coturn REST credentials last longer than the longest scheduled lesson.
  const username=Math.floor(Date.now()/1000+21600)+':'+member.id;
  ice.push({urls,username,credential:createHmac('sha1',env.TURN_SECRET).update(username).digest('base64')});
 }else if(env.TURN_USERNAME&&env.TURN_CREDENTIAL){
  ice.push({urls,username:env.TURN_USERNAME,credential:env.TURN_CREDENTIAL});
 }
 return ice;
}
export function snapshot(r,all,mid,seq){
 const self=all.find(m=>m.id===mid);
 const show=m=>({id:m.id,name:m.name,language:m.language,role:m.role,status:m.status,online:!!m.connected,generation:m.generation,media:m.media});
 return {id:r.id,title:r.title,teacherLanguage:all.find(m=>m.role==='teacher')?.language||'pt',
  studentLanguage:r.student_language||all.find(m=>m.role==='student')?.language||'en',
  startedAt:new Date(r.started_at).toISOString(),lesson:publicLessonSettings(r.lesson_settings,r.ended_at?new Date(r.ended_at).getTime():Date.now()),
  ended:!!r.ended_at,ending:!!r.end_requested_at&&!r.ended_at,you:show(self),
  members:all.filter(x=>x.status==='accepted'||self.role==='teacher').map(show),
  cursor:seq,iceServers:iceServers(self),localOnly:false,encrypted:true,incremental:true};
}

// One consistent database snapshot for authentication, presence and both cursors.
// Never send participant credentials, another peer's signaling, or private speech.
export async function syncRoom(query,id,tokenHash,since,after){
 const [row]=await query(`WITH me AS MATERIALIZED (
   SELECT id,role,status FROM ag_participants WHERE room_id=$1 AND token_hash=$2
 ), presence AS (
   UPDATE ag_participants p SET last_seen=now(),online=CASE WHEN p.status='accepted' THEN true ELSE p.online END
   FROM me WHERE p.id=me.id AND (p.last_seen<now()-interval '12 seconds' OR (NOT p.online AND p.status='accepted'))
 ), updates AS MATERIALIZED (
   SELECT seq::text AS seq,type,data,recipient_id FROM ag_events e
   WHERE room_id=$1 AND seq>$3::bigint ORDER BY e.seq LIMIT 50
 )
 SELECT r.*,me.id AS viewer,
 (SELECT json_agg(p ORDER BY p.id) FROM (
   SELECT id,name,language,role,status,generation,media,
     ((id=me.id AND status='accepted') OR (online AND last_seen>now()-interval '45 seconds')) connected
   FROM ag_participants WHERE room_id=$1
 ) p) people,
 (SELECT json_agg(u ORDER BY u.seq::bigint) FROM updates u
   WHERE (u.recipient_id IS NULL OR u.recipient_id=me.id)
   AND (me.status='accepted' OR u.type IN ('members','ending','ended'))) changes,
 (SELECT max(seq::bigint)::text FROM updates) next_event,
 (SELECT count(*) FROM updates) event_count,
 (SELECT json_agg(t ORDER BY t.seq::bigint) FROM (
   SELECT a.id,a.seq::text seq,a.member_id AS "memberId",p.name,p.language,a.payload,
      a.client_id AS "clientId",a.captured_at AS at
   FROM ag_transcripts a JOIN ag_participants p ON p.id=a.member_id
   WHERE a.room_id=$1 AND a.seq>$4::bigint AND me.status='accepted' AND
     (me.role='teacher' OR a.payload->>'audience'='chat' OR
      ((r.lesson_settings->>'captionsAudience') IS DISTINCT FROM 'teacher'
       AND (a.payload->>'audience') IS DISTINCT FROM 'teacher'))
   ORDER BY a.seq LIMIT 50
 ) t) records
 FROM ag_rooms r CROSS JOIN me WHERE r.id=$1`,[id,tokenHash,since,after]);
 if(!row)return null;
 const cursor=row.next_event||since,records=row.records||[];
 return {state:snapshot(row,row.people,row.viewer,cursor),cursor,events:(row.changes||[]).map(({seq,type,data})=>({seq,type,data})),
  records,more:Number(row.event_count)===50||records.length===50};
}
