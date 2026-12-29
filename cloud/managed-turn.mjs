export function managedTurnEnabled(env=process.env){
 return !env.TURN_URL&&!!env.TURN_KEY_ID&&!!env.TURN_KEY_API_TOKEN;
}
export async function relayServers(env=process.env,fetcher=fetch){
 if(!managedTurnEnabled(env))return [];
 const response=await fetcher('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers',{
  method:'POST',headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},
  body:JSON.stringify({ttl:21600}),signal:AbortSignal.timeout(3500),redirect:'error'
 });
 if(!response.ok)throw Error('TURN unavailable');
 const {iceServers}=await response.json();
 const result=[];
 for(const entry of iceServers){
  const urls=[].concat(entry.urls).filter(url=>/^turns?:turn\.cloudflare\.com:(3478|5349|443|80)(\?transport=(tcp|udp))?$/.test(url));
  if(urls.length&&entry.username&&entry.credential)result.push({urls,username:entry.username,credential:entry.credential});
 }
 if(!result.length)throw Error('TURN unavailable');
 return result;
}
