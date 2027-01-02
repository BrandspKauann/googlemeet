// Local operator only. No session, endpoint, track, username or room dimensions
// are requested. Both Cloudflare datasets apply their own adaptive sampling.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {isAbsolute} from 'node:path';

const run=promisify(execFile);
const id=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);
const sources=[
  {table:'events.callsTurnUsage',field:'keyId',key:'TURN_KEY_ID',resource:['turn','keys']},
  {table:'events.callsUsage',field:'appId',key:'CF_SFU_APP_ID',resource:['sfu','apps']}
];

function readBytes(payload){
  const value=payload?.data?.[0]?.egress;
  if(payload?.data?.length!==1||!(typeof value==='number'||typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value)))return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER?n:null;
}

// Opt-in only. Invoke the official Node launcher without a shell. Authentication
// stays inside the CLI. Do not pass database credentials or API keys to it.
async function cli(env,args){
  const path=env.AULA_OPERACAO_CF_CLI;
  if(!isAbsolute(path)||!/(?:^|[\\/])cf[\\/]bin[\\/]cf$/.test(path))throw Error();
  const inherited={};
  for(const [k,v] of Object.entries(env))if(/^(PATH|HOME|HOME(DRIVE|PATH)|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|WINDIR|TEMP|TMP|npm_config_prefix|CLOUDFLARE_ACCOUNT_ID)$/i.test(k))inherited[k]=v;
  const {stdout}=await run(process.execPath,[path,...args],{windowsHide:true,timeout:16000,maxBuffer:1024*1024,env:inherited});
  return JSON.parse(stdout);
}

export async function cloudflareUsage(env,now,allowance,{request=fetch,invoke=cli}={}){
  const until=new Date(now).toISOString().replace(/\.\d{3}Z$/,'Z');
  const period=until.slice(0,7),since=period+'-01T00:00:00Z';
  const account=env.CLOUDFLARE_ACCOUNT_ID;
  const token=env.CLOUDFLARE_ANALYTICS_TOKEN;
  const missing={period,status:'sem configuração',turn:null,sfu:null,gb:null,percent:null};
  if(!id(account)||(!token&&!env.AULA_OPERACAO_CF_CLI))return missing;
  async function aggregate({table,field,key,resource}){
    try{
      let identifier=env[key];
      if(!identifier&&!token&&env.AULA_OPERACAO_CF_DISCOVER==='1'){
        const resources=await invoke(env,['realtime',...resource,'list']);
        const matches=resources.filter(e=>/\baula[ _-]*global\b/i.test(e.name)&&id(e.uid));
        if(matches.length!==1)return null;
        identifier=matches[0].uid;
      }
      if(!id(identifier))return null;
      // Identifiers are restricted to Cloudflare's 32-character hex format.
      // The dataset and field are fixed on the server side of this script.
      const sql=`SELECT SUM(egressBytes) AS egress FROM ${table} WHERE ${field} = '${identifier}' FORMAT JSON`;
      if(!token)return readBytes(await invoke(env,['sql','query',sql,'--time-since',since,'--time-until',until]));
      const response=await request('https://api.cloudflare.com/client/v4/accounts/'+account+'/analytics/sql',{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({query:sql,time_range:{start:since,end:until}}),
        signal:AbortSignal.timeout(10000),redirect:'error'
      });
      return response.ok?readBytes(await response.json()):null;
    }catch{return null;}
  }
  const [turn,sfu]=await Promise.all(sources.map(aggregate));
  const total=turn===null||sfu===null?null:turn+sfu;
  const gb=n=>n===null?null:Number((n/1e9).toFixed(9));
  return {period,status:total!==null?'consultado':turn!==null||sfu!==null?'parcial':'indisponível',
    turn:gb(turn),sfu:gb(sfu),gb:gb(total),percent:total!==null&&allowance>0?Number((total/1e9/allowance*100).toFixed(2)):null};
}
