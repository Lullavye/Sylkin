const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";
const CEREBRAS_CHAT_URL = "https://api.cerebras.ai/v1/chat/completions";
const DEFAULT_CEREBRAS_MODEL = "gpt-oss-120b";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User-Id, X-User-Name, X-User-Avatar, Authorization"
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
    "unknown"
  );
}

function getUserId(request) {
  return (request.headers.get("X-User-Id") || "").trim();
}

function isOwner(request) {
  return getUserId(request) === OWNER_UID;
}

async function getBanRecord(env, uid) {
  if (!uid || !env.SYLKIN_KV) return null;
  return await env.SYLKIN_KV.get(`ban:${uid}`, { type: "json" });
}

async function getIpLogs(env, uid) {
  if (!uid || !env.SYLKIN_KV) return [];
  return (await env.SYLKIN_KV.get(`iplog:${uid}`, { type: "json" })) || [];
}

async function recordUserActivity(env, request, uid, path, profile = {}) {
  if (!uid || !env.SYLKIN_KV) return;

  const ip = getClientIp(request);
  const now = new Date().toISOString();

  // 1. Append IP log
  const ipKey = `iplog:${uid}`;
  const existingLogs = (await env.SYLKIN_KV.get(ipKey, { type: "json" })) || [];
  const nextLogs = [
    {
      ip,
      country: request.cf?.country || "unknown",
      city: request.cf?.city || "unknown",
      region: request.cf?.region || "unknown",
      userAgent: request.headers.get("User-Agent") || "unknown",
      path,
      timestamp: now
    },
    ...existingLogs
  ].slice(0, 50);
  await env.SYLKIN_KV.put(ipKey, JSON.stringify(nextLogs));

  // 2. Update user directory entry for owner controls
  const userKey = `user:${uid}`;
  const prevUser = (await env.SYLKIN_KV.get(userKey, { type: "json" })) || {};
  const nextUser = {
    uid,
    displayName: (profile.displayName || request.headers.get("X-User-Name") || prevUser.displayName || uid)
      .toString()
      .slice(0, 120),
    avatarUrl: (profile.avatarUrl || request.headers.get("X-User-Avatar") || prevUser.avatarUrl || "")
      .toString()
      .slice(0, 500),
    lastIp: ip,
    lastSeen: now,
    lastPath: path,
    visitCount: (prevUser.visitCount || 0) + 1
  };
  await env.SYLKIN_KV.put(userKey, JSON.stringify(nextUser));
}

async function getChatHistory(env, uid, sessionId) {
  if (!uid || !sessionId || !env.SYLKIN_KV) return [];
  return (await env.SYLKIN_KV.get(`chat:${uid}:${sessionId}`, { type: "json" })) || [];
}

async function saveChatHistory(env, uid, sessionId, messages) {
  if (!uid || !sessionId || !env.SYLKIN_KV) return;
  await env.SYLKIN_KV.put(`chat:${uid}:${sessionId}`, JSON.stringify(messages.slice(-30)));
}

function normalizeEndpoint(url, fallback) {
  const raw = (url || fallback).trim().replace(/\/+$/, "");
  if (raw.endsWith("/chat/completions")) return raw;
  if (raw.endsWith("/v1")) return `${raw}/chat/completions`;
  return `${raw}/v1/chat/completions`;
}

