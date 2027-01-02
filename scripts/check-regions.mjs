// Local-only diagnostic. Uses the exact browser code, without a classroom,
// credentials, participant data, storage or callbacks into the application.
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const source=await readFile(new URL('../dist/region-check.js',import.meta.url),'utf8');
const names=['Hong Kong','Tóquio','Singapura','São Paulo','Virgínia do Norte'];
let complete;
const done=new Promise(resolve=>{complete=resolve;});
const view={classDiagnostics:{note:(code,fields)=>{if(code==='rtc_regions')complete(fields);}}};
runInNewContext(source,{
 window:view,fetch,AbortController,performance,
 setTimeout:(fn,ms)=>setTimeout(fn,ms===5500?0:ms),clearTimeout
});
view.regionCheck.start();
const end=setTimeout(()=>complete(null),10000);
const result=await done;
clearTimeout(end);
view.regionCheck.stop();
if(result){
 console.table(['Hk','Jp','Sg','Br','Us'].map((code,i)=>({
  Região:names[i],'HTTPS (ms)':result['probe'+code+'Ms']??'sem medição'
 })));
}
if(result?.probeBest){
 console.log('Melhor resposta HTTPS neste computador —',names[result.probeBest-1]);
 console.log('O teste mede duas consultas por região. A rota da chamada pode ser diferente.');
}else{
 console.error('Nenhuma resposta válida. Verifique a rede e o acesso aos endereços públicos de teste.');
 process.exitCode=1;
}
