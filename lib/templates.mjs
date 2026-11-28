export const TEMPLATES = [
  { id:'studio', name:'Studio', category:'Minimal', description:'Quiet typography. Confident green. Room to think.', bg:'#F5F6F1', ink:'#192920', muted:'#647269', accent:'#487C58', panel:'#E8EDE3', accentInk:'#FFFFFF', heading:'sans', motif:'circle' },
  { id:'editorial', name:'The Editorial', category:'Editorial', description:'A considered journal, with expressive serif headlines.', bg:'#F6F0E5', ink:'#302B27', muted:'#7A7065', accent:'#A94D36', panel:'#EAE0CF', accentInk:'#FFFFFF', heading:'serif', motif:'rule' },
  { id:'midnight', name:'After Hours', category:'Dark', description:'Midnight navy meets electric, investor-ready blue.', bg:'#10182B', ink:'#F4F6FC', muted:'#A5B3CD', accent:'#83B6FF', panel:'#1B2840', accentInk:'#10182B', heading:'sans', motif:'orbit' },
  { id:'swiss', name:'Swiss Grid', category:'Business', description:'Precision grids, strong hierarchy and a red signature.', bg:'#F7F7F3', ink:'#171B1D', muted:'#616B6C', accent:'#D94232', panel:'#E8EBE7', accentInk:'#FFFFFF', heading:'sans', motif:'grid' },
  { id:'coral', name:'Good Company', category:'Creative', description:'Warm coral and an optimistic, human personality.', bg:'#FFF2EB', ink:'#402B2A', muted:'#926F67', accent:'#D3654D', panel:'#F6DCD0', accentInk:'#FFFFFF', heading:'sans', motif:'pill' },
  { id:'aurora', name:'Aurora', category:'Dark', description:'A crisp technology story in deep violet and mint.', bg:'#211D36', ink:'#FAF8FF', muted:'#B8ACCC', accent:'#A6E9CB', panel:'#332C4E', accentInk:'#211D36', heading:'sans', motif:'orbit' },
  { id:'botanic', name:'Botanic', category:'Editorial', description:'Organic shapes and a thoughtful, natural palette.', bg:'#ECEEE1', ink:'#283F31', muted:'#6E7C65', accent:'#788A4D', panel:'#DCE2CD', accentInk:'#FFFFFF', heading:'serif', motif:'circle' },
  { id:'cobalt', name:'The Brief', category:'Business', description:'Cobalt clarity for reports, strategy and leadership.', bg:'#F0F4FC', ink:'#193158', muted:'#647B9D', accent:'#2C63CD', panel:'#DCE6F7', accentInk:'#FFFFFF', heading:'sans', motif:'grid' },
  { id:'academia', name:'Field Notes', category:'Education', description:'Warm paper, scholarly serif and calm burgundy.', bg:'#F2ECE1', ink:'#3B2D32', muted:'#7D7075', accent:'#885260', panel:'#E6DBD2', accentInk:'#FFFFFF', heading:'serif', motif:'rule' },
  { id:'brutalist', name:'Big Ideas', category:'Creative', description:'Bold black, acid yellow and unapologetic scale.', bg:'#F3F129', ink:'#1B1B17', muted:'#56552D', accent:'#1B1B17', panel:'#E1DF24', accentInk:'#F3F129', heading:'sans', motif:'grid' },
  { id:'ivory', name:'Maison', category:'Editorial', description:'Understated ivory, a fine serif and a gold accent.', bg:'#F8F5ED', ink:'#35332F', muted:'#8A8275', accent:'#AD8953', panel:'#ECE5D8', accentInk:'#FFFFFF', heading:'serif', motif:'rule' },
  { id:'play', name:'Playbook', category:'Education', description:'Friendly learning, clear steps and playful colour.', bg:'#EEF1FD', ink:'#342D5A', muted:'#777298', accent:'#7A65C8', panel:'#E1DCF3', accentInk:'#FFFFFF', heading:'sans', motif:'pill' },
  { id:'slate', name:'Blueprint', category:'Business', description:'Architectural structure for plans and product thinking.', bg:'#EAF0F1', ink:'#273D44', muted:'#6F858C', accent:'#3E7184', panel:'#D5E2E5', accentInk:'#FFFFFF', heading:'sans', motif:'grid' },
  { id:'rose', name:'Soft Signal', category:'Creative', description:'A contemporary rose palette, without the noise.', bg:'#F8EDF1', ink:'#463143', muted:'#8C7586', accent:'#AA6589', panel:'#EDD9E4', accentInk:'#FFFFFF', heading:'serif', motif:'circle' },
  { id:'terminal', name:'Signal', category:'Dark', description:'Sharp mono details and vivid green on charcoal.', bg:'#171D1B', ink:'#EAF5EE', muted:'#99AFA2', accent:'#B7E39B', panel:'#26322C', accentInk:'#171D1B', heading:'sans', motif:'grid' },
  { id:'ocean', name:'Open Water', category:'Minimal', description:'Clear blues, expansive white space and light geometry.', bg:'#EEF6F6', ink:'#1B4148', muted:'#6B8C91', accent:'#29989F', panel:'#D9ECEC', accentInk:'#FFFFFF', heading:'sans', motif:'orbit' },
];
export const TEMPLATE_CATEGORIES = ['All', ...new Set(TEMPLATES.map(t=>t.category))];
export function getTemplate(id='studio', brand={}) {
  const original=TEMPLATES.find(t=>t.id===id)||TEMPLATES[0];
  const result={...original};
  if(/^#[\da-f]{6}$/i.test(brand.accent||'')) {
    result.accent=brand.accent;
    const rgb=brand.accent.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    result.accentInk=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])>.2?'#151B18':'#FFFFFF';
  }
  return result;
}
export const LAYOUTS = ['cover','section','statement','bullets','split','comparison','metrics','quote','timeline','process','chart','table','agenda','closing'];
