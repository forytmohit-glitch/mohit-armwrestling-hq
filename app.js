const KEY="mhq-v3-data";
const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
const uid=()=>Math.random().toString(36).slice(2,10);
let db=load();
function load(){try{let x=JSON.parse(localStorage.getItem(KEY));if(x&&Array.isArray(x.athletes)&&x.athletes.length)return x;}catch(e){}return {active:null,athletes:[{id:uid(),name:"Athlete 1",arm:[],gym:[],recovery:[],matches:[]}]};}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render();}
function athlete(){return db.athletes.find(a=>a.id===db.active)||db.athletes[0];}
if(!db.active||!db.athletes.some(a=>a.id===db.active))db.active=db.athletes[0].id;
["armDate","gymDate","recDate","matchDate"].forEach(id=>$(id).value=today());
function val(id){return $(id).value.trim();}
function num(id){return Number($(id).value)||0;}
function addProfile(){
  $("newAthleteName").value="";
  $("athleteModal").classList.remove("hidden");
  setTimeout(()=>$("newAthleteName").focus(),50);
}
function createProfile(){
  let name=val("newAthleteName");
  if(!name)return alert("Athlete name enter karo.");
  let a={id:uid(),name,arm:[],gym:[],recovery:[],matches:[]};
  db.athletes.push(a);db.active=a.id;
  $("athleteModal").classList.add("hidden");save();
}
$("addProfile").onclick=addProfile;
$("confirmAthlete").onclick=createProfile;
$("cancelAthlete").onclick=()=>$("athleteModal").classList.add("hidden");
$("newAthleteName").addEventListener("keydown",e=>{if(e.key==="Enter")createProfile();});
$("profileSelect").onchange=e=>{db.active=e.target.value;save();};
document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".view").forEach(v=>v.classList.toggle("hidden",v.id!==b.dataset.tab));});
function push(type,obj){athlete()[type].unshift({id:uid(),...obj});save();}
$("saveArm").onclick=()=>{if(!val("armDate"))return alert("Date required");push("arm",{date:val("armDate"),hand:val("armHand"),focus:val("armFocus"),rpe:num("armRpe"),duration:num("armDuration"),sets:num("armSets"),load:num("armLoad"),pain:num("armPain"),notes:val("armNotes")});alert("Arm session saved.");};
$("saveGym").onclick=()=>{if(!val("gymDate")||!val("gymExercise"))return alert("Date and exercise required");push("gym",{date:val("gymDate"),focus:val("gymFocus"),exercise:val("gymExercise"),load:num("gymLoad"),reps:num("gymReps"),sets:num("gymSets"),rpe:num("gymRpe"),notes:val("gymNotes")});alert("Gym session saved.");};
$("saveRecovery").onclick=()=>{if(!val("recDate"))return alert("Date required");push("recovery",{date:val("recDate"),sleep:num("recSleep"),fatigue:num("recFatigue"),pain:num("recPain"),energy:num("recEnergy"),movement:val("recMovement"),notes:val("recNotes")});alert("Recovery check-in saved.");};
$("saveMatch").onclick=()=>{if(!val("matchDate"))return alert("Date required");push("matches",{date:val("matchDate"),type:val("matchType"),hand:val("matchHand"),wins:num("matchWins"),losses:num("matchLosses"),weightClass:num("matchClass"),notes:val("matchNotes")});alert("Match record saved.");};
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function list(items,fn,empty){return items.length?items.slice(0,12).map(fn).join(""):`<div class="hint">${empty}</div>`;}
function row(title,meta,notes=""){return `<div class="item"><b>${esc(title)}</b><div class="hint">${esc(meta)}</div>${notes?`<div class="hint">${esc(notes)}</div>`:""}</div>`;}
function average(arr,key){let v=arr.filter(x=>Number.isFinite(Number(x[key]))&&x[key]!=="" ).map(x=>Number(x[key]));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;}
function render(){
let a=athlete();$("profileSelect").innerHTML=db.athletes.map(x=>`<option value="${x.id}" ${x.id===a.id?"selected":""}>${esc(x.name)}</option>`).join("");
$("welcome").textContent=`${a.name} · Performance overview`;
let lastRec=a.recovery[0],latestPain=lastRec?lastRec.pain:(a.arm[0]?.pain??null);
$("stats").innerHTML=[["Arm sessions",a.arm.length],["Gym sessions",a.gym.length],["Match records",a.matches.length],["Latest soreness",latestPain===null?"—":`${latestPain}/10`]].map(s=>`<div class="stat"><b>${s[1]}</b><small>${s[0]}</small></div>`).join("");
let activity=[...a.arm.map(x=>({...x,kind:"Arm"})),...a.gym.map(x=>({...x,kind:"Gym"})),...a.recovery.map(x=>({...x,kind:"Recovery"})),...a.matches.map(x=>({...x,kind:"Match"}))].sort((x,y)=>y.date.localeCompare(x.date));
$("recent").innerHTML=list(activity,x=>row(`${x.kind} · ${x.date}`,x.focus||x.exercise||x.type||"Check-in",x.notes||""),"No activity yet. Add your first session.");
let insights=makeInsights(a);$("priorities").innerHTML=insights.slice(0,2).map(x=>`<div class="item">${x}</div>`).join("")||"Log sessions and check-ins to see priorities.";
$("armHistory").innerHTML=list(a.arm,x=>row(`${x.date} · ${x.focus}`,`${x.hand} hand · RPE ${x.rpe}/10 · ${x.sets} sets · soreness ${x.pain}/10`,x.notes),"No arm sessions logged.");
$("gymHistory").innerHTML=list(a.gym,x=>row(`${x.date} · ${x.exercise}`,`${x.focus} · ${x.load} kg × ${x.reps} · ${x.sets} sets · RPE ${x.rpe}/10`,x.notes),"No gym sessions logged.");
$("recHistory").innerHTML=list(a.recovery,x=>row(`${x.date} · sleep ${x.sleep}h`, `Fatigue ${x.fatigue}/10 · soreness ${x.pain}/10 · energy ${x.energy}/10 · movement issue: ${x.movement}`,x.notes),"No check-ins logged.");
$("matchHistory").innerHTML=list(a.matches,x=>row(`${x.date} · ${x.type}`,`${x.hand} hand · ${x.wins} wins / ${x.losses} losses · class ${x.weightClass||"—"} kg`,x.notes),"No matches logged.");
$("coachOutput").innerHTML=insights.map(x=>`<div class="item">${x}</div>`).join("");
$("trendOutput").innerHTML=trends(a);
}
function makeInsights(a){
let out=[],r=a.recovery[0],arm=a.arm[0];
if(!a.arm.length&&!a.gym.length)return ["Start by logging sessions and a daily recovery check-in. Smart trends need repeated entries, not guesses."];
if(r){
 if(r.movement==="yes"||r.pain>=5)out.push(`<span class="bad"><b>Recovery priority:</b></span> You reported movement-changing pain or soreness at ${r.pain}/10. Avoid hard table pulling and painful loading; tell a trusted adult/qualified sports clinician if it persists or worsens.`);
 else if(r.pain>=3||r.fatigue>=7||r.sleep<6)out.push(`<span class="caution"><b>Reduce load today:</b></span> Your latest check-in shows elevated soreness, fatigue, or short sleep. Choose rest or easy, pain-free technique work rather than a maximal session.`);
 else out.push(`<span class="good"><b>Recovery check-in:</b></span> Latest soreness ${r.pain}/10, fatigue ${r.fatigue}/10, sleep ${r.sleep}h. These are self-reported signals, not a recovery test.`);
}else out.push("Add a recovery check-in after training and the next morning to compare how you respond.");
if(arm){
 if(arm.rpe>=9||arm.pain>=3)out.push("Your latest arm session was high effort or had soreness. Give the area time to settle; don't repeat a hard session just to test strength.");
 else out.push(`Latest arm focus: ${esc(arm.focus)}. Next session, record the same metric under similar conditions so progress can be compared fairly.`);
}
if(a.arm.length>=3){let recent=a.arm.slice(0,3),older=a.arm.slice(3,6);if(older.length){let p1=average(recent,"pain"),p2=average(older,"pain");if(p1!==null&&p2!==null)out.push(`Soreness trend: recent 3-session average ${p1.toFixed(1)}/10 vs previous ${p2.toFixed(1)}/10.`);}}
if(a.gym.length>=2)out.push("Gym progress: compare the same exercise, range of motion, reps and effort. A heavier number alone does not prove better performance if technique or effort changed.");
if(a.matches.length)out.push("Match prep: review the last match notes and choose one technical focus. Do not add extra hard table sessions just before an event.");
out.push("<b>Match readiness:</b> Not enough reliable information for a safe yes/no verdict. Pain, illness, injury, sleep and qualified coach/clinician advice matter more than a score.");
return out;
}
function trends(a){
let groups={};a.gym.forEach(x=>{if(x.exercise){(groups[x.exercise]??=[]).push(x);}});
let out=Object.entries(groups).filter(([k,v])=>v.length>=2).slice(0,5).map(([name,v])=>{let newer=v[0],older=v[1];let d=newer.load-older.load;return row(name,`${older.date}: ${older.load} kg × ${older.reps} → ${newer.date}: ${newer.load} kg × ${newer.reps}`,`Recorded load difference: ${d>0?"+":""}${d} kg. Compare only if form, range and effort were similar.`);});
return out.join("")||"Log the same gym exercise at least twice to see a basic trend. For armwrestling, keep the metric, setup and range consistent in your notes.";
}
$("exportData").onclick=()=>download(JSON.stringify(db,null,2),"mhq-v3-backup.json");
$("exportLegacy").onclick=()=>{let old=localStorage.getItem("mohit-arm-hq-v1");if(!old)return alert("No old app data found in this browser storage.");download(old,"mhq-old-app-data-backup.json");};
function download(data,name){let blob=new Blob([data],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
let restoreFile=null;$("importFile").onchange=e=>restoreFile=e.target.files[0];
$("restoreData").onclick=async()=>{if(!restoreFile)return alert("Choose a backup JSON file first.");try{let x=JSON.parse(await restoreFile.text());if(!Array.isArray(x.athletes)||!x.athletes.length)throw Error();if(!confirm("Replace current V3 data with this backup?"))return;db=x;if(!db.active)db.active=db.athletes[0].id;save();alert("Backup restored.");}catch(e){alert("This file is not a valid MHQ V3 backup.");}};
$("renameProfile").onclick=()=>{let n=prompt("New athlete name:",athlete().name);if(n&&n.trim()){athlete().name=n.trim();save();}};
$("deleteProfile").onclick=()=>{if(db.athletes.length===1)return alert("At least one athlete profile must remain.");if(!confirm(`Delete ${athlete().name} and all their records? Export backup first if needed.`))return;db.athletes=db.athletes.filter(x=>x.id!==db.active);db.active=db.athletes[0].id;save();};
render();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
