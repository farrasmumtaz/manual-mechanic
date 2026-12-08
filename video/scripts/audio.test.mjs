import test from 'node:test';
import assert from 'node:assert/strict';
import {audioConfig,captionsFromAlignment,validateOwnVoice} from './audio-utils.mjs';

test('fails before a paid request when the API key or voice ID is missing',()=>{
  assert.throws(()=>audioConfig({}),/API key/);
  assert.throws(()=>audioConfig({ELEVENLABS_API_KEY:'private-test-key'}),/Voice ID/);
  assert.equal(audioConfig({ELEVENLABS_API_KEY:'private-test-key',ELEVENLABS_VOICE_ID:'ownVoice123'}).model,'eleven_multilingual_v2');
});
test('accepts only an owned clone and requires verification to be complete',()=>{
  assert.throws(()=>validateOwnVoice({category:'premade',is_owner:false}),/clone/);
  assert.throws(()=>validateOwnVoice({category:'professional',is_owner:true,voice_verification:{requires_verification:true,is_verified:false}}),/verifikasi/);
  assert.doesNotThrow(()=>validateOwnVoice({category:'cloned',is_owner:true}));
});
test('validates alignment and offsets caption timing without splitting words',()=>{
  assert.throws(()=>captionsFromAlignment({characters:['a'],character_start_times_seconds:[],character_end_times_seconds:[]}),/alignment/);
  const text='Halo, kami tim CPEES.';
  const captions=captionsFromAlignment({characters:[...text],character_start_times_seconds:[...text].map((_,i)=>i*.1),character_end_times_seconds:[...text].map((_,i)=>(i+1)*.1)},5);
  assert.equal(captions[0].text,text);
  assert.equal(captions[0].start,5);
  assert.ok(captions[0].end>captions[0].start);
});
