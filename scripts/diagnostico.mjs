// Operator-only. Never import this module from the website or from an HTTP handler.
// node scripts/diagnostico.mjs 2026-12-29 [room prefix] [--all]
// With --stdin the input is the JSON result of the same read-only query from Neon.
import {spawnSync} from 'node:child_process';
import {createPrivateKey,privateDecrypt} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {diagnosticAlert} from '../cloud/history.mjs';
import {messages} from './diagnostic-messages.mjs';
function localKey(){
 if(process.platform!=='win32')return;
 const child=spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command',`
 $ErrorActionPreference='Stop'
 $path=Join-Path $env:LOCALAPPDATA 'AulaGlobal/diagnostico.dpapi'
 $key=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
 [Console]::OpenStandardOutput().Write($key,0,$key.Length)
 `],{windowsHide:true,timeout:8000});
 if(child.status!==0)return;
 try{return createPrivateKey({key:child.stdout,format:'der',type:'pkcs8'})}
 finally{child.stdout.fill(0)}
}
const args=process.argv.slice(2),all=args.includes('--all');
const [day,prefix='']=args.filter(a=>!a.startsWith('--'));
const sql=`SELECT d.room_id AS room,left(p.id,6) AS actor,p.role,p.name,e AS event
 FROM ag_diagnostics d JOIN ag_participants p ON p.id=d.member_id
 CROSS JOIN LATERAL jsonb_array_elements(d.events) e
 WHERE d.received_at>=now()-interval '30 days'
 AND d.received_at BETWEEN ($1::date AT TIME ZONE 'America/Sao_Paulo')-interval '1 day'
 AND ($1::date AT TIME ZONE 'America/Sao_Paulo')+interval '2 days'
 AND d.room_id LIKE $2||'%'
 AND (to_timestamp((e->>'at')::bigint/1000.0) AT TIME ZONE 'America/Sao_Paulo')::date=$1::date
 ORDER BY d.room_id,(e->>'at')::bigint,d.seq`;
async function query(){
 if(args.includes('--stdin'))return JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''));
 if(!/^\d{4}-\d\d-\d\d$/.test(day)||!/^[a-f0-9]{0,48}$/.test(prefix))throw Error();
 if(args.includes('--sql')){console.log(sql.replaceAll('$1',"'"+day+"'").replaceAll('$2',"'"+prefix+"'"));return []}
 const connection=process.env.DATABASE_URL;
 if(!connection)throw Error();
 const {neon}=await import('@neondatabase/serverless');
 return neon(connection).query(sql,[day,prefix]);
}
const clean=s=>String(s??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').slice(0,96);
const fmt=zone=>new Intl.DateTimeFormat('pt-BR',{timeZone:zone,dateStyle:'short',timeStyle:'medium'});
const br=fmt('America/Sao_Paulo'),cn=fmt('Asia/Shanghai');
function show(rows){
 const devices=new Map(),on=new Map(),users=new Map();
 const key=rows.some(r=>r.event.deviceBox)&&localKey();
 for(const {room,actor,name,role,event:e} of rows){
  users.set(room+actor,(role==='teacher'?'Prof. ':'Aluno ')+clean(name)+' #'+actor);
  if(key&&e.code==='mic_device'&&e.deviceBox)try{
   const label=privateDecrypt({key,oaepHash:'sha256',oaepLabel:Buffer.from(room+':'+e.mic)},Buffer.from(e.deviceBox,'base64'));
   devices.set(room+actor+e.mic,clean(label.toString()));
  }catch{}
 }
 let n=0;
 for(const {room,actor,event:e} of rows){
  if(['join','leave','mic_ended','mic_off'].includes(e.code))on.delete(room+actor);
  if(e.code==='mic_on'&&e.mic)on.set(room+actor,e.mic);
  const alert=e.alert??diagnosticAlert(e.code);
  if(!all&&!alert)continue;
  const line=[room.slice(0,10),br.format(e.at)+' BR',cn.format(e.at)+' CN',users.get(room+actor),alert?'⚠':'·',messages[e.code]?.[0]||e.code];
  if(e.mic)line.push('Mic '+(devices.get(room+actor+e.mic)||'#'+e.mic));
  if(e.peer){
   line.push('Par '+(users.get(room+e.peer)||e.peer));
   const other=on.get(room+e.peer);
   if(other&&e.remoteEnabled!==0)line.push('Mic remoto '+(devices.get(room+e.peer+other)||'#'+other));
  }
  for(const [k,v] of Object.entries(e))if(typeof v==='number'&&k!=='at')line.push(k+'='+v);
  console.log(line.join(' | '));n++;
 }
 if(!n&&!args.includes('--sql'))console.log(all?'Nenhum evento encontrado.':'Nenhum alerta encontrado. Use --all para ver a sequência completa.');
}
try{show(await query())}catch{console.error('Informe uma data AAAA-MM-DD e use DATABASE_URL no ambiente protegido, --sql para a consulta Neon ou --stdin para ler as linhas JSON.');process.exitCode=1}
