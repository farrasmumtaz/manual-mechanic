export function audioConfig(env) {
  const key=env.ELEVENLABS_API_KEY?.trim(),voiceId=env.ELEVENLABS_VOICE_ID?.trim();
  if(!key) throw new Error('Isi API key di video/.env secara lokal.');
  if(!voiceId||!/^[-\w]{5,128}$/.test(voiceId)) throw new Error('Isi Voice ID clone suara kamu di video/.env.');
  return {key,voiceId,model:env.ELEVENLABS_MODEL_ID?.trim()||'eleven_multilingual_v2'};
}
export function validateOwnVoice(voice) {
  if(voice.is_owner!==true||!['cloned','professional'].includes(voice.category)) throw new Error('Voice ID harus clone suara milik akun kamu, bukan suara preset atau milik orang lain.');
  if(voice.voice_verification?.requires_verification&&!voice.voice_verification.is_verified) throw new Error('Selesaikan verifikasi suara di ElevenLabs dahulu.');
}
export function captionsFromAlignment(alignment,offset=0) {
  const chars=alignment?.characters,starts=alignment?.character_start_times_seconds,ends=alignment?.character_end_times_seconds;
  if(!Array.isArray(chars)||!Array.isArray(starts)||!Array.isArray(ends)||!chars.length||chars.length!==starts.length||chars.length!==ends.length) throw new Error('Respons alignment tidak valid.');
  const captions=[];let text='',start=0,end=0;
  const flush=()=>{if(text.trim())captions.push({start:offset+start,end:offset+end,text:text.trim()});text='';};
  for(let i=0;i<chars.length;i++) {
    if(typeof chars[i]!=='string'||!Number.isFinite(starts[i])||!Number.isFinite(ends[i])||starts[i]<0||ends[i]<starts[i]||(i&&starts[i]<starts[i-1])) throw new Error('Respons alignment tidak valid.');
    if(!text)start=starts[i];text+=chars[i];end=ends[i];
    if(/[.!?]/.test(chars[i])||(text.length>=68&&/\s/.test(chars[i])))flush();
  }
  flush();return captions;
}
