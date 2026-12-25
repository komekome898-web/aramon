/* ゲーム画面を撮る場面の表。設定(films/<id>.js)の cap('場面の名前', 始まりのコマ, コマ数) から使う。
   ここに無い場面は、設定の scenes に { tpl:'battle' | 'hunt' | 'field' | 'screen', … } で足す(下の buildScene)。 */
// setup=場面を開く / begin=時計を止めた直後 / each=(f,最初の半コマか)
import { OK_SKINS, OK_BOSSES, guardMon } from './rules.js';
const SAFE=`${JSON.stringify(OK_SKINS)}.filter(i=>SSR_SKINS[i])`;
const own=`{const s=loadSkins();${SAFE}.concat(allColorSkinIds()).forEach(i=>s.owned[i]=true);saveSkins(s);const w=loadWallet();w.gold=128400;w.dia=3250;saveWallet(w);window.pushToast&&(pushToast=()=>{});}`;
const css=(t)=>`{const s=document.createElement('style');s.textContent=${JSON.stringify(t)};document.head.appendChild(s);}`;
const pre=own+css(`#netOfflineChip,#lobbyHeaderX,#offlineBanner,.net-offline,#netErrorBanner{display:none!important}`);
const nohud=css('#hud,#exploreHud,#hudTopRight,#toastFeed{display:none!important}');
const ssr=(id,y)=>({setup:pre+css('#ssrRevealOverlay button,#ssrRevealSkipBtn,#ssrRevealShareBtn{visibility:hidden!important}')+`openGachaScreen();showSsrReveal('${id}')`,wait:7000,n:72,begin:`document.getElementById('ssrRevealOverlay').classList.add('hidden');stageReturn(document.getElementById('ssrRevealArt'));showSsrReveal('${id}')`});
// 試合: 敵を前に並べて撃ち合う
const eq=(el,sk)=>sk?`{const s=loadSkins();s.owned['${sk}']=true;(s.equipped=s.equipped||{})['${el}']='${sk}';saveSkins(s);}`:'';
const battle=(o)=>({setup:pre+eq(o.el,o.sk)+`pickWeather=()=>'${o.we||'clear'}';setRealMapMode(true);game.selectedMap='${o.map}';game.selectedElement='${o.el}';game.selectedMastermonKey=null;startGame()`,waitFor:`window.__aramonMon3D.stats().live>0`,wait:9000,n:o.n||72,wait2:3000,
 begin:`game.tipTimer=0;endSummonIntro();player.moveTierUnlocked=3;player.kills=${o.k||6};player.damageDealt=1640;player.hp=player.maxHp;
  {const cx=WORLD.w*${o.px||.5},cy=WORLD.h*${o.py||.5};const p=clearObstaclePoint(cx,cy,300);player.x=p.x;player.y=p.y;player.z=groundZAt(p.x,p.y);}camState.yaw=${o.yaw||0};player.facingAngle=camState.yaw;
  const names=${JSON.stringify(o.foes)};window.__E=names.map((n,i)=>entities.find(x=>x!==player&&x.alive&&x.element===n&&!x.__u&&(x.__u=1))||entities.filter(x=>x!==player&&x.alive&&!x.__u)[i]).filter(Boolean);
  entities.forEach(e=>{if(e!==player&&!__E.includes(e)){e.x=WORLD.w*.05+Math.random()*900;e.y=WORLD.h*.05+Math.random()*900;}});
  const pos=${JSON.stringify(o.pos)};window.__pos=pos;__E.forEach((e,i)=>{const [f,s]=pos[i%pos.length],a=camState.yaw;e.x=player.x+Math.cos(a)*f-Math.sin(a)*s;e.y=player.y+Math.sin(a)*f+Math.cos(a)*s;e.z=groundZAt(e.x,e.y);e.hp=e.maxHp*(${JSON.stringify(o.hp||[.5])}[i%${(o.hp||[.5]).length}]);e.facingAngle=a+Math.PI;});
  window.__mv=(typeof movesForEntity==='function'?movesForEntity(player):(SIGNATURE_MOVES['${o.el}']));document.getElementById('toastFeed')?.replaceChildren();
  for(let i=0;i<4;i++)render();`,
 each:o.each||`(f,a)=>{const S=${JSON.stringify(o.sc)};player.hp=Math.max(player.hp,player.maxHp*.72);player.guts=100;const T=S.filter(s=>f>=s[0]-7).pop()||S[0],e=__E[T[1]];if(e){const w=Math.atan2(e.y-player.y,e.x-player.x);let d=((w-camState.yaw+Math.PI)%(6.28318)+6.28318)%6.28318-Math.PI;camState.yaw+=d*.22;player.facingAngle=camState.yaw;}if(a)for(const s of S)if(s[0]===f){const q=__E[s[1]];if(q){if(s[3]!=null)q.hp=s[3];fireMove(player,q,__mv[s[2]-1]);}}}`});
