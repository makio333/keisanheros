import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
const {chromium} = await import(homedir()+'/.codex/skills/develop-web-game/node_modules/playwright/index.mjs');

const modules = {
  'firebase/app': 'export const initializeApp=()=>({});',
  'firebase/auth': `
    const auth={currentUser:null}, observers=new Set();
    const user=(uid,provider)=>({
      uid,email:provider==='password'?'player@example.test':null,
      emailVerified:provider!=='oidc.line' && (uid!=='new-account'||sessionStorage.getItem('verified')==='yes'),providerData:[{providerId:provider}],
      async getIdTokenResult(){return {claims:{email_verified:this.emailVerified,firebase:{sign_in_provider:provider}}};},
      getIdToken:async()=>'fixture'
    });
    function set(uid,provider) {
      auth.currentUser=uid?user(uid,provider):null;
      if(uid)sessionStorage.setItem('fixture-session',JSON.stringify([uid,provider]));
      else sessionStorage.removeItem('fixture-session');
      for(const cb of observers)cb(auth.currentUser);
    }
    const saved=sessionStorage.getItem('fixture-session');
    if(saved)set(...JSON.parse(saved));
    export const getAuth=()=>auth;
    export function onAuthStateChanged(_auth,cb){observers.add(cb);queueMicrotask(()=>cb(auth.currentUser));return ()=>observers.delete(cb);}
    export class OAuthProvider {
      constructor(id){this.id=id;}
      addScope(scope){this.scope=scope;}
      setCustomParameters(params){this.params=params;}
    }
    export const signInWithPopup=async(a,p)=>{
      if(p.id!=='oidc.line'||p.scope!=='profile')throw Error('Unexpected provider');
      window.lineParams=p.params;
      if(window.cancelPopup)throw Object.assign(Error(),{code:'auth/popup-closed-by-user'});
      set(window.lineUid||'fixture-line',p.id);
    };
    export const linkWithPopup=async(u,p)=>{if(auth.currentUser!==u)throw Error('Account changed');set(u.uid,p.id);};
    export const signOut=async()=>set(null);
    export const reload=async u=>{if(u.uid==='new-account')u.emailVerified=sessionStorage.getItem('verified')==='yes';};
    export class EmailAuthProvider{static credential(email,password){return {email,password};}};export class GoogleAuthProvider{};
    export async function signInWithEmailAndPassword(a,email,password){
      if(email!=='player@example.test'||password!=='fixture-pass')throw Object.assign(Error(),{code:'auth/invalid-credential'});
      set('fixture-email','password');return {user:a.currentUser};
    }
    export async function createUserWithEmailAndPassword(a,email,password){
      if(email!=='new@example.test'||password!=='new-fixture')throw Error('Unexpected fixture registration');
      set('new-account','password');return {user:a.currentUser};
    }
    export const sendEmailVerification=async u=>{if(auth.currentUser!==u)throw Error('Wrong verification user');window.sentVerification=(window.sentVerification||0)+1;};
    export const sendPasswordResetEmail=async(a,email)=>window.resetEmail=email;
    export const verifyBeforeUpdateEmail=createDisabled(),linkWithCredential=createDisabled();
    function createDisabled(){return ()=>{throw Error('Unexpected alternate login')}}
  `,
  'firebase/firestore': `
    export const getFirestore=()=>({}),doc=(_db,...p)=>p.join('/'),collection=doc;
    export const getDocFromServer=async(path)=>{window.readPaths.push(path);return {exists:()=>false}};
    export const getDocsFromServer=async(path)=>{
      window.readPaths.push(path);
      const level={'privateGame/fixture-line/saves':7,'privateGame/fixture-email/saves':11}[path];
      const docs=level?[{id:'fixture-slot',data:()=>({ownerUid:path.split('/')[1],revision:3,gameData:JSON.stringify({playerName:'テスト勇者',player:{lvl:level}})})}]:[];
      return {docs,size:docs.length};
    };
    export const runTransaction=()=>{throw Error('Unexpected fixture save write')};
  `
};
const root=fileURLToPath(new URL('../',import.meta.url));
const fixtureHtml='<!doctype html><html lang="ja"><body><div id="screen-title"><div class="menu-grid"></div></div><script type="module">window.readPaths=[];const {initializeFirebaseGameClient}=await import("/firebase_game_client.js");await initializeFirebaseGameClient();</script></body></html>';
const server=await createServer({root,configFile:false,publicDir:false,logLevel:'error',optimizeDeps:{entries:['firebase_game_client.js']},server:{host:'127.0.0.1',port:0},
  define:Object.fromEntries(Object.entries({VITE_GAME_LINE_AND_EMAIL:'1',VITE_LINE_OIDC_ENABLED:'1',VITE_FIREBASE_SALES:'0',VITE_MIGRATION_IMPORT_ENABLED:'0'}).map(([k,v])=>['import.meta.env.'+k,JSON.stringify(v)])),
  plugins:[{name:'line-gate-fixture',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id;},load(id){if(id.startsWith('\0'))return modules[id.slice(1)];},
    configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(fixtureHtml);}else next();});}}]});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
