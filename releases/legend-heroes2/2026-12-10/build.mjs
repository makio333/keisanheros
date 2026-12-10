import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {build} from 'vite';
import {runtimeArtPlugin} from './runtime-art-plugin.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const src=path.join(root,'src');
const dist=path.join(root,'dist');
const sha=data=>createHash('sha256').update(data).digest('hex');
const hostingHash=data=>sha(gzipSync(data,{level:9}));
const readJson=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const baseline=new Map((await readJson('baseline-files.json')).map(row=>[row.path,row.hash]));
const plan=await readJson('release-config.json');
const files=new Map();
async function base(file){
  const bytes=await readFile(path.join(root,'baseline',file));
  assert.equal(hostingHash(bytes),baseline.get('/'+file),'Incorrect Hosting baseline: '+file);
  return bytes.toString();
}
function replace(text,before,after,count){
  const parts=text.split(before);
  assert.equal(parts.length-1,count,'Unexpected references to '+before);
  return parts.join(after);
}
async function compile(input,stem){
  const {output}=await build({
    root:src,configFile:false,envFile:false,publicDir:false,logLevel:'warn',
    plugins:[runtimeArtPlugin(src)],
    define:Object.fromEntries(Object.entries(plan.buildFlags).map(([name,value])=>['import.meta.env.'+name,JSON.stringify(value)])),
    build:{target:'esnext',write:false,assetsInlineLimit:0,rollupOptions:{
      input:path.join(src,input),preserveEntrySignatures:'strict',
      output:{inlineDynamicImports:true,entryFileNames:'assets/'+stem+'.js'}
    }}
  });
  const chunk=output.find(file=>file.type==='chunk'&&file.isEntry);
  assert.equal(output.filter(file=>file.type==='chunk').length,1);
  const name=stem+'-'+sha(chunk.code).slice(0,16)+'.js';
  files.set('/assets/'+name,Buffer.from(chunk.code));
  const styles=[];
  for(const asset of output.filter(file=>file.type==='asset')){
    const key='/'+asset.fileName;
    const bytes=Buffer.from(asset.source);
    if(key.endsWith('.css'))styles.push(path.basename(key));
    if(baseline.has(key))assert.equal(hostingHash(bytes),baseline.get(key),'Existing asset changed: '+key);
    else files.set(key,bytes);
  }
  return {name,styles};
}
const prints=await compile('entry.js','print-update');
const auth=await compile('firebase_game_client.js','firebase_game_client');
assert.equal(auth.styles.length,1);
const {game,entry,printModule,login,loginCss}=plan.original;
const gameCode=replace(await base('assets/'+game),printModule,prints.name,1);
const gameName='game-print-'+sha(gameCode).slice(0,16)+'.js';
files.set('/assets/'+gameName,Buffer.from(gameCode));
let entryCode=await base('assets/'+entry);
entryCode=replace(entryCode,game,gameName,2);
entryCode=replace(entryCode,login,auth.name,2);
entryCode=replace(entryCode,loginCss,auth.styles[0],1);
const entryName='index-login-print-'+sha(entryCode).slice(0,16)+'.js';
files.set('/assets/'+entryName,Buffer.from(entryCode));
let html=await base('index.html');
html=replace(html,game,gameName,1);
html=replace(html,login,auth.name,1);
html=replace(html,entry,entryName,2);
files.set('/index.html',Buffer.from(html));
const marker=JSON.parse(await base('release-target.json'));
assert.equal(marker.buildFingerprint,plan.baseFingerprint);
marker.printUpdate='grade-furigana-kanji-alignment-20261210';
marker.printSourceCommit=plan.printSourceCommit;
marker.loginProviders=['oidc.line','password'];
marker.builtAt=plan.builtAt;
marker.buildFingerprint=sha([...files].map(([key,bytes])=>key+' '+sha(bytes)).sort().join('\n')).slice(0,16);
files.set('/release-target.json',Buffer.from(JSON.stringify(marker,null,2)));
const outputs=[];
for(const [key,bytes] of files){
  const out=path.join(dist,'changes',key);
  await mkdir(path.dirname(out),{recursive:true});
  await writeFile(out,bytes);
  outputs.push({path:key,hash:hostingHash(bytes),sha256:sha(bytes)});
}
await writeFile(path.join(dist,'plan.json'),JSON.stringify({
  baselineVersion:plan.baselineVersion,config:plan.config,originalFileCount:baseline.size,
  preservedOriginalFiles:baseline.size-outputs.filter(row=>baseline.has(row.path)).length,outputs
},null,2));
console.log(JSON.stringify({fingerprint:marker.buildFingerprint,print:prints.name,auth:auth.name,outputs:outputs.map(row=>row.path)}));
