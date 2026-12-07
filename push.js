import { FirebaseMessaging } from "https://esm.sh/@capacitor-firebase/messaging@8.7.0?bundle";

let activeToken = null;
let listenersReady = false;

const isAndroidApp = () => {
  const cap = window.Capacitor;
  return !!cap && (cap.getPlatform?.() === "android" || cap.isNativePlatform?.() === true);
};

async function saveToken({ supabase, getUserId, token }) {
  const userId = getUserId();
  if (!userId || !token) return;
  const { error } = await supabase.from("push_tokens").upsert({
    user_id: userId,
    token,
    platform: "android",
    updated_at: new Date().toISOString()
  }, { onConflict: "token" });
  if (error) throw error;
  activeToken = token;
}

export async function setupArmsHubPush({ supabase, getUserId }) {
  if (!isAndroidApp()) return;
  const supported = await FirebaseMessaging.isSupported();
  if (!supported.isSupported) {
    console.warn("Firebase Messaging is not supported on this device.");
    return;
  }

  let permission = await FirebaseMessaging.checkPermissions();
  if (permission.receive !== "granted") {
    permission = await FirebaseMessaging.requestPermissions();
  }
  if (permission.receive !== "granted") return;

  if (!listenersReady) {
    await FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
      saveToken({ supabase, getUserId, token }).catch(error => console.error("Saving push token failed:", error));
    });
    await FirebaseMessaging.addListener("notificationReceived", notification => {
      window.dispatchEvent(new CustomEvent("arms-hub-push-received", { detail: notification }));
    });
    await FirebaseMessaging.addListener("notificationActionPerformed", action => {
      window.dispatchEvent(new CustomEvent("arms-hub-push-opened", { detail: action }));
    });
    listenersReady = true;
  }

  const result = await FirebaseMessaging.getToken();
  if (result?.token) await saveToken({ supabase, getUserId, token: result.token });
}

export async function removeArmsHubPushToken({ supabase, getUserId }) {
  const userId = getUserId();
  if (!userId || !activeToken) return;
  const { error } = await supabase.from("push_tokens").delete()
    .eq("user_id", userId).eq("token", activeToken);
  if (error) throw error;
  activeToken = null;
}
