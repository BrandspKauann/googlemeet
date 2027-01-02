// Backend only. Browsers exchange short opaque grants instead of provider IDs.
// https://developers.cloudflare.com/realtime/sfu/api/
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes} from 'node:crypto';

const names=['mic','camera','screen','screenAudio'];
const kinds=['audio','video','video','audio'];
const allowed={publish:20,subscribe:160,answer:160};
const validId=id=>typeof id==='string'&&/^[a-f0-9]{48}$/.test(id);
const validKey=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const validMask=n=>Number.isInteger(n)&&n>=1&&n<=15;
const enabled=(mask,i)=>(mask & (1<<i))!==0;
const validMids=(mids,mask=15)=>Array.isArray(mids)&&mids.length===4&&
  names.every((_,i)=>enabled(mask,i)?
    typeof mids[i]==='string'&&/^[a-z0-9_-]{1,32}$/i.test(mids[i])&&mids.indexOf(mids[i])===i:
    mids[i]===null);

export function sfuPolicy(env=process.env){
  if(env.AULA_SFU_ENABLED!=='1'||!validKey(env.CF_SFU_APP_ID)||typeof env.CF_SFU_APP_SECRET!=='string'||
    !env.CF_SFU_APP_SECRET.trim())return false;
  const min=Number(env.AULA_SFU_MIN||4);
  return Number.isInteger(min)&&min>=3&&min<=20?{min}:false;
}

// Bind both capabilities to one generation. A receiving answer is also
// bound to the publisher so it cannot finish after a removal or rejoin.
function grants(env,room){
  const key=hkdfSync('sha256',env.CF_SFU_APP_SECRET,env.CF_SFU_APP_ID,'Aula Global SFU tickets v1',32);
  const bind=(purpose,actor)=>Buffer.from(JSON.stringify([purpose,room.id,actor.id,actor.generation]));
  function seal(purpose,actor,sid,active,peer,mids){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(bind(purpose,actor));
    const expires=Date.now()+(purpose==='answer'?120000:8*3600000);
    const bytes=cipher.update(JSON.stringify({sid,expires,active,mids,peer:peer?.id,generation:peer?.generation}),'utf8');
    return Buffer.concat([iv,bytes,cipher.final(),cipher.getAuthTag()]).toString('base64url');
  }
  function open(ticket,purpose,actor){
    if(typeof ticket!=='string'||!/^[a-zA-Z0-9_-]{64,768}$/.test(ticket))return null;
    try{
      const bytes=Buffer.from(ticket,'base64url');
      if(bytes.toString('base64url')!==ticket)return null;
      const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
      decipher.setAAD(bind(purpose,actor));
      decipher.setAuthTag(bytes.subarray(-16));
      const body=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]).toString('utf8'));
      if(!validKey(body.sid)||!validMask(body.active)||!Number.isSafeInteger(body.expires)||body.expires<=Date.now())return null;
      return body;
    }catch{return null;}
  }
  return {seal,open};
}

// Reject unrelated data channels, a fifth media section, and mismatched mids.
// Only the two fields supported by the SDP API can be forwarded.
function description(value,type,mids,mask=15){
  const sdp=value?.sdp;
  if(value?.type!==type||typeof sdp!=='string'||sdp.length>98304||!/^v=0\r?\n/.test(sdp)||sdp.includes('\0'))return null;
  const media=sdp.split(/^m=/m).slice(1);
  if(!validMids(mids,mask)||media.length!==mids.filter(mid=>mid!==null).length)return null;
  const actual=media.map(part=>/^a=mid:([^\r\n]+)$/m.exec(part)?.[1]);
  if(!mids.every((mid,i)=>mid===null||media[actual.indexOf(mid)]?.startsWith(kinds[i]+' ')))return null;
  return {type,sdp};
}

// A shared Postgres budget survives parallel requests on multiple instances.
// The room, membership, generation and heartbeat all come from the same read.
const authorize=`
 WITH active AS (
  SELECT p.id,p.generation FROM ag_participants p JOIN ag_rooms r ON r.id=p.room_id
  WHERE p.room_id=$1 AND r.ended_at IS NULL AND r.end_requested_at IS NULL
    AND p.status='accepted' AND p.online AND p.last_seen>now()-interval '45 seconds'
 ), budget AS (
  INSERT INTO ag_rate_limits(key,window_start,count)
  SELECT $2,now(),1 WHERE EXISTS (SELECT 1 FROM active WHERE id=$3 AND generation=$4)
  ON CONFLICT(key) DO UPDATE SET
    count=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN 1 ELSE ag_rate_limits.count+1 END,
    window_start=CASE WHEN ag_rate_limits.window_start<now()-interval '1 minute' THEN now() ELSE ag_rate_limits.window_start END
  RETURNING count
 )
 SELECT id,generation,budget.count FROM active CROSS JOIN budget`;

