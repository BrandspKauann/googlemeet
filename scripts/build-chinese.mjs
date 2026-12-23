import {build} from 'esbuild';
import fs from 'node:fs';
await build({entryPoints:['browser-beauty/chinese-runtime.js'],outfile:'dist/chinese-runtime.js',bundle:true,format:'esm',platform:'browser',minify:true});
fs.copyFileSync('node_modules/opencc-js/LICENSE','dist/chinese-LICENSE.txt');
fs.copyFileSync('node_modules/opencc-js/THIRD_PARTY_LICENSES.md','dist/chinese-THIRD-PARTY.txt');
console.log('Conversor OpenCC 1.4.2 preparado; sem chamada externa para converter texto.');
