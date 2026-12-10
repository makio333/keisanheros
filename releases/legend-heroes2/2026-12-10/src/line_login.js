export function preferLineBrowserLogin(navigatorLike = globalThis.navigator) {
  const ua=navigatorLike?.userAgent||'';
  return /Android|iPhone|iPad|iPod/i.test(ua)||/Macintosh/i.test(ua)&&navigatorLike?.maxTouchPoints>1;
}
export function preferLineQrLogin(navigatorLike = globalThis.navigator) {
  return !/iPhone|iPod|Android.*Mobile/i.test(navigatorLike?.userAgent || '');
}
export function createLineLoginProvider(OAuthProvider, {browserOnly = preferLineBrowserLogin(), qrFirst = false} = {}) {
  const provider = new OAuthProvider('oidc.line');
  provider.addScope('profile');
  const params = {};
  if (browserOnly) params.disable_auto_login = 'true';
  if (qrFirst) params.initial_amr_display = 'lineqr';
  if (Object.keys(params).length) provider.setCustomParameters(params);
  return provider;
}