export async function sfuRequest({query,room,member,body,fail},env=process.env,request=fetch){
  const policy=sfuPolicy(env);
  if(!policy)return fail(503,'Rota de mídia indisponível.');
  if(!validId(room?.id)||!validId(member?.id)||member.room_id!==room.id||member.status!=='accepted'||
    !Number.isSafeInteger(member.generation)||room.ended_at||room.end_requested_at)return fail(403,'Sala indisponível.');
  const op=body?.op;
  if(typeof op!=='string'||!Object.hasOwn(allowed,op))return fail(400,'Operação inválida.');
  if(body.generation!==undefined&&body.generation!==member.generation)return fail(409,'A conexão da sala mudou.');
  const publish=op==='publish',subscribe=op==='subscribe';
  if(subscribe&&(!validId(body.publisher)||body.publisher===member.id))return fail(400,'Participante inválido.');
  const advertised=body.active===undefined?15:body.active;
  if(publish&&(!validMids(body.mids)||!validMask(advertised)))return fail(400,'Canais inválidos.');
  const offer=publish?description(body.description,'offer',body.mids):null;
  if(publish&&!offer)return fail(400,'Descrição de mídia inválida.');
  const budgetKey=createHash('sha256').update('sfu:'+member.id+':'+op).digest('hex');
  const active=await query(authorize,[room.id,budgetKey,member.id,member.generation]);
  const actor=active.find(p=>p.id===member.id&&p.generation===member.generation);
  if(!actor)return fail(403,'A conexão da sala mudou.');
  if(actor.count>allowed[op])return fail(429,'Aguarde para reconectar a mídia.');
  if(op!=='answer'&&active.length<policy.min)return fail(409,'Use a conexão direta neste grupo.');
  const {seal,open}=grants(env,room);
  const publisher=subscribe?active.find(p=>p.id===body.publisher):null;
  const grant=subscribe&&publisher?open(body.ticket,'publish',publisher):
    op==='answer'?open(body.ticket,'answer',actor):null;
  if(!publish&&!grant)return fail(403,'Autorização de mídia inválida.');
  if(op==='answer'&&!active.some(p=>p.id===grant.peer&&p.generation===grant.generation))
    return fail(403,'O participante saiu da sala.');
  const answer=op==='answer'?description(body.description,'answer',grant.mids,grant.active):null;
  if(op==='answer'&&!answer)return fail(400,'Descrição de mídia inválida.');

  // No redirects, no client-controlled URL fragments. Do not retry a mutation
  // with an uncertain outcome and never relay transport/provider diagnostics.
  const url='https://rtc.live.cloudflare.com/v1/apps/'+env.CF_SFU_APP_ID+'/sessions/';
  const signal=AbortSignal.timeout(8500);
  async function call(path,payload,method='POST'){
    const response=await request(url+path,{
      method,signal,redirect:'error',headers:{Authorization:'Bearer '+env.CF_SFU_APP_SECRET,'Content-Type':'application/json'},
      ...(payload?{body:JSON.stringify(payload)}:{})
    });
    if(!response.ok)throw Error();
    const result=response.status===204?{}:await response.json();
    if(!result||typeof result!=='object'||result.errorCode||result.errorDescription||result.tracks?.some(t=>!t||t.errorCode||t.errorDescription))throw Error();
    return result;
  }
  try{
    if(op==='answer'){
      await call(grant.sid+'/renegotiate',{sessionDescription:answer},'PUT');
      return {ok:true};
    }
    const {sessionId:sid}=await call('new');
    if(!validKey(sid))throw Error();
    // Keep four m-lines in the sender SDP while registering only tracks with
    // media. The subscriber cannot broaden this set by supplying its own mask.
    const mask=publish?advertised:grant.active;
    const tracks=names.map((trackName,i)=>publish?{location:'local',mid:body.mids[i],trackName}:
      {location:'remote',sessionId:grant.sid,trackName}).filter((_,i)=>enabled(mask,i));
    const result=await call(sid+'/tracks/new',publish?{sessionDescription:offer,tracks}:{tracks});
    if(!Array.isArray(result.tracks)||result.tracks.length!==tracks.length)throw Error();
    const mids=names.map((name,i)=>{
      if(!enabled(mask,i))return null;
      const track=result.tracks.find(t=>t.trackName===name);
      if(!track||(track.location&&track.location!==(publish?'local':'remote'))||
        (subscribe&&track.sessionId&&track.sessionId!==grant.sid)||(publish&&track.mid!==body.mids[i]))throw Error();
      return track.mid;
    });
    if(!validMids(mids,mask))throw Error();
    const remote=publish?description(result.sessionDescription,'answer',body.mids):
      description(result.sessionDescription,'offer',mids,mask);
    if(!remote)throw Error();
    if(publish)return {description:remote,ticket:seal('publish',actor,sid,mask),active:mask};
    return {description:remote,ticket:seal('answer',actor,sid,mask,publisher,mids),mids,active:mask};
  }catch{return fail(502,'Não foi possível estabelecer a rota de mídia.');}
}
