const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

// SUPER OWNER: any verified user ID starting with this. Paste the full ID (type /myid) when you have it.
const SUPER_UID = "UKICCrPGUtdrwn";
const isSuperId = (id) => String(id || "").startsWith(SUPER_UID);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-User-Id, X-User-Name, X-User-Avatar"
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
  const id = request.headers.get("X-User-Id");
  return id === OWNER_UID || isSuperId(id);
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
// ---------- models: dead ones are skipped, and the live catalog is the last resort ----------
const FAST = ["@cf/google/gemma-4-26b-a4b-it", "@cf/zai-org/glm-4.7-flash", "@cf/meta/llama-3.1-8b-instruct-fast", "@cf/ibm-granite/granite-4.0-h-micro"];
const SMART = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/zai-org/glm-5.3", "@cf/deepseek-ai/deepseek-v4.1-flash-1214", "@cf/qwen/qwen3.8-27b", "@cf/openai/gpt-oss-120b", ...FAST];
const deadModels = new Set();

function textOf(res) {
  const text = res?.response || res?.choices?.[0]?.message?.content || res?.output_text ||
    res?.output?.flatMap((o) => o.type === "message" ? o.content || [] : []).map((c) => c.text || "").join("") || "";
  return String(text).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

async function catalog(env) {
  try {
    const list = await env.AI.models({ task: "Text Generation", per_page: 100 });
    return list.map((m) => m.name).filter((n) => !/guard|lora|-base/i.test(n));
  } catch {
    return [];
  }
}

async function runFirstWorking(env, models, payload) {
  let lastErr = null;
  const tried = new Set();
  for (const list of [models, SMART, null]) {
    for (const model of list || (await catalog(env))) {
      if (tried.has(model) || deadModels.has(model)) continue;
      tried.add(model);
      try {
        const text = textOf(await env.AI.run(model, payload));
        if (text) return { text, model };
      } catch (err) {
        lastErr = err;
        if (/5028|deprecated|410/.test(err.message)) deadModels.add(model);
      }
    }
  }
  throw lastErr || new Error("No AI model responded.");
}

async function runThinkingPipeline(env, message, history, userMemory, clientSystem, level, wantsCode = false) {
  const mode = wantsCode || /\b(code|html|css|javascript|python|bug|debug|script|function|json|regex|sql|worker)\b|```/i.test(message) ? "coding" : "chat";
  const past = history.slice(-16).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "") }));
  const modelsUsed = [];
  let thoughts = "";
  // only the Max thinking level pays for a second planning call
  if (level === "Max") {
    try {
      const plan = await runFirstWorking(env, FAST, { messages: [{ role: "system", content: "Outline a correct, complete answer. Be brief. Do not address the user." }, ...past.slice(-6), { role: "user", content: message }], max_tokens: 500 });
      thoughts = plan.text;
      modelsUsed.push(plan.model);
    } catch {}
  }
  const system = "You are LoFi, Sylkin's AI assistant. Be helpful, natural and concise.\n" +
    String(clientSystem || "").slice(0, 2500) +
    (userMemory ? `\nThings the user asked you to remember:\n${userMemory}` : "") +
    (thoughts ? `\nPrivate notes (never mention them):\n${thoughts}` : "") +
    "\nAlways: never roleplay or play a character, never write actions like *smiles* or [sighs], and never narrate what you are doing. Just answer. If asked to roleplay, say LoFi does not do roleplay. Writing a story is fine.";
  const final = await runFirstWorking(env, SMART, {
    messages: [{ role: "system", content: system }, ...past, { role: "user", content: message }],
    max_tokens: wantsCode ? 4096 : mode === "coding" ? 2400 : 1200,
    temperature: mode === "coding" ? 0.2 : 0.7
  });
  modelsUsed.push(final.model);
  return { reply: final.text, thoughts, mode, model: final.model, modelsUsed };
}

const app = {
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

      // tool calls (songs, code, helpers) are kept out of the saved chat
      const tool = body.tool === true;
      const savedHistory = tool ? [] : (await readJson(kv, `chat:${uid}`, [])) || [];
      const baseHistory = Array.isArray(body.history) && body.history.length > 0 ? body.history : savedHistory;
      const userMemory = (await kv.get(`memory:${uid}`)) || "";

      try {
        const result = await runThinkingPipeline(env, message, baseHistory, userMemory, body.system, body.thinking, body.code === true);
        if (tool) return json(result);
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
      const boss = isSuperId(uid);

      return json({
        ok: true,
        kicked: !boss && Boolean(kick),
        banned: !boss && Boolean(uidBan || ipBan),
        banReason: uidBan?.reason || ipBan?.reason || "",
        muted: !boss && Boolean(mute),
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
      if (isSuperId(targetUid) && !isSuperId(request.headers.get("X-User-Id"))) {
        return json({ error: "The Super Owner account is protected." }, 403);
      }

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
          kv.delete(`trackreq:${targetUid}`),
          kv.delete(`memory:${targetUid}`),
          kv.delete(`lofiuser:${targetUid}`)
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

// ---------- login verification (paste above the export at the bottom) ----------
const PROJECT_ID = "sylkin-4e505";
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

async function verifiedUser(request) {
  try {
    const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const [h, p, s] = token.split(".");
    const bytes = (x) => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const read = (x) => JSON.parse(new TextDecoder().decode(bytes(x)));
    const head = read(h), claims = read(p), now = Date.now() / 1000;
    if (head.alg !== "RS256" || claims.aud !== PROJECT_ID || claims.iss !== `https://securetoken.google.com/${PROJECT_ID}` || !(claims.exp > now) || !claims.sub) return null;
    const { keys } = await (await fetch(JWKS, { cf: { cacheTtl: 3600, cacheEverything: true } })).json();
    const jwk = keys.find((k) => k.kid === head.kid);
    const algo = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algo, false, ["verify"]);
    const ok = await crypto.subtle.verify(algo, key, bytes(s), new TextEncoder().encode(`${h}.${p}`));
    return ok ? claims : null;
  } catch {
    return null;
  }
}