const boss=(id,dist,after,o={})=>({waitFor:`(window.__aramonMon3D.ready('${id}')|0)+(window.__aramonMon3D.ready('${o.el||'fire'}')|0)===2`,setup:pre+`game.selectedElement='${o.el||'fire'}';game.selectedMastermonKey=null;saveExploreGear({owned:['horn_head','horn_body','horn_arms'],equip:{head:'horn_head',body:'horn_body',arms:'horn_arms'}});exploreStart();exploreIntroSkip();exploreMapBakeFinish()`,wait:9000,n:o.n||72,wait2:2500,
 begin:`{const rec=exploreState.bosses.find(r=>r.bossId==='${id}'),B=window.__B=getEntity(rec.id);const a=Math.atan2(exploreState.camp.y-B.y,exploreState.camp.x-B.x)+${o.a||0};const p=clearObstaclePoint(B.x+Math.cos(a)*${dist},B.y+Math.sin(a)*${dist},60);B.exState='fight';B.exploreAsleep=false;B.facingAngle=Math.atan2(p.y-B.y,p.x-B.x);exploreState.banners.length=0;exploreState.fx.length=0;exploreState.cine=null;player.x=p.x;player.y=p.y;player.z=baseTerrainHeightAt(p.x,p.y);camState.yaw=Math.atan2(B.y-p.y,B.x-p.x);camState.pitch=${o.pitch??.10};player.facingAngle=camState.yaw;player.exploreInvulnUntil=0;player.moveTierUnlocked=3;window.__mv=SIGNATURE_MOVES['${o.el||'fire'}'];${after}}camSnap.active=false;updateCamera();for(let i=0;i<4;i++)render();`,
 each:o.each||`(f,a)=>{player.hp=player.maxHp;player.guts=100;}`});
const field=(at,o={})=>({setup:pre+nohud+`game.selectedElement='${o.el||'fire'}';game.selectedMastermonKey=null;exploreStart();exploreIntroSkip();exploreMapBakeFinish()`,wait:9000,n:o.n||60,wait2:2500,begin:`{const at=(()=>{${at}})();player.x=at.x;player.y=at.y;player.z=baseTerrainHeightAt(at.x,at.y);camState.yaw=at.yaw;camState.pitch=at.pitch??.08;player.facingAngle=at.yaw;window.__at=at;player.exploreInvulnUntil=matchTime+99;at.after&&at.after();}camSnap.active=false;updateCamera();for(let i=0;i<4;i++)render();`,
 each:o.each||`(f)=>{joystick.active=true;joystick.nx=0;joystick.ny=-1;camState.yaw=__at.yaw+Math.sin(f/40)*.10;player.facingAngle=camState.yaw;}`});
