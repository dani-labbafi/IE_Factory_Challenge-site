import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { gsap } from 'gsap';
import './style.css';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'ie_factory_challenge_records_v4';
const stationInfo = [
  { id: 'cut', name: 'برش', en: 'CUTTING', seconds: 45, capacity: 80 },
  { id: 'drill', name: 'سوراخ‌کاری', en: 'DRILLING', seconds: 80, capacity: 45 },
  { id: 'assembly', name: 'مونتاژ', en: 'ASSEMBLY', seconds: 50, capacity: 72 },
  { id: 'pack', name: 'بسته‌بندی', en: 'PACKAGING', seconds: 40, capacity: 90 },
];
const solutions = [
  { id: 'method', title: 'بهبود روش انجام کار', detail: 'بازطراحی روش عملیات و کاهش زمان پردازش', capacity: 55.4, points: 25 },
  { id: 'parallel', title: 'افزودن دستگاه موازی', detail: 'افزایش ظرفیت با ایجاد یک مسیر پردازش موازی', capacity: 72, points: 25 },
  { id: 'buffer', title: 'افزایش ظرفیت بافر', detail: 'افزایش فضای انتظار میان مراحل تولید', capacity: 45, points: 5 },
];
const forecasts = [45, 50, 55.4, 72];
let scene, camera, renderer, controls, clock, animationFrame, resizeObserver;
let player = null, selectedBottleneck = null, selectedSolution = null, selectedForecast = null, selectedDemand = null;
let remaining = 240, timerHandle = null, startedAt = 0, finished = false, pendingResult = null;
const movingParts = [], machineHeads = [], rollers = [];