// these Google accounts run LoFi (the email must be verified by Google)
const LOFI_OWNERS = ["wakingfirez@gmail.com", "mintfeyy@gmail.com"];
// the Super Owner, the main owner ID, a built-in owner email, or one the Super Owner added
const isLofiOwner = (u, added = []) => {
  const id = u?.sub || u?.uid;
  return id === OWNER_UID || isSuperId(id) || (u?.email_verified === true && [...LOFI_OWNERS, ...added].includes(String(u.email).toLowerCase()));
};
const addedOwners = async (kv) => (await readJson(kv, "lofi:owners", [])) || [];
const block = (error, status) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", "X-LoFi-Block": "1" } });

// ---------- usage limit (owners are never limited) ----------
const DAILY_LIMIT = 40; // LoFi messages per user per day: change this number
const IMAGE_LIMIT = 10; // pictures per user per day: images use up the same free AI allowance as chat
const ROUTER = "You route requests to tools.";

// counts per day, resetting at midnight Pacific time
async function takeUse(kv, key, max) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  const name = `${key}:${day}`;
  const used = Number(await kv.get(name)) || 0;
  if (used >= max) return null;
  await kv.put(name, String(used + 1), { expirationTtl: 172800 });
  return () => kv.put(name, String(used), { expirationTtl: 172800 }); // refund
}

// ---------- image generator: POST /api/lofi/image { prompt } ----------
const ADULT = /\b(sex\w*|nude|nudity|naked|nsfw|porn\w*|erotic\w*|explicit|lewd|hentai|smut|topless|genital\w*)\b/i;

async function lofiImage(request, env, uid, owner) {
  const kv = env.SYLKIN_KV;
  const body = await request.json().catch(() => ({}));
  const prompt = String(body.prompt || "").trim().slice(0, 1500);
  if (!prompt) return json({ error: "Describe the picture first." }, 400);
  const cfg = (await readJson(kv, "lofi:settings", {})) || {};
  if (ADULT.test(prompt)) return json({ error: "No adult content on LoFi." }, 400);
  if (!owner && (cfg.blocked || []).some((w) => prompt.toLowerCase().includes(w))) return json({ error: "That message contains a blocked word." }, 400);
  let refund = null;
  if (!owner) {
    refund = await takeUse(kv, `image:${uid}`, IMAGE_LIMIT);
    if (!refund) return json({ error: `You've used all ${IMAGE_LIMIT} fast images for today.` }, 429);
  }
  try {
    const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
    const bytes = Uint8Array.from(atob(out.image), (c) => c.charCodeAt(0));
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg", ...CORS_HEADERS } });
  } catch {
    await refund?.();
    return json({ error: "Fast image generation is unavailable right now." }, 503);
  }
}

