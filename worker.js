const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-User-Id, X-Admin-Key"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS
    }
  });
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    request.headers.get("X-Real-IP") ||
    "0.0.0.0"
  );
}

function isOwner(request, body = {}) {
  const uid =
    request.headers.get("X-User-Id") ||
    body.uid ||
    body.userId ||
    "";
  return uid === OWNER_UID;
}

// In-memory fallback when KV is not bound (resets on worker cold start)
const memoryStore = {
  bans: new Map(),      // uid -> { reason, bannedAt, bannedBy, ip }
  ipLogs: new Map(),    // uid -> [{ ip, country, city, asn, path, seenAt }]
  chats: new Map()      // chatKey -> [{ role, content, ts }]
};

async function getBanRecord(env, uid) {
  if (!uid) return null;
  if (env.SYLKIN_KV) {
    const raw = await env.SYLKIN_KV.get(`ban:${uid}`);
    return raw ? JSON.parse(raw) : null;
  }
  return memoryStore.bans.get(uid) || null;
}

async function setBanRecord(env, uid, record) {
  if (env.SYLKIN_KV) {
    await env.SYLKIN_KV.put(`ban:${uid}`, JSON.stringify(record));
  } else {
    memoryStore.bans.set(uid, record);
  }
}

async function deleteBanRecord(env, uid) {
  if (env.SYLKIN_KV) {
    await env.SYLKIN_KV.delete(`ban:${uid}`);
  } else {
    memoryStore.bans.delete(uid);
  }
}

async function listBanRecords(env) {
  if (env.SYLKIN_KV) {
    const keys = await env.SYLKIN_KV.list({ prefix: "ban:" });
    const results = [];
    for (const k of keys.keys) {
      const val = await env.SYLKIN_KV.get(k.name);
      if (val) results.push({ uid: k.name.slice(4), ...JSON.parse(val) });
    }
    return results;
  }
  return Array.from(memoryStore.bans.entries()).map(([uid, rec]) => ({ uid, ...rec }));
}

async function recordIpLog(env, request, uid, path) {
  if (!uid) return;
  const cf = request.cf || {};
  const entry = {
    ip: getClientIp(request),
    country: cf.country || null,
    region: cf.region || null,
    city: cf.city || null,
    asn: cf.asn || null,
    asOrganization: cf.asOrganization || null,
    userAgent: request.headers.get("User-Agent") || "",
    path,
    seenAt: Date.now()
  };

  if (env.SYLKIN_KV) {
    const key = `iplog:${uid}`;
    const existing = JSON.parse((await env.SYLKIN_KV.get(key)) || "[]");
    existing.push(entry);
    const trimmed = existing.slice(-50);
    await env.SYLKIN_KV.put(key, JSON.stringify(trimmed));
  } else {
    const existing = memoryStore.ipLogs.get(uid) || [];
    existing.push(entry);
    memoryStore.ipLogs.set(uid, existing.slice(-50));
  }
}

async function getIpLogs(env, uid) {
  if (env.SYLKIN_KV) {
    const raw = await env.SYLKIN_KV.get(`iplog:${uid}`);
    return raw ? JSON.parse(raw) : [];
  }
  return memoryStore.ipLogs.get(uid) || [];
}

async function loadChatHistory(env, chatKey) {
  if (env.SYLKIN_KV) {
    const raw = await env.SYLKIN_KV.get(`chat:${chatKey}`);
    return raw ? JSON.parse(raw) : [];
  }
  return memoryStore.chats.get(chatKey) || [];
}

