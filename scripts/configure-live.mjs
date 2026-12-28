import fs from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {parseEnv} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const file='.env.live.local';
if(!fs.existsSync(file)){
 const key=()=>randomBytes(48).toString('hex');
 fs.writeFileSync(file,'ROOM_PUSH_SECRET='+key()+'\nTURN_SECRET='+key()+'\n',{flag:'wx',mode:0o600});
}
const env=parseEnv(fs.readFileSync(file,'utf8'));
const compose=['compose','--env-file',file,'-f','docker/compose.realtime.yml','--profile','tunnel'];
const docker=(args,stdio='inherit')=>execFileSync('docker',[...compose,...args],{stdio,encoding:'utf8'});
if(!process.argv.includes('--configure-only'))docker(['up','-d','--build']);
let url;
for(let n=0;n<35;n++){
 const latest=docker(['logs','--no-color','--tail','150','tunnel'],'pipe').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g)?.at(-1);
 if(latest){
  try{
   const response=await fetch(latest+'/health',{redirect:'error',signal:AbortSignal.timeout(4000)});
   if(response.ok&&await response.text()==='ready'){url=latest;break}
  }catch{}
 }
 await delay(4000);
}
if(!url)throw Error('Túnel ainda indisponível. Tente novamente com --configure-only.');
const contents=fs.readFileSync(file,'utf8').replace(/^ROOM_PUSH_URL=.*$/gm,'').trimEnd();
fs.writeFileSync(file,contents+'\nROOM_PUSH_URL='+url+'\n');
execFileSync(process.execPath,['--env-file='+file,'scripts/check-realtime.mjs'],{stdio:'inherit',env:{...process.env,ROOM_PUSH_URL:url,ROOM_PUSH_SECRET:env.ROOM_PUSH_SECRET}});
if(process.argv.includes('--vercel')){
 if(JSON.parse(fs.readFileSync('.vercel/project.json','utf8')).projectName!=='googlemeet')throw Error('Confira o projeto conectado.');
 const cli=process.env.VERCEL_CLI||'.vercel-tools-tmp/node_modules/vercel/dist/vc.js';
 for(const [name,value] of [['ROOM_PUSH_SECRET',env.ROOM_PUSH_SECRET],['ROOM_PUSH_URL',url]]){
  const res=spawnSync(process.execPath,[cli,'env','add',name,'--environment','production','--yes','--force',name.endsWith('SECRET')?'--sensitive':'--no-sensitive'],{input:value,stdio:['pipe','inherit','inherit']});
  if(res.status!==0)throw Error('Falha ao configurar '+name);
 }
 console.log('Configuração salva. Publique uma nova implantação para aplicar.');
}