async function limitedAi(request, env, ctx, uid, owner) {
  const kv = env.SYLKIN_KV;
  const body = await request.clone().json().catch(() => ({}));
  const message = String(body.message || "").trim();

  // LoFi's hidden "which tool?" check: small model, not saved to chat, own limit
  if (message.startsWith(ROUTER)) {
    let reply = '{"command":null}';
    if (!/Request: "owner\b/i.test(message) && (owner || await takeUse(kv, `route:${uid}`, DAILY_LIMIT * 2))) {
      try {
        reply = (await runFirstWorking(env, FAST, { messages: [{ role: "user", content: message.slice(0, 9000) }], max_tokens: 400 })).text;
      } catch {}
    }
    return json({ reply });
  }

  if (owner && /^owner\b/i.test(message)) return json({ reply: await ownerCommand(env, message, uid), mode: "owner" });
  if (!message) return app.fetch(request, env, ctx);

  const cfg = (await readJson(kv, "lofi:settings", {})) || {};
  const stop = (error) => new Response(JSON.stringify({ error }), { status: 429, headers: { "Content-Type": "application/json", "X-LoFi-Limit": "1" } });
  let refund = null;
  if (!owner) {
    if ((cfg.blocked || []).some((w) => message.toLowerCase().includes(w))) return stop("That message contains a blocked word.");
    if (cfg.slow) {
      const last = Number(await kv.get(`slow:${uid}`)) || 0;
      const wait = Math.ceil(cfg.slow - (Date.now() - last) / 1000);
      if (wait > 0) return stop(`Slow mode: wait ${wait}s.`);
      await kv.put(`slow:${uid}`, String(Date.now()), { expirationTtl: Math.max(60, cfg.slow) });
    }
    const max = cfg.limits?.[uid] ?? cfg.limit ?? DAILY_LIMIT;
    if (max >= 0) {
      refund = await takeUse(kv, `usage:${uid}`, max);
      if (!refund) return stop(`You've used all ${max} LoFi messages for today. It resets at midnight Pacific time.`);
    }
  }
  const next = new Request(request, { body: JSON.stringify({ ...body, system: `${body.system || ""}\n${cfg.persona || ""}` }) });
  const res = await app.fetch(next, env, ctx);
  if (!res.ok) { await refund?.(); return res; }
  const note = cfg.announce;
  // never paste an announcement into generated code or lyrics
  if (!note || body.tool === true || (await kv.get(`seen:${uid}`)) === String(note.at)) return res;
  const data = await res.json();
  await kv.put(`seen:${uid}`, String(note.at));
  return json({ ...data, reply: `Announcement: ${note.text}\n\n${data.reply}` });
}