const raid=(begin,each,n=96)=>({setup:pre+(n===110?'':nohud)+`setLobbyMode('raid',{save:false});game.selectedElement='phoenix';game.selectedMastermonKey=null;raidStart(false,true)`,wait:9000,wait2:2500,n,begin,each});
const reg=(id,k=.55,p=.05)=>`const s=exploreState.camp,r=exploreRegionCircle(exploreRegion('${id}')),d=Math.atan2(r.y-s.y,r.x-s.x),p=clearObstaclePoint(r.x-Math.cos(d)*r.r*${k},r.y-Math.sin(d)*r.r*${k},120);return {x:p.x,y:p.y,yaw:d,pitch:${p}};`;
export const SC={
 title:{title:1,n:72,wait:3000},
 lobby:{setup:pre+`game.selectedElement='fire';game.selectedMastermonKey='fire';refreshLobby();renderSelectorCards()`,wait:6000,n:48},
 mode:{setup:pre+`document.getElementById('openModePickBtn').click()`,wait:3000,n:48},
 map:{setup:pre+`document.getElementById('openMapPickBtn').click()`,wait:3000,n:48},
 monlist:{setup:pre+`game.selectedElement='phoenix';openMonsterListScreen()`,wait:7000,n:72},
 gacha:{setup:pre+css('.gacha-top,#gachaButtons,#gachaBottom,#gachaPickup,#gachaCatalogRow{visibility:hidden!important}')+`window.__aramonCine.warm();document.getElementById('openGachaBtn').click()`,wait:5000,n:150,begin:`{setGachaIdleUiVisible(false);const R=['N','R','N','SR','N','SSR','N','SR','N','SSR'];gachaAnim.results=R.map((r,i)=>({rarity:r,kind:r[0]==='S'?'skin':'item',key:'seed_power'}));gachaAnim.count=10;gachaAnim.onReveal=null;gachaAnimStart('spin');}`},
 gachaidle:{date:'2026-12-30T20:00:00+09:00',setup:pre+`document.getElementById('openGachaBtn').click();setGachaMode('skin')`,wait:7000,n:48},
 gresult:{setup:pre+css('#gachaResult button,#gachaResult .share-label-btn,.share-label-btn{visibility:hidden!important}')+`document.getElementById('openGachaBtn').click();setGachaIdleUiVisible(false)`,wait:3000,n:48,begin:`showGachaResults([['phoenix_ssr','SSR'],['zeus_ssr','SSR']].map(([skinId,rarity])=>({kind:'skin',skinId,rarity})).concat(allColorSkinIds().slice(0,3).map(skinId=>({kind:'skin',skinId,rarity:'SR'})),GACHA_N_ITEMS.slice(0,5).map(key=>({kind:'item',key,rarity:'N'}))),[])`},
 ssr_zeus:ssr('zeus_ssr'),ssr_phx:ssr('phoenix_ssr'),ssr_tam:ssr('tamamo_ssr'),ssr_per:ssr('persephone_ssr'),ssr_ibl:ssr('iblees_ssr'),ssr_moc:ssr('mocchi_ssr'),ssr_gla:ssr('glacies_ssr'),ssr_kin:ssr('kintsugi_ssr'),ssr_cho:ssr('choco_ssr'),
 summon:{setup:pre+`pickWeather=()=>'sunset';setRealMapMode(true);game.selectedMap='wild';game.selectedElement='fire';game.selectedMastermonKey='fire';window.__aramonCine.warm();const g=startGame;startGame()`,waitFor:`window.__aramonMon3D.stats().live>0`,wait:6000,wait2:3000,n:118,begin:`introState.active=true;introState.timer=introState.duration=introState.duration||4.9;introState.chupiinPlayed=introState.impactDone=false;cineRoared=false`},
 win:{setup:pre+nohud+`pickWeather=()=>'sunset';setRealMapMode(true);game.selectedMap='palepale';game.selectedElement='fire';game.selectedMastermonKey='fire';startGame()`,waitFor:`window.__aramonMon3D.stats().live>0`,wait:7000,wait2:3000,n:110,begin:`endSummonIntro();introState.active=false;player.kills=12;player.damageDealt=3240;player.placement=1;entities.forEach(e=>{if(e!==player){e.x=900;e.y=900;}});for(let i=0;i<4;i++)render();`,each:`(f,a)=>{player.hp=player.maxHp;if(a&&f===2){console.error('win '+canVictoryWorld());showResult(true,1);}}`},
 result:{setup:pre+`pickWeather=()=>'sunset';setRealMapMode(true);game.selectedMap='palepale';game.selectedElement='fire';game.selectedMastermonKey='fire';startGame()`,wait:9000,wait2:2000,n:110,begin:`endSummonIntro();introState.active=false;player.kills=12;player.damageDealt=3240;player.placement=1;render();showResultNow(true,1)`},
 b_dragon:battle({el:'fire',map:'palepale',we:'sunset',foes:['rock','leaf','spark'],pos:[[420,-60],[520,190],[560,-260]],hp:[.4,.3,.35],sc:[[4,0,2],[20,0,3,30],[40,1,3,25],[58,2,3,20]]}),
 b_zeus:battle({el:'god',sk:'zeus_ssr',map:'wild',we:'night',foes:['zan','ogre','narga'],pos:[[480,-80],[520,170],[600,-240]],sc:[[4,0,3,30],[24,1,3,20],[46,2,3,20]]}),
 b_undine:battle({el:'aqua',map:'papas',we:'snow',foes:['fire','joker','suezo'],pos:[[460,60],[520,-190],[600,230]],sc:[[4,0,3,30],[24,1,3,20],[46,2,3,20]]}),
 b_phoenix:battle({el:'phoenix',sk:'phoenix_ssr',map:'kaurea',we:'ash',px:.3,py:.6,foes:['dullahan','leaf','warm'],pos:[[460,60],[520,-190],[600,230]],sc:[[4,0,3,30],[24,1,3,20],[46,2,3,20]]}),
 b_golem:battle({el:'rock',sk:'kintsugi_ssr',map:'mandy',we:'sand',foes:['pixie','spark','fox'],pos:[[460,60],[520,-190],[600,230]],sc:[[4,0,3,30],[24,1,3,20],[46,2,3,20]]}),
 b_fox:battle({el:'fox',sk:'tamamo_ssr',map:'toble',we:'night',foes:['centaur','god','aqua'],pos:[[460,60],[520,-190],[600,230]],sc:[[4,0,3,30],[24,1,3,20],[46,2,3,20]]}),
 f_meadow:field(reg('meadow')),f_frost:field(reg('frost')),f_volcano:field(reg('volcano')),f_jungle:field(reg('jungle')),
 crate:field(`const m=exploreRegionCircle(exploreRegion('meadow'));const c=exploreState.crates.filter(k=>!k.opened).sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y))[0];c.rarity='legendary';const a=Math.atan2(exploreState.spawn.y-c.y,exploreState.spawn.x-c.x);window.__c=c;const p={x:c.x+Math.cos(a)*260,y:c.y+Math.sin(a)*260};return {x:p.x,y:p.y,yaw:Math.atan2(c.y-p.y,c.x-p.x),pitch:.12};`,{n:60,each:`(f,a)=>{camState.yaw=__at.yaw;if(a&&f===10)exploreOpenCrate(__c);}`}),
 forge:{setup:pre+`openExploreForge()`,wait:6000,n:48},
 raid_open:raid(`introState.active=true;introState.duration=introState.duration||4.9;introState.timer=introState.duration;introState.chupiinPlayed=introState.impactDone=false;`,null,120),
 raid_fight:raid(`endSummonIntro();introState.active=false;{const B=raidBossEntity();window.__B=B;raidFaceBoss(B);B.hp=B.maxHp*.55;window.__mv=SIGNATURE_MOVES.phoenix;player.moveTierUnlocked=3;}`,`(f,a)=>{player.hp=player.maxHp;player.guts=100;if(a&&[6,34,62,88].includes(f))fireMove(player,__B,__mv[2]);if(a&&[20,48,74].includes(f))fireMove(player,__B,__mv[1]);}`,110),
 raid_fin:raid(`endSummonIntro();introState.active=false;{const B=raidBossEntity();raidFaceBoss(B);matchTime=142;B.hp=0;raidFinaleStart(true,()=>{});}`,null,120),
 rebirth:{setup:pre+`{const d=loadMastermons();Object.assign(d.fire,{level:100,name:'レッド'});saveMastermons(d);}`+css('.rebirth-confirm-btn{visibility:hidden!important}'),wait:6000,wait2:500,n:130,begin:`{const b=loadMastermons().fire,a=JSON.parse(JSON.stringify(b));a.rebirth=(a.rebirth||0)+1;a.rebirthCount=(a.rebirthCount||0)+1;a.level=1;try{playRebirthAnim('fire',b,a)}catch(e){console.error(e.message)}}`},
 hiden:{setup:pre+css('.rebirth-confirm-btn{visibility:hidden!important}'),wait:6000,wait2:500,n:90,begin:`playHidenAnim('fire',null,'インフェルノ','威力 <b>+20%</b>')`},
 train:{setup:pre+`openMastermonScreen();openMastermonDetail('fire');mmOpenTab('training');document.querySelector('.mm-train-btn[data-key=weight]').click()`,wait:6000,n:72,each:`(f,a)=>{if(a&&f===8)document.getElementById('mastermonExecuteTrainBtn').click();}`},
 dress:{setup:pre+`openMastermonScreen();openMastermonDetail('fire');mmOpenTab('dressup')`,wait:6000,n:60,each:`(f,a)=>{const Q={8:3,18:4,28:5,38:6};if(a&&Q[f]!=null){const t=document.querySelectorAll('.mm-skin-thumb');t[Q[f]]&&t[Q[f]].click();}}`},
 expedition:{setup:pre+`const m=loadMastermons();['phoenix','dullahan'].forEach((k,i)=>{m[k]={...m.fire,element:k,name:['ほむら','ガレオス'][i],level:40+i}});saveMastermons(m);saveExpeditions({slots:[{dest:'trail',mmKey:'fire',startAt:Date.now()-5*3600e3,done:false},{dest:'library',mmKey:'phoenix',startAt:Date.now()-3600e3,done:false},{dest:'crater',mmKey:'dullahan',startAt:Date.now()-7200e3,done:false}]});document.getElementById('openExpeditionBtn').click()`,wait:7000,n:48},
 ranking:{setup:pre+`window.__aramonFetchRanking=async()=>Object.keys(ELEMENTS).flatMap((k,i)=>[0,1].map(j=>({name:['りく','そら','ゆうき','あおい','はると','ひなた'][(i+j)%6]+(i+j),element:k,kills:19-i,damage:2400-i*90-j*20,killsNormal:19-i-j,damageNormal:2400-i*90,mastermonName:j?'ぷりん':null,rankPoint:900-i*30,rankRpSum:120-i*9,skin:i===0?'phoenix_ssr':null})));openRankingScreen()`,wait:7000,n:48},
 wait:{setup:pre+`document.getElementById('lobbyScreen').classList.remove('hidden');Object.assign(netState,{raid:false,capacity:8,hostId:'p0',isHost:true,myPlayerId:'p0',humanPlayers:Object.fromEntries(['りく','そらまめ','ゆうき','あおい','はると','ひなた'].map((n,i)=>['p'+i,{name:n,element:['suezo','phoenix','dullahan','fox','narga','spark'][i]}]))});renderLobbyPlayerList();updateLobbyWaitState();showLobbyButtonsForRole()`,wait:7000,n:48},
};

