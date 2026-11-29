const clone=value=>structuredClone(value);
export function tableAction(table,action,index=0){
  const next=clone(table);
  if(action==='addRow'){if(next.rows.length>=6)throw new Error('A table supports up to six data rows.');next.rows.push(next.headers.map(()=>''));}
  else if(action==='addColumn'){if(next.headers.length>=5)throw new Error('A table supports up to five columns.');next.headers.push('');next.rows.forEach(row=>row.push(''));}
  else if(action==='removeRow'){if(next.rows.length<=1)throw new Error('Keep at least one data row.');if(!Number.isInteger(index)||index<0||index>=next.rows.length)throw new Error('Invalid row.');next.rows.splice(index,1);}
  else if(action==='removeColumn'){if(next.headers.length<=1)throw new Error('Keep at least one column.');if(!Number.isInteger(index)||index<0||index>=next.headers.length)throw new Error('Invalid column.');next.headers.splice(index,1);next.rows.forEach(row=>row.splice(index,1));}
  else throw new Error('Unknown table action.');return next;
}
export function pasteTable(table,text,{row=0,column=0}={}){
  if(typeof text!=='string'||text.length>4500)throw new Error('Paste a table of up to 4,500 characters.');
  const cells=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));
  if(!Number.isInteger(row)||row< -1||!Number.isInteger(column)||column<0||column+Math.max(...cells.map(r=>r.length))>5||row+cells.length>6)throw new Error('The pasted cells exceed five columns or six data rows.');
  const next=clone(table),columns=Math.max(next.headers.length,column+Math.max(...cells.map(r=>r.length)));
  while(next.headers.length<columns){next.headers.push('');next.rows.forEach(r=>r.push(''));}
  while(next.rows.length<row+cells.length)next.rows.push(next.headers.map(()=>''));
  cells.forEach((line,r)=>line.forEach((value,c)=>{const targetRow=row+r,max=targetRow===-1?65:110;if(value.length>max)throw new Error(`A pasted cell exceeds ${max} characters.`);if(targetRow===-1)next.headers[column+c]=value;else next.rows[targetRow][column+c]=value;}));
  return next;
}
