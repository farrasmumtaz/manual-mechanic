import {existsSync,writeFileSync} from 'node:fs';
if(!existsSync('.env')) writeFileSync('.env','ELEVENLABS_API_KEY=\nELEVENLABS_VOICE_ID=\nELEVENLABS_MODEL_ID=eleven_multilingual_v2\n',{flag:'wx'});
process.loadEnvFile('.env');
console.log(JSON.stringify({apiKeyConfigured:Boolean(process.env.ELEVENLABS_API_KEY?.trim()),voiceIdConfigured:Boolean(process.env.ELEVENLABS_VOICE_ID?.trim()),model:process.env.ELEVENLABS_MODEL_ID||'eleven_multilingual_v2'}));
