import {unzipSync, strFromU8} from 'fflate';

// Read only internal slide destinations, after the deck passed the Office loader limits.
export function readActions(bytes) {
  let size=0;
  const parts=unzipSync(bytes,{filter:entry=>{
    if(!/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(?:slide\d+\.xml|_rels\/slide\d+\.xml\.rels))$/.test(entry.name))return false;
    size+=entry.originalSize;
    if(size>32*1024*1024)throw Error('XML');
    return true;
  }});
  function xml(path){
    if(!parts[path])return null;
    const text=strFromU8(parts[path]);
    if(/<!DOCTYPE|<!ENTITY/i.test(text))return null;
    return new DOMParser().parseFromString(text,'application/xml');
  }
  const all=(root,name)=>Array.from(root?.getElementsByTagNameNS('*',name)||[]);
  const first=(root,name)=>all(root,name)[0];
  const id=node=>node?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||node?.getAttribute('r:id');
  const targets=path=>new Map(all(xml(path),'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External'&&r.getAttribute('Type')?.endsWith('/slide')&&/^(?:\/?ppt\/slides\/|(?:\.\.\/)?slides\/|\.\/)?slide\d+\.xml$/.test(r.getAttribute('Target'))).map(r=>[r.getAttribute('Id'),r.getAttribute('Target').split('/').pop()]));
  const doc=xml('ppt/presentation.xml'), rel=targets('ppt/_rels/presentation.xml.rels');
  const pages=all(first(doc,'sldIdLst'),'sldId').map(s=>rel.get(id(s)));
  const sizeNode=first(doc,'sldSz'), w=+sizeNode?.getAttribute('cx'), h=+sizeNode?.getAttribute('cy');
  if(!w||!h||pages.length>200)return [];
  const scale=Math.min(1280/w,720/h);
  return pages.map((name,index)=>{
    if(!name)return [];
    const links=targets('ppt/slides/_rels/'+name+'.rels');
    const root=first(xml('ppt/slides/'+name),'spTree'), result=[];
    for(const shape of root?.children||[]){
      if(!['sp','pic','cxnSp'].includes(shape.localName))continue;
      const link=first(first(shape,'cNvPr'),'hlinkClick');
      if(!link)continue;
      const action=link.getAttribute('action')||'';
      let to=-1;
      if(action===''||action==='ppaction://hlinksldjump'){
        const target=links.get(id(link)); if(target)to=pages.indexOf(target);
      }else if(action.startsWith('ppaction://hlinkshowjump?jump=')){
        to=({nextslide:index+1,previousslide:index-1,firstslide:0,lastslide:pages.length-1})[action.split('=')[1]];
      }
      if(!Number.isInteger(to)||to<0||to>=pages.length||to===index)continue;
      const tr=first(shape,'xfrm'),off=first(tr,'off'),ext=first(tr,'ext');
      if(!off||!ext||+tr.getAttribute('rot'))continue;
      const x=(+off.getAttribute('x')-w/2)*scale/1280+.5, y=(+off.getAttribute('y')-h/2)*scale/720+.5;
      const width=+ext.getAttribute('cx')*scale/1280,height=+ext.getAttribute('cy')*scale/720;
      if([x,y,width,height].every(Number.isFinite)&&width>0&&height>0){
        const label=all(first(shape,'txBody'),'t').map(t=>t.textContent).join('').trim().slice(0,48);
        result.push({x,y,width,height,to,label});
      }
    }
    return result.reverse();
  });
}