// ---------- owner chat commands: type "owner help" in LoFi ----------
async function ownerCommand(env, message, callerId) {
  const kv = env.SYLKIN_KV;
  const [, cmd = "help", rest = ""] = message.match(/^owner\s*(\S+)?\s*([\s\S]*)$/i) || [];
  const arg = rest.trim();
  const cfg = (await readJson(kv, "lofi:settings", {})) || {};
  const added = await addedOwners(kv);
  const boss = isSuperId(callerId);
  const save = async (done) => { await writeJson(kv, "lofi:settings", cfg); await logAudit(kv, `lofi_${cmd}`, arg.slice(0, 80)); return done; };
  const users = async () => {
    const { keys } = await kv.list({ prefix: "lofiuser:" });
    return (await Promise.all(keys.map((k) => readJson(kv, k.name, null)))).filter(Boolean).sort((a, b) => b.lastSeen - a.lastSeen);
  };
  const find = async (q) => (await users()).find((u) => u.uid === q || u.email.toLowerCase() === q.toLowerCase());
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  const used = async (u) => Number(await kv.get(`usage:${u.uid}:${day}`)) || 0;
  const line = (u) => `${u.name || "No name"} · ${u.email} · ${u.uid}`;
  const list = (a) => a.slice(0, 40).map(line).join("\n") || "Nobody found.";
  const word = arg.toLowerCase();

  switch (cmd.toLowerCase()) {
    case "help": return "owner stats | users | find TEXT | usage | ban WHO | unban WHO | clear WHO | delete WHO | reset WHO | limit N | limit WHO N | limit WHO off | slow SECONDS | block WORD | unblock WORD | words | announce TEXT | announce off | persona TEXT | persona off | pause | resume | settings | models | audit\n(WHO is an email or user ID)" + (boss ? "\nSuper Owner: owner owners | addowner EMAIL | removeowner EMAIL" : "");
    case "owners": case "addowner": case "removeowner": {
      if (!boss) return "Only the Super Owner can do that.";
      if (cmd.toLowerCase() === "owners") return [...LOFI_OWNERS, ...added].join("\n");
      if (!/^\S+@\S+\.\S+$/.test(word)) return `Use: owner ${cmd} name@example.com`;
      if (LOFI_OWNERS.includes(word)) return "That owner is built into the server code.";
      const next = added.filter((e) => e !== word);
      if (cmd.toLowerCase() === "addowner") next.push(word);
      await writeJson(kv, "lofi:owners", next);
      await logAudit(kv, `lofi_${cmd}`, word);
      return cmd.toLowerCase() === "addowner" ? `${word} is now an owner.` : `${word} is not an added owner any more.`;
    }
    case "stats": {
      const all = await users();
      const counts = await Promise.all(all.map(used));
      return `Users: ${all.length}\nActive today: ${all.filter((u) => Date.now() - u.lastSeen < 864e5).length}\nLimited messages today: ${counts.reduce((a, b) => a + b, 0)}\nLoFi: ${(await kv.get("lofi:closed")) ? "paused" : "running"}`;
    }
    case "users": return list(await users());
    case "find": return list((await users()).filter((u) => line(u).toLowerCase().includes(word)));
    case "usage": {
      const rows = await Promise.all((await users()).map(async (u) => [await used(u), u.email]));
      return rows.filter((r) => r[0]).sort((a, b) => b[0] - a[0]).map((r) => `${r[1]}: ${r[0]}`).join("\n") || "No limited messages today.";
    }
    case "ban": case "unban": case "clear": case "delete": case "reset": {
      const u = await find(arg);
      if (!u) return "User not found. Try: owner users";
      if (isSuperId(u.uid) && !boss) return "The Super Owner account is protected.";
      if ((cmd === "ban" || cmd === "delete") && isLofiOwner(u, added)) return "Owners can't be banned or deleted.";
      if (cmd === "ban") await kv.put(`lofiban:${u.uid}`, "1");
      if (cmd === "unban") await kv.delete(`lofiban:${u.uid}`);
      if (cmd === "reset") await kv.delete(`usage:${u.uid}:${day}`);
      if (cmd === "clear" || cmd === "delete") await kv.delete(`chat:${u.uid}`);
      if (cmd === "delete") await Promise.all([kv.delete(`memory:${u.uid}`), kv.delete(`lofiuser:${u.uid}`)]);
      await logAudit(kv, `lofi_${cmd}`, u.uid);
      return `Done: ${cmd} ${u.email}`;
    }
    case "limit": {
      const [a, b] = arg.split(/\s+/);
      if (/^\d+$/.test(a) && !b) { cfg.limit = Number(a); return save(`Daily limit is now ${a}.`); }
      const u = await find(a || "");
      if (!u || !/^(\d+|off)$/.test(b || "")) return "Use: owner limit 60, or owner limit EMAIL 100, or owner limit EMAIL off";
      cfg.limits = { ...cfg.limits, [u.uid]: b === "off" ? -1 : Number(b) };
      return save(`Limit for ${u.email}: ${b === "off" ? "none" : b}`);
    }
    case "slow": cfg.slow = Math.max(0, Number(arg) || 0); return save(`Slow mode: ${cfg.slow}s`);
    case "block": if (!word) return "Give a word."; cfg.blocked = [...new Set([...(cfg.blocked || []), word])]; return save("Blocked.");
    case "unblock": cfg.blocked = (cfg.blocked || []).filter((w) => w !== word); return save("Unblocked.");
    case "words": return (cfg.blocked || []).join(", ") || "No blocked words.";
    case "announce": cfg.announce = !arg || word === "off" ? null : { text: arg.slice(0, 500), at: Date.now() }; return save(cfg.announce ? "Announcement set. Each user sees it once." : "Announcement removed.");
    case "persona": cfg.persona = !arg || word === "off" ? "" : arg.slice(0, 800); return save(cfg.persona ? "Extra instructions set for everyone." : "Extra instructions removed.");
    case "pause": await kv.put("lofi:closed", "1"); return save("LoFi is paused for everyone else.");
    case "resume": await kv.delete("lofi:closed"); return save("LoFi is running.");
    case "settings": return JSON.stringify(cfg, null, 2);
    case "models": {
      const results = await Promise.all(SMART.map(async (m) => {
        try { return `${textOf(await env.AI.run(m, { messages: [{ role: "user", content: "Say ok" }], max_tokens: 200 })) ? "OK  " : "EMPTY"} ${m}`; }
        catch (err) { return `FAIL ${m}: ${err.message.slice(0, 80)}`; }
      }));
      return results.join("\n");
    }
    case "audit": return ((await readJson(kv, "owner:audit", [])) || []).slice(0, 20).map((l) => `${new Date(l.at).toLocaleString("en-US", { timeZone: "America/Los_Angeles" })} ${l.action} ${l.target}`).join("\n") || "Empty.";
    default: return "Unknown command. Type: owner help";
  }
}

