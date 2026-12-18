const OWNER_UID = "nFFzJ6FrAXQ0uRv0tg0YWCJcwhd2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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
    <p class="sub">Work in progress — cat loading screen active.</p>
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

    if (normalizedPath === "/api/presence" && request.method === "POST") {
      const uid = request.headers.get("X-User-Id") || "";
      if (!uid) return jsonResponse({ error: "Missing X-User-Id" }, 400);

      const body = await request.json().catch(() => ({}));
      const ip = getClientIp(request);
      const country = request.cf?.country || "unknown";
      const now = Date.now();

      let ban = null;
      if (kv) {
        const rawBan = await kv.get(`ban:${uid}`);
        if (rawBan) ban = JSON.parse(rawBan);

        const ipKey = `ip:${uid}`;
        const existingIp = JSON.parse((await kv.get(ipKey)) || "null") || { currentIp: ip, logs: [] };
        existingIp.currentIp = ip;
        existingIp.logs = [{ ip, country, at: now }, ...(existingIp.logs || [])].slice(0, 20);
        await kv.put(ipKey, JSON.stringify(existingIp));

        await kv.put(`presence:${uid}`, JSON.stringify({
          uid,
          displayName: body.displayName || request.headers.get("X-User-Name") || "Member",
          avatarUrl: body.avatarUrl || request.headers.get("X-User-Avatar") || "",
          lastSeen: now
        }));
      }

      return jsonResponse({
        ok: true,
        banned: Boolean(ban),
        banReason: ban?.reason || ""
      });
    }

    if (normalizedPath === "/api/owner/bans" && request.method === "GET") {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);
      const bans = [];
      if (kv) {
        const list = await kv.list({ prefix: "ban:" });
        for (const k of list.keys) {
          const val = await kv.get(k.name);
          if (val) bans.push(JSON.parse(val));
        }
      }
      return jsonResponse({ bans });
    }

    if (normalizedPath === "/api/owner/ip" && request.method === "GET") {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);
      const targetUid = url.searchParams.get("targetUid") || "";
      if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
      const raw = kv ? await kv.get(`ip:${targetUid}`) : null;
      return jsonResponse(raw ? JSON.parse(raw) : { currentIp: null, logs: [] });
    }

    if (normalizedPath === "/api/owner/ban" && request.method === "POST") {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);
      const body = await request.json().catch(() => ({}));
      const targetUid = body.targetUid || "";
      if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
      const record = {
        uid: targetUid,
        reason: body.reason || "Banned by owner",
        bannedBy: OWNER_UID,
        createdAt: Date.now()
      };
      if (kv) await kv.put(`ban:${targetUid}`, JSON.stringify(record));
      return jsonResponse({ ok: true, ban: record });
    }

    if (normalizedPath === "/api/owner/unban" && request.method === "POST") {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);
      const body = await request.json().catch(() => ({}));
      const targetUid = body.targetUid || "";
      if (!targetUid) return jsonResponse({ error: "Missing targetUid" }, 400);
      if (kv) await kv.delete(`ban:${targetUid}`);
      return jsonResponse({ ok: true });
    }

    if (normalizedPath === "/api/owner/clear-chat" && request.method === "POST") {
      if (!requireOwner(request)) return jsonResponse({ error: "Forbidden" }, 403);
      const body = await request.json().catch(() => ({}));
      const targetUid = body.targetUid || "";
      if (kv && targetUid) await kv.delete(`ai_chat:${targetUid}`);
      return jsonResponse({ ok: true });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
