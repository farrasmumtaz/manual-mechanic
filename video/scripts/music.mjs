import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const url='https://incompetech.com/music/royalty-free/mp3-royaltyfree/Cipher2.mp3';
await mkdir('public/audio',{recursive:true});
const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
if(!response.ok) throw new Error(`Music download failed: HTTP ${response.status}`);
const bytes=Buffer.from(await response.arrayBuffer());
if(bytes.length<100000 || bytes.subarray(0,20).toString().includes('<html')) throw new Error('Music response is not audio.');
await writeFile('public/audio/cipher.mp3',bytes);
await writeFile('public/audio/music-source.json',JSON.stringify({title:'Cipher',artist:'Kevin MacLeod',url,track:'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100844',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',credit:'"Cipher" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License.',modifications:'Trimmed, looped, faded, and mixed below narration.',sha256:createHash('sha256').update(bytes).digest('hex'),downloadedAt:new Date().toISOString()},null,2));
try{const file='public/capture-manifest.json',manifest=JSON.parse(await readFile(file,'utf8'));manifest.audio.music='audio/cipher.mp3';await writeFile(file,JSON.stringify(manifest,null,2));}catch(error){if(error.code!=='ENOENT')throw error;}
console.log(JSON.stringify({music:'Cipher',artist:'Kevin MacLeod',creditRequired:true,bytes:bytes.length}));
