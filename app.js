import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { setupArmsHubPush, removeArmsHubPushToken } from "./push.js";
const SUPABASE_URL="https://vtxxyzcwiifhtfikcgdl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_EePT4VSMVKpGzDPtnwZ0Gg_Dxj3LFFO";
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const $=id=>document.getElementById(id);
let mode="login",currentUser=null,profile=null,athletes=[],challengeRows=[],matchRows=[];
const today=()=>new Date().toISOString().slice(0,10);
function msg(id,text,error=false){const el=$(id);if(el){el.textContent=text;el.classList.toggle("error",error)}}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function dateLabel(v){if(!v)return "";return new Date(v+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
function setMode(next){mode=next;document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.tab===next));$("nameWrap").classList.toggle("hidden",next!=="signup");$("authSubmit").textContent=next==="signup"?"Create account":"Log in";$("password").autocomplete=next==="signup"?"new-password":"current-password";msg("authMessage","")}
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>setMode(t.dataset.tab)));
function go(view){document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===view));document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+view));if(view==="videos")loadVideos();if(view==="community")loadAthletes();if(view==="notifications")loadNotifications();window.scrollTo(0,0)}
document.querySelectorAll(".nav-btn").forEach(b=>b.addEventListener("click",()=>go(b.dataset.view)));
$("profileShortcut")?.addEventListener("click",()=>go("profile"));
document.querySelectorAll("[data-jump]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.jump)));
async function loadProfile(){const {data,error}=await supabase.from("profiles").select("*").eq("id",currentUser.id).maybeSingle();if(error)throw error;profile=data||null;if(!data){$("profileName").value=currentUser.user_metadata?.display_name||"";$("profileAthleteId").textContent="Assigned after profile save";return null;}$("profileName").value=data.display_name||"";$("weight").value=data.weight_category||"";$("hand").value=data.dominant_hand||"";$("bio").value=data.bio||"";$("profileAthleteId").textContent=data.athlete_id||"AH-";$("homeAthleteId").textContent=data.athlete_id||"AH-";$("homeName").textContent=data.display_name||"Athlete";$("homeMeta").textContent=[data.weight_category,data.dominant_hand].filter(Boolean).join(" · ")||"Complete your profile";$("homeBio").textContent=data.bio||"";const avatar=data.avatar_url||"./icon-192.png";$("profileAvatar").src=avatar;$("homeAvatar").src=avatar;return data}
async function loadAthletes(){const {data,error}=await supabase.from("profiles").select("id,athlete_id,display_name,weight_category,dominant_hand,bio,avatar_url").order("created_at",{ascending:false}).limit(200);if(error){$("athleteList").textContent=error.message;return}athletes=data||[];renderAthletes();fillOpponentLists();renderProfilePerformance()}
function renderAthletes(){const q=($("search")?.value||"").trim().toLowerCase();const list=athletes.filter(a=>(a.display_name||"").toLowerCase().includes(q));$("athleteList").innerHTML="";if(!list.length){$("athleteList").innerHTML='<p class="muted">No athletes found.</p>';return}for(const a of list){const item=document.createElement("article");item.className="athlete";const avatar=document.createElement("img");avatar.className="avatar";avatar.src=a.avatar_url||"./icon-192.png";avatar.alt="";const info=document.createElement("div");info.className="athlete-info";const name=document.createElement("b");name.textContent=a.display_name||"Athlete";const meta=document.createElement("small");meta.textContent=[a.athlete_id,a.weight_category,a.dominant_hand].filter(Boolean).join(" · ");info.append(name,meta);const actions=document.createElement("div");actions.className="athlete-actions";const badge=document.createElement("span");badge.className="id-chip";badge.textContent="ATHLETE";actions.append(badge);if(a.id!==currentUser.id){const challenge=document.createElement("button");challenge.className="mini-btn";challenge.textContent="Challenge";challenge.addEventListener("click",()=>{$("challengeOpponent").value=a.id;go("challenges")});actions.append(challenge)}item.append(avatar,info,actions);$("athleteList").append(item)}}
function fillOpponentLists(){for(const id of ["challengeOpponent","matchOpponent"]){const sel=$(id),old=sel.value;sel.innerHTML='<option value="">Choose athlete</option>';athletes.filter(a=>a.id!==currentUser.id).forEach(a=>{const o=document.createElement("option");o.value=a.id;o.textContent=`${a.display_name||"Athlete"} · ${a.athlete_id||""}`;sel.append(o)});if([...sel.options].some(o=>o.value===old))sel.value=old}}
async function showApp(user){currentUser=user;setupArmsHubPush({supabase,getUserId:()=>currentUser?.id}).catch(e=>console.warn("Push setup:",e));document.body.classList.add("logged-in");$("authView").classList.add("hidden");$("appView").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");$("connection").textContent="Connected";try{const existing=await loadProfile();if(!existing||!existing.display_name){document.querySelector(".main-nav").classList.add("hidden");document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));$("view-profile").classList.add("active");$("profileHeading").textContent="Create your athlete profile";$("profileIntro").textContent="Choose your athlete name and details. Your unique Athlete ID will be assigned automatically.";return;}enterMainApp();}catch(e){document.querySelector(".main-nav").classList.add("hidden");document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));$("view-profile").classList.add("active");msg("profileMessage",e.message||"Could not load profile.",true);}}
function enterMainApp(){document.querySelector(".main-nav").classList.remove("hidden");$("profileHeading").textContent="Edit athlete profile";$("profileIntro").textContent="Your profile details and Athlete ID.";go("training");loadAthletes().catch(()=>{});loadMatches().catch(()=>{});loadTraining().catch(()=>{});loadRecovery().catch(()=>{});loadChallenges().catch(()=>{});loadNotifications().catch(()=>{});addRecordControls();}
async function showAuth(){document.body.classList.remove("logged-in");document.querySelector(".main-nav").classList.remove("hidden");$("appView").classList.add("hidden");$("authView").classList.remove("hidden");$("logoutBtn").classList.add("hidden");$("connection").textContent="Ready";currentUser=null}
$("authForm").addEventListener("submit",async e=>{e.preventDefault();const b=$("authSubmit");b.disabled=true;msg("authMessage","Please wait…");try{const email=$("email").value.trim(),password=$("password").value;if(mode==="signup"){const display_name=$("name").value.trim();if(!display_name)throw Error("Enter your athlete name.");const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name},emailRedirectTo:location.origin+location.pathname}});if(error)throw error;if(data.session)showApp(data.user);else msg("authMessage","Account created. Confirm your email, then log in.")}else{const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;await showApp(data.user)}}catch(e){msg("authMessage",e.message||"Something went wrong.",true)}finally{b.disabled=false}});
$("profileForm").addEventListener("submit",async e=>{e.preventDefault();msg("profileMessage","Saving…");try{let avatar_url=profile?.avatar_url||null;const file=$("avatarFile").files[0];if(file){if(file.size>5*1024*1024)throw Error("Profile photo must be 5 MB or smaller.");const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");const path=`${currentUser.id}/${Date.now()}.${ext}`;const {error:upErr}=await supabase.storage.from("athlete-photos").upload(path,file,{upsert:true,contentType:file.type});if(upErr)throw upErr;avatar_url=supabase.storage.from("athlete-photos").getPublicUrl(path).data.publicUrl}const payload={display_name:$("profileName").value.trim(),weight_category:$("weight").value.trim()||null,dominant_hand:$("hand").value||null,bio:$("bio").value.trim()||null,avatar_url};const saveResult=profile?await supabase.from("profiles").update(payload).eq("id",currentUser.id):await supabase.from("profiles").insert({id:currentUser.id,...payload});if(saveResult.error)throw saveResult.error;$("avatarFile").value="";await loadProfile();await loadAthletes();msg("profileMessage","Profile saved.");if(profile?.display_name)enterMainApp()}catch(e){msg("profileMessage",e.message,true)}});
$("logoutBtn").addEventListener("click",async()=>{await removeArmsHubPushToken({supabase,getUserId:()=>currentUser?.id}).catch(()=>{});await supabase.auth.signOut();await showAuth()});

function addRecordControls(){
 document.querySelectorAll(".record[data-row-id]").forEach(function(card){
  if(card.dataset.rowType==="match"&&card.dataset.canEdit!=="true")return;if(card.querySelector(".v5-record-actions"))return;
  const actions=document.createElement("div");actions.className="actions v5-record-actions";
  ["Edit","Delete"].forEach(function(label){const button=document.createElement("button");button.className="mini-btn";button.textContent=label;button.addEventListener("click",function(){handleRecordAction(card.dataset.rowType,card.dataset.rowId,label==="Edit")});actions.append(button)});
  card.append(actions);
 });
}
async function handleRecordAction(type,id,edit){
 const table=type==="training"?"training_logs":type==="recovery"?"recovery_logs":"arm_matches";
 const owner=type==="training"||type==="recovery"?"user_id":"recorded_by";
 const rowset=type==="training"?await supabase.from(table).select("*").eq("id",id).eq(owner,currentUser.id).maybeSingle():type==="recovery"?await supabase.from(table).select("*").eq("id",id).eq(owner,currentUser.id).maybeSingle():await supabase.from(table).select("*").eq("id",id).eq(owner,currentUser.id).maybeSingle();
 if(rowset.error||!rowset.data){alert(rowset.error?.message||"You can only change records you created.");return}
 const x=rowset.data;
 if(!edit){if(!confirm("Delete this "+type+" record?"))return;const result=await supabase.from(table).delete().eq("id",id).eq(owner,currentUser.id);if(result.error)alert(result.error.message);else await reloadRecordType(type);return}
 let payload={};
 if(type==="training"){
  const exercise=prompt("Exercise:",x.exercise||"");if(exercise===null)return;
  const sessionDate=prompt("Training date (YYYY-MM-DD):",x.session_date||"");if(sessionDate===null)return;
  const weight=prompt("Weight (kg):",x.weight_kg??"");if(weight===null)return;
  const sets=prompt("Sets:",x.sets??"");if(sets===null)return;
  const reps=prompt("Reps / hold:",x.reps_hold||"");if(reps===null)return;
  const effort=prompt("Effort (Easy / Moderate / Hard):",x.effort||"Moderate");if(effort===null)return;
  const notes=prompt("Notes:",x.notes||"");if(notes===null)return;
  payload={exercise:exercise.trim(),session_date:sessionDate.trim()||x.session_date,weight_kg:weight===""?null:Number(weight),sets:sets===""?null:Number(sets),reps_hold:reps.trim()||null,effort:effort.trim()||null,notes:notes.trim()||null};
 }else if(type==="recovery"){
  const status=prompt("Status:",x.status||"");if(status===null)return;
  const soreness=prompt("Soreness:",x.soreness||"");if(soreness===null)return;
  const checkinDate=prompt("Check-in date (YYYY-MM-DD):",x.checkin_date||"");if(checkinDate===null)return;
  const sleep=prompt("Sleep hours:",x.sleep_hours??"");if(sleep===null)return;
  const notes=prompt("Notes:",x.notes||"");if(notes===null)return;
  payload={status:status.trim(),soreness:soreness.trim(),checkin_date:checkinDate.trim()||x.checkin_date,sleep_hours:sleep===""?null:Number(sleep),notes:notes.trim()||null};
 }else{
  const currentResult=x.winner_id===currentUser.id?"Win":x.winner_id?"Loss":"Draw";
  const result=prompt("Result (Win / Loss / Draw):",currentResult);if(result===null)return;
  const normalized=result.trim().toLowerCase();if(!["win","loss","draw"].includes(normalized)){alert("Enter Win, Loss, or Draw.");return}
  const hand=prompt("Hand (Right / Left / Both):",x.hand||"Right");if(hand===null)return;
  const score=prompt("Score / rounds:",x.score||"");if(score===null)return;
  const notes=prompt("Notes:",x.notes||"");if(notes===null)return;
  const opponentId=x.athlete_one===currentUser.id?x.athlete_two:x.athlete_one;
  payload={winner_id:normalized==="win"?currentUser.id:normalized==="loss"?opponentId:null,hand:hand.trim()||x.hand,score:score.trim()||null,notes:notes.trim()||null};
 }
 const result=await supabase.from(table).update(payload).eq("id",id).eq(owner,currentUser.id);
 if(result.error)alert(result.error.message);else await reloadRecordType(type);
}
async function reloadRecordType(type){if(type==="training")await loadTraining();else if(type==="recovery")await loadRecovery();else await loadMatches();addRecordControls()}

$("refreshBtn").addEventListener("click",loadAthletes);$("search").addEventListener("input",renderAthletes);
$("challengeForm").addEventListener("submit",async e=>{e.preventDefault();msg("challengeMessageStatus","Sending…");try{const opponent=$("challengeOpponent").value;if(!opponent)throw Error("Choose an opponent.");const {error}=await supabase.from("arm_challenges").insert({challenger_id:currentUser.id,challenged_id:opponent,hand:$("challengeHand").value,weight_category:$("challengeWeight").value.trim()||null,message:$("challengeMessage").value.trim()||null});if(error)throw error;e.target.reset();msg("challengeMessageStatus","Challenge sent.");await loadChallenges()}catch(e){msg("challengeMessageStatus",e.message,true)}});
async function loadNotifications(){
 const target=$("notificationList");if(!target||!currentUser)return;
 const {data,error}=await supabase.from("notifications").select("id,notification_type,title,body,related_id,created_at,read_at").order("created_at",{ascending:false}).limit(100);
 if(error){target.innerHTML='<p class="muted">Notifications are not configured yet. Apply the ARMS HUB push migration in Supabase first.</p>';return}
 const rows=data||[];target.innerHTML=rows.length?"":'<p class="muted">No notifications yet.</p>';
 const unread=rows.filter(n=>!n.read_at).length;
 const nav=$("notificationsNav");if(nav)nav.textContent=unread?("Notifications ("+unread+")"):"Notifications";
 for(const n of rows){
  const item=document.createElement("article");item.className="record";
  const title=document.createElement("b");title.textContent=n.title||"Notification";
  const body=document.createElement("p");body.className="muted";body.textContent=n.body||"";
  const when=document.createElement("small");when.textContent=dateLabel((n.created_at||"").slice(0,10))+(n.read_at?" · Read":" · New");
  item.append(title,body,when);
  if(!n.read_at){const mark=document.createElement("button");mark.className="mini-btn";mark.textContent="Mark read";mark.addEventListener("click",async()=>{const {error:updateError}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",n.id).eq("recipient_id",currentUser.id);if(updateError){alert(updateError.message);return}await loadNotifications()});item.append(mark)}
  if((n.notification_type||"").startsWith("challenge_")){item.tabIndex=0;item.style.cursor="pointer";item.addEventListener("click",()=>go("challenges"))}
  target.append(item);
 }
}
$("refreshNotifications")?.addEventListener("click",loadNotifications);
async function loadChallenges(){const {data,error}=await supabase.from("arm_challenges").select("*").or(`challenger_id.eq.${currentUser.id},challenged_id.eq.${currentUser.id}`).order("created_at",{ascending:false}).limit(100);if(error){$("challengeList").textContent=error.message;return}challengeRows=data||[];$("homeChallenges").textContent=challengeRows.length;const ids=[...new Set(challengeRows.flatMap(x=>[x.challenger_id,x.challenged_id]))];const names=Object.fromEntries(athletes.filter(a=>ids.includes(a.id)).map(a=>[a.id,a.display_name]));$("challengeList").innerHTML=challengeRows.length?"":'<p class="muted">No challenges yet.</p>';for(const c of challengeRows){const incoming=c.challenged_id===currentUser.id;const other=incoming?c.challenger_id:c.challenged_id;const row=document.createElement("article");row.className="record";row.innerHTML=`<b>${safe(names[other]||"Athlete")}</b><p class="muted">${incoming?"Challenged you":"You challenged them"} · ${safe(c.hand||"") } · ${safe(c.weight_category||"")}</p><span class="tag">${safe(c.status||"pending")}</span>${c.message?`<p>${safe(c.message)}</p>`:""}`;const challenger=athletes.find(a=>a.id===c.challenger_id),challenged=athletes.find(a=>a.id===c.challenged_id);const compare=document.createElement("div");compare.className="challenge-athletes";[challenger,challenged].forEach(function(a){const person=document.createElement("div");const img=document.createElement("img");img.className="avatar large";img.src=a?.avatar_url||"./icon-192.png";img.alt="";const name=document.createElement("b");name.textContent=a?.display_name||"Athlete";const weight=document.createElement("small");weight.textContent=a?.weight_category||"Weight not set";person.append(img,name,weight);compare.append(person)});row.append(compare);const headToHead=matchRows.filter(m=>(m.athlete_one===c.challenger_id&&m.athlete_two===c.challenged_id)||(m.athlete_two===c.challenger_id&&m.athlete_one===c.challenged_id));const past=headToHead[0];if(past){const last=document.createElement("p");last.className="muted";last.textContent="Match history: "+headToHead.length+" recorded · Latest: "+(past.winner_id===c.challenger_id?challenger?.display_name+" won":past.winner_id===c.challenged_id?challenged?.display_name+" won":"Draw")+" · "+(past.score||"Score not entered")+" · "+dateLabel(past.created_at?.slice(0,10));row.append(last);headToHead.slice(1).forEach(function(m){const history=document.createElement("p");history.className="muted";history.textContent=(m.winner_id===c.challenger_id?challenger?.display_name+" won":m.winner_id===c.challenged_id?challenged?.display_name+" won":"Draw")+" · "+(m.score||"Score not entered")+" · "+dateLabel(m.created_at?.slice(0,10));row.append(history)})}if(!incoming){const actions=document.createElement("div");actions.className="actions";if(c.status==="pending"){const edit=document.createElement("button");edit.className="mini-btn";edit.textContent="Edit";edit.addEventListener("click",()=>editChallenge(c));actions.append(edit)}const del=document.createElement("button");del.className="mini-btn challenge-delete";del.textContent="Delete challenge";del.addEventListener("click",()=>deleteChallenge(c.id));actions.append(del);row.append(actions)}if(incoming&&c.status==="pending"){const actions=document.createElement("div");actions.className="actions";for(const status of ["accepted","rejected"]){const b=document.createElement("button");b.className="mini-btn";b.textContent=status==="accepted"?"Accept":"Reject";b.addEventListener("click",()=>updateChallenge(c.id,status));actions.append(b)}row.append(actions)}$("challengeList").append(row)}}
async function editChallenge(c){const weight=prompt("Weight category:",c.weight_category||"");if(weight===null)return;const message=prompt("Challenge message:",c.message||"");if(message===null)return;const {error}=await supabase.from("arm_challenges").update({weight_category:weight.trim()||null,message:message.trim()||null}).eq("id",c.id).eq("challenger_id",currentUser.id).eq("status","pending");if(error)alert(error.message);else loadChallenges()}
async function deleteChallenge(id){if(!confirm("Delete this challenge permanently?"))return;const {data,error}=await supabase.from("arm_challenges").delete().eq("id",id).eq("challenger_id",currentUser.id).select("id");if(error){alert("Challenge delete failed: "+error.message);return}if(!data?.length){alert("Delete blocked by database permissions. Run the ARMS HUB V6 SQL migration in Supabase.");return}await loadChallenges()}
async function updateChallenge(id,status){const {error}=await supabase.from("arm_challenges").update({status}).eq("id",id).eq("challenged_id",currentUser.id);if(error)alert(error.message);else loadChallenges()}
$("matchForm").addEventListener("submit",async e=>{e.preventDefault();msg("matchMessage","Saving…");try{const opponent=$("matchOpponent").value;if(!opponent)throw Error("Choose an opponent.");const result=$("matchResult").value;const payload={athlete_one:currentUser.id,athlete_two:opponent,winner_id:result==="Win"?currentUser.id:result==="Loss"?opponent:null,hand:$("matchHand").value,score:$("matchScore").value.trim()||null,notes:$("matchNotes").value.trim()||null,recorded_by:currentUser.id};const {error}=await supabase.from("arm_matches").insert(payload);if(error)throw error;e.target.reset();msg("matchMessage","Match saved.");await loadMatches()}catch(e){msg("matchMessage",e.message,true)}});
function renderProfilePerformance(){
 const wins=matchRows.filter(m=>m.winner_id===currentUser?.id).length;
 const losses=matchRows.filter(m=>m.winner_id&&m.winner_id!==currentUser?.id).length;
 const draws=matchRows.filter(m=>!m.winner_id).length;
 const decided=wins+losses;
 if($("profileWins"))$("profileWins").textContent=wins;
 if($("profileLosses"))$("profileLosses").textContent=losses;
 if($("profileDraws"))$("profileDraws").textContent=draws;
 if($("profileWinRate"))$("profileWinRate").textContent=decided?Math.round(wins/decided*100)+"%":"—";
 const list=$("profileMatchHistory");if(!list)return;
 list.innerHTML=matchRows.length?"":'<p class="muted">No previous matches recorded. Add results in Recording to build your performance tracker.</p>';
 for(const m of matchRows){
  const opponentId=m.athlete_one===currentUser.id?m.athlete_two:m.athlete_one;
  const opponent=athletes.find(a=>a.id===opponentId);
  const outcome=m.winner_id===currentUser.id?"WIN":m.winner_id===opponentId?"LOSS":"DRAW";
  const row=document.createElement("article");row.className="record";
  const title=document.createElement("b");title.textContent=(opponent?.display_name||"Athlete")+" · "+outcome;
  const detail=document.createElement("p");detail.className="muted";detail.textContent=[m.hand||"",m.score||"Score not entered",dateLabel(m.created_at?.slice(0,10))].filter(Boolean).join(" · ");
  row.append(title,detail);if(m.notes){const note=document.createElement("p");note.textContent=m.notes;row.append(note)}
  list.append(row);
 }
}
async function loadMatches(){const {data,error}=await supabase.from("arm_matches").select("*").or(`athlete_one.eq.${currentUser.id},athlete_two.eq.${currentUser.id}`).order("created_at",{ascending:false}).limit(100);if(error){$("matchList").textContent=error.message;return}matchRows=data||[];$("homeMatches").textContent=matchRows.length;renderProfilePerformance();renderRecoveryAdvice();const videoSelect=$("videoMatch");if(videoSelect){const keep=videoSelect.value;videoSelect.innerHTML='<option value="">General gallery video</option>';matchRows.forEach(m=>{const o=document.createElement("option");o.value=m.id;const op=athletes.find(a=>a.id===(m.athlete_one===currentUser.id?m.athlete_two:m.athlete_one));o.textContent=(op?.display_name||"Athlete")+" · "+dateLabel(m.created_at?.slice(0,10));videoSelect.append(o)});videoSelect.value=keep}$("matchList").innerHTML=matchRows.length?"":'<p class="muted">No matches recorded yet.</p>';for(const m of matchRows){const opponentId=m.athlete_one===currentUser.id?m.athlete_two:m.athlete_one;const opponent=athletes.find(a=>a.id===opponentId);const outcome=m.winner_id===currentUser.id?"Win":m.winner_id===opponentId?"Loss":"Draw";const row=document.createElement("article");row.className="record";row.dataset.rowId=m.id;row.dataset.rowType="match";row.dataset.canEdit=m.recorded_by===currentUser.id?"true":"false";row.innerHTML=`<b>${safe(opponent?.display_name||"Athlete")}</b><p class="muted">${safe(outcome)} · ${safe(m.hand||"")} · ${safe(m.score||"")} · ${dateLabel(m.created_at?.slice(0,10))}</p>${m.notes?`<p>${safe(m.notes)}</p>`:""}`;$("matchList").append(row)}const matchIds=matchRows.map(m=>m.id);if(matchIds.length){const {data:linkedVideos}=await supabase.from("match_videos").select("id,match_id,video_url,caption").in("match_id",matchIds).eq("visibility","public");(linkedVideos||[]).forEach(function(v){const target=$("matchList").querySelector('[data-row-id="'+v.match_id+'"]');if(!target)return;const label=document.createElement("small");label.textContent=v.caption||"Match video";const video=document.createElement("video");video.controls=true;video.preload="metadata";video.playsInline=true;video.src=v.video_url;video.className="linked-match-video";target.append(label,video)})}addRecordControls()}
$("trainingDate").value=today();
let pendingPainTrainingId=null;
$("trainingExercise").addEventListener("change",()=>{$("trainingCustomExerciseWrap").hidden=$("trainingExercise").value!=="Other / Custom";$("trainingCustomExercise").required=$("trainingExercise").value==="Other / Custom"});
$("trainingForm").addEventListener("submit",async e=>{e.preventDefault();msg("trainingMessage","Saving…");try{const payload={user_id:currentUser.id,session_date:$("trainingDate").value,exercise:$("trainingExercise").value==="Other / Custom"?$("trainingCustomExercise").value.trim():$("trainingExercise").value.trim(),weight_kg:$("trainingWeight").value?Number($("trainingWeight").value):null,sets:$("trainingSets").value?Number($("trainingSets").value):null,reps_hold:$("trainingReps").value.trim()||null,effort:$("trainingEffort").value,notes:$("trainingNotes").value.trim()||null};const {data,error}=await supabase.from("training_logs").insert(payload).select("id").single();if(error)throw error;pendingPainTrainingId=data.id;e.target.reset();$("trainingCustomExerciseWrap").hidden=true;$("trainingCustomExercise").required=false;$("trainingDate").value=today();$("painAfterExercise").value="";$("painDetails").hidden=true;$("painLevel").required=false;$("painArea").required=false;$("exercisePainFollowup").hidden=false;$("painFollowupExercise").textContent=payload.exercise;msg("trainingMessage","Session saved. Complete the pain check below.");await loadTraining();$("exercisePainFollowup").scrollIntoView({behavior:"smooth",block:"center"})}catch(e){msg("trainingMessage",e.message,true)}});
$("painAfterExercise").addEventListener("change",()=>{$("painDetails").hidden=$("painAfterExercise").value!=="Yes";$("painLevel").required=$("painAfterExercise").value==="Yes";$("painArea").required=$("painAfterExercise").value==="Yes"});
$("exercisePainForm").addEventListener("submit",async e=>{e.preventDefault();if(!pendingPainTrainingId)return;msg("painFollowupMessage","Saving pain check…");try{const pain=$("painAfterExercise").value;if(!pain)throw Error("Choose Yes or No.");let marker="";if(pain==="Yes"){const level=$("painLevel").value,area=$("painArea").value.trim();if(!level||!area)throw Error("Select pain level and enter the body area.");marker="[[ARMS_HUB_PAIN:"+JSON.stringify({level,area})+"]]"}const {data,error}=await supabase.from("training_logs").select("notes").eq("id",pendingPainTrainingId).eq("user_id",currentUser.id).single();if(error)throw error;const original=(data.notes||"").trim();const clean=original.replace(/\s*\[\[ARMS_HUB_PAIN:.*?\]\]\s*/g,"").trim();const notes=[clean,marker].filter(Boolean).join(" ");const {error:updateError}=await supabase.from("training_logs").update({notes:notes||null}).eq("id",pendingPainTrainingId).eq("user_id",currentUser.id);if(updateError)throw updateError;pendingPainTrainingId=null;$("exercisePainFollowup").hidden=true;$("exercisePainForm").reset();$("painDetails").hidden=true;msg("painFollowupMessage",pain==="Yes"?"Pain recorded. Recovery estimate updated.":"No pain recorded.");await loadTraining()}catch(e){msg("painFollowupMessage",e.message,true)}});
let trainingRows=[];

function renderRecoveryAdvice(){
 const target=$("recoveryAdvice");if(!target)return;
 const now=new Date();const dayKey=d=>{const x=new Date(d+"T12:00:00");return Number.isNaN(x.getTime())?null:x};
 const recent=trainingRows.filter(x=>{const d=dayKey(x.session_date);return d&&((now-d)/86400000)<=7&&d<=now});
 const sessions=new Map();recent.forEach(x=>{const k=x.session_date;if(!sessions.has(k))sessions.set(k,[]);sessions.get(k).push(x)});
 const allSessions=[...sessions.entries()].map(([date,rows])=>{
  let work=0,sets=0,hard=false,moderate=false;
  rows.forEach(x=>{const s=Number(x.sets)||0,r=parseFloat(x.reps_hold)||0,w=Number(x.weight_kg)||0;sets+=s;
   const e=(x.effort||"").toLowerCase();if(e==="hard")hard=true;else if(e==="moderate")moderate=true;
   work+=s*Math.max(r,1)*(1+w/20)*(e==="hard"?2.2:e==="moderate"?1.5:1);
  });
  return {date,rows,work,sets,level:hard||sets>=15?"hard":moderate||sets>=8?"moderate":"easy"};
 }).sort((a,b)=>b.date.localeCompare(a.date));
 const matches=(matchRows||[]).filter(m=>{const d=(m.created_at||"").slice(0,10);const dt=dayKey(d);return dt&&((now-dt)/86400000)<=7&&dt<=now});
 if(!allSessions.length&&!matches.length){target.innerHTML='<p class="muted">No recent load recorded. Add workouts or matches to get a recovery estimate.</p>';return}
  let hours=0,reasons=[];
  const latest=allSessions[0];
  if(latest){hours=latest.level==="hard"?72:latest.level==="moderate"?48:24;reasons.push("Latest workout: "+latest.level+" effort, "+latest.sets+" total sets on "+dateLabel(latest.date)+".")}
  if(matches.length){hours=Math.max(hours,48);reasons.push(matches.length+" match record(s) in the last 7 days; match intensity is not logged, so the estimate stays conservative.")}
  if(allSessions.filter(s=>((now-dayKey(s.date))/86400000)<=3&&s.level!=="easy").length>=2||matches.length>=2)hours=Math.max(hours,72);
  const painRows=recent.map(x=>{const m=(x.notes||"").match(/\[\[ARMS_HUB_PAIN:(\{.*?\})\]\]/);if(!m)return null;try{return {...JSON.parse(m[1]),exercise:x.exercise,date:x.session_date}}catch{return null}}).filter(Boolean);
  const painRank={Mild:1,Moderate:2,High:3};
  const worstPain=painRows.sort((a,b)=>(painRank[b.level]||0)-(painRank[a.level]||0))[0];
  if(worstPain){const extra=worstPain.level==="High"?72:worstPain.level==="Moderate"?48:24;const base=latest?(latest.level==="hard"?72:latest.level==="moderate"?48:24):24;hours=Math.max(hours,base+extra);reasons.push(worstPain.level+" pain reported after "+worstPain.exercise+" ("+worstPain.area+"); recovery estimate extended by "+extra+" hours.")}
  const sleepText="Aim for 8–10 hours of sleep each night.";
  const level=worstPain?"Pain reported — use caution":hours>=72?"High recent load":hours>=48?"Moderate recent load":"Lower recent load";
  const warning=worstPain?'<p class="pain-warning"><b>Important:</b> Avoid repeating the painful exercise or hard loading of that area while pain is present. If pain is severe, worsening, or persists, tell a trusted adult and get assessed by a qualified health professional.</p>':"";
  target.innerHTML='<div class="recovery-estimate"><span class="tag">'+safe(level)+'</span><strong>'+hours+' hours</strong><b>Suggested minimum before another hard session for the same muscles</b></div><ul class="recovery-reasons">'+reasons.map(x=>'<li>'+safe(x)+'</li>').join("")+'</ul>'+warning+'<p><b>Sleep:</b> '+sleepText+'</p><p><b>Next step:</b> Keep the next session light or rest during this window. Reassess pain, grip strength and energy before hard pulling.</p>';
 }
function renderTrainingAnalytics(rows){
 trainingRows=rows||[];
 renderRecoveryAdvice();
 const byDate=new Map();
 trainingRows.forEach(x=>{const d=x.session_date||"";if(!d)return;if(!byDate.has(d))byDate.set(d,[]);byDate.get(d).push(x)});
 const dates=[...byDate.keys()].sort((a,b)=>b.localeCompare(a));
 const latest=dates[0],previous=dates[1];
 const comparison=$("trainingComparison");
 if(comparison){
  if(!latest){comparison.innerHTML='<p class="muted">No training sessions recorded yet. Save your first session to start tracking progress.</p>'}
  else{
   const current=byDate.get(latest),prior=previous?byDate.get(previous):[];
   const volume=arr=>arr.reduce((sum,x)=>sum+(Number(x.weight_kg)||0)*(Number(x.sets)||0)*(parseFloat(x.reps_hold)||0),0);
   const currVol=volume(current),prevVol=volume(prior),delta=prevVol>0?((currVol-prevVol)/prevVol*100):null;
   const latestExercises=[...new Set(current.map(x=>x.exercise).filter(Boolean))];
   const changes=latestExercises.map(name=>{
    const now=current.filter(x=>(x.exercise||"").toLowerCase()===name.toLowerCase());
    const old=prior.filter(x=>(x.exercise||"").toLowerCase()===name.toLowerCase());
    const n=now.reduce((m,x)=>Math.max(m,Number(x.weight_kg)||0),0);
    const o=old.reduce((m,x)=>Math.max(m,Number(x.weight_kg)||0),0);
    return {name,n,o,diff:n-o};
   });
   comparison.innerHTML='<div class="comparison-head"><div><small>LAST SESSION</small><b>'+safe(dateLabel(latest))+'</b></div><div><small>PREVIOUS SESSION</small><b>'+safe(previous?dateLabel(previous):"Not available")+'</b></div></div><div class="comparison-summary"><span>Logged exercises: <b>'+current.length+'</b></span><span>Session volume*: <b>'+Math.round(currVol).toLocaleString("en-IN")+'</b></span>'+(delta===null?'':'<span class="change '+(delta>=0?'positive':'negative')+'">'+(delta>=0?'+':'')+delta.toFixed(1)+'% vs previous session</span>')+'</div><div class="exercise-changes">'+(changes.length?changes.map(c=>'<div><span>'+safe(c.name)+'</span><b>'+c.n+' kg</b><small>'+(c.o?((c.diff>=0?'+':'')+c.diff+' kg vs previous'): 'No previous entry')+'</small></div>').join(''):'<p class="muted">No exercise details yet.</p>')+'</div><small class="chart-footnote">*Volume estimate uses weight × sets × numeric reps. Isometric holds and bodyweight exercises may not be comparable.</small>';
  }
 }
 const counts=new Map();trainingRows.forEach(x=>{const key=x.exercise||"Other";counts.set(key,(counts.get(key)||0)+1)});
 const entries=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);
 const pie=$("trainingPie");
 if(pie){
  if(!entries.length)pie.innerHTML='<div class="pie-empty">No training data</div>';
  else{
   const total=entries.reduce((s,x)=>s+x[1],0);let start=0;
   const colors=["#d8ff3e","#66b8ff","#ffad66","#bd91ff","#ff7c9c","#68d6b1"];const stops=entries.map(([name,count],i)=>{const from=start/total*100;start+=count;return colors[i]+" "+from.toFixed(1)+"% "+(start/total*100).toFixed(1)+"%"}).join(",");
   pie.innerHTML='<div class="pie-donut" style="background:conic-gradient('+stops+')"><div class="pie-hole"><b>'+total+'</b><small>LOGS</small></div></div><div class="pie-legend">'+entries.map(([name,count],i)=>'<div><i class="pie-dot dot-'+i+'"></i><span>'+safe(name)+'</span><b>'+Math.round(count/total*100)+'%</b></div>').join('')+'</div>';
  }
 }
 const select=$("trainingChartExercise");
 if(select){
  const selected=select.value;
  const names=[...new Set(trainingRows.map(x=>x.exercise).filter(Boolean))].sort();
  select.innerHTML='<option value="">Select exercise</option>'+names.map(n=>'<option value="'+safe(n)+'">'+safe(n)+'</option>').join('');
  if(names.includes(selected))select.value=selected;else if(names.length)select.value=names[0];
  renderTrainingTrend(select.value);
 }
}
function renderTrainingTrend(name){
 const target=$("trainingTrend");if(!target)return;
 const rows=trainingRows.filter(x=>(x.exercise||"").toLowerCase()===(name||"").toLowerCase()&&Number(x.weight_kg)>0).sort((a,b)=>(a.session_date||"").localeCompare(b.session_date||""));
 if(rows.length<2){target.innerHTML='<p class="muted">Record this exercise with a weight in at least two sessions to see its progression graph.</p>';return}
 const values=rows.slice(-10),min=Math.min(...values.map(x=>Number(x.weight_kg))),max=Math.max(...values.map(x=>Number(x.weight_kg))),range=Math.max(1,max-min),w=320,h=150,p=24;
 const pts=values.map((x,i)=>{const xx=p+i*(w-2*p)/Math.max(1,values.length-1);const yy=h-p-(Number(x.weight_kg)-min)/range*(h-2*p);return [xx,yy]});
 const points=pts.map(p=>p.join(",")).join(" ");
 const labels=values.map((x,i)=>'<text x="'+pts[i][0]+'" y="145" text-anchor="middle" fill="#9aa5b2" font-size="9">'+safe((x.session_date||"").slice(5))+'</text>').join("");
 target.innerHTML='<div class="trend-top"><b>'+safe(name)+'</b><span>'+min+'–'+max+' kg</span></div><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Weight progression graph for '+safe(name)+'"><line x1="'+p+'" y1="'+(h-p)+'" x2="'+(w-p)+'" y2="'+(h-p)+'" stroke="#35414d"/><line x1="'+p+'" y1="'+p+'" x2="'+(w-p)+'" y2="'+p+'" stroke="#35414d" stroke-dasharray="3 4"/><polyline points="'+points+'" fill="none" stroke="#d8ff3e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+pts.map((pt,i)=>'<circle cx="'+pt[0]+'" cy="'+pt[1]+'" r="4" fill="#d8ff3e"><title>'+safe(values[i].session_date)+' · '+safe(values[i].weight_kg)+' kg</title></circle>').join("")+labels+'</svg><div class="trend-latest"><span>First: '+values[0].weight_kg+' kg</span><b>Latest: '+values[values.length-1].weight_kg+' kg</b></div>';
}
$("trainingChartExercise")?.addEventListener("change",e=>renderTrainingTrend(e.target.value));
async function loadTraining(){const {data,error}=await supabase.from("training_logs").select("*").eq("user_id",currentUser.id).order("session_date",{ascending:false}).limit(100);if(error){$("trainingList").textContent=error.message;return}const rows=data||[];renderTrainingAnalytics(rows);$("homeTraining").textContent=rows.length;$("trainingTotal").textContent=rows.length;$("trainingExercises").textContent=new Set(rows.map(x=>(x.exercise||"").trim().toLowerCase()).filter(Boolean)).size;$("trainingLatest").textContent=rows[0]?.session_date?dateLabel(rows[0].session_date):"—";$("trainingList").innerHTML=rows.length?"":'<p class="muted">No training logs yet.</p>';for(const x of rows){const r=document.createElement("article");r.className="record";r.dataset.rowId=x.id;r.dataset.rowType="training";r.innerHTML=`<b>${safe(x.exercise)}</b><p class="muted">${dateLabel(x.session_date)} · ${safe(x.weight_kg??"—")} kg · ${safe(x.sets??"—")} sets · ${safe(x.reps_hold||"")} · ${safe(x.effort||"")}</p>${x.notes?`<p>${safe((x.notes||"").replace(/\s*\[\[ARMS_HUB_PAIN:.*?\]\]\s*/g,"").trim())}</p>`:""}`;$("trainingList").append(r)}addRecordControls()}
async function loadRecovery(){const {data,error}=await supabase.from("recovery_logs").select("*").eq("user_id",currentUser.id).order("checkin_date",{ascending:false}).limit(100);if(error){$("recoveryList").textContent=error.message;return}const rows=data||[];renderRecoveryAdvice();$("recoveryList").innerHTML=rows.length?"":'<p class="muted">No recovery logs yet.</p>';for(const x of rows){const r=document.createElement("article");r.className="record";r.dataset.rowId=x.id;r.dataset.rowType="recovery";r.innerHTML=`<b>${dateLabel(x.checkin_date)} · ${safe(x.status)}</b><p class="muted">Soreness: ${safe(x.soreness)} · Sleep: ${safe(x.sleep_hours??"—")}h</p>${x.notes?`<p>${safe(x.notes)}</p>`:""}`;$("recoveryList").append(r)}addRecordControls()}
let recordedVideoFile=null,cameraStream=null,cameraRecorder=null,cameraChunks=[];
async function startVideoCamera(){
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error("Camera recording is not supported in this browser. Use Gallery upload.");
  cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:true});
  const preview=$("cameraPreview");preview.srcObject=cameraStream;preview.classList.remove("hidden");await preview.play();
  cameraChunks=[];const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  cameraRecorder=new MediaRecorder(cameraStream,mime?{mimeType:mime}:{});
  cameraRecorder.ondataavailable=e=>{if(e.data?.size)cameraChunks.push(e.data)};
  cameraRecorder.onstop=()=>{const type=cameraRecorder.mimeType||"video/webm";recordedVideoFile=new File(cameraChunks,"arms-hub-recording.webm",{type});$("cameraPreview").srcObject=null;$("cameraPreview").src=URL.createObjectURL(recordedVideoFile);$("cameraPreview").controls=true;$("cameraStatus").textContent="Recording ready. Confirm public visibility, then upload.";cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null;$("cameraStart").disabled=false;$("cameraStop").disabled=true};
  cameraRecorder.start();$("cameraStart").disabled=true;$("cameraStop").disabled=false;$("cameraStatus").textContent="Recording…";
 }catch(err){cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null;$("cameraStatus").textContent=err.message||"Could not start camera."; }
}
$("cameraStart")?.addEventListener("click",startVideoCamera);
$("cameraStop")?.addEventListener("click",()=>{if(cameraRecorder?.state==="recording")cameraRecorder.stop()});
$("videoFile")?.addEventListener("change",()=>{if($("videoFile").files.length){recordedVideoFile=null;$("cameraStatus").textContent="Gallery video selected."}});
$("videoForm").addEventListener("submit",async e=>{e.preventDefault();msg("videoMessage","Uploading…");const b=e.submitter;b.disabled=true;try{const file=$("videoFile").files[0]||recordedVideoFile;if(!file)throw Error("Record a video or choose one from Gallery.");if(file.size>100*1024*1024)throw Error("Video must be 100 MB or smaller.");if(!$("videoPublic").checked)throw Error("Confirm that the video will be public.");const ext=(file.name.split(".").pop()||"mp4").toLowerCase().replace(/[^a-z0-9]/g,"");const path=`${currentUser.id}/${Date.now()}.${ext}`;const {error:upErr}=await supabase.storage.from("match-videos").upload(path,file,{upsert:false,contentType:file.type});if(upErr)throw upErr;const url=supabase.storage.from("match-videos").getPublicUrl(path).data.publicUrl;const {error}=await supabase.from("match_videos").insert({uploader_id:currentUser.id,storage_path:path,video_url:url,caption:$("videoCaption").value.trim()||null,match_id:$("videoMatch").value||null,visibility:"public"});if(error)throw error;e.target.reset();recordedVideoFile=null;$("cameraPreview").removeAttribute("src");$("cameraPreview").srcObject=null;$("cameraPreview").controls=false;$("cameraStatus").textContent="";msg("videoMessage","Video uploaded publicly.");await loadVideos()}catch(e){msg("videoMessage",e.message,true)}finally{b.disabled=false}});
async function loadVideos(){
const {data,error}=await supabase.from("match_videos").select("id,uploader_id,storage_path,video_url,caption,match_id,visibility,created_at").eq("visibility","public").order("created_at",{ascending:false}).limit(50);
const targets=["videoList","publicVideoList"].map(id=>$(id)).filter(Boolean);
if(error){targets.forEach(el=>el.textContent=error.message);return}
const rows=data||[],ids=[...new Set(rows.map(x=>x.uploader_id))];
let profileRows=[];
if(ids.length){const {data:pdata}=await supabase.from("profiles").select("id,display_name").in("id",ids);profileRows=pdata||[]}
const names=Object.fromEntries(profileRows.map(a=>[a.id,a.display_name]));
for(const target of targets){
target.innerHTML=rows.length?"":'<p class="muted">No public videos yet.</p>';
for(const v of rows){
const card=document.createElement("article");card.className="video-card";
const video=document.createElement("video");video.controls=true;video.preload="metadata";video.src=v.video_url;video.playsInline=true;
const caption=document.createElement("b");caption.textContent=v.caption||"Match video";
const by=document.createElement("small");by.textContent=`Uploaded by ${names[v.uploader_id]||"ARMS HUB athlete"} · ${dateLabel(v.created_at?.slice(0,10))}`;
card.append(video,caption,by);
if(currentUser){if(v.uploader_id===currentUser.id){const edit=document.createElement("button");edit.className="mini-btn";edit.textContent="Edit caption";edit.addEventListener("click",()=>editOwnVideoCaption(v));const action=document.createElement("button");action.className="mini-btn";action.textContent="Delete my video";action.addEventListener("click",()=>deleteOwnVideo(v));card.append(edit,action)}else{const action=document.createElement("button");action.className="mini-btn";action.textContent="Report video";action.addEventListener("click",()=>reportVideo(v.id));card.append(action)}}
target.append(card);
}
}
}
async function editOwnVideoCaption(v){const caption=prompt("Edit video caption:",v.caption||"");if(caption===null)return;const {error}=await supabase.from("match_videos").update({caption:caption.trim()||null}).eq("id",v.id).eq("uploader_id",currentUser.id);if(error){alert(error.message);return}await loadVideos()}
async function deleteOwnVideo(v){if(!confirm("Permanently delete your uploaded video?"))return;const {error:storageError}=await supabase.storage.from("match-videos").remove([v.storage_path]);if(storageError){alert("Storage deletion failed: "+storageError.message);return}const {error}=await supabase.from("match_videos").delete().eq("id",v.id).eq("uploader_id",currentUser.id);if(error){alert("Video file removed, but gallery record cleanup failed: "+error.message);return}await loadVideos()}
async function reportVideo(videoId){const reason=prompt("Why are you reporting this video?");if(!reason?.trim())return;const {error}=await supabase.from("content_reports").insert({reporter_id:currentUser.id,video_id:videoId,reason:reason.trim()});alert(error?error.message:"Report submitted. Thank you.");}
$("refreshBtn").addEventListener("click",loadAthletes);
$("search").addEventListener("input",renderAthletes);
$("logoutBtn").addEventListener("click",async()=>{await supabase.auth.signOut();await showAuth()});
window.addEventListener("arms-hub-push-opened",()=>{if(currentUser){go("notifications");loadNotifications().catch(()=>{})}});
window.addEventListener("arms-hub-push-received",()=>{if(currentUser)loadNotifications().catch(()=>{})});
supabase.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT")showAuth()});
const {data:{session},error:sessionError}=await supabase.auth.getSession();if(session?.user)showApp(session.user);else showAuth();if(sessionError)msg("authMessage",sessionError.message,true);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