async function lofiOwnerApi(request, kv, url, callerId) {
  const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
  const id = String(body.uid || url.searchParams.get("target") || "");
  const action = url.pathname.split("/").pop();
  if (action === "users") {
    const { keys } = await kv.list({ prefix: "lofiuser:" });
    const users = await Promise.all(keys.map(async ({ name }) => {
      const u = await readJson(kv, name, {});
      return { ...u, banned: Boolean(await kv.get(`lofiban:${u.uid}`)) };
    }));
    return json({ users: users.sort((a, b) => b.lastSeen - a.lastSeen), closed: Boolean(await kv.get("lofi:closed")) });
  }
  if (isSuperId(id) && !isSuperId(callerId)) return json({ error: "The Super Owner account is protected." }, 403);
  if (action === "chat") return json({ chat: await readJson(kv, `chat:${id}`, []) });
  if (request.method !== "POST") return json({ error: "Unknown action" }, 404);
  if (action === "clear") await kv.delete(`chat:${id}`);
  else if (action === "ban") {
    if (body.on && isLofiOwner(await readJson(kv, `lofiuser:${id}`, { uid: id }), await addedOwners(kv))) return json({ error: "Owners can't be banned." }, 400);
    body.on ? await kv.put(`lofiban:${id}`, "1") : await kv.delete(`lofiban:${id}`);
  } else if (action === "pause") {
    body.on ? await kv.put("lofi:closed", "1") : await kv.delete("lofi:closed");
  } else return json({ error: "Unknown action" }, 404);
  await logAudit(kv, `lofi_${action}`, id, { on: body.on });
  return json({ ok: true });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/api/") || request.method === "OPTIONS") return app.fetch(request, env, ctx);

    const kv = env.SYLKIN_KV;
    const user = await verifiedUser(request);
    const headers = new Headers(request.headers);
    const forLofi = path.startsWith("/api/ai") || path.startsWith("/api/lofi/");

    if (user) {
      headers.set("X-User-Id", user.sub);
    } else {
      const body = request.method === "POST" ? await request.clone().json().catch(() => ({})) : {};
      const claimed = [headers.get("X-User-Id"), url.searchParams.get("uid"), body?.uid].filter(Boolean);
      if (claimed.some((id) => !String(id).trim().startsWith("guest_"))) return json({ error: "Please sign in again." }, 401);
    }

    // LoFi needs a real account (not anonymous guest access)
    if (forLofi) {
      if (!user || user.firebase?.sign_in_provider === "anonymous") return block("Sign in to use LoFi.", 401);
      const owner = isLofiOwner(user, await addedOwners(kv));
      if (!owner) {
        if (await kv.get(`lofiban:${user.sub}`) || await kv.get(`ban:${user.sub}`) || await kv.get(`ipban:${getClientIp(request)}`)) return block("Your account is banned from LoFi.", 403);
        if (await kv.get("lofi:closed")) return block("LoFi is paused by the owner. Try again later.", 403);
      }
      await writeJson(kv, `lofiuser:${user.sub}`, { uid: user.sub, email: user.email || "", email_verified: user.email_verified === true, name: user.name || "", lastSeen: Date.now() });
      if (path === "/api/lofi/me") return json({ owner, super: isSuperId(user.sub) });
      if (path === "/api/lofi/image" && request.method === "POST") return lofiImage(request, env, user.sub, owner);
      if (path.startsWith("/api/lofi/owner/")) return owner ? lofiOwnerApi(request, kv, url, user.sub) : json({ error: "Owner access required" }, 403);
      if (path === "/api/ai" && request.method === "POST") return limitedAi(new Request(request, { headers }), env, ctx, user.sub, owner);
    }
    return app.fetch(new Request(request, { headers }), env, ctx);
  }
};
