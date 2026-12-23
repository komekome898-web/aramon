/* firebase/database.rules.json のアカウントまわりを、攻撃も含めて模擬環境で確かめる。
   使い方(Java 11以上が要る):
     npx firebase-tools@13 emulators:start --project demo-aramon --only database   … firebase/ で実行
     node tools/account_rules_test.mjs
   本物のデータベースには一切つながない。 */
const BASE = process.env.DB_EMULATOR || 'http://127.0.0.1:9000';
const NS = 'rules-test-' + process.pid;
import { readFileSync } from 'node:fs';
const rules = readFileSync(new URL('../firebase/database.rules.json', import.meta.url), 'utf8');

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = uid => {
  const iat = Math.floor(Date.now()/1000);
  return `${b64({ alg:'none', typ:'JWT' })}.${b64({ sub:uid, user_id:uid, iat, exp:iat+3600, auth_time:iat,
    aud:NS, iss:`https://securetoken.google.com/${NS}`, firebase:{ sign_in_provider:'anonymous', identities:{} } })}.`;
};
async function call(method, path, body, uid){
  const headers = {};
  let q = `?ns=${NS}`;
  if(uid==='owner') headers.Authorization = 'Bearer owner';
  else if(uid) q += `&auth=${token(uid)}`;
  const r = await fetch(`${BASE}/${path}.json${q}`, { method, headers, body: body===undefined ? undefined : JSON.stringify(body) });
  const v = await r.json().catch(()=>null);
  if(!r.ok && r.status!==401) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(v)}`);
  return { ok:r.ok, v };
}
const owner = (m,p,b)=> call(m,p,b,'owner');
let bad = 0, count = 0;
function is(label, got, want){
  count++;
  if(got!==want){ bad++; console.log(`✗ ${label}: ${got} (期待 ${want})`); } else console.log(`✓ ${label}`);
}
const NOW = { '.sv':'timestamp' };
const guess = (key, uid, g, n)=> call('PUT', `accountTries/${key}`, { uid, at:NOW, n, guess:g }, uid);
const bind = (key, uid, ver)=> call('PUT', `accountDevices/${key}/${uid}`, ver, uid);
const age = (key, ms)=> owner('PATCH', `accountTries/${key}`, { at: Date.now()-ms });

{
  const r = await fetch(`${BASE}/.settings/rules.json?ns=${NS}`, { method:'PUT', headers:{ Authorization:'Bearer owner' }, body:rules });
  if(!r.ok) throw new Error('ルールを読み込めません: ' + await r.text());
}
// 今あるアカウントと同じ形(ver 無し)。片方は pass が数値で入っている場合
await owner('PUT', '', { accounts:{
  taro:{ name:'taro', pass:'1234', createdAt:1, updatedAt:1, data:{ a:'1' } },
  jiro:{ name:'jiro', pass:5678, createdAt:1, updatedAt:1, data:{ a:'1' } },
}});

console.log('— 本人でない人が読む・書く');
is('一覧は読めない', (await call('GET','accounts')).ok, false);
is('未ログインで読めない', (await call('GET','accounts/taro')).ok, false);
is('匿名ログインだけでは読めない', (await call('GET','accounts/taro',undefined,'evil')).ok, false);
is('パスコードだけを指定しても読めない', (await call('GET','accounts/taro/pass',undefined,'evil')).ok, false);
is('並べ替え検索でも読めない', (await fetch(`${BASE}/accounts.json?ns=${NS}&orderBy="pass"&equalTo="1234"`)).ok, false);
is('有るかどうかは分かる', (await call('GET','accounts/taro/createdAt')).v, 1);
is('上書きできない', (await call('PUT','accounts/taro',{name:'x',pass:'0000',createdAt:1,ver:1},'evil')).ok, false);
is('印と同時に上書きもできない', (await call('PATCH','',{ 'accounts/taro':{name:'x',pass:'0000',createdAt:1,ver:1}, 'accountDevices/taro/evil':1 },'evil')).ok, false);
is('パスコードだけ変えられない', (await call('PATCH','',{ 'accounts/taro/pass':'0000','accounts/taro/ver':1,'accountDevices/taro/evil':1 },'evil')).ok, false);
is('消せない', (await call('DELETE','accounts/taro',undefined,'evil')).ok, false);
is('全部まとめて消せない', (await call('DELETE','accounts',undefined,'evil')).ok, false);
is('照合なしで印を付けられない', (await bind('taro','evil',0)).ok, false);
is('他人のuidで印を付けられない', (await call('PUT','accountDevices/taro/evil',0,'evil2')).ok, false);
is('印の一覧は読めない', (await call('GET','accountDevices/taro',undefined,'evil')).ok, false);

console.log('— 総当たり');
is('間違いを1回送れる', (await guess('taro','evil','0000',1)).ok, true);
is('間違いでは印が付かない', (await bind('taro','evil',0)).ok, false);
is('すぐ次は送れない', (await guess('taro','evil','0001',2)).ok, false);
is('別のuidに変えても送れない', (await guess('taro','evil9','0001',2)).ok, false);
is('照合を消して数え直せない', (await call('DELETE','accountTries/taro',undefined,'evil')).ok, false);
await age('taro', 4000);
is('回数をごまかせない', (await guess('taro','evil','0001',1)).ok, false);
is('時刻をごまかせない', (await call('PUT','accountTries/taro',{uid:'evil',at:1,n:2,guess:'0001'},'evil')).ok, false);
is('時間が経てば2回目', (await guess('taro','evil','0001',2)).ok, true);
await owner('PATCH','accountTries/taro',{ n:5, at:Date.now()-60000 });
is('5回間違えたら1分後でも不可', (await guess('taro','evil','0002',6)).ok, false);
await age('taro', 601000);
is('10分後なら可', (await guess('taro','evil','0002',6)).ok, true);
await owner('PATCH','accountTries/taro',{ n:20, at:Date.now()-601000 });
is('20回間違えたら10分後でも不可', (await guess('taro','evil','0003',21)).ok, false);
await age('taro', 3601000);

console.log('— 本人の引き継ぎ');
is('正しい照合を送る', (await guess('taro','me','1234',21)).ok, true);
is('他人の正しい照合に便乗できない', (await bind('taro','evil',0)).ok, false);
is('照合の中身は他人に読めない', (await call('GET','accountTries/taro/guess',undefined,'evil')).ok, false);
is('照合の全体も読めない', (await call('GET','accountTries/taro',undefined,'evil')).ok, false);
is('違うverでは印が付かない', (await bind('taro','me',7)).ok, false);
is('印が付く', (await bind('taro','me',0)).ok, true);
is('本人は回数を戻せる', (await call('DELETE','accountTries/taro',undefined,'me')).ok, true);
is('本人は読める', (await call('GET','accounts/taro',undefined,'me')).v?.data?.a, '1');
is('他人のアカウントは読めない', (await call('GET','accounts/jiro',undefined,'me')).ok, false);
is('本人は保存できる', (await call('PATCH','accounts/taro',{data:{a:'2'},updatedAt:2},'me')).ok, true);
is('変な形のパスコードは不可', (await call('PATCH','accounts/taro',{pass:'abc'},'me')).ok, false);
await guess('jiro','j','5678',1);
is('数値で入っているパスコードも通る', (await bind('jiro','j',0)).ok, true);
is('数値のままでも保存できる', (await call('PATCH','accounts/jiro',{data:{a:'2'},updatedAt:2},'j')).ok, true);

console.log('— 古いパスコードで入り込んだ端末を締め出す');
await guess('taro','thief','1234',1);
is('(漏れた番号なら入れてしまう)', (await bind('taro','thief',0)).ok, true);
is('本人が変更する', (await call('PATCH','',{ 'accounts/taro/pass':'998877','accounts/taro/ver':1,'accountDevices/taro/me':1 },'me')).ok, true);
is('本人はそのまま読める', (await call('GET','accounts/taro',undefined,'me')).ok, true);
is('入り込んだ端末は読めなくなる', (await call('GET','accounts/taro',undefined,'thief')).ok, false);
is('入り込んだ端末は書けなくなる', (await call('PATCH','accounts/taro',{updatedAt:3},'thief')).ok, false);
is('印だけ付け直せない', (await bind('taro','thief',1)).ok, false);
await age('taro', 4000);
await guess('taro','thief','1234',2);
is('古いパスコードはもう通らない', (await bind('taro','thief',1)).ok, false);

console.log('— 新規作成');
const fresh = { name:'saburo', pass:'2468', ver:1, createdAt:5, updatedAt:5, data:{ a:'1' } };
is('印なしでは作れない', (await call('PUT','accounts/saburo',fresh,'s')).ok, false);
is('未ログインでは作れない', (await call('PUT','accounts/saburo',fresh)).ok, false);
is('印と同時なら作れる', (await call('PATCH','',{ 'accounts/saburo':fresh,'accountDevices/saburo/s':1 },'s')).ok, true);
is('作った本人は読める', (await call('GET','accounts/saburo',undefined,'s')).ok, true);
is('同じ名前では作れない', (await call('PATCH','',{ 'accounts/saburo':fresh,'accountDevices/saburo/evil':1 },'evil')).ok, false);
is('無いアカウントへの照合は送れない', (await guess('nobody','evil','0000',1)).ok, false);

console.log('— ほかの場所は今までどおり');
for(const [p,v] of [['scores/a__fire',{kills:1}],['matchLogs/x',{ts:1}],['lobby/x',{status:'open',count:1}],['lobby/x/count',2],
  ['rooms/r/meta',{a:1}],['rooms/r/players/p',{a:1}],['rooms/r/rtc/a_b/x',{a:1}],['raids/r3/total',5],['raids/r3/players/a',{dmg:1}],
  ['ghosts/a',{list:[1]}],['ghostReports/a',{list:[1]}]]) is(`${p} に書ける`, (await call('PUT',p,v)).ok, true);
for(const p of ['scores','matchLogs','lobby','rooms/r','raids/r3/total','raids/r3/players','ghosts','ghostReports/a']) is(`${p} を読める`, (await call('GET',p)).ok, true);
is('募集の検索ができる', (await fetch(`${BASE}/lobby.json?ns=${NS}&orderBy="status"&equalTo="open"`)).ok, true);
is('部屋を消せる', (await call('DELETE','rooms/r')).ok, true);
is('記録の1項目を消せる', (await call('DELETE','scores/a__fire/kills')).ok, true);
is('ランキングを丸ごと消せない', (await call('DELETE','scores')).ok, false);
is('知らない場所には書けない', (await call('PUT','other',1)).ok, false);

console.log(bad ? `\n${bad}/${count} 件が期待と違います` : `\n${count} 件すべて期待どおり`);
process.exit(bad ? 1 : 0);
