import { useEffect, useState, type CSSProperties } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Freeze, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { HydraulicModel } from './HydraulicModel';
import { timeline, type scenes as Story } from './story.mjs';

type Scene = typeof Story[number] & {note?:string;review?:string};
type Capture = {image:string;video:string|null;startSeconds:number;durationSeconds:number};
export type PitchProps = {scenes:Scene[];captures:Record<string,Capture>;music:string|null;narration:string|null;audioSegments:{src:string;from:number}[];subtitles:{start:number;end:number;text:string}[];draft:boolean};
const ink='#eef4ff',muted='#9fb0cc',blue='#4d80ff',cyan='#70dbe9';
const background:CSSProperties={background:'radial-gradient(ellipse at 85% 20%,#142746 0%,#0b1425 46%,#080e19 100%)',fontFamily:'Inter, sans-serif',color:ink};
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const titleStyle:CSSProperties={fontWeight:800,fontSize:94,lineHeight:1.08,letterSpacing:-4,margin:0,whiteSpace:'pre-line'};

function Frame({scene,duration,captures}: {scene:Scene;duration:number;captures:PitchProps['captures']}) {
  const frame=useCurrentFrame();
  const opacity=interpolate(frame,[0,12,duration-12,duration],[0,1,1,0],clamp);
  const lift=interpolate(frame,[0,25],[30,0],clamp);
  const isApp=scene.kind==='app';
  const capture='capture' in scene && scene.capture ? captures[scene.capture] : null;
  const clipFrame=capture?Math.min(frame,Math.floor(capture.durationSeconds*30)-1):0;
  return <AbsoluteFill style={{opacity,transform:`translateY(${lift}px)`,padding:'84px 96px'}}>
    <div style={{fontSize:22,fontWeight:700,color:cyan,letterSpacing:4,marginBottom:28}}>{scene.eyebrow}</div>
    {(scene.kind==='hero'||scene.kind==='outro') ? <>
      <HydraulicModel/>
      <h1 style={{...titleStyle,width:950,position:'relative',zIndex:1,marginTop:95}}>{scene.title}</h1>
      <div style={{fontSize:29,color:muted,lineHeight:1.7,position:'absolute',left:96,bottom:155}}>{scene.kind==='hero'?'Agen AI untuk perawatan mesin hidrolik':'manualmechanic-gtnic.vercel.app'}<br/>{scene.kind==='hero'?'Tim CPEES · Daffa & Farras · Telkom University':'github.com/Daffa12777/GTNIC-'}</div>
      {scene.kind==='outro'&&<div style={{position:'absolute',bottom:62,left:96,fontSize:16,color:muted}}>Music: “Cipher” — Kevin MacLeod (incompetech.com) · CC BY 4.0 · Edited / looped / mixed</div>}
    </> : <>
      <h1 style={{...titleStyle,fontSize:isApp?60:85,letterSpacing:isApp?-2:-3,lineHeight:1.12}}>{isApp?scene.title.replace('\n',' '):scene.title}</h1>
      {isApp && capture && <div style={{position:'absolute',left:96,right:96,top:240,height:690,overflow:'hidden',borderRadius:18,boxShadow:'0 24px 75px #0008',border:'1px solid #354964'}}>
        <div style={{height:'100%',transform:`scale(${interpolate(frame,[0,duration],[1.01,1.06],clamp)})`,transformOrigin:'center 30%'}}>
          {capture.video ? <Freeze frame={clipFrame}><OffthreadVideo src={staticFile(capture.video)} muted trimBefore={Math.floor(capture.startSeconds*30)} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'top'}}/></Freeze> : <Img src={staticFile(capture.image)} style={{width:'100%',height:'100%',objectFit:'contain'}}/>}
        </div>
      </div>}
      {scene.kind==='flow'&&<div style={{display:'flex',alignItems:'center',gap:22,position:'absolute',left:96,right:96,top:490}}>{scene.points?.map((p,i)=><div key={p} style={{display:'flex',alignItems:'center',gap:22,opacity:interpolate(frame,[i*14,i*14+14],[0,1],clamp)}}><div style={{borderTop:`3px solid ${i===0?cyan:blue}`,paddingTop:36,width:255}}><div style={{fontSize:21,color:muted,marginBottom:14}}>0{i+1}</div><div style={{fontSize:37,fontWeight:600}}>{p}</div></div>{i<(scene.points?.length??0)-1&&<span style={{fontSize:35,color:muted}}>→</span>}</div>)}</div>}
      {(scene.kind==='rules'||scene.kind==='limits')&&<div style={{position:'absolute',left:96,right:120,top:410}}>{scene.points?.map((p,i)=><div key={p} style={{fontSize:37,padding:'30px 0',borderBottom:'1px solid #334259',opacity:interpolate(frame,[i*18,i*18+18],[0,1],clamp),display:'flex',gap:36}}><span style={{color:i===2?'#f6b75c':cyan,fontWeight:700}}>0{i+1}</span><span>{p}</span></div>)}</div>}
      {scene.kind==='evidence'&&<>
        <div style={{display:'flex',gap:130,marginTop:75}}>{[['2.205','siklus UCI'],['17','sensor'],['205','tes otomatis']].map(([n,label])=><div key={label}><div style={{fontSize:108,fontWeight:800,color:cyan}}>{n}</div><div style={{fontSize:26,color:muted}}>{label}</div></div>)}</div>
        <div style={{marginTop:70,fontSize:39,fontWeight:600}}>98,10–99,82% <span style={{color:muted,fontSize:28,fontWeight:400}}>rata-rata akurasi validasi 5-fold per komponen</span></div>
        <div style={{marginTop:22,color:muted,fontSize:23}}>Satu test rig · Bukan akurasi lapangan · Tes snapshot 10 November 2026</div>
      </>}
      {scene.note&&<div style={{position:'absolute',left:96,right:96,bottom:130,fontSize:25,color:cyan,lineHeight:1.5}}>{scene.note}</div>}
      {scene.review&&<div style={{position:'absolute',left:96,right:96,bottom:185,fontSize:24,color:'#ffce82',background:'#251c17ed',padding:'16px 22px',borderLeft:'4px solid #ffb65e'}}>Catatan revisi audio · {scene.review}</div>}
    </>}
  </AbsoluteFill>;
}

