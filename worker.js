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
  logs.unshift({
    action,
    target,
    details,
    at: Date.now()
  });
  await writeJson(kv, "owner:audit", logs.slice(0, 100));
}

// ============================================================
// SMART MULTI-MODEL ROUTER FOR LOFI
// ============================================================
function classifyIntent(message, history = []) {
  const text = (message || "").toLowerCase();
  const recent = history
    .slice(-4)
    .map((m) => (m.content || "").toLowerCase())
    .join(" ");

  const codingKeywords = [
    "code", "html", "css", "javascript", "js", "python", "worker", "api",
    "bug", "error", "fix", "script", "function", "json", "regex", "sql",
    "react", "tailwind", "wrangler", "kv", "endpoint", "debug", "syntax",
    "deploy", "cloudflare", "firebase", "firestore", "```"
  ];
  if (codingKeywords.some((k) => text.includes(k))) {
    return "coding";
  }

  const roleplayKeywords = [
    "roleplay", "rp", "pretend", "act as", "in character", "story", "scene",
    "scenario", "dialogue", "lore", "worldbuild", "character", "chapter",
    "write a scene", "let's play", "once upon"
  ];
  if (roleplayKeywords.some((k) => text.includes(k) || recent.includes("roleplay"))) {
    return "roleplay";
  }

  return "chat";
}

function getSystemPrompt(mode, userMemory = "") {
  const base =
    "You are LoFi, Sylkin's smart, chill, genuinely helpful AI assistant. " +
    "Talk like a real, thoughtful person—natural, warm, concise, and never robotic or overly formal. " +
    "Remember what the user just said in the conversation so follow-ups make sense. " +
    "Never ask cold clinical therapy questions like 'What do you think is the main reason...'. " +
    "Never randomly re-introduce yourself mid-conversation. Match the user's vibe and energy.";

  const memoryBlock = userMemory
    ? `\n\nThings the user asked you to remember about them:\n${userMemory}`
    : "";

  if (mode === "coding") {
    return (
      base +
      "\n\nMode: CODING. Give clean, working, copy-paste-ready code with brief, clear explanations. " +
      "Spot bugs directly and suggest the exact fix." +
      memoryBlock
    );
  }

  if (mode === "roleplay") {
    return (
      base +
      "\n\nMode: ROLEPLAY / CREATIVE. Be expressive, stay in character when asked, build vivid scenes, " +
      "and keep the story flowing naturally with the user." +
      memoryBlock
    );
  }

  return (
    base +
    "\n\nMode: NORMAL CHAT. Be empathetic, practical, witty when it fits, and directly helpful." +
    memoryBlock
  );
}