// ===== 探検PV =====
const gearSave=(set,w)=>`saveExploreGear({owned:Object.keys(EXPLORE_GEAR),equip:{weapon:'${w||set+'_weapon'}',head:'${set}_head',body:'${set}_body',arms:'${set}_arms'},lv:Object.fromEntries(Object.keys(EXPLORE_GEAR).map(k=>[k,9]))});`;
const HUNT=(x)=>`saveExploreHunt({pts:${x.pts||6000},tokens:44,clr:Object.assign({up1:1,up2:1},Object.fromEntries(EXPLORE_QUESTS.filter(q=>q.star<${x.st||5}).map(q=>[q.id,2]))),book:{gandrock:{k:18,br:9,st:4,t:154},uneb:{k:6,br:3,st:3,t:201}},sn:9,jw:{life:2,power:3,aim:1},sv:[]});`;
const hud2=css('#toastFeed,#turnLeftBtn,#turnRightBtn,#sniperAdsBtn,#sniperAmmoChip,.exp-gear-toast,#exploreGearChip{visibility:hidden!important}');
const hunt=(q,id,dist,move,o={})=>{const b=boss(id,dist,`exploreBossEngaged(B);B.exState='fight';B.hp=B.maxHp*${o.hp||.7};B.exPending=B.exCharge=B.exDive=B.exChain=null;B.exNextAttackAt=matchTime+99;exploreState.cine=null;exploreState.wild.forEach(r=>{const e=getEntity(r.id);if(e)e.exploreAsleep=true;});`+(o.after||'')+(move?`window.__go=()=>{exploreBossBeginAttack(B,exploreBossDef(B),player,'${move}');};`:'window.__go=()=>{};'),o);
 b.setup=hud2+(o.clean?css('#hud{opacity:0!important}')+`exploreDrawBossHud=()=>{};exploreDrawCompass=()=>{};`:'')+`exploreFeedPush=()=>{};`+b.setup.replace(/saveExploreGear\(\{owned:\['horn_head'.*?\}\}\);/,gearSave(o.set||'horn',o.w)).replace('exploreStart()',`exploreHuntPick='${q}';exploreStart()`);
 b.each=o.each||`(f,a)=>{player.hp=Math.max(player.hp,player.maxHp*.6);player.guts=100;if(a&&f===4)__go();if(__B.alive&&!__B.exDive){const w=Math.atan2(__B.y-player.y,__B.x-player.x);let d=((w-camState.yaw+Math.PI)%6.28318+6.28318)%6.28318-Math.PI;camState.yaw+=d*.12;player.facingAngle=camState.yaw;}${o.ex||''}}`;return b;};
