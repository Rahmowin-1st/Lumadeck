import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../assets/fonts/',import.meta.url));
await mkdir(root,{recursive:true});const hashes={};
for(const [name,path] of Object.entries({'NotoSans-Regular.ttf':'hinted/ttf/NotoSans/NotoSans-Regular.ttf','NotoSans-Bold.ttf':'hinted/ttf/NotoSans/NotoSans-Bold.ttf','NotoSerif-Regular.ttf':'hinted/ttf/NotoSerif/NotoSerif-Regular.ttf','OFL.txt':'LICENSE'})){
  let data;try{data=await readFile(root+name);}catch{
    const r=await fetch('https://raw.githubusercontent.com/notofonts/noto-fonts/main/'+path,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Font download failed: ${name} (${r.status})`);data=new Uint8Array(await r.arrayBuffer());await writeFile(root+name,data);
  }
  hashes[name]=createHash('sha256').update(data).digest('hex');console.log(name+': '+data.length+' bytes');
}
await writeFile(root+'SHA256SUMS.json',JSON.stringify(hashes,null,2)+'\n');
