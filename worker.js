const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User-Id, X-User-Name, X-User-Avatar"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS
    }
  });
}

function getUid(request, body = null) {
  return (
    request.headers.get("X-User-Id") ||
    body?.uid ||
    new URL(request.url).searchParams.get("uid") ||
    ""
  ).trim();
}

function isOwnerRequest(request) {
  return request.headers.get("X-User-Id") === OWNER_UID;
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function readJson(kv, key, fallback = null) {
  try {
    const raw = await kv.get(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(kv, key, value) {
  await kv.put(key, JSON.stringify(value));
}

async function logAudit(kv, action, target = "", details = {}) {
  const logs = (await readJson(kv, "owner:audit", [])) || [];
  logs.unshift({ action, target, details, at: Date.now() });
  await writeJson(kv, "owner:audit", logs.slice(0, 150));
}

// ============================================================
// MULTI-MODEL DEEP THINKING PIPELINE FOR LOFI
// ============================================================
function classifyIntent(message, history = []) {
  const text = (message || "").toLowerCase();
  const recent = history.slice(-4).map((m) => (m.content || "").toLowerCase()).join(" ");

  const codingKeywords = [
    "code", "html", "css", "javascript", "js", "python", "worker", "api",
    "bug", "error", "fix", "script", "function", "json", "regex", "sql",
    "react", "tailwind", "wrangler", "kv", "endpoint", "debug", "syntax",
    "deploy", "cloudflare", "firebase", "firestore", "```"
  ];
  if (codingKeywords.some((k) => text.includes(k))) return "coding";

  const roleplayKeywords = [
    "roleplay", "rp", "pretend", "act as", "in character", "story", "scene",
    "scenario", "dialogue", "lore", "worldbuild", "character", "chapter",
    "write a scene", "let's play", "once upon"
  ];
  if (roleplayKeywords.some((k) => text.includes(k) || recent.includes("roleplay"))) return "roleplay";

  return "chat";
}

function isAdvancedTask(message) {
  const text = (message || "").toLowerCase();
  return (
    text.length > 140 ||
    /explain|plan|design|build|create|compare|analyze|step by step|how do i|why does|fix|write/.test(text)
  );
}

async function runFirstWorking(env, models, payload) {
  let lastErr = null;
  for (const model of models) {
    try {
      const res = await env.AI.run(model, payload);
      const text = res?.response || res?.choices?.[0]?.message?.content || "";
      if (text && text.trim()) {
        return { text: text.trim(), model };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("No AI model responded.");
}

async function runThinkingPipeline(env, mode, message, history, userMemory) {
  const modelsUsed = [];
  const advanced = isAdvancedTask(message) || mode === "coding";

  // STAGE 1: Self-prompting / Deep Thinking
  const plannerModels = [
    "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
    "@cf/meta/llama-3.1-70b-instruct",
    "@cf/meta/llama-3.1-8b-instruct"
  ];

  const plannerPrompt = advanced
    ? `Think deeply step-by-step before answering. Break down the user's request, write internal sub-prompts to yourself, check for edge cases, and outline the best possible answer. Keep it structured and concise.\nUser request: "${message}"`
    : `Briefly think through what the user is feeling or asking, what context from the conversation matters, and how to reply like a warm, chill, non-robotic friend.\nUser message: "${message}"`;

  let thoughts = "";
  try {
    const planRes = await runFirstWorking(env, plannerModels, {
      messages: [
        { role: "system", content: "You are LoFi's internal reasoning scratchpad. Think clearly and honestly to yourself. Do not address the user directly." },
        ...history.slice(-6).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "")
        })),
        { role: "user", content: plannerPrompt }
      ],
      max_tokens: advanced ? 600 : 220,
      temperature: 0.6
    });
    thoughts = planRes.text.replace(/<\/?think>/g, "").trim();
    modelsUsed.push(planRes.model);
  } catch {
    thoughts = "Reviewed conversation context and selected the best response strategy.";
  }

  // STAGE 2: Final Response with Specialist Heavy Model
  const finalQueues = {
    coding: [
      "@cf/qwen/qwen2.5-coder-32b-instruct",
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "@cf/meta/llama-3.1-8b-instruct"
    ],
    roleplay: [
      "@cf/meta/llama-3.1-70b-instruct",
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "@cf/meta/llama-3.1-8b-instruct"
    ],
    chat: [
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "@cf/meta/llama-3.1-70b-instruct",
      "@cf/meta/llama-3.1-8b-instruct"
    ]
  };

  const memoryBlock = userMemory ? `\n\nThings the user asked you to remember:\n${userMemory}` : "";
  const systemPrompt =
    "You are LoFi, Sylkin's smart, chill, genuinely helpful AI assistant. " +
    "Talk like a real, thoughtful person—natural, warm, concise, and never robotic. " +
    "Use your internal thinking below to give a great answer, without mentioning the scratchpad itself." +
    (mode === "coding"
      ? "\nMode: CODING. Give clean, working, copy-paste-ready code with concise explanations."
      : mode === "roleplay"
        ? "\nMode: ROLEPLAY. Be expressive, vivid, and stay in character."
        : "\nMode: CHAT. Be empathetic, practical, and directly helpful.") +
    memoryBlock +
    `\n\n[Internal Thinking]\n${thoughts}\n[/Internal Thinking]`;

  const finalRes = await runFirstWorking(env, finalQueues[mode] || finalQueues.chat, {
    messages: [
      { role: "system", content: systemPrompt },
      ...history.slice(-16).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "")
      })),
      { role: "user", content: message }
    ],
    max_tokens: mode === "coding" ? 1600 : 800,
    temperature: mode === "roleplay" ? 0.85 : mode === "coding" ? 0.2 : 0.72
  });

  modelsUsed.push(finalRes.model);
  return {
    reply: finalRes.text,
    thoughts,
    mode,
    model: finalRes.model,
    modelsUsed
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();
    const kv = env.SYLKIN_KV;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // ============================================================
    // LOFI AI ENDPOINTS
    // ============================================================
    if (path === "/api/ai/history" && method === "GET") {
      const uid = getUid(request);
      if (!uid) return json({ history: [] });
      return json({ history: (await readJson(kv, `chat:${uid}`, [])) || [] });
    }

    if (path === "/api/ai/memory" && method === "GET") {
      const uid = getUid(request);
      if (!uid) return json({ memory: "" });
      return json({ memory: (await kv.get(`memory:${uid}`)) || "" });
    }

    if (path === "/api/ai/memory" && method === "POST") {
      const body = await request.json().catch(() => ({}));
      const uid = getUid(request, body);
      if (!uid) return json({ error: "Missing user ID" }, 400);
      await kv.put(`memory:${uid}`, String(body.memory || "").slice(0, 4000));
      return json({ ok: true });
    }

    if (path === "/api/ai" && method === "POST") {
      const body = await request.json().catch(() => ({}));
      const uid = getUid(request, body) || "guest";
      const message = String(body.message || "").trim();
      if (!message) {
        return json({ reply: "Hey! Say whatever's on your mind—I'm listening.", thoughts: "Empty message received." });
      }

      const savedHistory = (await readJson(kv, `chat:${uid}`, [])) || [];
      const baseHistory = Array.isArray(body.history) && body.history.length > 0 ? body.history : savedHistory;
      const userMemory = (await kv.get(`memory:${uid}`)) || "";
      const mode = classifyIntent(message, baseHistory);

      try {
        const result = await runThinkingPipeline(env, mode, message, baseHistory, userMemory);
        const nextHistory = [
          ...savedHistory,
          { role: "user", content: message, at: Date.now() },
          {
            role: "assistant",
            content: result.reply,
            thoughts: result.thoughts,
            mode: result.mode,
            model: result.model,
            modelsUsed: result.modelsUsed,
            at: Date.now()
          }
        ].slice(-40);

        await writeJson(kv, `chat:${uid}`, nextHistory);
        return json(result);
      } catch (err) {
        return json({ error: `LoFi couldn't respond right now: ${err.message}` }, 500);
      }
    }

    // ============================================================
    // PRESENCE, TRACKING & LOCATION ENDPOINTS
    // ============================================================
    if (path === "/api/presence" && method === "POST") {
      const body = await request.json().catch(() => ({}));
      const uid = getUid(request, body);
      if (!uid) return json({ error: "Missing uid" }, 400);

      const ip = getClientIp(request);
      const country = request.cf?.country || "unknown";
      const now = Date.now();

      await writeJson(kv, `presence:${uid}`, {
        uid,
        displayName: body.displayName || request.headers.get("X-User-Name") || "Member",
        avatarUrl: body.avatarUrl || request.headers.get("X-User-Avatar") || "",
        ip,
        country,
        lastSeen: now
      });

      const userIndex = new Set((await readJson(kv, "owner:user_index", [])) || []);
      userIndex.add(uid);
      await writeJson(kv, "owner:user_index", Array.from(userIndex));

      const ipData = (await readJson(kv, `ip:${uid}`, { currentIp: ip, logs: [] })) || { currentIp: ip, logs: [] };
      ipData.currentIp = ip;
      ipData.logs = [{ ip, country, at: now }, ...(ipData.logs || []).slice(0, 19)];
      await writeJson(kv, `ip:${uid}`, ipData);

      const kick = await readJson(kv, `kick:${uid}`, null);
      if (kick) await kv.delete(`kick:${uid}`);

      const uidBan = await readJson(kv, `ban:${uid}`, null);
      const ipBan = await readJson(kv, `ipban:${ip}`, null);

      let mute = await readJson(kv, `mute:${uid}`, null);
      if (mute && mute.expiresAt && now > mute.expiresAt) {
        await kv.delete(`mute:${uid}`);
        mute = null;
      }

      const trackRequest = await readJson(kv, `trackreq:${uid}`, null);
      const announcement = await readJson(kv, "system:announcement", null);
      const maintenance = await readJson(kv, "system:maintenance", null);
      const slowmode = await readJson(kv, "system:slowmode", null);
      const locked = await readJson(kv, "system:lockdown", null);

      return json({
        ok: true,
        kicked: Boolean(kick),
        banned: Boolean(uidBan || ipBan),
        banReason: uidBan?.reason || ipBan?.reason || "",
        muted: Boolean(mute),
        muteReason: mute?.reason || "",
        muteExpiresAt: mute?.expiresAt || null,
        trackRequest,
        announcement,
        maintenance,
        slowmode,
        locked
      });
    }

    if (path === "/api/track-dismiss" && method === "POST") {
      const body = await request.json().catch(() => ({}));
      const uid = getUid(request, body);
      if (!uid) return json({ error: "Missing uid" }, 400);
      await kv.delete(`trackreq:${uid}`);
      return json({ ok: true });
    }

    if (path === "/api/location" && method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const uid = getUid(request, body);
        if (!uid) return json({ error: "Missing uid" }, 400);

        if (body.clear) {
          await kv.delete(`location:${uid}`);
          await kv.delete(`trackreq:${uid}`);
          return json({ ok: true, cleared: true });
        }

        const lat = Number(body.lat);
        const lng = Number(body.lng);
        if (Number.isNaN(lat) || Number.isNaN(lng)) {
          return json({ error: "Invalid coordinates" }, 400);
        }

        const loc = {
          lat,
          lng,
          accuracy: body.accuracy != null ? Number(body.accuracy) : null,
          updatedAt: Date.now()
        };
        await writeJson(kv, `location:${uid}`, loc);
        await kv.delete(`trackreq:${uid}`);
        return json({ ok: true, location: loc });
      } catch (err) {
        return json({ error: `Save failed: ${err.message}` }, 500);
      }
    }

    // ============================================================
    // OWNER-ONLY ADMIN ENDPOINTS
    // ============================================================
    if (path.startsWith("/api/owner/")) {
      if (!isOwnerRequest(request)) {
        return json({ error: "Owner access required" }, 403);
      }

      const body = method === "POST" ? await request.json().catch(() => ({})) : {};
      const targetUid = body.targetUid || url.searchParams.get("targetUid") || "";

      if (path === "/api/owner/overview" && method === "GET") {
        const userIds = (await readJson(kv, "owner:user_index", [])) || [];
        const uidBans = (await readJson(kv, "owner:bans_list", [])) || [];
        const ipBans = (await readJson(kv, "owner:ipbans_list", [])) || [];
        const mutes = (await readJson(kv, "owner:mutes_list", [])) || [];
        let onlineCount = 0;
        const now = Date.now();
        for (const id of userIds) {
          const p = await readJson(kv, `presence:${id}`, null);
          if (p && now - (p.lastSeen || 0) < 2 * 60 * 1000) onlineCount++;
        }
        return json({
          totalUsers: userIds.length,
          onlineCount,
          banCount: uidBans.length,
          ipBanCount: ipBans.length,
          muteCount: mutes.length,
          announcement: await readJson(kv, "system:announcement", null),
          maintenance: await readJson(kv, "system:maintenance", null),
          slowmode: await readJson(kv, "system:slowmode", null),
          locked: await readJson(kv, "system:lockdown", null)
        });
      }

      if (path === "/api/owner/users" && method === "GET") {
        const userIds = (await readJson(kv, "owner:user_index", [])) || [];
        const users = [];
        for (const id of userIds) {
          const p = await readJson(kv, `presence:${id}`, null);
          if (p) users.push(p);
        }
        users.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
        return json({ users });
      }

      if (path === "/api/owner/user" && method === "GET") {
        const [presence, ip, location, role, note, chat] = await Promise.all([
          readJson(kv, `presence:${targetUid}`, null),
          readJson(kv, `ip:${targetUid}`, null),
          readJson(kv, `location:${targetUid}`, null),
          readJson(kv, `role:${targetUid}`, null),
          readJson(kv, `note:${targetUid}`, null),
          readJson(kv, `chat:${targetUid}`, null)
        ]);
        return json({ presence, ip, location, role, note, chat });
      }

      if (path === "/api/owner/ip" && method === "GET") {
        return json((await readJson(kv, `ip:${targetUid}`, null)) || { currentIp: null, logs: [] });
      }

      if (path === "/api/owner/request-track" && method === "POST") {
        const reqObj = {
          message: body.message || "The owner asked if you'd like to share your location (optional, so they can send a card).",
          requestedAt: Date.now()
        };
        await writeJson(kv, `trackreq:${targetUid}`, reqObj);
        await logAudit(kv, "request_track", targetUid);
        return json({ ok: true, trackRequest: reqObj });
      }

      if (path === "/api/owner/clear-location" && method === "POST") {
        await kv.delete(`location:${targetUid}`);
        await kv.delete(`trackreq:${targetUid}`);
        await logAudit(kv, "clear_location", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/ban" && method === "POST") {
        const reason = body.reason || "Banned by owner";
        await writeJson(kv, `ban:${targetUid}`, { uid: targetUid, reason, createdAt: Date.now() });
        const list = ((await readJson(kv, "owner:bans_list", [])) || []).filter((b) => b.uid !== targetUid);
        list.unshift({ uid: targetUid, reason, createdAt: Date.now() });
        await writeJson(kv, "owner:bans_list", list);
        await logAudit(kv, "ban_uid", targetUid, { reason });
        return json({ ok: true });
      }

      if (path === "/api/owner/unban" && method === "POST") {
        await kv.delete(`ban:${targetUid}`);
        const list = ((await readJson(kv, "owner:bans_list", [])) || []).filter((b) => b.uid !== targetUid);
        await writeJson(kv, "owner:bans_list", list);
        await logAudit(kv, "unban_uid", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/bans" && method === "GET") {
        return json({ bans: (await readJson(kv, "owner:bans_list", [])) || [] });
      }

      if (path === "/api/owner/ban-ip" && method === "POST") {
        const ip = String(body.ip || "").trim();
        const reason = body.reason || "IP banned by owner";
        await writeJson(kv, `ipban:${ip}`, { ip, reason, createdAt: Date.now() });
        const list = ((await readJson(kv, "owner:ipbans_list", [])) || []).filter((b) => b.ip !== ip);
        list.unshift({ ip, reason, createdAt: Date.now() });
        await writeJson(kv, "owner:ipbans_list", list);
        await logAudit(kv, "ban_ip", ip, { reason });
        return json({ ok: true });
      }

      if (path === "/api/owner/unban-ip" && method === "POST") {
        const ip = String(body.ip || "").trim();
        await kv.delete(`ipban:${ip}`);
        const list = ((await readJson(kv, "owner:ipbans_list", [])) || []).filter((b) => b.ip !== ip);
        await writeJson(kv, "owner:ipbans_list", list);
        await logAudit(kv, "unban_ip", ip);
        return json({ ok: true });
      }

      if (path === "/api/owner/ip-bans" && method === "GET") {
        return json({ ipBans: (await readJson(kv, "owner:ipbans_list", [])) || [] });
      }

      if (path === "/api/owner/kick" && method === "POST") {
        await writeJson(kv, `kick:${targetUid}`, { reason: body.reason || "Kicked by owner", at: Date.now() });
        await logAudit(kv, "kick", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/mute" && method === "POST") {
        const mins = Number(body.durationMinutes || 0);
        const mute = {
          uid: targetUid,
          reason: body.reason || "Muted by owner",
          expiresAt: mins > 0 ? Date.now() + mins * 60 * 1000 : null,
          at: Date.now()
        };
        await writeJson(kv, `mute:${targetUid}`, mute);
        const list = ((await readJson(kv, "owner:mutes_list", [])) || []).filter((m) => m.uid !== targetUid);
        list.unshift(mute);
        await writeJson(kv, "owner:mutes_list", list);
        await logAudit(kv, "mute", targetUid, { mins });
        return json({ ok: true, mute });
      }

      if (path === "/api/owner/unmute" && method === "POST") {
        await kv.delete(`mute:${targetUid}`);
        const list = ((await readJson(kv, "owner:mutes_list", [])) || []).filter((m) => m.uid !== targetUid);
        await writeJson(kv, "owner:mutes_list", list);
        await logAudit(kv, "unmute", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/set-role" && method === "POST") {
        const role = String(body.role || "member");
        await writeJson(kv, `role:${targetUid}`, { role, updatedAt: Date.now() });
        await logAudit(kv, "set_role", targetUid, { role });
        return json({ ok: true, role });
      }

      if (path === "/api/owner/note" && method === "POST") {
        await writeJson(kv, `note:${targetUid}`, { text: String(body.text || ""), updatedAt: Date.now() });
        await logAudit(kv, "save_note", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/chat" && method === "GET") {
        return json({ chat: await readJson(kv, `chat:${targetUid}`, null) });
      }

      if (path === "/api/owner/clear-chat" && method === "POST") {
        await kv.delete(`chat:${targetUid}`);
        await logAudit(kv, "clear_chat", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/wipe-user" && method === "POST") {
        await Promise.all([
          kv.delete(`presence:${targetUid}`),
          kv.delete(`ip:${targetUid}`),
          kv.delete(`mute:${targetUid}`),
          kv.delete(`note:${targetUid}`),
          kv.delete(`role:${targetUid}`),
          kv.delete(`chat:${targetUid}`),
          kv.delete(`location:${targetUid}`),
          kv.delete(`trackreq:${targetUid}`)
        ]);
        await logAudit(kv, "wipe_user", targetUid);
        return json({ ok: true });
      }

      if (path === "/api/owner/announcement" && method === "POST") {
        const message = String(body.message || "").trim();
        if (!message) {
          await kv.delete("system:announcement");
          await logAudit(kv, "clear_announcement");
          return json({ ok: true, announcement: null });
        }
        const announcement = { message, type: body.type || "info", updatedAt: Date.now() };
        await writeJson(kv, "system:announcement", announcement);
        await logAudit(kv, "set_announcement", "", { type: announcement.type });
        return json({ ok: true, announcement });
      }

      if (path === "/api/owner/maintenance" && method === "POST") {
        const maintenance = {
          enabled: Boolean(body.enabled),
          message: String(body.message || "Site is currently under maintenance.").trim(),
          updatedAt: Date.now()
        };
        await writeJson(kv, "system:maintenance", maintenance);
        await logAudit(kv, "set_maintenance", "", { enabled: maintenance.enabled });
        return json({ ok: true, maintenance });
      }

      if (path === "/api/owner/slowmode" && method === "POST") {
        const seconds = Math.max(0, Number(body.seconds || 0));
        await writeJson(kv, "system:slowmode", { seconds, updatedAt: Date.now() });
        await logAudit(kv, "set_slowmode", "", { seconds });
        return json({ ok: true, seconds });
      }

      if (path === "/api/owner/lockdown" && method === "POST") {
        const enabled = Boolean(body.enabled);
        await writeJson(kv, "system:lockdown", { enabled, updatedAt: Date.now() });
        await logAudit(kv, "set_lockdown", "", { enabled });
        return json({ ok: true, enabled });
      }

      if (path === "/api/owner/audit" && method === "GET") {
        return json({ logs: (await readJson(kv, "owner:audit", [])) || [] });
      }

      return json({ error: "Unknown owner endpoint" }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
