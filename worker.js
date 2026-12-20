const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-User-Id, X-User-Name, X-User-Avatar"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders }
  });
}

async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

async function getJson(env, key, fallback = null) {
  const val = await env.SYLKIN_KV.get(key, "json");
  return val ?? fallback;
}

async function setJson(env, key, value) {
  await env.SYLKIN_KV.put(key, JSON.stringify(value));
}

async function logAudit(env, action, target = "", details = {}) {
  const logs = (await getJson(env, "sys:audit", [])) || [];
  logs.unshift({ action, target, details, at: Date.now() });
  await setJson(env, "sys:audit", logs.slice(0, 150));
}

function getClientIp(req) {
  return req.headers.get("CF-Connecting-IP") || req.headers.get("X-Forwarded-For") || "unknown";
}

function getCountry(req) {
  return req.headers.get("CF-IPCountry") || "unknown";
}

async function listByPrefix(env, prefix) {
  const out = [];
  const list = await env.SYLKIN_KV.list({ prefix });
  for (const key of list.keys) {
    const val = await getJson(env, key.name, null);
    if (val !== null) out.push({ key: key.name, value: val });
  }
  return out;
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(req.url);
    const path = url.pathname;
    const uid = req.headers.get("X-User-Id") || url.searchParams.get("uid") || "";
    const isOwner = uid === OWNER_UID;
    const ip = getClientIp(req);
    const country = getCountry(req);

    // ==================== LOFI AI ENDPOINTS ====================
    if (path === "/api/ai/history" && req.method === "GET") {
      if (!uid) return json({ history: [] });
      const history = await getJson(env, `ai:history:${uid}`, []);
      return json({ history });
    }

    if (path === "/api/ai/memory" && req.method === "GET") {
      if (!uid) return json({ memory: "" });
      const memory = await getJson(env, `ai:memory:${uid}`, "");
      return json({ memory });
    }

    if (path === "/api/ai/memory" && req.method === "POST") {
      const body = await readJson(req);
      const targetUid = uid || body.uid;
      if (!targetUid) return json({ error: "Missing user ID" }, 400);
      await setJson(env, `ai:memory:${targetUid}`, String(body.memory || "").slice(0, 4000));
      return json({ ok: true });
    }

    if (path === "/api/ai" && req.method === "POST") {
      const body = await readJson(req);
      const userUid = uid || body.uid || "guest";
      const message = String(body.message || "").trim();
      if (!message) return json({ error: "Message cannot be empty." }, 400);

      // Load saved history + long-term memory
      const savedHistory = (await getJson(env, `ai:history:${userUid}`, [])) || [];
      const incomingHistory = Array.isArray(body.history) ? body.history : savedHistory;
      const memory = String((await getJson(env, `ai:memory:${userUid}`, "")) || "").trim();

      const systemPrompt = [
        "You are LoFi, a genuinely smart, witty, chill, and emotionally aware AI assistant on Sylkin.",
        "HOW TO TALK:",
        "- Talk like a real, sharp friend—natural, warm, concise, and self-aware. Never sound like a sterile corporate FAQ bot.",
        "- Read the room! If someone jokes, vents, uses casual slang ('moneyy', 'bruh', '...what?'), or says something random ('Xxxx'), respond naturally and playfully instead of saying 'I didn't receive any input' or giving stiff numbered lists.",
        "- Keep strong continuity across the conversation. Remember what the user just said one or two turns ago and connect the dots.",
        "- Never repeat robotic disclaimers like 'I'm LoFi, an AI assistant for Sylkin. How can I assist you today?' mid-conversation.",
        "- Only use bullet lists when the user genuinely asks for steps or a list.",
        memory ? `\nWHAT YOU REMEMBER ABOUT THIS USER:\n${memory}` : ""
      ].filter(Boolean).join("\n");

      const recentMessages = incomingHistory
        .slice(-16)
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
        .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1500) }));

      const aiMessages = [
        { role: "system", content: systemPrompt },
        ...recentMessages,
        { role: "user", content: message }
      ];

      let reply = "My brain glitched for a second—mind saying that again?";
      try {
        const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
          messages: aiMessages,
          temperature: 0.72,
          max_tokens: 450
        });
        reply = (result?.response || result?.text || reply).trim();
      } catch (err) {
        return json({ error: "LoFi AI error: " + (err?.message || "Unavailable") }, 502);
      }

      // Persist updated conversation history
      const updatedHistory = [
        ...savedHistory.slice(-38),
        { role: "user", content: message, at: Date.now() },
        { role: "assistant", content: reply, at: Date.now() }
      ];
      await setJson(env, `ai:history:${userUid}`, updatedHistory);

      return json({ reply });
    }

    // ==================== PRESENCE & TRACKING ====================
    if (path === "/api/presence" && req.method === "POST") {
      if (!uid) return json({ error: "Missing X-User-Id" }, 400);
      const body = await readJson(req);
      const displayName = body.displayName || req.headers.get("X-User-Name") || "Member";
      const avatarUrl = body.avatarUrl || req.headers.get("X-User-Avatar") || "";

      // Log presence & IP
      const presence = {
        uid,
        displayName,
        avatarUrl,
        ip,
        country,
        lastSeen: Date.now(),
        userAgent: req.headers.get("User-Agent") || ""
      };
      await setJson(env, `presence:${uid}`, presence);

      const ipRecord = (await getJson(env, `ip:${uid}`, { currentIp: ip, logs: [] })) || { currentIp: ip, logs: [] };
      ipRecord.currentIp = ip;
      if (!ipRecord.logs.length || ipRecord.logs[0].ip !== ip) {
        ipRecord.logs.unshift({ ip, country, at: Date.now() });
        ipRecord.logs = ipRecord.logs.slice(0, 20);
      }
      await setJson(env, `ip:${uid}`, ipRecord);

      // Check kick
      const kick = await getJson(env, `kick:${uid}`, null);
      if (kick) {
        await env.SYLKIN_KV.delete(`kick:${uid}`);
      }

      // Check ban (UID or IP)
      const uidBan = await getJson(env, `ban:uid:${uid}`, null);
      const ipBan = await getJson(env, `ban:ip:${ip}`, null);
      const banned = Boolean(uidBan || ipBan);
      const banReason = uidBan?.reason || ipBan?.reason || "";

      // Check mute (auto-expire)
      let mute = await getJson(env, `mute:${uid}`, null);
      if (mute && mute.expiresAt && Date.now() > mute.expiresAt) {
        await env.SYLKIN_KV.delete(`mute:${uid}`);
        mute = null;
      }

      // Check track request (FIXED: persists until user answers or owner clears!)
      const trackRequest = await getJson(env, `trackreq:${uid}`, null);

      // Check one-time owner alert / popup message to this user
      const alertMsg = await getJson(env, `alert:${uid}`, null);
      if (alertMsg) {
        await env.SYLKIN_KV.delete(`alert:${uid}`);
      }

      // Check freeze
      const frozen = Boolean(await getJson(env, `freeze:${uid}`, false));

      // System states
      const announcement = await getJson(env, "sys:announcement", null);
      const maintenance = await getJson(env, "sys:maintenance", { enabled: false, message: "" });
      const slowmode = await getJson(env, "sys:slowmode", { seconds: 0 });
      const lockdown = await getJson(env, "sys:lockdown", { enabled: false });

      return json({
        ok: true,
        kicked: Boolean(kick),
        banned,
        banReason,
        muted: Boolean(mute),
        muteReason: mute?.reason || "",
        muteExpiresAt: mute?.expiresAt || null,
        frozen,
        trackRequest,
        alert: alertMsg,
        announcement,
        maintenance,
        slowmode,
        lockdown
      });
    }

    if (path === "/api/location" && req.method === "POST") {
      if (!uid) return json({ error: "Missing X-User-Id" }, 400);
      const body = await readJson(req);

      // Always clear the pending track request once the user responds
      await env.SYLKIN_KV.delete(`trackreq:${uid}`);

      if (body.declined) {
        await logAudit(env, "location_declined", uid, {});
        return json({ ok: true, declined: true });
      }
      if (body.clear) {
        await env.SYLKIN_KV.delete(`loc:${uid}`);
        await logAudit(env, "location_cleared_by_user", uid, {});
        return json({ ok: true, cleared: true });
      }
      if (body.lat == null || body.lng == null) {
        return json({ error: "Invalid coordinates" }, 400);
      }
      const loc = {
        lat: Number(body.lat),
        lng: Number(body.lng),
        accuracy: body.accuracy != null ? Number(body.accuracy) : null,
        updatedAt: Date.now()
      };
      await setJson(env, `loc:${uid}`, loc);
      await logAudit(env, "location_shared", uid, { accuracy: loc.accuracy });
      return json({ ok: true, location: loc });
    }

    // ==================== OWNER-ONLY API ====================
    if (path.startsWith("/api/owner/")) {
      if (!isOwner) return json({ error: "Forbidden — Owner only" }, 403);

      // Overview
      if (path === "/api/owner/overview" && req.method === "GET") {
        const users = await listByPrefix(env, "presence:");
        const uidBans = await listByPrefix(env, "ban:uid:");
        const ipBans = await listByPrefix(env, "ban:ip:");
        const mutes = await listByPrefix(env, "mute:");
        const onlineCount = users.filter((u) => Date.now() - (u.value?.lastSeen || 0) < 2 * 60 * 1000).length;
        const announcement = await getJson(env, "sys:announcement", null);
        const maintenance = await getJson(env, "sys:maintenance", { enabled: false, message: "" });
        const slowmode = await getJson(env, "sys:slowmode", { seconds: 0 });
        const lockdown = await getJson(env, "sys:lockdown", { enabled: false });
        return json({
          totalUsers: users.length,
          onlineCount,
          banCount: uidBans.length,
          ipBanCount: ipBans.length,
          muteCount: mutes.length,
          announcement,
          maintenance,
          slowmode,
          lockdown
        });
      }

      // Users list
      if (path === "/api/owner/users" && req.method === "GET") {
        const rows = await listByPrefix(env, "presence:");
        const users = [];
        for (const r of rows) {
          const u = r.value;
          const loc = await getJson(env, `loc:${u.uid}`, null);
          const role = await getJson(env, `role:${u.uid}`, { role: "member" });
          const frozen = Boolean(await getJson(env, `freeze:${u.uid}`, false));
          users.push({ ...u, hasLocation: Boolean(loc), role: role.role, frozen });
        }
        users.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
        return json({ users });
      }

      // Full Dossier
      if (path === "/api/owner/user" && req.method === "GET") {
        const targetUid = url.searchParams.get("targetUid");
        if (!targetUid) return json({ error: "Missing targetUid" }, 400);
        const [presence, ipData, location, role, note, chat, mute, frozen] = await Promise.all([
          getJson(env, `presence:${targetUid}`, null),
          getJson(env, `ip:${targetUid}`, null),
          getJson(env, `loc:${targetUid}`, null),
          getJson(env, `role:${targetUid}`, { role: "member" }),
          getJson(env, `note:${targetUid}`, { text: "" }),
          getJson(env, `ai:history:${targetUid}`, null),
          getJson(env, `mute:${targetUid}`, null),
          getJson(env, `freeze:${targetUid}`, false)
        ]);
        return json({ presence, ip: ipData, location, role, note, chat, mute, frozen: Boolean(frozen) });
      }

      // IP lookup
      if (path === "/api/owner/ip" && req.method === "GET") {
        const targetUid = url.searchParams.get("targetUid");
        const data = await getJson(env, `ip:${targetUid}`, { currentIp: null, logs: [] });
        return json(data);
      }

      // Track request (FIXED)
      if (path === "/api/owner/request-track" && req.method === "POST") {
        const body = await readJson(req);
        if (!body.targetUid) return json({ error: "Missing targetUid" }, 400);
        await setJson(env, `trackreq:${body.targetUid}`, {
          message: body.message || "The owner asked if you'd like to share your location (optional).",
          requestedAt: Date.now()
        });
        await logAudit(env, "request_track", body.targetUid, {});
        return json({ ok: true });
      }

      if (path === "/api/owner/clear-location" && req.method === "POST") {
        const body = await readJson(req);
        if (!body.targetUid) return json({ error: "Missing targetUid" }, 400);
        await env.SYLKIN_KV.delete(`loc:${body.targetUid}`);
        await env.SYLKIN_KV.delete(`trackreq:${body.targetUid}`);
        await logAudit(env, "clear_location", body.targetUid, {});
        return json({ ok: true });
      }

      // Send direct popup alert to a user
      if (path === "/api/owner/send-alert" && req.method === "POST") {
        const body = await readJson(req);
        if (!body.targetUid || !body.message) return json({ error: "Missing targetUid or message" }, 400);
        await setJson(env, `alert:${body.targetUid}`, {
          message: String(body.message).slice(0, 500),
          at: Date.now()
        });
        await logAudit(env, "send_alert", body.targetUid, { message: body.message });
        return json({ ok: true });
      }

      // Freeze / Unfreeze a user's screen
      if (path === "/api/owner/freeze" && req.method === "POST") {
        const body = await readJson(req);
        if (!body.targetUid) return json({ error: "Missing targetUid" }, 400);
        const frozen = Boolean(body.frozen);
        if (frozen) await setJson(env, `freeze:${body.targetUid}`, true);
        else await env.SYLKIN_KV.delete(`freeze:${body.targetUid}`);
        await logAudit(env, frozen ? "freeze_user" : "unfreeze_user", body.targetUid, {});
        return json({ ok: true, frozen });
      }

      // Bans (UID & IP)
      if (path === "/api/owner/bans" && req.method === "GET") {
        const rows = await listByPrefix(env, "ban:uid:");
        return json({ bans: rows.map((r) => r.value) });
      }
      if (path === "/api/owner/ip-bans" && req.method === "GET") {
        const rows = await listByPrefix(env, "ban:ip:");
        return json({ ipBans: rows.map((r) => r.value) });
      }
      if (path === "/api/owner/ban" && req.method === "POST") {
        const body = await readJson(req);
        await setJson(env, `ban:uid:${body.targetUid}`, {
          uid: body.targetUid,
          reason: body.reason || "Banned by owner",
          createdAt: Date.now()
        });
        await logAudit(env, "ban_uid", body.targetUid, { reason: body.reason });
        return json({ ok: true });
      }
      if (path === "/api/owner/unban" && req.method === "POST") {
        const body = await readJson(req);
        await env.SYLKIN_KV.delete(`ban:uid:${body.targetUid}`);
        await logAudit(env, "unban_uid", body.targetUid, {});
        return json({ ok: true });
      }
      if (path === "/api/owner/ban-ip" && req.method === "POST") {
        const body = await readJson(req);
        await setJson(env, `ban:ip:${body.ip}`, {
          ip: body.ip,
          reason: body.reason || "Banned by owner",
          createdAt: Date.now()
        });
        await logAudit(env, "ban_ip", body.ip, { reason: body.reason });
        return json({ ok: true });
      }
      if (path === "/api/owner/unban-ip" && req.method === "POST") {
        const body = await readJson(req);
        await env.SYLKIN_KV.delete(`ban:ip:${body.ip}`);
        await logAudit(env, "unban_ip", body.ip, {});
        return json({ ok: true });
      }

      // Kick / Mute / Role / Note
      if (path === "/api/owner/kick" && req.method === "POST") {
        const body = await readJson(req);
        await setJson(env, `kick:${body.targetUid}`, { reason: body.reason || "Kicked by owner", at: Date.now() });
        await logAudit(env, "kick", body.targetUid, { reason: body.reason });
        return json({ ok: true });
      }
      if (path === "/api/owner/kick-all" && req.method === "POST") {
        const users = await listByPrefix(env, "presence:");
        let count = 0;
        for (const u of users) {
          if (u.value?.uid && u.value.uid !== OWNER_UID) {
            await setJson(env, `kick:${u.value.uid}`, { reason: "Server-wide disconnect by owner", at: Date.now() });
            count++;
          }
        }
        await logAudit(env, "kick_all", "global", { count });
        return json({ ok: true, count });
      }
      if (path === "/api/owner/mute" && req.method === "POST") {
        const body = await readJson(req);
        const expiresAt = body.durationMinutes ? Date.now() + body.durationMinutes * 60 * 1000 : null;
        await setJson(env, `mute:${body.targetUid}`, { reason: body.reason || "Muted by owner", expiresAt });
        await logAudit(env, "mute", body.targetUid, { reason: body.reason, durationMinutes: body.durationMinutes });
        return json({ ok: true });
      }
      if (path === "/api/owner/unmute" && req.method === "POST") {
        const body = await readJson(req);
        await env.SYLKIN_KV.delete(`mute:${body.targetUid}`);
        await logAudit(env, "unmute", body.targetUid, {});
        return json({ ok: true });
      }
      if (path === "/api/owner/set-role" && req.method === "POST") {
        const body = await readJson(req);
        await setJson(env, `role:${body.targetUid}`, { role: body.role || "member" });
        await logAudit(env, "set_role", body.targetUid, { role: body.role });
        return json({ ok: true });
      }
      if (path === "/api/owner/note" && req.method === "POST") {
        const body = await readJson(req);
        await setJson(env, `note:${body.targetUid}`, { text: body.text || "", updatedAt: Date.now() });
        await logAudit(env, "save_note", body.targetUid, {});
        return json({ ok: true });
      }

      // AI Chat inspect / clear / wipe user
      if (path === "/api/owner/chat" && req.method === "GET") {
        const targetUid = url.searchParams.get("targetUid");
        const chat = await getJson(env, `ai:history:${targetUid}`, null);
        return json({ chat });
      }
      if (path === "/api/owner/clear-chat" && req.method === "POST") {
        const body = await readJson(req);
        await env.SYLKIN_KV.delete(`ai:history:${body.targetUid}`);
        await logAudit(env, "clear_ai_chat", body.targetUid, {});
        return json({ ok: true });
      }
      if (path === "/api/owner/wipe-user" && req.method === "POST") {
        const body = await readJson(req);
        const t = body.targetUid;
        await Promise.all([
          env.SYLKIN_KV.delete(`presence:${t}`),
          env.SYLKIN_KV.delete(`ip:${t}`),
          env.SYLKIN_KV.delete(`loc:${t}`),
          env.SYLKIN_KV.delete(`trackreq:${t}`),
          env.SYLKIN_KV.delete(`mute:${t}`),
          env.SYLKIN_KV.delete(`freeze:${t}`),
          env.SYLKIN_KV.delete(`note:${t}`),
          env.SYLKIN_KV.delete(`role:${t}`),
          env.SYLKIN_KV.delete(`ai:history:${t}`),
          env.SYLKIN_KV.delete(`ai:memory:${t}`)
        ]);
        await logAudit(env, "wipe_user", t, {});
        return json({ ok: true });
      }

      // System controls: Announcement, Maintenance, Lockdown, Slowmode
      if (path === "/api/owner/announcement" && req.method === "POST") {
        const body = await readJson(req);
        if (!body.message) {
          await env.SYLKIN_KV.delete("sys:announcement");
          await logAudit(env, "clear_announcement", "global", {});
          return json({ ok: true, announcement: null });
        }
        const announcement = { message: body.message, type: body.type || "info", at: Date.now() };
        await setJson(env, "sys:announcement", announcement);
        await logAudit(env, "set_announcement", "global", announcement);
        return json({ ok: true, announcement });
      }
      if (path === "/api/owner/maintenance" && req.method === "POST") {
        const body = await readJson(req);
        const maintenance = {
          enabled: Boolean(body.enabled),
          message: body.message || "Site is currently under maintenance."
        };
        await setJson(env, "sys:maintenance", maintenance);
        await logAudit(env, "set_maintenance", "global", maintenance);
        return json({ ok: true, maintenance });
      }
      if (path === "/api/owner/lockdown" && req.method === "POST") {
        const body = await readJson(req);
        const lockdown = { enabled: Boolean(body.enabled) };
        await setJson(env, "sys:lockdown", lockdown);
        await logAudit(env, "set_lockdown", "global", lockdown);
        return json({ ok: true, lockdown });
      }
      if (path === "/api/owner/slowmode" && req.method === "POST") {
        const body = await readJson(req);
        const slowmode = { seconds: Math.max(0, Math.min(300, Number(body.seconds) || 0)) };
        await setJson(env, "sys:slowmode", slowmode);
        await logAudit(env, "set_slowmode", "global", slowmode);
        return json({ ok: true, slowmode });
      }

      // Audit log
      if (path === "/api/owner/audit" && req.method === "GET") {
        const logs = (await getJson(env, "sys:audit", [])) || [];
        return json({ logs });
      }

      return json({ error: "Unknown owner route" }, 404);
    }

    // Serve static assets
    return env.ASSETS.fetch(req);
  }
};
