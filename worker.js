const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User-Id, Authorization"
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

async function logIpVisit(env, request, uid, path) {
  if (!uid || !env.SYLKIN_KV) return;
  const key = `iplog:${uid}`;
  const existing = (await env.SYLKIN_KV.get(key, { type: "json" })) || [];
  const entry = {
    ip: getClientIp(request),
    country: request.cf?.country || "unknown",
    city: request.cf?.city || "unknown",
    userAgent: request.headers.get("User-Agent") || "unknown",
    path,
    timestamp: new Date().toISOString()
  };
  const updated = [entry, ...existing].slice(0, 50);
  await env.SYLKIN_KV.put(key, JSON.stringify(updated));
}

async function getChatHistory(env, uid, sessionId) {
  if (!uid || !sessionId || !env.SYLKIN_KV) return [];
  const key = `chat:${uid}:${sessionId}`;
  return (await env.SYLKIN_KV.get(key, { type: "json" })) || [];
}

async function saveChatHistory(env, uid, sessionId, messages) {
  if (!uid || !sessionId || !env.SYLKIN_KV) return;
  const key = `chat:${uid}:${sessionId}`;
  const trimmed = messages.slice(-30);
  await env.SYLKIN_KV.put(key, JSON.stringify(trimmed));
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
    const defaultBase = looksLikeCerebras
      ? "https://api.cerebras.ai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
    const endpoint = normalizeEndpoint(env.AI_BASE_URL, defaultBase);
    const model = (
      env.AI_MODEL ||
      (looksLikeCerebras ? "llama-3.3-70b" : "gpt-4o-mini")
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

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const uid = getUserId(request);

    if (uid && path.startsWith("/api/")) {
      await logIpVisit(env, request, uid, path);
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
          baseUrl: env.AI_BASE_URL || "auto",
          model: env.AI_MODEL || "auto"
        });
      }

      if (path === "/api/owner/ip" && request.method === "GET") {
        const targetUid = (url.searchParams.get("targetUid") || "").trim();
        if (!targetUid) {
          return jsonResponse({ error: "targetUid is required." }, 400);
        }
        const logs = (await env.SYLKIN_KV?.get(`iplog:${targetUid}`, { type: "json" })) || [];
        const ban = await getBanRecord(env, targetUid);
        return jsonResponse({ targetUid, banned: Boolean(ban), ban, logs });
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
        if (!env.SYLKIN_KV) {
          return jsonResponse({ bans: [] });
        }
        const list = await env.SYLKIN_KV.list({ prefix: "ban:" });
        const bans = [];
        for (const key of list.keys) {
          const record = await env.SYLKIN_KV.get(key.name, { type: "json" });
          if (record) bans.push(record);
        }
        return jsonResponse({ bans });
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
