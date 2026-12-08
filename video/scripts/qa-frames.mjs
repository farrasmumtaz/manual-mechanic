import {bundle} from '@remotion/bundler';
import {openBrowser,selectComposition,renderStill} from '@remotion/renderer';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {timeline} from '../src/story.mjs';

await mkdir('output/frames',{recursive:true});
const serveUrl=await bundle({entryPoint:resolve('src/index.ts'),outDir:resolve('private/render-bundle')});
const browser=await openBrowser('chrome',{chromiumOptions:{gl:'angle'}});
try{
 const composition=await selectComposition({serveUrl,id:'ManualMechanic',puppeteerInstance:browser});
 const cuts=timeline(composition.props.scenes);
 for(const scene of cuts){
  const frame=scene.from+Math.min(Math.round(scene.durationInFrames*.5),120);
  await renderStill({composition,serveUrl,puppeteerInstance:browser,frame,output:`output/frames/${scene.id}.png`,imageFormat:'png',chromiumOptions:{gl:'angle'},logLevel:'error'});
  console.log(JSON.stringify({frame:scene.id,at:frame}));
 }
 await writeFile('output/frame-index.json',JSON.stringify(cuts.map(s=>({id:s.id,from:s.from,duration:s.durationInFrames})),null,2));
}finally{await browser.close({silent:true});}