Object.assign(SC,{
 q_uke:{setup:pre+HUNT({st:3,pts:1500})+`exploreHuntView.sel='n2a';openExploreHunt('quest')`,wait:9000,n:60},
 q_nine:{setup:pre+HUNT({st:9,pts:60000})+`exploreHuntView.sel='n9a';openExploreHunt('quest')`,wait:9000,n:48},
 q_week:{setup:pre+HUNT({st:7,pts:30000})+`exploreHuntView.sel='wk';openExploreHunt('quest')`,wait:9000,n:48},
 vill:field(`const V=EXPLORE_FIELD_LAYOUT.villages[0],c=Math.cos(V.ang),s=Math.sin(V.ang);return {x:V.x-c*620-s*20,y:V.y-s*620+c*20,yaw:V.ang,pitch:.05};`,{n:60}),
 r_m2:field(reg('meadow',.3,.05)),r_v2:field(reg('volcano',.3,0)),r_j2:field(reg('jungle',.3,.05)),
 r_meadow:field(reg('meadow',.8)),r_frost:field(reg('frost',.75)),r_volc:field(reg('volcano',.75)),r_jungle:field(reg('jungle',.75)),
 h_uneb:hunt('n2a','uneb',560,'burrow',{n:84,set:'horn',w:'horn_bow',ex:`joystick.active=f>26;joystick.nx=-1;joystick.ny=-.2;if(a&&f===40&&typeof tryDash==='function')try{tryDash(0)}catch(e){}`}),
 h_yuki:hunt('n7b','yukizna',980,'plume',{n:84,set:'hush',ex:`joystick.active=f>40;joystick.nx=-1;joystick.ny=0;`}),
 h_doro:hunt('n6b','doromag',1150,'roll',{n:96,set:'quake',ex:`joystick.active=f>34&&f<62;joystick.nx=1;joystick.ny=0;`}),
 h_shida:hunt('n5a','shidara',620,'reap',{n:84,set:'magma',ex:`joystick.active=f>24;joystick.nx=0;joystick.ny=1;`}),
 h_fire:hunt('n4a','uneb',760,'',{n:84,set:'magma',hp:.55,ex:`if(a&&[4,16,28,52,64].includes(f))fireMove(player,B,__mv[f%8?1:2]);`.replace('B,','__B,')}),
 h_break:hunt('n5a','shidara',760,'',{clean:1,n:60,set:'magma',ex:`if(a&&f===6){__B.hp=__B.maxHp*.55;exploreBossBreakPart(__B,exploreBossDef(__B));}`}),
 h_kill:hunt('n6b','doromag',640,'',{clean:1,n:96,set:'verdant',ex:`if(a&&f===6){__B.hp=1;applyDamage(__B,50,player,{});}`}),
 e_res:{setup:pre+HUNT({st:5})+`exploreQuestBegin('n6b');game.selectedElement='fire';const it=(k,n)=>({key:k,got:n,kept:n,lost:0,toBag:EXPLORE_MATERIALS[k].toBag||null});window.__R={reason:'quest',ratio:1,element:'fire',name:'レッド',gear:{weapon:'magma_weapon',head:'magma_head',body:'magma_body',arms:'magma_arms'},items:[it('gem_doromag',1),it('doro_shell_hi',3),it('volcano_heart',4),it('volcano_ore',7),it('frost_shard',5)],gold:1240,goldRows:[{label:'依頼の報酬',gold:600},{label:'大型の討伐',gold:640}],timeSec:412,kills:9,faints:0,breaks:2,crates:4,best:'mythic',bosses:['doromag'],hunt:{quest:'n6b',star:6,done:true,first:true,dia:20,gold:600,pts:520,tokens:4,from:{ar:29,have:375,need:550,gate:null},to:{ar:30,have:345,need:575,gate:null},best:['doromag'],opened:['h7a','n7a'],daily:true,jewels:['power','eye']}}`,wait:5000,wait2:300,n:96,begin:`exploreShowResult(__R)`},
 e_forge:{setup:pre+`saveExploreStash(Object.fromEntries(Object.keys(EXPLORE_MATERIALS).map(k=>[k,30])));saveExploreGear({owned:Object.keys(EXPLORE_GEAR).filter(k=>k!=='magma_body'),equip:{weapon:'magma_weapon',head:'magma_head',arms:'magma_arms'},lv:{magma_weapon:9,magma_head:9,magma_arms:9}});exploreForgeState.sel='magma_body';openExploreForge()`,wait:9000,n:84,each:`(f,a)=>{if(a&&f===10)document.getElementById('exploreForgeActBtn').click();}`},
});

