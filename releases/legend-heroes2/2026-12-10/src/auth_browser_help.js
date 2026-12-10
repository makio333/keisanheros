export function embeddedAuthBrowser(navigatorLike=globalThis.navigator){
 const ua=navigatorLike?.userAgent||'';
 if(/\bGSA\//i.test(ua))return 'Googleアプリ';
 if(/\bLine\//i.test(ua))return 'LINE';
 if(/FBAN\/|FBAV\//i.test(ua))return 'Facebook';
 if(/Instagram/i.test(ua))return 'Instagram';
 if(/;\s*wv\)|\bTwitter\b/i.test(ua))return 'アプリ内ブラウザ';
 return null;
}
export function mountAuthBrowserHelp(root,{navigatorLike=globalThis.navigator,locationLike=globalThis.location,loginLabel='Google・LINE'}={}){
 const app=embeddedAuthBrowser(navigatorLike);
 if(!app)return {allow:()=>true};
 const document=root.ownerDocument||root;
 const box=document.createElement('aside');box.className='auth-external-browser-help';box.tabIndex=-1;
 const title=document.createElement('strong');title.textContent=`${app}内では${loginLabel}のログインを完了できない場合があります。`;
 const help=document.createElement('p');help.textContent='このページのメニューから「Safariで開く」「Chromeで開く」または「ブラウザで開く」を選んでください。下のURLをコピーして、Safari・Chromeに貼り付けても開けます。';
 const field=document.createElement('input');field.readOnly=true;field.value=new URL('/',locationLike.href).href;field.setAttribute('aria-label','Safari・Chromeで開くゲームのURL');
 const copy=document.createElement('button');copy.type='button';copy.textContent='ゲームのURLをコピー';
 copy.onclick=async()=>{try{await navigatorLike.clipboard.writeText(field.value);copy.textContent='コピーしました';}catch{field.focus();field.select();copy.textContent='URLを長押ししてコピーしてください';}};
 box.append(title,help,field,copy);root.querySelector('#migration-login')?.prepend(box);
 return {allow(){box.focus();box.scrollIntoView({block:'nearest'});return false;}};
}