async function open(options={}) {
  const page=await browser.newPage(options);
  await page.route('**/*',route=>{
    const path=new URL(route.request().url());
    if(path.origin!==url)return route.abort();
    if(path.pathname==='/api/raid-game')return route.fulfill({json:{result:true}});
    return route.continue();
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.locator('#migration-line').waitFor();
  assert.equal(await page.locator('#migration-google').count(),0);
  assert.equal(await page.locator('#migration-email-form').isVisible(),false);
  await page.getByText('メールアドレスでログイン・新規登録',{exact:true}).waitFor();
  return page;
}
try {
  const page=await open();
  await page.evaluate(()=>window.cancelPopup=true);
  await page.locator('#migration-line').click();
  await page.getByText('ログインがキャンセルされました。').waitFor();
  assert.deepEqual(await page.evaluate(()=>readPaths),[]);
  await page.evaluate(()=>window.cancelPopup=false);
  await page.locator('#migration-line').click();
  await page.getByRole('button',{name:'セーブを選んで遊ぶ'}).click();
  await page.waitForFunction(()=>window.AccountSession?.initialSlots[0]?.gameState.player.lvl===7);
  assert.equal(await page.evaluate(()=>lineParams.initial_amr_display),'lineqr');
  await page.reload();
  await page.waitForFunction(()=>window.AccountSession?.accountId==='fixture-line');
  await page.locator('#btn-firebase-account').click();
  await page.locator('#migration-logout').click();
  await page.locator('#migration-line').waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('fixture-session')),null);
  await page.locator('.game-email-options summary').click();
  await page.locator('#migration-email').fill('player@example.test');
  await page.locator('#migration-reset').click();
  await page.waitForFunction(()=>window.resetEmail==='player@example.test');
  await page.locator('#migration-password').fill('incorrect');
  await page.getByRole('button',{name:'メールでログイン',exact:true}).click();
  await page.getByText('メールアドレスかパスワードを確認してください。').waitFor();
  await page.locator('#migration-password').fill('fixture-pass');
  await page.getByRole('button',{name:'メールでログイン',exact:true}).click();
  await page.getByRole('button',{name:'セーブを選んで遊ぶ'}).click();
  await page.waitForFunction(()=>window.AccountSession?.initialSlots[0]?.gameState.player.lvl===11);
  await page.reload();
  await page.waitForFunction(()=>window.AccountSession?.accountId==='fixture-email');
  assert.ok((await page.evaluate(()=>readPaths)).every(path=>path.includes('/fixture-email/')));
  await page.locator('#btn-firebase-account').click();
  await page.locator('#migration-link-line').click();
  await page.getByText('同じ保存先にログイン方法を追加しました。').waitFor();
  assert.equal(await page.evaluate(()=>window.AccountSession.accountId),'fixture-email');
  const fresh=await open();
  await fresh.locator('.game-email-options summary').click();
  await fresh.locator('#migration-email').fill('new@example.test');
  await fresh.locator('#migration-password').fill('new-fixture');
  await fresh.locator('#migration-register').click();
  await fresh.locator('#migration-resend-email').waitFor();
  await fresh.waitForFunction(()=>window.sentVerification===1);
  await fresh.locator('#migration-resend-email').click();
  await fresh.waitForFunction(()=>window.sentVerification===2);
  await fresh.locator('#migration-refresh').click();
  assert.deepEqual(await fresh.evaluate(()=>readPaths),[]);
  assert.equal(await fresh.locator('#firebase-enter-game').isVisible(),false);
  await fresh.evaluate(()=>sessionStorage.setItem('verified','yes'));
  await fresh.locator('#migration-refresh').click();
  await fresh.getByRole('button',{name:'ゲームをはじめる'}).click();
  await fresh.waitForFunction(()=>window.AccountSession?.accountId==='new-account');
  const google=await open();
  await google.evaluate(()=>sessionStorage.setItem('fixture-session',JSON.stringify(['fixture-google','google.com'])));
  await google.reload();
  await google.getByRole('button',{name:'このセーブにLINEを連携する'}).click();
  await google.getByRole('button',{name:'ゲームをはじめる'}).click();
  await google.waitForFunction(()=>window.AccountSession?.accountId==='fixture-google');
  for(const [ua,qr] of [['iPhone Mobile Safari',false],['iPad Mobile Safari',true],['Android Tablet Chrome',true]]) {
    const mobile=await open({userAgent:ua,viewport:{width:390,height:844}});
    await mobile.evaluate(()=>window.lineUid='fixture-other');
    await mobile.locator('#migration-line').click();
    await mobile.getByRole('button',{name:'ゲームをはじめる'}).click();
    await mobile.waitForFunction(()=>window.AccountSession?.summary.used===0);
    assert.deepEqual(await mobile.evaluate(()=>lineParams),qr?{disable_auto_login:'true',initial_amr_display:'lineqr'}:{disable_auto_login:'true'});
    assert.ok((await mobile.evaluate(()=>readPaths)).every(path=>path.includes('/fixture-other/')));
    await mobile.close();
  }
  const embedded=await open({userAgent:'iPhone Line/14.0'});
  await embedded.locator('#migration-line').click();
  assert.equal(await embedded.getByRole('button',{name:'ゲームのURLをコピー'}).isVisible(),true);
  assert.equal(await embedded.evaluate(()=>window.lineParams),undefined);
  assert.deepEqual(errors,[]);
  console.log('PASS LINE QR, email login and registration, verification, resend, reset, same-owner linking, isolated saves, return visit, logout and embedded browser');
} finally {await browser.close();await server.close();}
