export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const clientIP = request.headers.get("CF-Connecting-IP") || "0.0.0.0";

    // 1. Block banned IPs immediately
    if (env.BANS) {
      const isBanned = await env.BANS.get(`ban:${clientIP}`);
      if (isBanned) {
        return new Response("Access Denied: Your IP has been banned from Sylkin.", { status: 403 });
      }
    }

    // 2. Return visitor IP info for logging
    if (url.pathname === "/api/whoami") {
      return Response.json({
        ip: clientIP,
        country: request.headers.get("CF-IPCountry") || "Unknown"
      });
    }

    // 3. Owner-only IP Ban / Unban endpoint
    if (url.pathname === "/api/admin/ban" && request.method === "POST") {
      const authHeader = request.headers.get("Authorization") || "";
      const idToken = authHeader.replace("Bearer ", "").trim();
      if (!idToken) return new Response("Unauthorized", { status: 401 });

      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_WEB_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken })
        }
      );
      const verifyData = await verifyRes.json();
      const callerUid = verifyData?.users?.[0]?.localId;

      if (!env.OWNER_UID || callerUid !== env.OWNER_UID) {
        return new Response("Forbidden: Owner only", { status: 403 });
      }

      const { targetIp, action, reason } = await request.json();
      if (!targetIp) return new Response("Missing targetIp", { status: 400 });

      if (action === "unban") {
        await env.BANS.delete(`ban:${targetIp}`);
      } else {
        await env.BANS.put(`ban:${targetIp}`, JSON.stringify({
          reason: reason || "Banned by owner",
          date: Date.now()
        }));
      }
      return Response.json({ ok: true, targetIp, action: action || "ban" });
    }

    // 4. Serve static site files (such as index.html)
    return env.ASSETS.fetch(request);
  }
};
