import { chromium } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const origin = 'https://manualmechanic-gtnic.vercel.app';
const root = resolve(import.meta.dirname, '..');
const output = join(root, 'public');
for (const folder of ['captures','clips','models','audio']) await mkdir(join(output,folder),{recursive:true});
await copyFile(join(root,'../frontend/public/models/hydraulic-unit.glb'),join(output,'models/hydraulic-unit.glb'));
const executablePath = [process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
if(!executablePath) throw new Error('Set CHROME_PATH to an installed Chrome or Edge executable.');
const md = readFileSync(join(root,'../README.md'),'utf8');
const row=md.split(/\r?\n/).find(l=>l.startsWith('|')&&l.includes('Owner')&&l.includes('`'));
if(!row) throw new Error('Demo account row not found; configure capture account privately.');
const cells=row.split('|').slice(1,-1).map(c=>c.trim().replaceAll('`',''));
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const auth=await browser.newContext({viewport:{width:1600,height:900}});
const captures={};let loggedIn=false;
const wait=async(ms)=>new Promise(r=>setTimeout(r,ms));
try{
 const login=await auth.request.post(origin+'/api/auth/login',{headers:{'x-mm-client':'web',Origin:origin},data:{username:cells[1],password:cells[2]}});
 if(login.status()!==201) throw new Error(`Production login failed: ${login.status()}`);
 loggedIn=true;
 const overview=await auth.request.get(origin+'/api/overview');
 if(!overview.ok()) throw new Error('Production overview is not ready.');
 const data=await overview.json();
 if(!data.ml?.ok) throw new Error('Production ML is not ready; do not record an error as a healthy demo.');
 const casesResponse=await auth.request.get(origin+'/api/records/cases?pageSize=5');
 const cases=await casesResponse.json();
 const caseId=cases.items?.find(c=>c.pump_id)?.id;
 if(!caseId) throw new Error('No real case available for capture.');
 const state=await auth.storageState();
 const shots=[
  {id:'dashboard',path:'/',ready:'Peta kondisi unit',action:async page=>{await page.locator('canvas').waitFor({timeout:45000});await wait(2500);}},
  {id:'case',path:`/cases/${encodeURIComponent(caseId)}`,ready:caseId},
  {id:'orders',path:'/work-orders',ready:'Per halaman'},
  {id:'team',path:'/team',ready:'Kelola tim'},
  {id:'inventory',path:'/inventory',ready:'Stok spare part'},
  {id:'chat',path:'/assistant',ready:'Asisten lapangan',action:async page=>{
    await page.getByPlaceholder(/Tulis keluhan/).fill('Stok seal kit pompa');
    await page.getByRole('button',{name:'Kirim',exact:true}).click();
    await page.getByText('Stok: Seal kit pompa hidrolik',{exact:false}).waitFor({timeout:45000});
  }},
 ];
 for(const shot of shots){
  const context=await browser.newContext({storageState:state,viewport:{width:1600,height:900},recordVideo:{dir:join(root,'private/raw-capture'),size:{width:1600,height:900}}});
  const start=performance.now();const page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
   await page.goto(origin+shot.path,{waitUntil:'domcontentloaded',timeout:60000});
   await page.getByText(shot.ready,{exact:false}).first().waitFor({timeout:60000});
   await page.locator('[role="alert"]').filter({hasText:/Koneksi atau pemuatan gagal/}).count().then(n=>{if(n)throw new Error('Production load error');});
   if(shot.action) await shot.action(page);
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   if(shot.id==='dashboard') await page.locator('canvas').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   await wait(700);
   const startSeconds=(performance.now()-start)/1000;
   await page.screenshot({path:join(output,'captures',shot.id+'.png')});
   await wait(1400);
   if(shot.id==='dashboard') {
     const unit=page.getByRole('button',{name:/Pump-02/}).first();
     if(await unit.count()) await unit.click();
   } else if(shot.id!=='chat') await page.mouse.wheel(0,260);
   await wait(3000);
   const endSeconds=(performance.now()-start)/1000;
   if(errors.length) throw new Error(`Browser exception in ${shot.id}`);
   await context.close();
   await page.video().saveAs(join(output,'clips',shot.id+'.webm'));
   captures[shot.id]={image:`captures/${shot.id}.png`,video:`clips/${shot.id}.webm`,startSeconds:Math.max(0,startSeconds-0.2),durationSeconds:Math.max(1,endSeconds-startSeconds-0.4)};
   console.log(JSON.stringify({captured:shot.id,readOnly:true}));
  }finally{await context.close().catch(()=>{});}
 }
 await writeFile(join(output,'capture-manifest.json'),JSON.stringify({origin,capturedAt:new Date().toISOString(),captures,audio:{music:null,narration:null},units:data.pumps.length,caseId,recordingNote:'Production data. No WO, stock, assignment, user role, case or scenario was changed for the capture.'},null,2));
}finally{
 if(loggedIn) await auth.request.post(origin+'/api/auth/logout',{headers:{'x-mm-client':'web',Origin:origin},data:{}}).catch(()=>{});
 await auth.close();await browser.close();
}
