const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User-Id, X-User-Name, X-User-Avatar"
};

const BLUES_TABBAS_HTML = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Blues Tabbas — Sylkin</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      height: 100%;
      background: #0b0c0e;
      color: #e4e4e7;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .stage {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
      text-align: center;
      padding: 24px;
    }
    .loader-wrap {
      position: relative;
      width: 168px;
      height: 168px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ring {
      position: absolute;
      inset: 0;
      animation: spinRing 2.2s linear infinite;
    }
    .cat-stack {
      position: relative;
      width: 96px;
      height: 96px;
    }
    .cat-frame {
      position: absolute;
      inset: 0;
      opacity: 0;
      animation: catCycle 0.66s steps(1, end) infinite;
    }
    .cat-frame:nth-child(1) { animation-delay: 0s; }
    .cat-frame:nth-child(2) { animation-delay: 0.11s; }
    .cat-frame:nth-child(3) { animation-delay: 0.22s; }
    .cat-frame:nth-child(4) { animation-delay: 0.33s; }
    .cat-frame:nth-child(5) { animation-delay: 0.44s; }
    .cat-frame:nth-child(6) { animation-delay: 0.55s; }
    .title {
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.02em;
    }
    .sub {
      margin: 0;
      font-size: 13px;
      color: #94a3b8;
    }
    .pill {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: #22d3ee;
      background: #111216;
      border: 1px solid #262832;
      padding: 4px 10px;
      border-radius: 999px;
    }
    @keyframes spinRing {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes catCycle {
      0%, 16.65% { opacity: 1; }
      16.66%, 100% { opacity: 0; }
    }
  </style>
</head>
<body>
  <main class="stage">
    <div class="pill">sylkin.cfd/BluesTabbas</div>
    <div class="loader-wrap" aria-label="Loading Blues Tabbas">
      <svg class="ring" viewBox="0 0 168 168" fill="none">
        <circle cx="84" cy="84" r="74" stroke="#262832" stroke-width="5" />
        <path d="M84 10a74 74 0 0 1 65 38.5" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" />
      </svg>
      <div class="cat-stack">
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#22d3ee" d="M24 22l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 9-5 15-13 18l5 9H58l-4-7H42l-4 7H27l5-9c-8-3-13-9-13-18 0-6 2-11 6-15V22z"/>
          <circle cx="38" cy="48" r="3" fill="#0b0c0e"/><circle cx="58" cy="48" r="3" fill="#0b0c0e"/>
        </svg>
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#38bdf8" d="M24 24l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 8-5 14-12 17l3 10H56l-3-7H43l-3 7H29l3-10c-7-3-12-9-12-17 0-6 2-11 6-15V24z"/>
          <circle cx="38" cy="50" r="3" fill="#0b0c0e"/><circle cx="58" cy="50" r="3" fill="#0b0c0e"/>
        </svg>
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#00e58f" d="M24 20l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 9-5 15-13 18l6 9H59l-5-7H42l-5 7H26l6-9c-8-3-13-9-13-18 0-6 2-11 6-15V20z"/>
          <circle cx="38" cy="46" r="3" fill="#0b0c0e"/><circle cx="58" cy="46" r="3" fill="#0b0c0e"/>
        </svg>
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#22d3ee" d="M24 23l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 9-5 15-13 18l4 9H57l-3-7H42l-3 7H28l4-9c-8-3-13-9-13-18 0-6 2-11 6-15V23z"/>
          <circle cx="38" cy="49" r="3" fill="#0b0c0e"/><circle cx="58" cy="49" r="3" fill="#0b0c0e"/>
        </svg>
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#38bdf8" d="M24 25l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 8-5 14-12 17l2 10H55l-2-7H43l-2 7H30l2-10c-7-3-12-9-12-17 0-6 2-11 6-15V25z"/>
          <circle cx="38" cy="51" r="3" fill="#0b0c0e"/><circle cx="58" cy="51" r="3" fill="#0b0c0e"/>
        </svg>
        <svg class="cat-frame" viewBox="0 0 96 96" fill="none">
          <path fill="#00e58f" d="M24 21l9 11c4-1.5 9-2.2 15-2.2s11 .7 15 2.2l9-11v18c4 4 6 9 6 15 0 9-5 15-13 18l5 9H58l-4-7H42l-4 7H27l5-9c-8-3-13-9-13-18 0-6 2-11 6-15V21z"/>
          <circle cx="38" cy="47" r="3" fill="#0b0c0e"/><circle cx="58" cy="47" r="3" fill="#0b0c0e"/>
        </svg>
      </div>
    </div>
    <h1 class="title">Blues Tabbas</h1>
    <p class="sub">Sorry, we are currently in the process of making the page.</p>
  </main>
</body>
</html>`;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
  });
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function requireOwner(request) {
  return request.headers.get("X-User-Id") === OWNER_UID;
}

async function listByPrefix(kv, prefix) {
  if (!kv) return [];
  const items = [];
  let cursor;
  do {
    const res = await kv.list({ prefix, cursor });
    for (const k of res.keys) {
      const val = await kv.get(k.name);
      if (val) items.push({ key: k.name, value: JSON.parse(val) });
    }
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);
  return items;
}

async function logAudit(kv, action, target = null, details = {}) {
  if (!kv) return;
  const key = "owner:audit";
  const logs = JSON.parse((await kv.get(key)) || "[]");
  logs.unshift({
    action,
    target,
    details,
    by: OWNER_UID,
    at: Date.now()
  });
  await kv.put(key, JSON.stringify(logs.slice(0, 100)));
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const normalizedPath = url.pathname.replace(/\/+$/, "").toLowerCase();

    if (normalizedPath === "/bluestabbas") {
      return new Response(BLUES_TABBAS_HTML, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    }

    const kv = env.SYLKIN_KV;

    // ─── PUBLIC / MEMBER ENDPOINTS ───────────────────────────────────────────

    // Fetch saved LoFi chat history (for loading on page refresh)
    if (normalizedPath === "/api/ai/history" && request.method === "GET") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid || !kv) return jsonResponse({ history: [] });
      const raw = await kv.get(`ai_chat:${uid}`);
      let history = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) history = parsed;
        } catch {}
      }
      return jsonResponse({ history });
    }

    // Read or update long-term LoFi memory for a user
    if (normalizedPath === "/api/ai/memory" && request.method === "GET") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid || !kv) return jsonResponse({ memory: "" });
      const memory = (await kv.get(`ai_memory:${uid}`)) || "";
      return jsonResponse({ memory });
    }

    if (normalizedPath === "/api/ai/memory" && request.method === "POST") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid) return jsonResponse({ error: "Missing X-User-Id" }, 400);
      const body = await request.json().catch(() => ({}));
      const memory = (body.memory || "").toString().trim().slice(0, 2000);
      if (kv) {
        if (memory) {
          await kv.put(`ai_memory:${uid}`, memory);
        } else {
          await kv.delete(`ai_memory:${uid}`);
        }
      }
      return jsonResponse({ ok: true, memory });
    }

    // LoFi AI endpoint
    if (normalizedPath === "/api/ai" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const message = (body.message || "").toString().trim();
        if (!message) {
          return jsonResponse({ error: "Please enter a message." }, 400);
        }

        const uid = request.headers.get("X-User-Id") || "";
        let fullHistory = [];
        let userMemory = "";

        if (kv && uid) {
          const [rawChat, rawMemory] = await Promise.all([
            kv.get(`ai_chat:${uid}`),
            kv.get(`ai_memory:${uid}`)
          ]);
          if (rawChat) {
            try {
              const parsed = JSON.parse(rawChat);
              if (Array.isArray(parsed)) fullHistory = parsed;
            } catch {}
          }
          if (rawMemory) userMemory = rawMemory;
        }

        const systemPrompt =
          "You are LoFi, an AI assistant for Sylkin. " +
          "Don't describe the mood or anything in your message, only send messages.. nothing like '*whispers* hello' no saying your emotions in responses." +
          (userMemory ? `\n\nThings you remember about this user:\n${userMemory}` : "");

        // Send up to the last 20 messages (10 turns) to the AI while preserving fullHistory in KV
        const recentHistory = fullHistory.slice(-20);

        const messages = [
          { role: "system", content: systemPrompt },
          ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
          { role: "user", content: message }
        ];

        let reply = "";

        if (env.AI) {
          const aiRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
            messages
          });
          reply = aiRes?.response || "";
        } else if (env.GEMINI_API_KEY) {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: messages
                  .filter((m) => m.role !== "system")
                  .map((m) => ({
                    role: m.role === "assistant" ? "model" : "user",
                    parts: [{ text: m.content }]
                  }))
              })
            }
          );
          const gData = await gRes.json();
          reply = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        } else {
          return jsonResponse(
            { error: "AI is not configured. Add [ai] binding = \"AI\" in wrangler.toml." },
            500
          );
        }

        if (!reply) {
          reply = "I didn't catch that—try asking again!";
        }

        if (kv && uid) {
          const updated = [
            ...fullHistory,
            { role: "user", content: message, at: Date.now() },
            { role: "assistant", content: reply, at: Date.now() }
          ].slice(-40);
          await kv.put(`ai_chat:${uid}`, JSON.stringify(updated));
        }

        return jsonResponse({ ok: true, reply });
      } catch (err) {
        return jsonResponse(
          { error: err?.message || "LoFi ran into an error." },
          500
        );
      }
    }

    if (normalizedPath === "/api/presence" && request.method === "POST") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid) return jsonResponse({ error: "Missing X-User-Id" }, 400);

      const isOwner = uid === OWNER_UID;
      const body = await request.json().catch(() => ({}));
      const ip = getClientIp(request);
      const country = request.cf?.country || "unknown";
      const now = Date.now();

      let ban = null;
      let ipBan = null;
      let mute = null;
      let kicked = false;
      let trackRequest = null;
      let announcement = null;
      let maintenance = { enabled: false, message: "" };

      if (kv) {
        const [rawBan, rawIpBan, rawMute, rawKick, rawTrackReq, rawAnn, rawMaint] = await Promise.all([
          kv.get(`ban:${uid}`),
          kv.get(`ipban:${ip}`),
          kv.get(`mute:${uid}`),
          kv.get(`kick:${uid}`),
          kv.get(`track_req:${uid}`),
          kv.get("system:announcement"),
          kv.get("system:maintenance")
        ]);

        if (rawBan) ban = JSON.parse(rawBan);
        if (rawIpBan) ipBan = JSON.parse(rawIpBan);
        if (rawMute) {
          const parsed = JSON.parse(rawMute);
          if (!parsed.expiresAt || parsed.expiresAt > now) {
            mute = parsed;
          } else {
            await kv.delete(`mute:${uid}`);
          }
        }
        if (rawKick) {
          kicked = true;
          await kv.delete(`kick:${uid}`);
        }
        if (rawTrackReq) {
          trackRequest = JSON.parse(rawTrackReq);
          await kv.delete(`track_req:${uid}`);
        }
        if (rawAnn) announcement = JSON.parse(rawAnn);
        if (rawMaint) maintenance = JSON.parse(rawMaint);

        const ipKey = `ip:${uid}`;
        const existingIp = JSON.parse((await kv.get(ipKey)) || "null") || { currentIp: ip, logs: [] };
        existingIp.currentIp = ip;
        existingIp.logs = [{ ip, country, at: now }, ...(existingIp.logs || [])].slice(0, 20);
        await kv.put(ipKey, JSON.stringify(existingIp));

        await kv.put(`presence:${uid}`, JSON.stringify({
          uid,
          displayName: body.displayName || request.headers.get("X-User-Name") || "Member",
          avatarUrl: body.avatarUrl || request.headers.get("X-User-Avatar") || "",
          lastSeen: now,
          ip,
          country,
          isOwner
        }));
      }

      return jsonResponse({
        ok: true,
        isOwner,
        banned: !isOwner && Boolean(ban || ipBan),
        banReason: ban?.reason || ipBan?.reason || "",
        muted: !isOwner && Boolean(mute),
        muteReason: mute?.reason || "",
        muteExpiresAt: mute?.expiresAt || null,
        kicked: !isOwner && kicked,
        trackRequest,
        announcement,
        maintenance: isOwner ? { enabled: false, message: "" } : maintenance
      });
    }

    if (normalizedPath === "/api/location" && request.method === "POST") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid) return jsonResponse({ error: "Missing X-User-Id" }, 400);

      const body = await request.json().catch(() => ({}));
      if (body.clear) {
        if (kv) await kv.delete(`loc:${uid}`);
        return jsonResponse({ ok: true, cleared: true });
      }

      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const accuracy = body.accuracy != null ? Number(body.accuracy) : null;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return jsonResponse({ error: "Invalid coordinates" }, 400);
      }

      const record = {
        uid,
        lat,
        lng,
        accuracy,
        updatedAt: Date.now()
      };
      if (kv) {
        await kv.put(`loc:${uid}`, JSON.stringify(record));
        await kv.delete(`track_req:${uid}`);
      }
      return jsonResponse({ ok: true, location: record });
    }

    // ─── OWNER-ONLY ENDPOINTS ────────────────────────────────────────────────
    if (normalizedPath.startsWith("/api/owner/")) {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);

      if (normalizedPath === "/api/owner/overview" && request.method === "GET") {
        const [users, bans, ipBans, mutes, maintRaw, annRaw] = await Promise.all([
          listByPrefix(kv, "presence:"),
          listByPrefix(kv, "ban:"),
          listByPrefix(kv, "ipban:"),
          listByPrefix(kv, "mute:"),
          kv?.get("system:maintenance"),
          kv?.get("system:announcement")
        ]);
        const onlineCutoff = Date.now() - 2 * 60 * 1000;
        const onlineCount = users.filter((u) => u.value.lastSeen >= onlineCutoff).length;

        return jsonResponse({
          totalUsers: users.length,
          onlineCount,
          banCount: bans.length,
          ipBanCount: ipBans.length,
          muteCount: mutes.length,
          maintenance: maintRaw ? JSON.parse(maintRaw) : { enabled: false, message: "" },
          announcement: annRaw ? JSON.parse(annRaw) : null
        });
      }

      if (normalizedPath === "/api/owner/users" && request.method === "GET") {
        const items = await listByPrefix(kv, "presence:");
        const users = items.map((i) => i.value).sort((a, b) => b.lastSeen - a.lastSeen);
        return jsonResponse({ users });
      }

      if (normalizedPath === "/api/owner/user" && request.method === "GET") {
        const targetUid = url.searchParams.get("targetUid") || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const [presence, ip, ban, mute, note, role, chat, memory, location] = await Promise.all([
          kv?.get(`presence:${targetUid}`),
          kv?.get(`ip:${targetUid}`),
          kv?.get(`ban:${targetUid}`),
          kv?.get(`mute:${targetUid}`),
          kv?.get(`note:${targetUid}`),
          kv?.get(`role:${targetUid}`),
          kv?.get(`ai_chat:${targetUid}`),
          kv?.get(`ai_memory:${targetUid}`),
          kv?.get(`loc:${targetUid}`)
        ]);
        return jsonResponse({
          uid: targetUid,
          presence: presence ? JSON.parse(presence) : null,
          ip: ip ? JSON.parse(ip) : { currentIp: null, logs: [] },
          ban: ban ? JSON.parse(ban) : null,
          mute: mute ? JSON.parse(mute) : null,
          note: note ? JSON.parse(note) : null,
          role: role ? JSON.parse(role) : { role: "member" },
          chat: chat ? JSON.parse(chat) : null,
          memory: memory || "",
          location: location ? JSON.parse(location) : null
        });
      }

      if (normalizedPath === "/api/owner/request-track" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const record = {
          requestedAt: Date.now(),
          message: body.message || "The site requires your location."
        };
        if (kv) await kv.put(`track_req:${targetUid}`, JSON.stringify(record));
        await logAudit(kv, "REQUEST_LOCATION", targetUid);
        return jsonResponse({ ok: true, trackRequest: record });
      }

      if (normalizedPath === "/api/owner/clear-location" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (kv) {
          await kv.delete(`loc:${targetUid}`);
          await kv.delete(`track_req:${targetUid}`);
        }
        await logAudit(kv, "CLEAR_LOCATION", targetUid);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/bans" && request.method === "GET") {
        const items = await listByPrefix(kv, "ban:");
        return jsonResponse({ bans: items.map((i) => i.value) });
      }

      if (normalizedPath === "/api/owner/ban" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (targetUid === OWNER_UID) return jsonResponse({ error: "Cannot ban owner" }, 400);
        const record = {
          uid: targetUid,
          reason: body.reason || "Banned by owner",
          bannedBy: OWNER_UID,
          createdAt: Date.now()
        };
        if (kv) await kv.put(`ban:${targetUid}`, JSON.stringify(record));
        await logAudit(kv, "BAN_USER", targetUid, { reason: record.reason });
        return jsonResponse({ ok: true, ban: record });
      }

      if (normalizedPath === "/api/owner/unban" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (kv) await kv.delete(`ban:${targetUid}`);
        await logAudit(kv, "UNBAN_USER", targetUid);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/ip-bans" && request.method === "GET") {
        const items = await listByPrefix(kv, "ipban:");
        return jsonResponse({ ipBans: items.map((i) => i.value) });
      }

      if (normalizedPath === "/api/owner/ban-ip" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const ip = (body.ip || "").trim();
        if (!ip) return jsonResponse({ error: "Missing ip" }, 400);
        const record = {
          ip,
          reason: body.reason || "IP banned by owner",
          bannedBy: OWNER_UID,
          createdAt: Date.now()
        };
        if (kv) await kv.put(`ipban:${ip}`, JSON.stringify(record));
        await logAudit(kv, "BAN_IP", ip, { reason: record.reason });
        return jsonResponse({ ok: true, ipBan: record });
      }

      if (normalizedPath === "/api/owner/unban-ip" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const ip = (body.ip || "").trim();
        if (!ip) return jsonResponse({ error: "Missing ip" }, 400);
        if (kv) await kv.delete(`ipban:${ip}`);
        await logAudit(kv, "UNBAN_IP", ip);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/ip" && request.method === "GET") {
        const targetUid = url.searchParams.get("targetUid") || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const raw = kv ? await kv.get(`ip:${targetUid}`) : null;
        return jsonResponse(raw ? JSON.parse(raw) : { currentIp: null, logs: [] });
      }

      if (normalizedPath === "/api/owner/mute" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (targetUid === OWNER_UID) return jsonResponse({ error: "Cannot mute owner" }, 400);
        const durationMs = body.durationMinutes ? Number(body.durationMinutes) * 60 * 1000 : null;
        const record = {
          uid: targetUid,
          reason: body.reason || "Muted by owner",
          expiresAt: durationMs ? Date.now() + durationMs : null,
          mutedBy: OWNER_UID,
          createdAt: Date.now()
        };
        if (kv) await kv.put(`mute:${targetUid}`, JSON.stringify(record));
        await logAudit(kv, "MUTE_USER", targetUid, {
          reason: record.reason,
          durationMinutes: body.durationMinutes || "permanent"
        });
        return jsonResponse({ ok: true, mute: record });
      }

      if (normalizedPath === "/api/owner/unmute" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (kv) await kv.delete(`mute:${targetUid}`);
        await logAudit(kv, "UNMUTE_USER", targetUid);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/kick" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (kv) await kv.put(`kick:${targetUid}`, JSON.stringify({ at: Date.now(), reason: body.reason || "" }));
        await logAudit(kv, "KICK_USER", targetUid, { reason: body.reason || "" });
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/set-role" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        const role = body.role || "member";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const record = { uid: targetUid, role, updatedAt: Date.now(), updatedBy: OWNER_UID };
        if (kv) await kv.put(`role:${targetUid}`, JSON.stringify(record));
        await logAudit(kv, "SET_ROLE", targetUid, { role });
        return jsonResponse({ ok: true, role: record });
      }

      if (normalizedPath === "/api/owner/note" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const record = { uid: targetUid, text: body.text || "", updatedAt: Date.now() };
        if (kv) await kv.put(`note:${targetUid}`, JSON.stringify(record));
        await logAudit(kv, "UPDATE_NOTE", targetUid);
        return jsonResponse({ ok: true, note: record });
      }

      if (normalizedPath === "/api/owner/chat" && request.method === "GET") {
        const targetUid = url.searchParams.get("targetUid") || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        const raw = kv ? await kv.get(`ai_chat:${targetUid}`) : null;
        return jsonResponse({ uid: targetUid, chat: raw ? JSON.parse(raw) : null });
      }

      if (normalizedPath === "/api/owner/clear-chat" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (kv) await kv.delete(`ai_chat:${targetUid}`);
        await logAudit(kv, "CLEAR_CHAT", targetUid);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/wipe-user" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = body.targetUid || "";
        if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
        if (targetUid === OWNER_UID) return jsonResponse({ error: "Cannot wipe owner" }, 400);
        if (kv) {
          await Promise.all([
            kv.delete(`presence:${targetUid}`),
            kv.delete(`ip:${targetUid}`),
            kv.delete(`mute:${targetUid}`),
            kv.delete(`kick:${targetUid}`),
            kv.delete(`note:${targetUid}`),
            kv.delete(`role:${targetUid}`),
            kv.delete(`ai_chat:${targetUid}`),
            kv.delete(`ai_memory:${targetUid}`),
            kv.delete(`loc:${targetUid}`),
            kv.delete(`track_req:${targetUid}`)
          ]);
        }
        await logAudit(kv, "WIPE_USER", targetUid);
        return jsonResponse({ ok: true });
      }

      if (normalizedPath === "/api/owner/announcement" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        if (!body.message) {
          if (kv) await kv.delete("system:announcement");
          await logAudit(kv, "CLEAR_ANNOUNCEMENT");
          return jsonResponse({ ok: true, announcement: null });
        }
        const record = {
          message: body.message,
          type: body.type || "info",
          createdAt: Date.now()
        };
        if (kv) await kv.put("system:announcement", JSON.stringify(record));
        await logAudit(kv, "SET_ANNOUNCEMENT", null, record);
        return jsonResponse({ ok: true, announcement: record });
      }

      if (normalizedPath === "/api/owner/maintenance" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const record = {
          enabled: Boolean(body.enabled),
          message: body.message || "Site is currently under maintenance.",
          updatedAt: Date.now()
        };
        if (kv) await kv.put("system:maintenance", JSON.stringify(record));
        await logAudit(kv, "SET_MAINTENANCE", null, record);
        return jsonResponse({ ok: true, maintenance: record });
      }

      if (normalizedPath === "/api/owner/audit" && request.method === "GET") {
        const raw = kv ? await kv.get("owner:audit") : null;
        return jsonResponse({ logs: raw ? JSON.parse(raw) : [] });
      }

      return jsonResponse({ error: "Unknown owner endpoint" }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