async function runLofiModel(env, mode, messages) {
  const modelQueues = {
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
      "@cf/meta/llama-3.1-8b-instruct"
    ]
  };

  const candidates = modelQueues[mode] || modelQueues.chat;
  let lastError = null;

  for (const model of candidates) {
    try {
      const result = await env.AI.run(model, {
        messages,
        max_tokens: mode === "coding" ? 1400 : 700,
        temperature: mode === "roleplay" ? 0.85 : mode === "coding" ? 0.25 : 0.7
      });

      const reply =
        result?.response ||
        result?.choices?.[0]?.message?.content ||
        "";

      if (reply && reply.trim()) {
        return { reply: reply.trim(), model };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error("All LoFi models failed.");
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
      const history = (await readJson(kv, `chat:${uid}`, [])) || [];
      return json({ history });
    }

    if (path === "/api/ai/memory" && method === "GET") {
      const uid = getUid(request);
      if (!uid) return json({ memory: "" });
      const memory = (await kv.get(`memory:${uid}`)) || "";
      return json({ memory });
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
        return json({ reply: "Hey! Say whatever's on your mind—I'm listening." });
      }

      const clientHistory = Array.isArray(body.history) ? body.history : [];
      const savedHistory = (await readJson(kv, `chat:${uid}`, [])) || [];
      const baseHistory = clientHistory.length > 0 ? clientHistory : savedHistory;

      const userMemory = (await kv.get(`memory:${uid}`)) || "";
      const mode = classifyIntent(message, baseHistory);
      const systemPrompt = getSystemPrompt(mode, userMemory);

      const modelMessages = [
        { role: "system", content: systemPrompt },
        ...baseHistory.slice(-16).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "")
        })),
        { role: "user", content: message }
      ];

      try {
        const { reply, model } = await runLofiModel(env, mode, modelMessages);

        const nextHistory = [
          ...savedHistory,
          { role: "user", content: message, at: Date.now() },
          { role: "assistant", content: reply, mode, model, at: Date.now() }
        ].slice(-40);

        await writeJson(kv, `chat:${uid}`, nextHistory);
        return json({ reply, mode, model });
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

      const presence = {
        uid,
        displayName: body.displayName || request.headers.get("X-User-Name") || "Member",
        avatarUrl: body.avatarUrl || request.headers.get("X-User-Avatar") || "",
        ip,
        country,
        lastSeen: now
      };
      await writeJson(kv, `presence:${uid}`, presence);

      // Keep user index up to date
      const userIndex = new Set((await readJson(kv, "owner:user_index", [])) || []);
      userIndex.add(uid);
      await writeJson(kv, "owner:user_index", Array.from(userIndex));

      // Log IP history
      const ipData = (await readJson(kv, `ip:${uid}`, { currentIp: ip, logs: [] })) || { currentIp: ip, logs: [] };
      ipData.currentIp = ip;
      ipData.logs = [{ ip, country, at: now }, ...(ipData.logs || []).slice(0, 19)];
      await writeJson(kv, `ip:${uid}`, ipData);

      // Check kick flag (one-time)
      const kick = await readJson(kv, `kick:${uid}`, null);
      if (kick) {
        await kv.delete(`kick:${uid}`);
      }

      // Check UID / IP bans
      const uidBan = await readJson(kv, `ban:${uid}`, null);
      const ipBan = await readJson(kv, `ipban:${ip}`, null);
      const banned = Boolean(uidBan || ipBan);
      const banReason = uidBan?.reason || ipBan?.reason || "";

      // Check mute (auto-expire)
      let mute = await readJson(kv, `mute:${uid}`, null);
      if (mute && mute.expiresAt && now > mute.expiresAt) {
        await kv.delete(`mute:${uid}`);
        mute = null;
      }

      // Check optional location tracking request
      const trackRequest = await readJson(kv, `trackreq:${uid}`, null);

      const announcement = await readJson(kv, "system:announcement", null);
      const maintenance = await readJson(kv, "system:maintenance", null);

      return json({
        ok: true,
        kicked: Boolean(kick),
        banned,
        banReason,
        muted: Boolean(mute),
        muteReason: mute?.reason || "",
        muteExpiresAt: mute?.expiresAt || null,
        trackRequest,
        announcement,
        maintenance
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
      const body = await request.json().catch(() => ({}));
      const uid = getUid(request, body);
      if (!uid) return json({ error: "Missing uid" }, 400);

      if (body.clear) {
        await kv.delete(`location:${uid}`);
        await kv.delete(`trackreq:${uid}`);
        return json({ ok: true, cleared: true });
      }

      const loc = {
        lat: Number(body.lat),
        lng: Number(body.lng),
        accuracy: body.accuracy != null ? Number(body.accuracy) : null,
        updatedAt: Date.now()
      };
      await writeJson(kv, `location:${uid}`, loc);
      await kv.delete(`trackreq:${uid}`);
      return json({ ok: true, location: loc });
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

        const announcement = await readJson(kv, "system:announcement", null);
        const maintenance = await readJson(kv, "system:maintenance", null);

        return json({
          totalUsers: userIds.length,
          onlineCount,
          banCount: uidBans.length,
          ipBanCount: ipBans.length,
          muteCount: mutes.length,
          announcement,
          maintenance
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
        const ip = await readJson(kv, `ip:${targetUid}`, null);
        return json(ip || { currentIp: null, logs: [] });
      }

      if (path === "/api/owner/request-track" && method === "POST") {
        if (!targetUid) return json({ error: "Missing targetUid" }, 400);
        const reqObj = {
          message:
            body.message ||
            "The owner asked if you'd like to share your location (optional, so they can send a card).",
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
        const bans = (await readJson(kv, "owner:bans_list", [])) || [];
        return json({ bans });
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
        const ipBans = (await readJson(kv, "owner:ipbans_list", [])) || [];
        return json({ ipBans });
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
        const chat = await readJson(kv, `chat:${targetUid}`, null);
        return json({ chat });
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
        const announcement = {
          message,
          type: body.type || "info",
          updatedAt: Date.now()
        };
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

      if (path === "/api/owner/audit" && method === "GET") {
        const logs = (await readJson(kv, "owner:audit", [])) || [];
        return json({ logs });
      }

      return json({ error: "Unknown owner endpoint" }, 404);
    }

    // Fallback to static assets (index.html, /LoFi/, etc.)
    return env.ASSETS.fetch(request);
  }
};
