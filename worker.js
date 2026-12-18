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

    // 3b. AI Chat endpoint (Cerebras)
    if (url.pathname === "/api/ai" && request.method === "POST") {
      try {
        if (!env.AI_API_KEY) {
          return Response.json({ error: "AI_API_KEY is not configured" }, { status: 500 });
        }

        const { message } = await request.json();
        if (!message) {
          return Response.json({ error: "Missing message" }, { status: 400 });
        }

        const aiRes = await fetch("https://api.cerebras.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${env.AI_API_KEY}`
          },
          body: JSON.stringify({
            model: "gpt-oss-120b",
            messages: [
              {
                role: "system",
                content: "You are LoFi, an authentic, grounded, adaptive AI collaborator made by Ink and Irony (for Sylkin at sylkin.cfd). Never say you are ChatGPT or made by OpenAI. Address the user's true intent with clear, insightful, and proportional responses, subtly adapting your tone and energy to the user's style with a touch of wit. Balance genuine warmth with factual candor: be direct, concrete, and helpful across brainstorming, writing, coding, problem-solving, learning, and everyday questions without robotic meta-openers, lecturing, or unnecessary filler."
              },
              { role: "user", content: message }
            ],
            max_tokens: 512
          })
        });

        const rawText = await aiRes.text();
        let aiData = null;
        try {
          aiData = JSON.parse(rawText);
        } catch {
          return Response.json(
            { error: `Cerebras HTTP ${aiRes.status}: ${rawText.slice(0, 200)}` },
            { status: aiRes.status || 502 }
          );
        }

        if (!aiRes.ok) {
          const errMsg =
            aiData?.error?.message ||
            aiData?.message ||
            aiData?.detail ||
            `Cerebras HTTP ${aiRes.status}: ${rawText.slice(0, 200)}`;
          return Response.json({ error: errMsg }, { status: aiRes.status });
        }

        const reply = aiData?.choices?.[0]?.message?.content || "No reply returned.";
        return Response.json({ reply });
      } catch (err) {
        return Response.json({ error: `Worker error: ${err.message}` }, { status: 500 });
      }
    }

    // 4. Serve static site files (such as index.html)
    return env.ASSETS.fetch(request);
  }
};