/* 設定の scenes の1つ → 撮る場面。
   battle: { el, sk?, map, we, foes:[…], pos:[[前,右],…], hp?, sc:[[コマ,相手の番号,技の段(1〜3)],…], n }
   hunt:   { quest, boss, dist, move, set(着る装備), clean(HUDを隠す), hp, ex, n }
   field:  { region:'meadow'|'frost'|'volcano'|'jungle', k, pitch, el, n }
   screen: { setup:'画面を開く式', css?(隠したい物), begin?, each?, wait?, n }(ゲームの関数をそのまま呼ぶ) */
export function buildScene(p){
  if(p.el && p.sk) guardMon(p.sk);
  if(p.boss && !OK_BOSSES.includes(p.boss)) throw new Error(`大型「${p.boss}」は宣伝に出せません(使えるのは ${OK_BOSSES.join(' / ')})`);
  const o = p.tpl === 'battle' ? battle(p) : p.tpl === 'hunt' ? hunt(p.quest, p.boss, p.dist || 760, p.move || '', p) : p.tpl === 'field' ? field(reg(p.region, p.k ?? .55, p.pitch ?? .05), p)
    : p.tpl === 'screen' ? { wait:6000, n:48, ...p, setup:pre + (p.css ? css(p.css) : '') + p.setup } : null;
  if(!o) throw new Error('場面のひな形がありません: ' + p.tpl);
  if(p.date) o.date = p.date;
  return o;
}
export const sceneOf = (film, id)=> film.scenes?.[id] ? buildScene(film.scenes[id]) : SC[id];