async function generateReply(env, conversation) {
  const systemPrompt =
    "You are LoFi, a calm, helpful, clean, and friendly AI assistant on Sylkin. Keep responses clear, concise, and free of profanity.";

  const apiKey = (env.AI_API_KEY || env.CEREBRAS_API_KEY || env.OPENAI_API_KEY || "").trim();
  const looksLikeCerebras =
    Boolean(env.CEREBRAS_API_KEY) ||
    apiKey.startsWith("csk-") ||
    (env.AI_BASE_URL || "").toLowerCase().includes("cerebras");

  if (apiKey) {
    const endpoint = normalizeEndpoint(
      env.AI_BASE_URL,
      looksLikeCerebras ? CEREBRAS_CHAT_URL : "https://api.openai.com/v1/chat/completions"
    );
    const model = (
      env.AI_MODEL ||
      (looksLikeCerebras ? DEFAULT_CEREBRAS_MODEL : "gpt-4o-mini")
    ).trim();

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...conversation],
        temperature: 0.7,
        max_tokens: 1024
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || data?.message || `AI provider error (${res.status})`;
      throw new Error(`${msg} (model: ${model})`);
    }
    return (data?.choices?.[0]?.message?.content || "").trim();
  }

  if (env.AI && typeof env.AI.run === "function") {
    const aiRes = await env.AI.run(env.CF_AI_MODEL || "@cf/meta/llama-3.1-8b-instruct", {
      messages: [{ role: "system", content: systemPrompt }, ...conversation]
    });
    return (aiRes?.response || "").trim();
  }

  throw new Error("No AI binding or AI_API_KEY configured.");
}

