import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,realpath,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const mode=process.argv[2];
assert.ok(['--stage','--publish'].includes(mode),'Use --stage or --publish');
const project='ailandgames', site='legend-heroes2';
const root=fileURLToPath(new URL('.',import.meta.url));
const readJson=async file=>JSON.parse(await readFile(path.join(root,file),'utf8'));
const plan=await readJson('dist/plan.json');
const metadata=await readJson('release-config.json');
assert.equal(plan.baselineVersion,'projects/ailandgames/sites/legend-heroes2/versions/f7f74e052b5c9c7f');
assert.deepEqual(plan.config,metadata.config);
const require=createRequire(await realpath(execFileSync('which',['firebase'],{encoding:'utf8'}).trim()));
const {getAllAccounts}=require('../auth');
const {requireAuth}=require('../requireAuth');
const {Client}=require('../apiv2');
const api=require('../hosting/api');
const account=getAllAccounts().find(account=>account.user.email==='ailandgames.jp@gmail.com');
assert.ok(account,'Sign in to Firebase CLI with the Hosting operator account.');
await requireAuth({project,...account});
const client=new Client({urlPrefix:'https://firebasehosting.googleapis.com',apiVersion:'v1beta1'});
const baseline=new Map((await readJson('baseline-files.json')).map(row=>[row.path,row.hash]));
const expected=new Map(baseline);
const uploads=new Map();
for(const file of plan.outputs){
  const bytes=await readFile(path.join(root,'dist/changes',file.path));
  const zipped=gzipSync(bytes,{level:9});
  assert.equal(createHash('sha256').update(zipped).digest('hex'),file.hash,file.path);
  expected.set(file.path,file.hash);
  uploads.set(file.hash,zipped);
}
async function verifyFiles(name,wanted){
  const actual=new Map();
  let pageToken;
  do {
    const {body}=await client.get('/'+name+'/files',{queryParams:{pageSize:1000,...(pageToken?{pageToken}:{})}});
    for(const file of body.files||[])actual.set(file.path,file.hash);
    pageToken=body.nextPageToken;
  }while(pageToken);
  assert.deepEqual(actual,wanted,'Hosting file list or hash differs');
}
async function verifyBase(){
  const channel=await api.getChannel(project,site,'live');
  assert.equal(channel.release.version.name,plan.baselineVersion,'The live release has changed.');
  assert.deepEqual(channel.release.version.config,plan.config);
}
await verifyBase();
if(mode==='--stage'){
  await verifyFiles(plan.baselineVersion,baseline);
  const version=await api.cloneVersion(site,plan.baselineVersion,false);
  const {body}=await client.post('/'+version.name+':populateFiles',{
    files:Object.fromEntries(plan.outputs.map(file=>[file.path,file.hash]))
  });
  const upload=new Client({urlPrefix:body.uploadUrl,auth:true});
  for(const hash of body.uploadRequiredHashes||[]){
    assert.ok(uploads.has(hash));
    const response=await upload.request({method:'POST',path:'/'+hash,body:Readable.from(uploads.get(hash)),responseType:'stream',resolveOnHTTPError:true});
    response.body.resume();
    assert.equal(response.status,200,'Hosting upload failed for '+hash);
  }
  await api.updateVersion(site,version.name.split('/').pop(),{status:'FINALIZED'});
  await verifyFiles(version.name,expected);
  await writeFile(path.join(root,'dist/ready.json'),JSON.stringify({name:version.name}));
  console.log('Staged',version.name,'with',expected.size,'verified files');
}else{
  const {name}=await readJson('dist/ready.json');
  const fullName=name.startsWith('sites/')?'projects/'+project+'/'+name:name;
  assert.match(fullName,/^projects\/ailandgames\/sites\/legend-heroes2\/versions\/[a-f0-9]+$/);
  const version=(await client.get('/'+name)).body;
  assert.equal(version.status,'FINALIZED');
  assert.deepEqual(version.config,plan.config);
  await verifyFiles(name,expected);
  await verifyBase();
  const release=await api.createRelease(site,'live',name,{message:'LINE and verified email login, landscape banner, and updated kanji worksheet alignment.'});
  assert.equal((await api.getChannel(project,site,'live')).release.version.name,fullName);
  await writeFile(path.join(root,'dist/published.json'),JSON.stringify({version:fullName,release:release.name,time:release.releaseTime,files:expected.size},null,2));
  console.log('Published',name,'to',site+'.web.app');
}
