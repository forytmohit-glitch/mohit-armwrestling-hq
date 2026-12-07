import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5.9.6";

const corsHeaders = { "Content-Type": "application/json" };

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const hookSecret = Deno.env.get("PUSH_WEBHOOK_SECRET");
  if (!hookSecret || req.headers.get("x-push-hook-secret") !== hookSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const payload = await req.json();
    const row = payload.record ?? payload;
    if (!row?.recipient_id || !row?.title || !row?.body) {
      return new Response(JSON.stringify({ error: "Invalid notification payload" }), { status: 400, headers: corsHeaders });
    }

    const serviceAccountText = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceAccountText || !supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing server secrets.");
    }

    const serviceAccount = JSON.parse(serviceAccountText);
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: devices, error: tokenError } = await supabase
      .from("push_tokens").select("token").eq("user_id", row.recipient_id);
    if (tokenError) throw tokenError;
    if (!devices?.length) return new Response(JSON.stringify({ sent: 0, reason: "No registered devices" }), { headers: corsHeaders });

    const now = Math.floor(Date.now() / 1000);
    const privateKey = await importPKCS8(serviceAccount.private_key.replace(/\\n/g, "\n"), "RS256");
    const assertion = await new SignJWT({
      scope: "https://www.googleapis.com/auth/firebase.messaging"
    })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(serviceAccount.client_email)
      .setAudience("https://oauth2.googleapis.com/token")
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(privateKey);

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      })
    });
    const tokenJson = await tokenResponse.json();
    if (!tokenResponse.ok) throw new Error(tokenJson.error_description || "Google OAuth token request failed.");

    let sent = 0;
    const failures = [];
    for (const device of devices) {
      const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${tokenJson.access_token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: {
              token: device.token,
              notification: { title: row.title, body: row.body },
              data: {
                notification_id: String(row.id ?? ""),
                notification_type: String(row.notification_type ?? ""),
                related_id: String(row.related_id ?? "")
              },
              android: { priority: "HIGH" }
            }
          })
        }
      );
      if (response.ok) sent++;
      else failures.push(await response.text());
    }
    return new Response(JSON.stringify({ sent, failures }), { headers: corsHeaders });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message || "Push delivery failed" }), { status: 500, headers: corsHeaders });
  }
});
