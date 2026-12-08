import {existsSync} from 'node:fs';
import {mkdir,copyFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {scenes} from '../src/story.mjs';
const source=process.argv[2];if(!source||!existsSync(source))throw new Error('Berikan path rekaman suara asli.');
const bin=resolve('node_modules/@remotion/compositor-win32-x64-msvc');
const probe=file=>JSON.parse(execFileSync(resolve(bin,'ffprobe.exe'),['-v','error','-show_entries','format=duration','-of','json',file],{encoding:'utf8'}));
await mkdir('public/audio',{recursive:true});await mkdir('output',{recursive:true});
execFileSync(resolve(bin,'ffmpeg.exe'),['-hide_banner','-loglevel','error','-i',source,'-vn','-ac','1','-ar','44100','-c:a','pcm_s16le','-y','public/audio/voice-original.wav']);
const duration=Number(probe('public/audio/voice-original.wav').format.duration);
const captures={};
for(const id of ['dashboard','case','orders']){
 const d=Number(probe(`public/clips/${id}.webm`).format.duration);
 captures[id]={image:`captures/${id}.png`,video:`clips/${id}.webm`,startSeconds:Math.max(0,d-5.2),durationSeconds:4.6};
}
await copyFile('../backend/.test-cache/team-production-owner.png','public/captures/team.png');
captures.team={image:'captures/team.png',video:null,startSeconds:0,durationSeconds:10};
const get=id=>structuredClone(scenes.find(s=>s.id===id));
const definitions=[
 [0,'intro',{}],
 [14.5,'problem',{}],
 [31.8,'solution',{}],
 [56.6,'autonomy',{review:'Hindari jaminan “tidak bisa dilewati”; izin tindakan diperiksa backend.'}],
 [78.4,'autonomy',{id:'scenarios',title:'Tiga jalur\npenanganan.',eyebrow:'SKEMA DEMO',points:['Jalur otomatis','Risiko tinggi','Sensor bermasalah']}],
 [86.1,'dashboard',{review:'Rekaman ini dari production; kalimat demo lokal perlu diganti.'}],
 [101.4,'dashboard',{id:'overview',title:'Enam unit. Status\nmengikuti pembacaan terbaru.',note:'Snapshot production yang direkam menampilkan enam unit Normal.'}],
 [107.3,'orders',{id:'automatic',title:'Jalur otomatis\nmenjadi work order.',review:'Cuplikan production menunjukkan data tersimpan, bukan eksekusi skenario baru.',note:'Skema otomatisasi berjalan pada pemantauan lokal yang aktif.'}],
 [133.2,'autonomy',{id:'approval',title:'Tindakan berisiko\nmenunggu manusia.',points:['Tinjau bukti dan risiko','Tahan perbaikan berisiko tinggi','Owner / supervisor memberi keputusan'],note:'Ilustrasi aturan persetujuan, bukan rekaman persetujuan baru.'}],
 [153.3,'solution',{id:'chat',title:'Keluhan lapangan\nterhubung ke kasus.',eyebrow:'ASISTEN',points:['Keluhan','Sensor','Kasus terkait','Panduan','Tindak lanjut']}],
 [161.5,'autonomy',{id:'sensor',title:'Sensor tidak valid\nperlu diperiksa.',points:['Periksa validitas pembacaan','Jangan langsung menuduh mesin rusak','Buat tiket pemeriksaan sensor'],note:'Skema alur. Tidak mematikan sensor production untuk rekaman.'}],
 [170.5,'case',{id:'history',title:'Hasil pekerjaan menjadi\nriwayat penanganan.',review:'“Belajar” berarti memperkaya pencarian riwayat, bukan melatih ulang model otomatis.'}],
 [180,'solution',{id:'architecture',title:'Policy tetap bekerja\ntanpa LLM.',eyebrow:'ARSITEKTUR',points:['React / Three.js','NestJS + tool','FastAPI ML','PostgreSQL','Gemini opsional']}],
 [197.4,'evidence',{review:'Audio menyebut 131 tes. Data terbaru 205 tes; dataset berisi 2.205 siklus.'}],
 [212.7,'limits',{}],
 [228.2,'outro',{}],
];
const voiceScenes=definitions.map(([start,id,extra],i)=>({...get(id),...extra,duration:((definitions[i+1]?.[0]??duration+3)-start)}));
// shortcut: ASR belum dikoreksi manual; subtitle final memakai alignment narasi revisi.
const subtitles=[];
const manifest={origin:'https://manualmechanic-gtnic.vercel.app',capturedAt:new Date().toISOString(),captures,audio:{music:existsSync('public/audio/cipher.mp3')?'audio/cipher.mp3':null,narration:'audio/voice-original.wav'},voice:{scenes:voiceScenes,subtitles},draft:true,recordingNote:'Original user recording with visible review annotations. Production clips are read-only snapshots; scenario diagrams are labelled separately.'};
await writeFile('public/capture-manifest.json',JSON.stringify(manifest,null,2));
await writeFile('output/audio-review.txt','Rekaman asli dipertahankan untuk preview.\n72.56–77.46: ganti jaminan absolut dengan validasi izin di backend.\n96.84–100.68: demo lokal berbeda dengan sumber rekaman production.\n101.58–106.88: snapshot terbaru memang enam Normal, namun ini bukan pemicu otomatis baru.\n176.98–179.34: riwayat dipakai retrieval, bukan pelatihan ulang otomatis.\n197.52–204.18: pastikan penyebutan 2.205 siklus; hasil ASR untuk angka belum pasti.\n204.52–211.88: jumlah tes kini 205 (123 backend + 82 frontend), bukan 131.\n');
console.log(JSON.stringify({originalSeconds:duration,previewSeconds:duration+3,scenes:voiceScenes.length,originalVoice:true,cloningUsed:false}));
