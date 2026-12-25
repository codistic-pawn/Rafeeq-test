(() => {
"use strict";

const SIZE = 9;
const $ = (id) => document.getElementById(id);
const TERRAIN = {
  plain:{icon:"♧",name:"Grassland",move:1},
  forest:{icon:"♣",name:"Old forest",move:1},
  hill:{icon:"▲",name:"Highland",move:1},
  water:{icon:"≈",name:"Water",move:99},
  mountain:{icon:"⛰",name:"Mountains",move:99},
  ruin:{icon:"⌂",name:"Old ruins",move:1}
};
const UNIT = {
  militia:{name:"Militia",icon:"⚔",hp:5,attack:2,move:2,cost:{gold:35,food:15,iron:0},upkeep:2,description:"A dependable line-holder. Cheap to raise, dangerous in numbers."},
  ranger:{name:"Ranger",icon:"➶",hp:4,attack:3,move:3,cost:{gold:50,food:10,iron:1},upkeep:2,description:"Fast and precise. Can cross rough ground and strike before the enemy reacts."},
  knight:{name:"Knight",icon:"♞",hp:8,attack:4,move:2,cost:{gold:85,food:15,iron:3},upkeep:4,description:"Armoured cavalry. Expensive, but capable of breaking a defended position."}
};
const BUILDINGS = {
  farm:{name:"Farmstead",icon:"⚒",cost:{gold:35,food:0,iron:0},description:"Produces +4 grain each council."},
  mine:{name:"Iron Mine",icon:"⬡",cost:{gold:45,food:0,iron:0},description:"Produces +2 iron each council."},
  market:{name:"Market",icon:"◇",cost:{gold:0,food:0,iron:2},description:"Produces +5 coin each council."},
  tower:{name:"Watchtower",icon:"♜",cost:{gold:45,food:0,iron:2},description:"Defends its tile and reveals nearby ground."}
};
const state = {
  turn:1, phase:"player", resources:{gold:110,food:75,iron:5,renown:0},
  map:[], units:[], selected:null, reachable:[], log:[], sound:true,
  gameOver:false, season:0, controlled:0, enemyControlled:0, won:false
};
let toastTimer = null;
let audioCtx = null;

function rand(seed){let x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function key(x,y){return x+","+y}
function tileAt(x,y){return x>=0&&y>=0&&x<SIZE&&y<SIZE?state.map[y][x]:null}
function unitAt(x,y){return state.units.find(u=>u.x===x&&u.y===y&&u.hp>0)}
function ownerName(owner){return owner==="player"?"Your domain":owner==="enemy"?"Rival domain":"Unclaimed"}
function addLog(message){state.log.unshift(message);state.log=state.log.slice(0,7);renderLog()}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2100)}
function beep(freq=420,duration=.07){if(!state.sound)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type="sine";o.frequency.value=freq;g.gain.setValueAtTime(.045,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch(e){}}

function makeMap(){
  const map=[];
  for(let y=0;y<SIZE;y++){const row=[];for(let x=0;x<SIZE;x++){
    const edge=Math.min(x,y,SIZE-1-x,SIZE-1-y);
    let terrain="plain",r=rand(x*13+y*19+4);
    if((x===4&&y===4)||(x===1&&y===1)||(x===7&&y===7))terrain="ruin";
    else if(r<.10)terrain="water";else if(r<.22)terrain="forest";else if(r<.31)terrain="hill";else if(r<.37)terrain="mountain";
    if((x===0||x===8||y===0||y===8)&&terrain==="water")terrain="plain";
    row.push({x,y,terrain,owner:null,site:null,building:null,capital:null});
  }map.push(row)}
  const set=(x,y,props)=>Object.assign(map[y][x],props);
  // A connected central corridor keeps both capitals reachable.
  [[4,0],[4,1],[4,2],[4,3],[4,4],[4,5],[4,6],[4,7],[4,8],[3,4],[5,4],[2,4],[6,4]].forEach(([x,y])=>{if(map[y][x].terrain==="water"||map[y][x].terrain==="mountain")map[y][x].terrain="plain"});
  set(1,1,{terrain:"ruin",site:"capital",capital:"player",owner:"player",building:"keep"});
  set(7,7,{terrain:"ruin",site:"capital",capital:"enemy",owner:"enemy",building:"keep"});
  set(4,2,{site:"village",owner:null});set(2,4,{site:"village",owner:null});set(6,4,{site:"village",owner:null});set(4,6,{site:"village",owner:null});
  set(3,2,{site:"shrine",owner:null});set(5,6,{site:"shrine",owner:null});
  set(2,6,{site:"iron",owner:null});set(6,2,{site:"iron",owner:null});
  // Guarantee traversable routes around map edges.
  for(let i=1;i<8;i++){if(map[1][i].terrain==="water"||map[1][i].terrain==="mountain")map[1][i].terrain="plain";if(map[7][i].terrain==="water"||map[7][i].terrain==="mountain")map[7][i].terrain="plain"}
  return map;
}
function addUnit(type,owner,x,y){
  const base=UNIT[type];state.units.push({id:owner+"-"+type+"-"+Math.random().toString(36).slice(2,8),type,owner,x,y,hp:base.hp,maxHp:base.hp,moved:false,acted:false});
}
function init(){
  state.turn=1;state.phase="player";state.resources={gold:110,food:75,iron:5,renown:0};state.map=makeMap();state.units=[];state.selected=null;state.reachable=[];state.log=[];state.gameOver=false;state.season=0;
  addUnit("militia","player",1,2);addUnit("ranger","player",2,1);addUnit("militia","enemy",7,6);addUnit("ranger","enemy",6,7);
  addLog("The council is assembled. Your first orders await.");
  addLog("Scouts report a rival keep beyond the eastern ridge.");
  $("title-screen").classList.add("hidden");$("result-screen").classList.add("hidden");$("game-screen").classList.remove("hidden");
  render();beep(520,.12);
}
function neighbors(x,y){return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(([a,b])=>a>=0&&b>=0&&a<SIZE&&b<SIZE)}
function distance(a,b){return Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
function reachableFor(unit){
  const seen=new Map([[key(unit.x,unit.y),0]]),queue=[[unit.x,unit.y,0]];
  while(queue.length){const [x,y,d]=queue.shift();if(d>=UNIT[unit.type].move)continue;
    for(const [nx,ny] of neighbors(x,y)){const t=tileAt(nx,ny);if(!t||TERRAIN[t.terrain].move>=99||unitAt(nx,ny))continue;const nd=d+TERRAIN[t.terrain].move;if(nd>UNIT[unit.type].move)continue;const k=key(nx,ny);if(!seen.has(k)||seen.get(k)>nd){seen.set(k,nd);queue.push([nx,ny,nd])}}
  }
  return [...seen.keys()].filter(k=>k!==key(unit.x,unit.y));
}
function selectTile(x,y){
  const u=unitAt(x,y),t=tileAt(x,y);
  if(state.phase!=="player"||state.gameOver)return;
  if(u&&u.owner==="player"){state.selected={kind:"unit",id:u.id};state.reachable=u.moved?[]:reachableFor(u)}
  else{state.selected={kind:"tile",x,y};state.reachable=[]}
  render();
}
function selectedUnit(){return state.selected?.kind==="unit"?state.units.find(u=>u.id===state.selected.id):null}
function selectedTile(){return state.selected?.kind==="tile"?tileAt(state.selected.x,state.selected.y):null}
function selectDescription(t){
  if(!t)return {title:"The Province",description:"Select a territory, settlement, or unit to inspect it.",stats:[]};
  const stats=[["GROUND",TERRAIN[t.terrain].name.toUpperCase()],["CONTROL",ownerName(t.owner).toUpperCase()]];
  if(t.site==="capital")return {title:t.capital==="player"?"The Sunward Keep":"The Ashen Keep",description:t.capital==="player"?"Your ancestral seat. If the rival captures this keep, the province is lost.":"The rival's seat of power. Take this keep to end the war.",stats:[...stats,["FORTIFICATION","KEEP"]]};
  if(t.site==="village")return {title:"Border Village",description:"A small settlement with a stubborn population. Claim it to increase your income and renown.",stats:[...stats,["INCOME","+3 COIN / TURN"]]};
  if(t.site==="shrine")return {title:"Forgotten Shrine",description:"A remnant of the old kingdom. Claiming it earns renown and a modest treasury.",stats:[...stats,["REWARD","+2 RENOWN"]]};
  if(t.site==="iron")return {title:"Iron Deposit",description:"A seam of workable iron. Control it to gain metal for stronger troops and buildings.",stats:[...stats,["INCOME","+1 IRON / TURN"]]};
  if(t.building){const b=BUILDINGS[t.building];return {title:b.name,description:b.description,stats:[...stats,["STRUCTURE","BUILT"]]}}
  return {title:TERRAIN[t.terrain].name,description:t.terrain==="forest"?"Dense woodland. A useful source of cover for a patient commander.":t.terrain==="hill"?"High ground gives defenders a tactical advantage.":t.terrain==="ruin"?"Broken stones mark the remains of a forgotten settlement.":t.terrain==="water"?"Impassable water. Find another route.":t.terrain==="mountain"?"A hard wall of stone. No unit can cross it.":"Open country. Armies can cross it without difficulty.",stats};
}
function renderSelection(){
  const u=selectedUnit(),t=u?tileAt(u.x,u.y):selectedTile(),data=u?{title:UNIT[u.type].name,description:UNIT[u.type].description,stats:[["HEALTH",u.hp+"/"+u.maxHp],["ATTACK",UNIT[u.type].attack],["MOVEMENT",u.moved?"SPENT":"READY"]]}:selectDescription(t);
  $("selected-title").textContent=data.title;$("selected-description").textContent=data.description;
  $("selected-stats").innerHTML=data.stats.map(([a,b])=>'<div class="stat-chip"><span>'+a+'</span>'+b+'</div>').join("");
  renderActions(u,t);
}
function costText(cost){return Object.entries(cost).filter(([,v])=>v>0).map(([k,v])=>v+" "+({gold:"coin",food:"grain",iron:"iron"}[k])).join(" · ")||"FREE"}
function canAfford(cost){return Object.entries(cost).every(([k,v])=>state.resources[k]>=v)}
function spend(cost){for(const [k,v] of Object.entries(cost))state.resources[k]-=v}
function actionButton(label,cost,disabled,fn,detail=""){const b=document.createElement("button");b.className="action-button";b.disabled=disabled;b.innerHTML='<span>'+label+(detail?'<small> · '+detail+'</small>':'')+'</span><span class="action-cost">'+cost+'</span>';b.addEventListener("click",fn);return b}
function renderActions(u,t){
  const box=$("action-list");box.innerHTML="";
  if(u){
    const adjacentEnemy=neighbors(u.x,u.y).map(([x,y])=>unitAt(x,y)).find(e=>e&&e.owner==="enemy");
    if(adjacentEnemy)box.append(actionButton("⚔  Attack "+UNIT[adjacentEnemy.type].name,"DAMAGE "+UNIT[u.type].attack,u.acted,()=>attack(u,adjacentEnemy),"ADJACENT"));
    box.append(actionButton("↗  Move unit",""+UNIT[u.type].move+" TILES",u.moved,()=>toast("Choose a highlighted tile on the map."),"SELECT TILE"));
    if(u.hp<u.maxHp&&tileAt(u.x,u.y).owner==="player")box.append(actionButton("✚  Rally & heal","10 COIN",u.acted||state.resources.gold<10,()=>heal(u),"RESTORE 2 HP"));
    if(!box.children.length)box.innerHTML='<p class="muted">No orders available. Select another unit or end your turn.</p>';
    return;
  }
  if(!t){box.innerHTML='<p class="muted">Select a tile to issue orders.</p>';return}
  const occupant=unitAt(t.x,t.y);
  if(occupant){box.innerHTML='<p class="muted">Occupied by '+(occupant.owner==="player"?"your":"rival")+' forces. Select the unit to command it.</p>';return}
  if(t.site&&t.owner!=="player"){
    const near=state.units.some(a=>a.owner==="player"&&distance(a,t)<=1);
    if(t.owner==="enemy")box.append(actionButton("⚑  Contest territory","ADJACENT UNIT",false,()=>toast("Defeat the rival unit guarding this ground first.")));
    else box.append(actionButton("⚑  Claim "+(t.site==="village"?"village":t.site==="shrine"?"shrine":"iron deposit"),"FREE",!near,()=>claim(t),"UNIT REQUIRED"));
  }
  if(t.owner==="player"&&!t.building&&t.site!=="capital"){
    for(const type of Object.keys(BUILDINGS)){const b=BUILDINGS[type];if(type==="tower"&&t.terrain==="water")continue;box.append(actionButton(b.icon+"  Build "+b.name,costText(b.cost),!canAfford(b.cost),()=>build(t,type),b.description))}
  }
  if(t.owner==="player"&&t.site==="capital"){
    for(const type of Object.keys(UNIT)){const udata=UNIT[type];box.append(actionButton(udata.icon+"  Recruit "+udata.name,costText(udata.cost),!canAfford(udata.cost)||!!occupant,()=>recruit(type,t),udata.hp+" HP · "+udata.attack+" ATK"))}
  }
  if(!box.children.length)box.innerHTML='<p class="muted">No command available here. Capture settlements to expand your options.</p>';
}
function claim(t){
  const near=state.units.some(u=>u.owner==="player"&&distance(u,t)<=1);if(!near){toast("Move a unit beside this location first.");return}
  if(t.owner==="enemy"){toast("Rival forces still hold this territory.");return}
  t.owner="player";state.resources.renown+=t.site==="shrine"?2:1;state.resources.gold+=t.site==="village"?8:0;
  addLog("Your banner rises over a "+t.site+".");beep(620,.09);state.selected={kind:"tile",x:t.x,y:t.y};render();checkVictory();
}
function build(t,type){const b=BUILDINGS[type];if(!canAfford(b.cost))return toast("The treasury cannot afford this.");spend(b.cost);t.building=type;addLog(b.name+" raised on the frontier.");beep(560,.08);render()}
function recruit(type,t){const cost=UNIT[type].cost;if(!canAfford(cost))return toast("The treasury lacks the required supplies.");if(unitAt(t.x,t.y))return toast("The keep's muster yard is occupied.");spend(cost);addUnit(type,"player",t.x,t.y);addLog("A new "+UNIT[type].name.toLowerCase()+" joins your banner.");beep(680,.1);render()}
function heal(u){if(state.resources.gold<10||u.acted)return;state.resources.gold-=10;u.hp=Math.min(u.maxHp,u.hp+2);u.acted=true;addLog("The field medic restores a unit's strength.");render()}
function attack(attacker,defender){
  if(attacker.acted)return;const terrain=tileAt(defender.x,defender.y).terrain;let damage=UNIT[attacker.type].attack+(terrain==="hill"?-1:0)+(attacker.type==="knight"?1:0);damage=Math.max(1,damage);
  defender.hp-=damage;attacker.acted=true;addLog("Your "+UNIT[attacker.type].name.toLowerCase()+" strikes for "+damage+" damage.");
  if(defender.hp<=0){addLog("A rival unit has fallen.");state.units=state.units.filter(u=>u!==defender);state.resources.renown+=1}
  beep(180,.12);render();checkVictory();
}
function moveUnit(u,x,y){
  if(u.moved||state.phase!=="player")return;const dest=tileAt(x,y);if(!dest||TERRAIN[dest.terrain].move>=99||unitAt(x,y))return;
  if(!state.reachable.includes(key(x,y)))return toast("That ground is beyond this unit's reach.");
  u.x=x;u.y=y;u.moved=true;u.acted=true;
  if(dest.owner==="enemy"&&!dest.site){dest.owner=null}
  if(dest.site&&dest.owner!=="player"){const taken=dest.owner==="enemy";dest.owner="player";state.resources.renown+=dest.site==="shrine"?2:1;addLog((taken?"Your troops capture the rival-held ":"Your troops secure a ")+dest.site+".")}
  state.selected={kind:"unit",id:u.id};state.reachable=[];beep(390,.06);render();checkVictory();
}
function onMapClick(x,y){
  if(state.phase!=="player"||state.gameOver)return;
  const u=selectedUnit();
  if(u&&state.reachable.includes(key(x,y))){moveUnit(u,x,y);return}
  selectTile(x,y);
}
function renderMap(){
  const map=$("game-map");map.innerHTML="";
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const t=tileAt(x,y),u=unitAt(x,y),b=document.createElement("button");b.className="tile terrain-"+t.terrain+(t.owner?" owner-"+t.owner:"");
    if(state.selected?.kind==="tile"&&state.selected.x===x&&state.selected.y===y)b.classList.add("selected");
    if(state.selected?.kind==="unit"&&u?.id===state.selected.id)b.classList.add("selected");
    if(state.reachable.includes(key(x,y)))b.classList.add("reachable");
    b.setAttribute("role","gridcell");b.setAttribute("aria-label",TERRAIN[t.terrain].name+", "+ownerName(t.owner)+(u?", "+UNIT[u.type].name:""));
    b.innerHTML='<span class="terrain-icon">'+TERRAIN[t.terrain].icon+'</span>';
    if(t.owner)b.innerHTML+='<span class="owner-mark">'+(t.owner==="player"?"●":"●")+'</span>';
    if(t.site)b.innerHTML+='<span class="site-icon">'+(t.site==="capital"?"♛":t.site==="village"?"⌂":t.site==="shrine"?"✧":"⬡")+'</span>';
    if(u)b.innerHTML+='<span class="unit-token '+(u.owner==="enemy"?"enemy":"")+'">'+UNIT[u.type].icon+'</span><span class="health-mark">'+u.hp+'♥</span>';
    b.addEventListener("click",()=>onMapClick(x,y));map.append(b);
  }
}
function income(owner){
  let gold=owner==="player"?3:3,food=owner==="player"?3:3,iron=0;
  for(const row of state.map)for(const t of row)if(t.owner===owner){
    if(t.site==="village")gold+=3;if(t.site==="iron")iron+=1;
    if(t.building==="farm")food+=4;if(t.building==="mine")iron+=2;if(t.building==="market")gold+=5;
  }
  for(const u of state.units.filter(u=>u.owner===owner))food-=UNIT[u.type].upkeep;
  return {gold,food,iron};
}
function renderResources(){
  const inc=income("player"),r=state.resources;
  $("gold-value").textContent=r.gold;$("food-value").textContent=r.food;$("iron-value").textContent=r.iron;$("renown-value").textContent=r.renown;
  $("gold-rate").textContent=(inc.gold>=0?"+":"")+inc.gold;$("food-rate").textContent=(inc.food>=0?"+":"")+inc.food;$("iron-rate").textContent=(inc.iron>=0?"+":"")+inc.iron;
  $("turn-number").textContent=String(state.turn).padStart(2,"0");
  $("season-label").textContent=["EARLY THAW","HIGH SUMMER","RED HARVEST","DEEP WINTER"][Math.floor((state.turn-1)/3)%4];
  $("objective-text").textContent="OBJECTIVE: CAPTURE THE ASHEN KEEP OR CLAIM 5 SITES";
  $("phase-label").textContent=state.phase==="player"?"YOUR COUNCIL":"RIVAL'S COUNCIL";
}
function renderLog(){$("event-log").innerHTML=state.log.map(m=>'<div class="log-entry">'+m+'</div>').join("")}
function render(){renderMap();renderSelection();renderResources();renderLog()}
function checkVictory(){
  const enemyKeep=tileAt(7,7),playerKeep=tileAt(1,1);
  if(enemyKeep.owner==="player"){endGame(true,"The Ashen Keep has fallen. The rival banner is torn down, and the province kneels to your crown.");return true}
  if(playerKeep.owner==="enemy"){endGame(false,"The Sunward Keep has fallen. Your council scatters, and the last province passes into rival hands.");return true}
  const playerSites=state.map.flat().filter(t=>t.owner==="player"&&t.site&&t.site!=="capital").length;
  if(playerSites>=5){endGame(true,"Five ancient sites now answer to your banner. The rival lords abandon their claim, and the province is yours.");return true}
  return false;
}
function endGame(won,copy){
  state.gameOver=true;state.won=won;$("game-screen").classList.add("hidden");$("result-screen").classList.remove("hidden");
  $("result-emblem").textContent=won?"✦":"♜";$("result-kicker").textContent=won?"THE CROWN IS RESTORED":"THE BANNER HAS FALLEN";$("result-title").textContent=won?"VICTORY":"DEFEAT";$("result-title").style.color=won?"var(--gold)":"var(--red)";$("result-copy").textContent=copy;
  $("result-summary").innerHTML='<div><strong>'+state.turn+'</strong>COUNCIL TURNS</div><div><strong>'+state.resources.renown+'</strong>RENOWN EARNED</div><div><strong>'+state.units.filter(u=>u.owner==="player").length+'</strong>YOUR SURVIVING UNITS</div>';
}
function playerStart(){
  state.phase="player";state.units.filter(u=>u.owner==="player").forEach(u=>{u.moved=false;u.acted=false});
  const inc=income("player");for(const k of ["gold","food","iron"])state.resources[k]=Math.max(0,state.resources[k]+inc[k]);
  if(state.resources.food===0){const militia=state.units.find(u=>u.owner==="player"&&u.type==="militia");if(militia){militia.hp--;addLog("Grain stores run dry. A militia unit suffers from hunger.");if(militia.hp<=0)state.units=state.units.filter(u=>u!==militia)}}
  $("end-turn-button").disabled=false;renderResources();renderMap();renderSelection();
}
function enemyMoveToward(unit,target){
  const options=neighbors(unit.x,unit.y).filter(([x,y])=>TERRAIN[tileAt(x,y).terrain].move<99&&!unitAt(x,y));
  options.sort((a,b)=>distance({x:a[0],y:a[1]},target)-distance({x:b[0],y:b[1],},target));
  if(options.length){const [x,y]=options[0];unit.x=x;unit.y=y;unit.moved=true;const t=tileAt(x,y);if(t.site&&t.owner!=="enemy"){t.owner="enemy";addLog("Rival forces seize a "+t.site+".")}}
}
function enemyTurn(){
  state.phase="enemy";$("end-turn-button").disabled=true;renderResources();addLog("The rival council is issuing orders.");
  const enemies=state.units.filter(u=>u.owner==="enemy");
  enemies.forEach(u=>{
    if(state.gameOver)return;
    const adjacent=neighbors(u.x,u.y).map(([x,y])=>unitAt(x,y)).find(v=>v&&v.owner==="player");
    if(adjacent){const damage=Math.max(1,UNIT[u.type].attack-(tileAt(adjacent.x,adjacent.y).terrain==="hill"?1:0));adjacent.hp-=damage;addLog("Rival "+UNIT[u.type].name.toLowerCase()+" hits your unit for "+damage+".");if(adjacent.hp<=0){state.units=state.units.filter(v=>v!==adjacent);addLog("One of your units has fallen.")}return}
    const targets=[{x:1,y:1},...state.map.flat().filter(t=>t.site&&t.owner!=="enemy").map(t=>({x:t.x,y:t.y}))];
    targets.sort((a,b)=>distance(u,a)-distance(u,b));enemyMoveToward(u,targets[0]);
  });
  if(state.gameOver)return;
  // The rival recruits when its keep is free and its treasury allows it.
  if(state.turn%2===0&&!unitAt(7,7)){addUnit("militia","enemy",7,7);addLog("A fresh rival militia answers the keep's horn.")}
  // Rival expansion: a nearby unclaimed landmark may change hands.
  const rival=state.units.filter(u=>u.owner==="enemy");
  for(const u of rival){const t=tileAt(u.x,u.y);if(t.site&&t.owner!=="enemy"){t.owner="enemy";state.resources.renown+=0}}
  if(checkVictory())return;
  state.turn++;state.phase="player";addLog("A new council begins. The province waits.");playerStart();render();
}
function endTurn(){if(state.phase!=="player"||state.gameOver)return;beep(300,.08);enemyTurn()}
function restart(){if(!confirm("Abandon this campaign and begin again?"))return;init()}

$("start-button").addEventListener("click",init);
$("end-turn-button").addEventListener("click",endTurn);
$("restart-button").addEventListener("click",restart);
$("play-again-button").addEventListener("click",init);
$("sound-button").addEventListener("click",()=>{state.sound=!state.sound;$("sound-button").textContent=state.sound?"♫":"♪";toast(state.sound?"Sound enabled":"Sound muted")});

})();