async function listAllUsersWithStatus(env) {
  if (!env.SYLKIN_KV) return [];
  const listed = await env.SYLKIN_KV.list({ prefix: "user:" });
  const users = [];

  for (const k of listed.keys) {
    const profile = await env.SYLKIN_KV.get(k.name, { type: "json" });
    if (!profile?.uid) continue;
    const ban = await getBanRecord(env, profile.uid);
    const logs = await getIpLogs(env, profile.uid);
    users.push({
      ...profile,
      isOwner: profile.uid === OWNER_UID,
      banned: Boolean(ban),
      banReason: ban?.reason || null,
      bannedAt: ban?.bannedAt || null,
      recentIps: [...new Set(logs.map((l) => l.ip).filter(Boolean))].slice(0, 5)
    });
  }

  users.sort((a, b) => (b.lastSeen || "").localeCompare(a.lastSeen || ""));
  return users;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const uid = getUserId(request);

    if (uid && path.startsWith("/api/")) {
      await recordUserActivity(env, request, uid, path);
    }

    // Presence / heartbeat endpoint so usernames + PFPs appear in owner controls
    if (path === "/api/presence" && request.method === "POST") {
      if (!uid) {
        return jsonResponse({ error: "X-User-Id is required." }, 400);
      }
      const ban = await getBanRecord(env, uid);
      const body = await request.json().catch(() => ({}));
      await recordUserActivity(env, request, uid, path, {
        displayName: body.displayName,
        avatarUrl: body.avatarUrl
      });
      return jsonResponse({
        ok: true,
        uid,
        banned: Boolean(ban),
        banReason: ban?.reason || null,
        ip: getClientIp(request)
      });
    }

    // Owner endpoints
    if (path.startsWith("/api/owner/")) {
      if (!isOwner(request)) {
        return jsonResponse({ error: "Owner privileges required." }, 403);
      }

      if (path === "/api/owner/me" && request.method === "GET") {
        return jsonResponse({
          ok: true,
          ownerUid: OWNER_UID,
          kvBound: Boolean(env.SYLKIN_KV),
          hasAiKey: Boolean(env.AI_API_KEY || env.CEREBRAS_API_KEY || env.OPENAI_API_KEY),
          hasWorkersAi: Boolean(env.AI),
          model: env.AI_MODEL || DEFAULT_CEREBRAS_MODEL
        });
      }

      if (path === "/api/owner/users" && request.method === "GET") {
        const users = await listAllUsersWithStatus(env);
        return jsonResponse({ users });
      }

      if (path === "/api/owner/ip" && request.method === "GET") {
        const targetUid = (url.searchParams.get("targetUid") || "").trim();
        if (!targetUid) {
          return jsonResponse({ error: "targetUid is required." }, 400);
        }
        const logs = await getIpLogs(env, targetUid);
        const ban = await getBanRecord(env, targetUid);
        const profile = (await env.SYLKIN_KV?.get(`user:${targetUid}`, { type: "json" })) || null;
        return jsonResponse({
          targetUid,
          profile,
          currentIp: logs[0]?.ip || null,
          banned: Boolean(ban),
          ban,
          logs
        });
      }

      if (path === "/api/owner/ban" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = (body.targetUid || "").trim();
        if (!targetUid) {
          return jsonResponse({ error: "targetUid is required." }, 400);
        }
        if (targetUid === OWNER_UID) {
          return jsonResponse({ error: "Cannot ban the owner account." }, 400);
        }
        const record = {
          uid: targetUid,
          reason: (body.reason || "Banned by owner").toString().slice(0, 300),
          bannedBy: OWNER_UID,
          bannedAt: new Date().toISOString()
        };
        await env.SYLKIN_KV?.put(`ban:${targetUid}`, JSON.stringify(record));
        return jsonResponse({ ok: true, ban: record });
      }

      if (path === "/api/owner/unban" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = (body.targetUid || "").trim();
        if (!targetUid) {
          return jsonResponse({ error: "targetUid is required." }, 400);
        }
        await env.SYLKIN_KV?.delete(`ban:${targetUid}`);
        return jsonResponse({ ok: true, unbanned: targetUid });
      }

      if (path === "/api/owner/bans" && request.method === "GET") {
        if (!env.SYLKIN_KV) return jsonResponse({ bans: [] });
        const list = await env.SYLKIN_KV.list({ prefix: "ban:" });
        const bans = [];
        for (const key of list.keys) {
          const record = await env.SYLKIN_KV.get(key.name, { type: "json" });
          if (record) bans.push(record);
        }
        return jsonResponse({ bans });
      }

      if (path === "/api/owner/clear-chat" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const targetUid = (body.targetUid || "").trim();
        if (!targetUid || !env.SYLKIN_KV) {
          return jsonResponse({ error: "targetUid is required." }, 400);
        }
        const listed = await env.SYLKIN_KV.list({ prefix: `chat:${targetUid}:` });
        for (const k of listed.keys) {
          await env.SYLKIN_KV.delete(k.name);
        }
        return jsonResponse({ ok: true, deletedSessions: listed.keys.length });
      }

      return jsonResponse({ error: "Unknown owner route." }, 404);
    }

    // LoFi AI endpoint
    if (path === "/api/ai" && request.method === "POST") {
      const ban = await getBanRecord(env, uid);
      if (ban) {
        return jsonResponse(
          { error: "Access denied: this account has been banned.", reason: ban.reason },
          403
        );
      }

      const body = await request.json().catch(() => ({}));
      const prompt = (body.message || body.prompt || "").toString().trim();
      const sessionId = (body.sessionId || "default").toString().slice(0, 80);
      const clientHistory = Array.isArray(body.history) ? body.history : [];

      if (uid && (body.displayName || body.avatarUrl)) {
        await recordUserActivity(env, request, uid, path, {
          displayName: body.displayName,
          avatarUrl: body.avatarUrl
        });
      }

      if (!prompt) {
        return jsonResponse({ error: "Message is required." }, 400);
      }

      const storedHistory = uid ? await getChatHistory(env, uid, sessionId) : [];
      const baseHistory = storedHistory.length > 0 ? storedHistory : clientHistory;

      const sanitizedHistory = baseHistory
        .filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string"
        )
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

      const conversation = [...sanitizedHistory, { role: "user", content: prompt.slice(0, 4000) }];

      try {
        const reply = await generateReply(env, conversation);
        const nextHistory = [...conversation, { role: "assistant", content: reply }];

        if (uid) {
          await saveChatHistory(env, uid, sessionId, nextHistory);
        }

        return jsonResponse({
          reply,
          sessionId,
          memorySaved: Boolean(uid && env.SYLKIN_KV)
        });
      } catch (err) {
        return jsonResponse(
          { error: err?.message || "Failed to generate AI response." },
          500
        );
      }
    }

    if (path === "/api/health" && request.method === "GET") {
      return jsonResponse({ ok: true, kvBound: Boolean(env.SYLKIN_KV) });
    }

    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }

    return jsonResponse({ error: "Not found." }, 404);
  }
};
