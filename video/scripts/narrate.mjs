import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {scenes,fps,timeline} from '../src/story.mjs';
import {audioConfig,captionsFromAlignment,validateOwnVoice} from './audio-utils.mjs';

try {
 if(existsSync('.env'))process.loadEnvFile('.env');
 const {key,voiceId,model}=audioConfig(process.env);
 const manifest=JSON.parse(await readFile('public/capture-manifest.json','utf8'));
 const voiceResponse=await fetch(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(voiceId)}`,{headers:{'xi-api-key':key},signal:AbortSignal.timeout(30000)});
 if(!voiceResponse.ok)throw new Error(`Metadata suara tidak dapat diakses (HTTP ${voiceResponse.status}). Periksa izin key untuk membaca suara.`);
 validateOwnVoice(await voiceResponse.json());
 await mkdir('private/elevenlabs',{recursive:true});await mkdir('public/audio',{recursive:true});
 const items=[];const alignments=[];
 console.log(JSON.stringify({generatingScenes:scenes.length,characters:scenes.reduce((n,s)=>n+s.narration.length,0),ownClone:true,usingExistingCredits:true}));
 for(let i=0;i<scenes.length;i++){
  const scene=scenes[i];
  const fingerprint=createHash('sha256').update(JSON.stringify({text:scene.narration,voiceId,model,settings:'pitch-v1'})).digest('hex');
  const cache=`private/elevenlabs/${fingerprint}.json`,audio=`public/audio/voice-${scene.id}-${fingerprint.slice(0,8)}.mp3`;
  let response;const cached=existsSync(cache);
  if(cached)response=JSON.parse(await readFile(cache,'utf8'));
  else {
   const r=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps`,{
    method:'POST',headers:{'xi-api-key':key,'content-type':'application/json'},signal:AbortSignal.timeout(150000),
    body:JSON.stringify({text:scene.narration,model_id:model,previous_text:scenes[i-1]?.narration,next_text:scenes[i+1]?.narration,voice_settings:{stability:.55,similarity_boost:.85,style:.12,use_speaker_boost:true,speed:1.06}}),
   });
   if(!r.ok)throw new Error(`Generasi audio ${scene.id} gagal (HTTP ${r.status}). Tidak diulang otomatis agar tidak menggandakan pemakaian kredit.`);
   response=await r.json();
   if(typeof response.audio_base64!=='string'||!response.audio_base64.length)throw new Error('Respons audio ElevenLabs kosong.');
   captionsFromAlignment(response.normalized_alignment??response.alignment);
   await writeFile(cache,JSON.stringify(response));
  }
  await writeFile(audio,Buffer.from(response.audio_base64,'base64'));
  const metadata=JSON.parse(execFileSync(resolve('node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe'),['-v','error','-show_entries','format=duration','-of','json',audio],{encoding:'utf8'}));
  const duration=Number(metadata.format.duration);
  if(!Number.isFinite(duration)||duration<1||duration>120)throw new Error(`Durasi audio ${scene.id} tidak wajar.`);
  items.push({...scene,duration:Math.max(scene.duration,duration+.6),audio:audio.replace('public/','')});
  alignments.push(response.normalized_alignment??response.alignment);
  console.log(JSON.stringify({scene:scene.id,seconds:Math.round(duration*10)/10,cached}));
 }
 const cuts=timeline(items);const total=cuts.reduce((n,s)=>n+s.durationInFrames,0)/fps;
 if(total>300)throw new Error(`Narasi ${Math.round(total)} detik melebihi batas 5 menit; sesuaikan naskah sebelum render.`);
 const audioSegments=cuts.map(s=>({src:s.audio,from:s.from}));
 const subtitles=cuts.flatMap((s,i)=>captionsFromAlignment(alignments[i],s.from/fps));
 manifest.audio.narration=null;manifest.voice={scenes:items,subtitles,audioSegments};manifest.draft=false;
 await writeFile('public/capture-manifest.json',JSON.stringify(manifest,null,2));
 await writeFile('output/naskah-revisi.txt',items.map((s,i)=>`${i+1}. ${s.title.replaceAll('\n',' ')}\n${s.narration}\n`).join('\n'));
 console.log(JSON.stringify({ready:true,durationSeconds:total,scenes:items.length,voiceType:'user-owned-clone',apiKeyPrinted:false}));
}catch(error){console.error(error instanceof Error?error.message:'Generasi narasi gagal.');process.exitCode=1;}
