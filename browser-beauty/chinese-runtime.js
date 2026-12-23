import {Converter} from 'opencc-js';
const traditional=Converter({from:'cn',to:'hk'});
const simplified=Converter({from:'hk',to:'cn'});
export function convert(text,script){return script==='traditional'?traditional(text):simplified(text);}
