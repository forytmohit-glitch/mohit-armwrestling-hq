import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://vtxxyzcwiifhtfikcgdl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_EePT4VSMVKpGzDPtnwZ0Gg_Dxj3LFFO";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
let mode = "login";
let cachedAthletes = [];

function showMessage(id, message, isError = false) {
  const el = $(id); el.textContent = message; el.style.color = isError ? "#ff9b9b" : "var(--accent2)";
}
function setMode(next) {
  mode = next;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === next));
  $("nameWrap").classList.toggle("hidden", next !== "signup");
  $("authSubmit").textContent = next === "signup" ? "Create account" : "Log in";
  $("password").autocomplete = next === "signup" ? "new-password" : "current-password";
  showMessage("authMessage", "");
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => setMode(t.dataset.tab)));

async function loadProfile(user) {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Your athlete profile is still being created. Refresh in a moment.");
  $("profileName").value = data.display_name || "";
  $("weight").value = data.weight_category || "";
  $("hand").value = data.dominant_hand || "";
  $("bio").value = data.bio || "";
  $("athleteId").textContent = data.athlete_id || "AH-";
}
async function loadAthletes() {
  $("athleteList").innerHTML = '<p class="muted">Loading athletes…</p>';
  const { data, error } = await supabase.from("profiles").select("id,athlete_id,display_name,weight_category,dominant_hand,bio").order("created_at", { ascending: false }).limit(100);
  if (error) { $("athleteList").textContent = error.message; return; }
  cachedAthletes = data || [];
  renderAthletes();
}
function renderAthletes() {
  const q = $("search").value.trim().toLowerCase();
  const list = cachedAthletes.filter(a => (a.display_name || "").toLowerCase().includes(q));
  $("athleteList").innerHTML = "";
  if (!list.length) { $("athleteList").innerHTML = '<p class="muted">No athletes found yet.</p>'; return; }
  for (const a of list) {
    const item = document.createElement("div"); item.className = "athlete";
    const left = document.createElement("div");
    const name = document.createElement("b"); name.textContent = a.display_name || "Athlete";
    const meta = document.createElement("small"); meta.textContent = [a.athlete_id, a.weight_category, a.dominant_hand].filter(Boolean).join(" · ");
    left.append(name, meta);
    const badge = document.createElement("span"); badge.className = "id-chip"; badge.textContent = "ATHLETE";
    item.append(left, badge); $("athleteList").append(item);
  }
}
async function showApp(user) {
  $("authView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("logoutBtn").classList.remove("hidden");
  $("connection").textContent = "Connected";
  await loadProfile(user); await loadAthletes();
}
async function showAuth() {
  $("appView").classList.add("hidden"); $("authView").classList.remove("hidden"); $("logoutBtn").classList.add("hidden");
  $("connection").textContent = "Ready";
}
$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("authSubmit"); button.disabled = true; showMessage("authMessage", "Please wait…");
  try {
    const email = $("email").value.trim();
    const password = $("password").value;
    if (mode === "signup") {
      const display_name = $("name").value.trim();
      if (!display_name) throw new Error("Enter your athlete name.");
      const { data, error } = await supabase.auth.signUp({
        email, password, options: {
          data: { display_name },
          emailRedirectTo: window.location.origin + window.location.pathname
        }
      });
      if (error) throw error;
      if (data.session) await showApp(data.user);
      else showMessage("authMessage", "Account created. Check your email and confirm your address, then log in.");
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await showApp(data.user);
    }
  } catch (e) { showMessage("authMessage", e.message || "Something went wrong.", true); }
  finally { button.disabled = false; }
});
$("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault(); showMessage("profileMessage", "Saving…");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { showMessage("profileMessage", "Please log in again.", true); return; }
  const payload = {
    display_name: $("profileName").value.trim(),
    weight_category: $("weight").value.trim() || null,
    dominant_hand: $("hand").value || null,
    bio: $("bio").value.trim() || null
  };
  const { error } = await supabase.from("profiles").update(payload).eq("id", user.id);
  if (error) showMessage("profileMessage", error.message, true);
  else { showMessage("profileMessage", "Profile saved."); await loadAthletes(); }
});
$("logoutBtn").addEventListener("click", async () => { await supabase.auth.signOut(); await showAuth(); });
$("refreshBtn").addEventListener("click", loadAthletes);
$("search").addEventListener("input", renderAthletes);

supabase.auth.onAuthStateChange(async (_event, session) => {
  if (session?.user) {
    try { await showApp(session.user); }
    catch (e) { showMessage("profileMessage", e.message, true); }
  } else await showAuth();
});
const { data: { session } } = await supabase.auth.getSession();
if (session?.user) { try { await showApp(session.user); } catch (e) { await showAuth(); showMessage("authMessage", e.message, true); } }
else await showAuth();

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));