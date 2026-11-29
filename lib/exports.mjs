import PptxGenJS from 'pptxgenjs';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { slideScene, sceneSvg } from './scene.mjs';
import { validateDeck } from './deck.mjs';
export {exportHtml} from './player.mjs';
const hex=c=>c.replace('#','');
const pdfColor=c=>{const v=hex(c);return rgb(parseInt(v.slice(0,2),16)/255,parseInt(v.slice(2,4),16)/255,parseInt(v.slice(4,6),16)/255);};
export async function exportPptx(input) {
  const deck=validateDeck(input),pptx=new PptxGenJS();
  pptx.defineLayout({name:'LUMADECK',width:13.333333,height:deck.aspect==='standard'?10:7.5});pptx.layout='LUMADECK';
  pptx.author='LumaDeck';pptx.subject=deck.summary||deck.subtitle;pptx.title=deck.title;pptx.company=deck.brand.name||'LumaDeck';pptx.lang=deck.language;
  pptx.theme={headFontFace:'Georgia',bodyFontFace:'Arial',lang:deck.language};
  for(let index=0;index<deck.slides.length;index++){
    const scene=slideScene(deck,index),slide=pptx.addSlide(),scale=1/120;
    slide.background={color:hex(scene.background)};
    for(const e of scene.elements){
      if(e.type==='text')slide.addText(e.lines.join('\n'),{x:e.x*scale,y:e.y*scale,w:e.w*scale,h:e.h*scale,fontFace:e.font==='serif'?'Georgia':'Arial',fontSize:e.size*.6,color:hex(e.color),bold:e.weight>=600,align:e.align,valign:'top',margin:0,breakLine:false,paraSpaceAfter:0,lineSpacingMultiple:1.04,fit:'shrink',transparency:0});
      else if(e.type==='line')slide.addShape(pptx.ShapeType.line,{x:Math.min(e.x,e.x2)*scale,y:Math.min(e.y,e.y2)*scale,w:Math.abs(e.x2-e.x)*scale,h:Math.abs(e.y2-e.y)*scale,flipV:(e.x2-e.x)*(e.y2-e.y)<0,line:{color:hex(e.color),width:e.width*.6,beginArrowType:'none',endArrowType:'none'}});
      else slide.addShape(e.type==='ellipse'?pptx.ShapeType.ellipse:e.rx?pptx.ShapeType.roundRect:pptx.ShapeType.rect,{x:e.x*scale,y:e.y*scale,w:e.w*scale,h:e.h*scale,rectRadius:(e.rx||0)*scale,fill:{color:hex(e.fill),transparency:(1-(e.opacity??1))*100},line:{color:hex(e.stroke||e.fill),transparency:e.stroke?0:100,width:(e.strokeWidth||0)*.6},radius:(e.rx||0)*scale});
    }
    slide.addNotes([deck.slides[index].notes,deck.slides[index].sourceRefs.length?'Sources: '+deck.slides[index].sourceRefs.join('\n'):''].filter(Boolean).join('\n\n'));
  }
  const buffer=await pptx.write({outputType:'uint8array',compression:true});return new Uint8Array(buffer);
}
async function browserFont(name){const response=await fetch(`/assets/fonts/${name}`);if(!response.ok)throw new Error('The export font could not be loaded. Reconnect and try again.');return new Uint8Array(await response.arrayBuffer());}
export async function exportPdf(input,{fontLoader=browserFont}={}) {
  const deck=validateDeck(input),pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
  const fontBytes=await Promise.all(['NotoSans-Regular.ttf','NotoSans-Bold.ttf','NotoSerif-Regular.ttf'].map(fontLoader));
  const [regular,bold,serif]=await Promise.all(fontBytes.map(data=>pdf.embedFont(data,{subset:true})));
  pdf.setTitle(deck.title);pdf.setAuthor(deck.brand.name||'LumaDeck');pdf.setCreator('LumaDeck Studio');pdf.setLanguage(deck.language);
  for(let index=0;index<deck.slides.length;index++){
    const scene=slideScene(deck,index),scale=.6,H=scene.height*scale,page=pdf.addPage([scene.width*scale,H]);
    page.drawRectangle({x:0,y:0,width:scene.width*scale,height:H,color:pdfColor(scene.background)});
    for(const e of scene.elements){
      if(e.type==='text'){
        const font=e.font==='serif'?serif:e.weight>=600?bold:regular;
        for(let i=0;i<e.lines.length;i++){
          const content=e.lines[i];if(!content)continue;
          let size=e.size*scale;const measured=font.widthOfTextAtSize(content,size);if(measured>e.w*scale)size*=e.w*scale/measured;
          const width=font.widthOfTextAtSize(content,size),x=e.x*scale+(e.align==='center'?(e.w*scale-width)/2:e.align==='right'?e.w*scale-width:0);
          page.drawText(content,{x,y:H-(e.y+e.size*.86+i*e.size*1.24)*scale,size,font,color:pdfColor(e.color)});
        }
      }else if(e.type==='line')page.drawLine({start:{x:e.x*scale,y:H-e.y*scale},end:{x:e.x2*scale,y:H-e.y2*scale},color:pdfColor(e.color),thickness:e.width*scale});
      else if(e.type==='ellipse')page.drawEllipse({x:(e.x+e.w/2)*scale,y:H-(e.y+e.h/2)*scale,xScale:e.w/2*scale,yScale:e.h/2*scale,color:pdfColor(e.fill),opacity:e.opacity??1,...(e.stroke?{borderColor:pdfColor(e.stroke),borderWidth:(e.strokeWidth||1)*scale}:{})});
      else page.drawRectangle({x:e.x*scale,y:H-(e.y+e.h)*scale,width:e.w*scale,height:e.h*scale,color:pdfColor(e.fill),opacity:e.opacity??1});
    }
  }
  return pdf.save();
}
export function exportSvg(deck,index){return new TextEncoder().encode(sceneSvg(slideScene(validateDeck(deck),index)));}
export function downloadBytes(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);}
export const fileName=title=>(title||'presentation').replace(/[^\p{L}\p{N}\-_ ]/gu,'').trim().replace(/\s+/g,'-').slice(0,90)||'presentation';