function getRecords() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; } }
function saveRecords(rows) { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showScreen(id) { ['welcome','registration','game','result','leaderboard'].forEach(x => $(x)?.classList.toggle('hidden', x !== id)); }
function renderLeaderboard() {
  const rows = getRecords().sort((a,b) => b.score-a.score || a.elapsed-b.elapsed).slice(0,10);
  const target = $('home-leaderboard');
  if (target) target.innerHTML = rows.length ? rows.slice(0,5).map((r,i) => `<div class="leader-row"><span><i>${String(i+1).padStart(2,'0')}</i>${escapeHtml(r.name)}</span><b>${r.score}<small> / 100</small></b></div>`).join('') : '<div class="empty-state">هنوز رکوردی ثبت نشده است؛ اولین نفر باش!</div>';
  const full = $('full-leaderboard');
  if (full) full.innerHTML = rows.length ? rows.map((r,i) => `<div class="leader-row"><span><i>${String(i+1).padStart(2,'0')}</i>${escapeHtml(r.name)}</span><b>${r.score}<small> / 100</small></b></div>`).join('') : '<div class="empty-state">هنوز رکوردی ثبت نشده است.</div>';
}
function addLabel(text,x,y,z) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#d9e8ef'; ctx.font='bold 54px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(text,256,64);
  const tex=new THREE.CanvasTexture(canvas); tex.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false})); sprite.position.set(x,y,z); sprite.scale.set(1.12,.28,1); scene.add(sprite);
}
function buildFactoryScene() {
  const host = $('factory-stage');
  if (!host || renderer) return;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#091a29'); scene.fog = new THREE.Fog('#091a29', 19, 38);
  camera = new THREE.PerspectiveCamera(36, host.clientWidth / host.clientHeight, .1, 100); camera.position.set(10,9,13);
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65)); renderer.setSize(host.clientWidth,host.clientHeight);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
  $('loading-scene')?.remove(); host.appendChild(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.dampingFactor=.065; controls.minDistance=10; controls.maxDistance=21; controls.maxPolarAngle=Math.PI*.48; controls.minPolarAngle=.22; controls.target.set(0,.65,0); controls.enablePan=false;
  clock=new THREE.Clock();
  scene.add(new THREE.HemisphereLight(0xc8e5f6,0x243849,2.1));
  const key=new THREE.DirectionalLight(0xffe8cb,3.0); key.position.set(4,13,8); key.castShadow=true; key.shadow.mapSize.set(1536,1536); key.shadow.camera.left=-13; key.shadow.camera.right=13; key.shadow.camera.top=13; key.shadow.camera.bottom=-13; scene.add(key);
  const rim=new THREE.PointLight(0x54c4db,19,22); rim.position.set(-7,5,-4); scene.add(rim);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(34,24),new THREE.MeshStandardMaterial({color:'#142a3a',roughness:.9,metalness:.1})); floor.rotation.x=-Math.PI/2; floor.position.y=-.12; floor.receiveShadow=true; scene.add(floor);
  const grid=new THREE.GridHelper(34,34,'#31536a','#20394d'); grid.position.y=-.105; scene.add(grid);
  const beltMat=new THREE.MeshStandardMaterial({color:'#263f52',metalness:.58,roughness:.4});
  const railMat=new THREE.MeshStandardMaterial({color:'#6e8798',metalness:.72,roughness:.28});
  const rollerMat=new THREE.MeshStandardMaterial({color:'#9aabb5',metalness:.82,roughness:.24});
  const machineMat=new THREE.MeshStandardMaterial({color:'#49677b',metalness:.62,roughness:.34});
  const machineDark=new THREE.MeshStandardMaterial({color:'#243c50',metalness:.55,roughness:.4});
  const accentMat=new THREE.MeshStandardMaterial({color:'#7d9eae',metalness:.65,roughness:.28});
  const belt=new THREE.Mesh(new THREE.BoxGeometry(18,.34,1.55),beltMat); belt.position.set(0,.35,0); belt.castShadow=true; belt.receiveShadow=true; scene.add(belt);
  for(const z of [-.83,.83]){const rail=new THREE.Mesh(new THREE.BoxGeometry(18,.18,.12),railMat);rail.position.set(0,.57,z);rail.castShadow=true;scene.add(rail);}
  for(let x=-8.55;x<=8.55;x+=.48){const roller=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,1.52,12),rollerMat);roller.rotation.x=Math.PI/2;roller.position.set(x,.22,0);roller.castShadow=true;scene.add(roller);rollers.push(roller);}
  const xs=[-6.3,-2.1,2.1,6.3];
  stationInfo.forEach((s,i)=>{
    const x=xs[i];
    const base=new THREE.Mesh(new THREE.BoxGeometry(2.45,.42,2.35),machineDark);base.position.set(x,.28,-1.62);base.castShadow=true;base.receiveShadow=true;scene.add(base);
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.9,1.9,1.65),machineMat);body.position.set(x,1.38,-1.62);body.castShadow=true;body.receiveShadow=true;scene.add(body);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(2,.22,1.78),accentMat);cap.position.set(x,2.43,-1.62);cap.castShadow=true;scene.add(cap);
    const front=new THREE.Mesh(new THREE.BoxGeometry(1.12,.78,.08),machineDark);front.position.set(x,1.45,-.77);scene.add(front);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(.78,.43,.035),new THREE.MeshStandardMaterial({color:'#173449',metalness:.2,roughness:.22,emissive:'#0a2836',emissiveIntensity:.45}));glass.position.set(x,1.48,-.715);scene.add(glass);
    // Identical operator console, buttons, vents and service hardware on every machine.
    const consoleBody=new THREE.Mesh(new THREE.BoxGeometry(.55,.72,.16),machineDark);consoleBody.position.set(x+.62,1.52,-.72);consoleBody.castShadow=true;scene.add(consoleBody);
    const consoleScreen=new THREE.Mesh(new THREE.BoxGeometry(.39,.24,.035),new THREE.MeshStandardMaterial({color:'#102d3e',emissive:'#1c5368',emissiveIntensity:.65,metalness:.2,roughness:.25}));consoleScreen.position.set(x+.62,1.66,-.625);scene.add(consoleScreen);
    for(let b=0;b<3;b++){const button=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.035,16),new THREE.MeshStandardMaterial({color:b===1?'#8aaeb9':'#d0b779',metalness:.35,roughness:.3}));button.rotation.x=Math.PI/2;button.position.set(x+.48+b*.14,1.37,-.625);scene.add(button);}
    for(let v=0;v<5;v++){const vent=new THREE.Mesh(new THREE.BoxGeometry(.48,.035,.035),railMat);vent.position.set(x-.52,1.02+v*.11,-.755);scene.add(vent);}
    for(const sx of [-.78,.78])for(const sy of [.72,2.05]){const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.025,12),rollerMat);bolt.rotation.x=Math.PI/2;bolt.position.set(x+sx,sy,-.755);scene.add(bolt);}
    const sideCylinder=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.62,20),rollerMat);sideCylinder.rotation.z=Math.PI/2;sideCylinder.position.set(x+1.02,1.58,-1.62);sideCylinder.castShadow=true;scene.add(sideCylinder);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.075,16,12),new THREE.MeshStandardMaterial({color:'#83d5d9',emissive:'#2b7c88',emissiveIntensity:.55}));lamp.position.set(x+.72,2.22,-.72);scene.add(lamp);
    const head=new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.48),rollerMat);head.position.set(x,2.18,-1.62);head.castShadow=true;scene.add(head);machineHeads.push(head);
    gsap.to(head.position,{y:1.88,duration:1.12,repeat:-1,yoyo:true,ease:'sine.inOut',delay:i*.16});
    const plate=new THREE.Mesh(new THREE.BoxGeometry(1.28,.32,.06),machineDark);plate.position.set(x,2.72,-.72);scene.add(plate);addLabel(s.en,x,2.71,-.675);
    for(const z of [-2.45,-.78]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.16,.72,.16),railMat);leg.position.set(x,0,z);leg.castShadow=true;scene.add(leg);}
  });
  const partMat=new THREE.MeshStandardMaterial({color:'#d7e2e8',metalness:.62,roughness:.3});
  const palletMat=new THREE.MeshStandardMaterial({color:'#8a7658',roughness:.78});
  for(let i=0;i<10;i++){
    const part=new THREE.Group();
    const pallet=new THREE.Mesh(new THREE.BoxGeometry(.66,.09,.62),palletMat);pallet.position.y=.045;pallet.castShadow=true;part.add(pallet);
    const product=new THREE.Mesh(new THREE.BoxGeometry(.42,.34,.42),partMat);product.position.y=.26;product.castShadow=true;product.receiveShadow=true;part.add(product);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.44,.035,.44),rollerMat);cap.position.y=.45;part.add(cap);
    part.position.set(-8.1+i*1.82,.56,0);scene.add(part);movingParts.push(part);
  }
  const wallMat=new THREE.MeshStandardMaterial({color:'#102638',roughness:.9});
  const wall=new THREE.Mesh(new THREE.BoxGeometry(20,4,.3),wallMat);wall.position.set(0,1.8,-5.7);scene.add(wall);
  for(let i=0;i<7;i++){const beam=new THREE.Mesh(new THREE.BoxGeometry(.08,3.8,.12),railMat);beam.position.set(-8+i*2.65,1.75,-5.48);scene.add(beam);}
  // Repeated ceiling trusses and overhead luminaires add depth without implying process status.
  for(let x=-8;x<=8;x+=4){const truss=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,8),railMat);truss.position.set(x,4.05,-1.8);scene.add(truss);const light=new THREE.PointLight(0x9bd9ed,5,7);light.position.set(x,3.65,1);scene.add(light);}
  resizeObserver=new ResizeObserver(()=>{if(!renderer)return;const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);});resizeObserver.observe(host);
  animateFactory();
}
function animateFactory(){animationFrame=requestAnimationFrame(animateFactory);const dt=clock.getDelta();movingParts.forEach((p,i)=>{p.position.x+=dt*(1.12+(i%3)*.06);if(p.position.x>8.9)p.position.x=-8.8;});rollers.forEach(r=>{r.rotation.z+=dt*1.2;});controls.update();renderer.render(scene,camera);}
function renderStationData(){ $('station-data').innerHTML=stationInfo.map(s=>`<div class="station"><b>${s.name}</b><span>${s.seconds} ثانیه</span><strong>${s.capacity}<small> قطعه / ساعت</small></strong></div>`).join(''); }
function renderOptions(){
  $('bottleneck-options').innerHTML=stationInfo.map(s=>`<button type="button" class="option" data-bottleneck="${s.id}">${s.name}</button>`).join('');
  $('solution-options').innerHTML=solutions.map(s=>`<button type="button" class="option" data-solution="${s.id}"><b>${s.title}</b><small>${s.detail}</small></button>`).join('');
  $('forecast-options').innerHTML=forecasts.map(v=>`<button type="button" class="option compact" data-forecast="${v}">${v===55.4?'۵۵٫۴':String(v).replace('.',',')} قطعه / ساعت</button>`).join('');
  $('demand-options').innerHTML=[['yes','بله، تقاضا تأمین می‌شود'],['no','خیر، تقاضا تأمین نمی‌شود']].map(([v,t])=>`<button type="button" class="option" data-demand="${v}">${t}</button>`).join('');
  document.querySelectorAll('[data-bottleneck]').forEach(b=>b.addEventListener('click',()=>{selectedBottleneck=b.dataset.bottleneck;selectOnly('[data-bottleneck]',b);}));
  document.querySelectorAll('[data-solution]').forEach(b=>b.addEventListener('click',()=>{selectedSolution=b.dataset.solution;selectOnly('[data-solution]',b);updateForecastChoices();}));
  document.querySelectorAll('[data-forecast]').forEach(b=>b.addEventListener('click',()=>{selectedForecast=Number(b.dataset.forecast);selectOnly('[data-forecast]',b);}));
  document.querySelectorAll('[data-demand]').forEach(b=>b.addEventListener('click',()=>{selectedDemand=b.dataset.demand;selectOnly('[data-demand]',b);}));
}
function selectOnly(selector,chosen){document.querySelectorAll(selector).forEach(x=>x.classList.toggle('selected',x===chosen));updateProgress();}
function updateForecastChoices(){selectedForecast=null;document.querySelectorAll('[data-forecast]').forEach(b=>b.classList.remove('selected'));}
function updateProgress(){const count=[selectedBottleneck,selectedSolution,selectedForecast,selectedDemand,$('explanation').value.trim().length>=35?true:null].filter(Boolean).length;$('progress').style.width=`${count/5*100}%`;}
function resetRoundState(){selectedBottleneck=selectedSolution=selectedForecast=selectedDemand=null;$('explanation').value='';$('progress').style.width='0%';}
function startGame(){
  const first=$('first-name').value.trim(),last=$('last-name').value.trim(),sid=$('student-id').value.trim();$('registration-error').textContent='';
  if(!first||!last||!sid){$('registration-error').textContent='لطفاً نام، نام خانوادگی و کد شرکت‌کننده را کامل کن.';return;}
  if(getRecords().some(r=>r.studentId===sid)){$('registration-error').textContent='برای این کد، یک رکورد رسمی در این مرورگر ثبت شده است.';return;}
  player={name:`${first} ${last}`,studentId:sid};
  $('first-name').value='';$('last-name').value='';$('student-id').value='';resetRoundState();
  remaining=240;finished=false;startedAt=Date.now();$('player-name').textContent=player.name;$('throughput').innerHTML='45 <i>قطعه / ساعت</i>';$('wip').innerHTML='09 <i>قطعه</i>';$('fulfillment').innerHTML='90<i>%</i>';$('timer').textContent='04:00';
  renderOptions();renderStationData();showScreen('game');buildFactoryScene();clearInterval(timerHandle);timerHandle=setInterval(tick,1000);
}
function tick(){remaining=Math.max(0,240-Math.floor((Date.now()-startedAt)/1000));const m=Math.floor(remaining/60),s=remaining%60;$('timer').textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;if(remaining<=0){clearInterval(timerHandle);endGame(true);}}
function submitDecision(){if(!selectedBottleneck||!selectedSolution||selectedForecast===null||!selectedDemand){$('submit-error').textContent='برای ثبت نهایی، هر چهار تصمیم را انتخاب کن.';return;}if($('explanation').value.trim().length<20){$('submit-error').textContent='توضیح کوتاهت را هم بنویس (حداقل ۲۰ نویسه).';return;}clearInterval(timerHandle);endGame(false);}
function scoreRound(timeout){
  const correctB=selectedBottleneck==='drill';const solution=solutions.find(s=>s.id===selectedSolution);
  const correctForecast=selectedForecast!==null&&solution&&Math.abs(selectedForecast-solution.capacity)<.01;
  const demandShouldBeMet=solution?solution.capacity>=50:false;const correctDemand=selectedDemand!==null&&((selectedDemand==='yes')===demandShouldBeMet);
  const diagnosis=correctB?25:0;const strategy=solution?solution.points:0;const capacity=correctForecast?20:0;const demand=correctDemand?10:0;
  const elapsed=Math.min(240,Math.round((Date.now()-startedAt)/1000));const speed=timeout?0:Math.max(0,Math.round(10*(240-elapsed)/240));
  const auto=diagnosis+strategy+capacity+demand+speed;
  return {elapsed,diagnosis,strategy,capacity,demand,speed,auto,correctB,correctForecast,correctDemand,capacityAfter:solution?.capacity??45,explanation:$('explanation').value.trim(),timeout};
}
function endGame(timeout){if(finished)return;finished=true;pendingResult=scoreRound(timeout);
  $('score').textContent=pendingResult.auto;$('result-player').textContent=`${player.name} · ${timeout?'زمان مسابقه به پایان رسید':'زمان ثبت تصمیم: '+formatTime(pendingResult.elapsed)}`;
  $('result-feedback').innerHTML=buildFeedback(pendingResult,false);$('judge-score').value='0';$('judge-score').disabled=false;$('confirm-result').disabled=false;$('confirm-result').textContent='ثبت امتیاز نهایی';$('result-breakdown').innerHTML=breakdownHtml(pendingResult);showScreen('result');
}
function formatTime(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}
function breakdownHtml(r){return `<div class="score-grid"><div><b>${r.diagnosis}/25</b><small>تشخیص گلوگاه</small></div><div><b>${r.strategy}/25</b><small>انتخاب راهکار</small></div><div><b>${r.capacity}/20</b><small>پیش‌بینی ظرفیت</small></div><div><b>${r.demand}/10</b><small>تحلیل تقاضا</small></div><div><b>${r.speed}/10</b><small>مدیریت زمان</small></div><div><b>۰ تا ۱۰</b><small>ارزیابی داور</small></div></div>`;}
function buildFeedback(r,withJudge){
  const bText=r.correctB?'گلوگاه را درست تشخیص دادی.':'گلوگاه واقعی خط، سوراخ‌کاری است؛ ظرفیت ۴۵ قطعه در ساعت، کمترین ظرفیت میان چهار ایستگاه است.';
  const sText=selectedSolution==='method'?'با کاهش زمان پردازش از ۸۰ به ۶۵ ثانیه، ظرفیت این مرحله به حدود ۵۵٫۴ قطعه در ساعت می‌رسد؛ این گزینه در سناریوی حاضر برای پوشش تقاضای ۵۰ قطعه‌ای کفایت می‌کند.':selectedSolution==='parallel'?'با افزودن دستگاه موازی، ظرفیت این مرحله از محدودیت خارج می‌شود و مونتاژ با ظرفیت ۷۲ قطعه در ساعت به محدودیت بعدی خط تبدیل خواهد شد.':'افزایش بافر به‌تنهایی ظرفیت پردازشی ایستگاه را افزایش نمی‌دهد؛ بنابراین ظرفیت نظری خط همچنان ۴۵ قطعه در ساعت است.';
  return `<p><b>استدلال ثبت‌شده شرکت‌کننده:</b> ${escapeHtml(r.explanation||'توضیحی ثبت نشده است.')}</p><p><b>تحلیل گلوگاه:</b> ${bText}</p><p><b>تحلیل راهکار:</b> ${sText}</p><p><b>خروجی نظری خط پس از تصمیم:</b> ${r.capacityAfter} قطعه در ساعت. ${r.capacityAfter>=50?'تقاضای ۵۰ قطعه‌ای قابل تأمین است.':'تقاضای ۵۰ قطعه‌ای به‌طور کامل تأمین نمی‌شود.'}</p>${withJudge?'<p class="success-note">رکورد نهایی در جدول امتیازات همین مرورگر ذخیره شد.</p>':''}`;
}
function confirmResult(){if(!pendingResult||!player)return;const raw=Number($('judge-score').value);if(!Number.isFinite(raw)||raw<0||raw>10){$('judge-error').textContent='امتیاز داور باید بین صفر تا ۱۰ باشد.';return;}const judge=Math.round(raw),total=pendingResult.auto+judge;const rows=getRecords();rows.push({name:player.name,studentId:player.studentId,score:total,elapsed:pendingResult.elapsed,details:{bottleneck:selectedBottleneck,solution:selectedSolution,forecast:selectedForecast,demand:selectedDemand,...pendingResult,judge}});saveRecords(rows);$('score').textContent=total;$('result-feedback').innerHTML=buildFeedback(pendingResult,true);$('result-breakdown').innerHTML=breakdownHtml(pendingResult)+`<p class="judge-total">امتیاز داور: <b>${judge}/10</b></p>`;$('judge-score').disabled=true;$('confirm-result').disabled=true;$('confirm-result').textContent='امتیاز ثبت شد';$('judge-error').textContent='';renderLeaderboard();}
function exportRecords(){const rows=getRecords();if(!rows.length){alert('هنوز رکوردی برای خروجی گرفتن وجود ندارد.');return;}const header=['رتبه','نام','کد شرکت‌کننده','امتیاز','زمان (ثانیه)','گلوگاه انتخابی','راهکار','پیش‌بینی ظرفیت','تأمین تقاضا','امتیاز داور'];const sorted=rows.sort((a,b)=>b.score-a.score||a.elapsed-b.elapsed);const lines=[header,...sorted.map((r,i)=>[i+1,r.name,r.studentId,r.score,r.elapsed,r.details?.bottleneck||'',r.details?.solution||'',r.details?.forecast??'',r.details?.demand||'',r.details?.judge??''])];const csv='\uFEFF'+lines.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='IE-Factory-Challenge-Leaderboard.csv';a.click();URL.revokeObjectURL(url);}
$('enter-btn').addEventListener('click',()=>{ $('first-name').value='';$('last-name').value='';$('student-id').value='';$('registration-error').textContent='';showScreen('registration');$('first-name').focus(); });
$('start-btn').addEventListener('click',startGame);$('submit-decision').addEventListener('click',submitDecision);$('confirm-result').addEventListener('click',confirmResult);
$('back-home').addEventListener('click',()=>{clearInterval(timerHandle);pendingResult=null;player=null;showScreen('welcome');renderLeaderboard();});
$('view-leaderboard').addEventListener('click',()=>{renderLeaderboard();showScreen('leaderboard');});$('leaderboard-home').addEventListener('click',()=>showScreen('welcome'));$('export-records').addEventListener('click',exportRecords);
$('submit-error').textContent='';$('judge-error').textContent='';$('explanation').addEventListener('input',updateProgress);renderLeaderboard();