export function Pitch(props:PitchProps) {
  const frame=useCurrentFrame(),{fps,durationInFrames}=useVideoConfig();
  const [fontHandle]=useState(()=>delayRender('Memuat font lokal'));
  useEffect(()=>{document.fonts.ready.then(()=>continueRender(fontHandle));},[fontHandle]);
  const cuts=timeline(props.scenes);
  const active=cuts.find(s=>frame>=s.from&&frame<s.from+s.durationInFrames)??cuts[0];
  const line=props.subtitles.find(s=>frame/fps>=s.start&&frame/fps<s.end);
  const fade=interpolate(frame,[0,45,durationInFrames-60,durationInFrames],[0,1,1,0],clamp);
  return <AbsoluteFill style={background}>
    <div style={{position:'absolute',left:0,top:0,width:`${frame/durationInFrames*100}%`,height:5,background:blue}}/>
    {cuts.map(scene=><Sequence key={scene.id} from={scene.from} durationInFrames={scene.durationInFrames}><Frame scene={scene} duration={scene.durationInFrames} captures={props.captures}/></Sequence>)}
    {props.music&&<Audio src={staticFile(props.music)} loop volume={fade*(props.narration||props.audioSegments.length?0.08:0.16)}/>}
    {props.narration&&<Audio src={staticFile(props.narration)} volume={1}/>}
    {props.audioSegments.map(part=><Sequence key={part.src} from={part.from}><Audio src={staticFile(part.src)} volume={1}/></Sequence>)}
    <div style={{position:'absolute',right:65,top:34,fontSize:16,color:muted,letterSpacing:1}}>{props.draft?'PRATINJAU · SUARA ASLI':'TIM CPEES · GTNIC 2026'}</div>
    {!['hero','outro'].includes(active.kind)&&<div style={{position:'absolute',left:96,right:96,bottom:55,fontSize:17,color:muted,display:'flex',justifyContent:'space-between'}}><span>{active.kind==='app'?'Rekaman aplikasi production · data demo':'Skema dan penjelasan produk'}</span><span>ManualMechanic</span></div>}
    {line&&<div style={{position:'absolute',left:180,right:180,bottom:82,textAlign:'center',fontSize:29,lineHeight:1.45,color:'#fff',textShadow:'0 2px 6px #000'}}><span style={{background:'#080e19e8',boxDecorationBreak:'clone',padding:'9px 18px',borderRadius:8}}>{line.text}</span></div>}
  </AbsoluteFill>;
}