async function saveChatHistory(env, chatKey, messages) {
  const trimmed = messages.slice(-30); // keep last 30 turns
  if (env.SYLKIN_KV) {
    await env.SYLKIN_KV.put(`chat:${chatKey}`, JSON.stringify(trimmed), {
      expirationTtl: 60 * 60 * 24 * 14 // 14 days
    });
  } else {
    memoryStore.chats.set(chatKey, trimmed);
  }
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-24)
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const reqUid = request.headers.get("X-User-Id") || url.searchParams.get("uid") || "";

    if (reqUid) {
      await recordIpLog(env, request, reqUid, path);
    }

    // 1. AI Chat endpoint with conversation memory + ban check
    if (path === "/api/ai" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }

      const uid = body.uid || reqUid || "anonymous";
      const ban = await getBanRecord(env, uid);
      if (ban) {
        return jsonResponse({ error: "Account suspended.", reason: ban.reason || null }, 403);
      }

      const message = (body.message || "").trim();
      if (!message) {
        return jsonResponse({ error: "Message is required" }, 400);
      }

      const sessionId = (body.sessionId || "default").replace(/[^a-zA-Z0-9_-]/g, "");
      const chatKey = `${uid}:${sessionId}`;

      // Merge server-stored history with client-sent history if provided
      const storedHistory = await loadChatHistory(env, chatKey);
      const clientHistory = normalizeHistory(body.history);
      const baseHistory = clientHistory.length > 0 ? clientHistory : storedHistory;

      const conversation = [
        ...baseHistory.map(m => ({ role: m.role, content: m.content })),
        { role: "user", content: message }
      ];

      const systemPrompt =
        "You are LoFi, the cozy AI assistant inside Sylkin. Remember the conversation context and answer clearly and helpfully.";

      let reply = "";
      try {
        if (env.OPENAI_API_KEY) {
          const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${env.OPENAI_API_KEY}`
            },
            body: JSON.stringify({
              model: env.AI_MODEL || "gpt-4o-mini",
              messages: [{ role: "system", content: systemPrompt }, ...conversation],
              temperature: 0.7
            })
          });
          const aiData = await aiRes.json();
          reply = aiData?.choices?.[0]?.message?.content?.trim() || "";
        } else if (env.AI) {
          const aiRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
            messages: [{ role: "system", content: systemPrompt }, ...conversation]
          });
          reply = (aiRes?.response || "").trim();
        } else {
          return jsonResponse({ error: "No AI binding or OPENAI_API_KEY configured." }, 500);
        }
      } catch (err) {
        return jsonResponse({ error: "AI upstream error." }, 502);
      }

      const updatedHistory = [
        ...conversation,
        { role: "assistant", content: reply }
      ];
      await saveChatHistory(env, chatKey, updatedHistory);

      return jsonResponse({
        reply,
        isOwner: uid === OWNER_UID,
        history: updatedHistory
      });
    }

    // 2. Clear AI chat memory
    if (path === "/api/ai/history" && request.method === "DELETE") {
      const uid = url.searchParams.get("uid") || reqUid || "anonymous";
      const sessionId = (url.searchParams.get("sessionId") || "default").replace(/[^a-zA-Z0-9_-]/g, "");
      const chatKey = `${uid}:${sessionId}`;
      await saveChatHistory(env, chatKey, []);
      return jsonResponse({ ok: true });
    }

    // 3. Owner-only: Check role & current request IP
    if (path === "/api/owner/me" && request.method === "GET") {
      const owner = isOwner(request);
      return jsonResponse({
        isOwner: owner,
        uid: reqUid || null,
        ip: owner ? getClientIp(request) : undefined
      });
    }

    // 4. Owner-only: Ban a user
    if (path === "/api/owner/ban" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (!isOwner(request, body)) {
        return jsonResponse({ error: "Forbidden: Owner only." }, 403);
      }
      const targetUid = (body.targetUid || "").trim();
      if (!targetUid || targetUid === OWNER_UID) {
        return jsonResponse({ error: "Invalid targetUid." }, 400);
      }
      const record = {
        reason: (body.reason || "Banned by site owner").slice(0, 300),
        bannedBy: OWNER_UID,
        bannedAt: Date.now(),
        ip: body.ip || null
      };
      await setBanRecord(env, targetUid, record);
      return jsonResponse({ ok: true, targetUid, ban: record });
    }

    // 5. Owner-only: Unban a user
    if (path === "/api/owner/unban" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (!isOwner(request, body)) {
        return jsonResponse({ error: "Forbidden: Owner only." }, 403);
      }
      const targetUid = (body.targetUid || "").trim();
      if (!targetUid) return jsonResponse({ error: "targetUid required." }, 400);
      await deleteBanRecord(env, targetUid);
      return jsonResponse({ ok: true, targetUid, unbanned: true });
    }

    // 6. Owner-only: List banned users
    if (path === "/api/owner/bans" && request.method === "GET") {
      if (!isOwner(request)) {
        return jsonResponse({ error: "Forbidden: Owner only." }, 403);
      }
      const bans = await listBanRecords(env);
      return jsonResponse({ bans });
    }

    // 7. Owner-only: Check IP logs for a user
    if (path === "/api/owner/ip" && request.method === "GET") {
      if (!isOwner(request)) {
        return jsonResponse({ error: "Forbidden: Owner only." }, 403);
      }
      const targetUid = (url.searchParams.get("targetUid") || "").trim();
      if (!targetUid) return jsonResponse({ error: "targetUid required." }, 400);
      const logs = await getIpLogs(env, targetUid);
      const ban = await getBanRecord(env, targetUid);
      return jsonResponse({
        targetUid,
        banned: Boolean(ban),
        ban,
        latestIp: logs[logs.length - 1]?.ip || null,
        logs
      });
    }

    return jsonResponse({ error: "Not found" }, 404);
  }
};
