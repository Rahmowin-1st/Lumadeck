import { getTemplate } from './templates.mjs';
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function estimateWidth(value,size=30){return Array.from(String(value)).reduce((sum,c)=>sum+(/[MW@%ЖШЩЮ]/.test(c)?.88:/[ilI.,'’!:;| ]/.test(c)?.29:/[A-ZА-Я]/.test(c)?.64:c.codePointAt(0)>0x2fff?1:.53)*size,0);}
export function wrapText(value,width,size) {
  const lines=[];
  for(const paragraph of String(value??'').split('\n')) {
    let current='';
    for(const token of paragraph.split(/\s+/).filter(Boolean)) {
      if(estimateWidth(token,size)>width){
        if(current){lines.push(current);current='';}
        for(const letter of Array.from(token)){if(estimateWidth(current+letter,size)>width&&current){lines.push(current);current='';}current+=letter;}
      }else if(current&&estimateWidth(`${current} ${token}`,size)>width){lines.push(current);current=token;}
      else current+=(current?' ':'')+token;
    }
    lines.push(current);
  }
  return lines;
}
function fitText(value,w,h,size,min=22) {
  let lines=wrapText(value,w,size);
  while(size>min&&lines.length*size*1.24>h){size-=2;lines=wrapText(value,w,size);}
  const count=Math.max(1,Math.floor(h/(size*1.24))),overflow=lines.length>count;
  if(overflow){lines=lines.slice(0,count);lines[count-1]=lines[count-1].replace(/\s+\S*$/,'')+'…';}
  return {lines,size,overflow};
}
export function slideScene(deck,index=0) {
  const slide=deck.slides[index];if(!slide)throw new Error('Slide not found.');
  const W=1600,H=deck.aspect==='standard'?1200:900,t=getTemplate(slide.design?.template||deck.template,{...deck.brand,accent:slide.design?.accent||deck.brand?.accent}),elements=[],warnings=[];
  if(slide.design?.background)t.bg=slide.design.background;
  const rect=(x,y,w,h,fill=t.panel,rx=0,extra={})=>elements.push({type:'rect',x,y,w,h,fill,rx,...extra});
  const ellipse=(x,y,w,h,fill=t.accent,extra={})=>elements.push({type:'ellipse',x,y,w,h,fill,...extra});
  const line=(x,y,x2,y2,color=t.accent,width=2)=>elements.push({type:'line',x,y,x2,y2,color,width});
  const text=(value,x,y,w,h,size=32,options={})=>{
    if(!value)return;
    const scale=size>=24?(slide.design?.textScale||1):1,fit=fitText(value,w,h,size*scale,(options.min||22)*scale);
    if(fit.overflow)warnings.push('Some text exceeds the available space. Shorten it in the editor.');
    const font=options.font&&size>=38&&slide.design?.font&&slide.design.font!=='inherit'?slide.design.font:options.font;
    elements.push({type:'text',x,y,w,h,lines:fit.lines,size:fit.size,color:t.ink,font:'sans',weight:400,align:'left',...options,...(font?{font}:{})});
  };
  const footer=()=>{if(deck.settings?.showFooter!==false||deck.settings?.showPageNumbers!==false)line(100,H-82,1500,H-82,t.muted,.8);if(deck.settings?.showFooter!==false)text(deck.brand?.footer||deck.brand?.name||'LumaDeck',100,H-60,1140,28,18,{color:t.muted,min:16});if(deck.settings?.showPageNumbers!==false)text(String(index+1).padStart(2,'0'),1380,H-62,120,30,19,{color:t.muted,align:'right',min:16});};
  function motif(x=1080,y=230,w=350,h=350){
    if(t.motif==='grid'){for(let i=0;i<5;i++){line(x+i*w/4,y,x+i*w/4,y+h,t.accent,1.5);line(x,y+i*h/4,x+w,y+i*h/4,t.accent,1.5);}rect(x+w/4,y+h/4,w/2,h/2,t.accent);}
    else if(t.motif==='rule'){line(x,y,x,y+h,t.accent,3);line(x+38,y,x+w,y,t.accent,1.5);text('Aa',x+40,y+68,w-40,h-90,138,{font:'serif',color:t.accent,min:60});}
    else if(t.motif==='pill'){rect(x,y,w,h/2,t.accent,h/4);rect(x,y+h/2+18,w*.68,h/2-18,t.accent,h/4);ellipse(x+w*.72,y+h/2+18,w*.28,h/2-18,t.accent);}
    else {ellipse(x,y,w,h,t.accent,{opacity:.16});ellipse(x+w*.18,y+h*.18,w*.64,h*.64,t.bg,{stroke:t.accent,strokeWidth:2});if(t.motif==='orbit'){ellipse(x+w*.77,y+h*.13,45,45,t.accent);line(x-24,y+h*.75,x+w+24,y+h*.25,t.accent,3);}else ellipse(x+w*.36,y+h*.36,w*.28,h*.28,t.accent);}
  }
  const layout=slide.layout, contentY=330, contentH=H-contentY-140, body=slide.body||slide.bullets.join('\n');
  if(['cover','section','closing'].includes(layout)){
    const dark=layout==='section';
    if(dark){const sectionAccent=t.accent;rect(0,0,W,H,sectionAccent);t.ink=t.accentInk;t.muted=t.accentInk;t.accent=t.accentInk;t.bg=sectionAccent;}
    text(slide.kicker||(layout==='cover'?'YOUR NEXT GREAT IDEA':layout==='closing'?'THE NEXT CHAPTER':'A NEW PERSPECTIVE'),110,100,1100,50,23,{color:dark?t.ink:t.accent,weight:700,min:20});
    text(slide.title,110,H*.28,935,H*.34,94,{font:t.heading,weight:t.heading==='serif'?400:700,min:48});
    text(slide.body||deck.subtitle,114,H*.66,870,H*.16,31,{color:t.muted,min:24});
    motif(1140,H*.34,330,330);footer();
  }else if(layout==='statement'){
    text(slide.kicker||'THE IDEA',110,105,1300,48,23,{color:t.accent,weight:700});
    text(slide.title,110,H*.25,1320,H*.35,90,{font:t.heading,weight:t.heading==='serif'?400:700,min:46});
    rect(110,H*.65,95,7,t.accent);
    text(slide.body,110,H*.70,1210,H*.14,31,{color:t.muted,min:23});footer();
  }else{
    text(slide.kicker||'A CLEARER PERSPECTIVE',104,70,1300,36,21,{color:t.accent,weight:700,min:18});
    text(slide.title,100,125,1380,174,70,{font:t.heading,weight:t.heading==='serif'?400:700,min:38});
    if(layout==='bullets'||layout==='agenda'){
      const bullets=slide.bullets.length?slide.bullets:slide.body?[slide.body]:['Add your key points in the editor.'];
      const step=Math.min(115,contentH/bullets.length);
      bullets.forEach((b,i)=>{const y=contentY+i*step;if(layout==='agenda'){text(String(i+1).padStart(2,'0'),105,y,65,60,29,{color:t.accent,weight:700});}else{ellipse(112,y+15,11,11,t.accent);}text(b,layout==='agenda'?200:158,y,1240,step-10,34,{min:24});if(i<bullets.length-1)line(158,y+step-12,1490,y+step-12,t.panel,1);});
    }else if(['split','comparison'].includes(layout)){
      const columns=slide.columns.length?slide.columns:[{title:'The context',body:slide.body},{title:'The next step',body:slide.bullets.join('\n')}];
      const gap=28,w=(1400-gap*(columns.length-1))/columns.length;
      columns.forEach((c,i)=>{const x=100+i*(w+gap);rect(x,contentY,w,contentH,t.panel,20);rect(x+28,contentY+32,44,5,t.accent);text(c.title,x+32,contentY+72,w-64,100,36,{weight:700,font:t.heading,min:26});text([c.body,...(c.bullets||[]).map(b=>'• '+b)].filter(Boolean).join('\n\n'),x+32,contentY+184,w-64,contentH-210,29,{min:22,color:t.muted});});
    }else if(layout==='metrics'){
      const gap=24,n=slide.stats.length,w=(1400-gap*(n-1))/n;
      slide.stats.forEach((s,i)=>{const x=100+i*(w+gap);rect(x,contentY,w,contentH-90,t.panel,20);text(s.value,x+28,contentY+65,w-56,140,76,{color:t.accent,font:t.heading,weight:700,min:32});text(s.label,x+28,contentY+225,w-56,contentH-340,29,{min:22});});
      text(slide.body,105,H-205,1360,78,25,{color:t.muted,min:20});
    }else if(layout==='quote'){
      text('“',105,contentY-35,160,160,150,{font:'serif',color:t.accent,min:80});
      text(slide.quote||slide.body,270,contentY+15,1170,contentH-100,51,{font:t.heading,min:30});
      text(slide.attribution,275,H-190,1140,66,24,{color:t.muted,min:20});
    }else if(layout==='timeline'||layout==='process'){
      const n=slide.steps.length,gap=30,w=(1400-gap*(n-1))/n;
      line(130,contentY+45,1460,contentY+45,t.panel,7);
      slide.steps.forEach((s,i)=>{const x=100+i*(w+gap);ellipse(x,contentY+5,80,80,t.accent);text(String(i+1),x,contentY+21,80,48,31,{align:'center',weight:700,color:t.accentInk});text(s.label,x,contentY+125,w,112,34,{weight:700,min:24});text(s.body,x,contentY+248,w,contentH-255,27,{color:t.muted,min:22});});
    }else if(layout==='chart'&&slide.chart){
      const chart=slide.chart, cx=180,cy=contentY+35,cw=1260,ch=contentH-120, values=chart.values,n=values.length;
      if(chart.type==='proportion'){
        // A proportion chart built from editable shapes rather than raster artwork.
        const total=values.reduce((a,b)=>a+Math.max(0,b),0)||1;
        let x=130;
        values.forEach((v,i)=>{const w=Math.max(0,v)/total*1340;rect(x,cy+65,w,110,i%2?t.panel:t.accent);if(w>90)text(`${Math.round(Math.max(0,v)/total*100)}%`,x+5,cy+98,w-10,50,28,{align:'center',color:i%2?t.ink:t.accentInk,min:20});x+=w;});
        values.forEach((v,i)=>{const x=130+(i%2)*700,y=cy+215+Math.floor(i/2)*42;rect(x,y+7,14,14,i%2?t.panel:t.accent);text(`${chart.labels[i]}  ·  ${v}`,x+30,y,630,36,24,{color:t.muted,min:18});});
      }else{
        const bottom=cy+ch-42,chartH=ch-65,maximum=Math.max(...values,0)||1,minimum=Math.min(...values,0),range=maximum-minimum;
        const valueY=v=>bottom-(v-minimum)/range*chartH,zeroY=valueY(0);
        for(let i=0;i<5;i++){const v=maximum-range*i/4,y=valueY(v);line(cx,y,cx+cw,y,t.panel,1);text(String(Number(v.toPrecision(4))),75,y-10,90,30,17,{color:t.muted,min:15,align:'right'});}
        line(cx,zeroY,cx+cw,zeroY,t.muted,1.5);
        const step=cw/n;
        values.forEach((v,i)=>{const pointY=valueY(v),h=Math.abs(zeroY-pointY),x=cx+step*i+step*.18,y=Math.min(zeroY,pointY);
          if(chart.type==='line'){const px=cx+step*(i+.5);if(i)line(cx+step*(i-.5),valueY(values[i-1]),px,pointY,t.accent,4);ellipse(px-7,pointY-7,14,14,t.accent);}else rect(x,y,step*.64,h,t.accent,3);
          const insideNegative=chart.type!=='line'&&v<0&&h>45,labelY=v<0&&chart.type!=='line'&&!insideNegative?zeroY-32:pointY-32;
          text(String(v),cx+step*i,labelY,step,30,21,{color:insideNegative?t.accentInk:t.accent,align:'center',weight:700,min:17});text(chart.labels[i],cx+step*i,bottom+18,step-8,62,21,{color:t.muted,align:'center',min:17});});
      }
      text(chart.caption,110,H-160,1360,42,22,{color:t.muted,min:18});
    }else if(layout==='table'&&slide.table){
      const {headers,rows}=slide.table,cw=1400/headers.length,rh=Math.min(95,contentH/(rows.length+1));
      rect(100,contentY,1400,rh,t.accent,8);
      headers.forEach((h,i)=>text(h,116+i*cw,contentY+20,cw-32,rh-24,27,{color:t.accentInk,weight:700,min:20}));
      rows.forEach((row,r)=>{const y=contentY+(r+1)*rh;if(r%2===0)rect(100,y,1400,rh,t.panel);row.forEach((c,i)=>text(c,116+i*cw,y+17,cw-32,rh-20,25,{min:19}));});
    }
    footer();
  }
  if(slide.sourceRefs?.length)text(slide.sourceRefs.join(' · '),105,H-115,1360,27,15,{color:t.muted,min:13});
  return {width:W,height:H,background:t.bg,elements,warnings:[...new Set(warnings)],title:slide.title,notes:slide.notes||'',template:t};
}
export function sceneSvg(scene,{fontCss=''}={}) {
  const items=scene.elements.map(e=>{
    if(e.type==='rect')return `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${e.rx||0}" fill="${e.fill}" opacity="${e.opacity??1}"/>`;
    if(e.type==='ellipse')return `<ellipse cx="${e.x+e.w/2}" cy="${e.y+e.h/2}" rx="${e.w/2}" ry="${e.h/2}" fill="${e.fill}" opacity="${e.opacity??1}" stroke="${e.stroke||'none'}" stroke-width="${e.strokeWidth||0}"/>`;
    if(e.type==='line')return `<line x1="${e.x}" y1="${e.y}" x2="${e.x2}" y2="${e.y2}" stroke="${e.color}" stroke-width="${e.width}"/>`;
    const x=e.x+(e.align==='center'?e.w/2:e.align==='right'?e.w:0),anchor=e.align==='center'?'middle':e.align==='right'?'end':'start',font=e.font==='serif'?'LumaSerif, Georgia, serif':'LumaSans, Arial, sans-serif';
    return `<text fill="${e.color}" font-family="${font}" font-size="${e.size}" font-weight="${e.weight}" text-anchor="${anchor}">${e.lines.map((l,i)=>`<tspan x="${x}" y="${e.y+e.size*.86+i*e.size*1.24}">${esc(l)}</tspan>`).join('')}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" role="img" aria-label="${esc(scene.title)}"><title>${esc(scene.title)}</title>${fontCss?`<style>${fontCss}</style>`:''}<rect width="100%" height="100%" fill="${scene.background}"/>${items}</svg>`;
}
