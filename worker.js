<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>LoFi — Sylkin</title>
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: #0b0c0e;
      color: #e4e4e7;
      font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .app {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      max-width: 720px;
      margin: 0 auto;
      background: #0b0c0e;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: #111216;
      border-bottom: 1px solid #262832;
      flex-shrink: 0;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .back-btn {
      color: #94a3b8;
      text-decoration: none;
      font-size: 14px;
      padding: 6px 10px;
      border-radius: 8px;
      background: #181a20;
      border: 1px solid #262832;
    }
    .brand h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #fff;
      line-height: 1.2;
    }
    .brand span {
      font-size: 11px;
      color: #22d3ee;
      display: block;
    }
    .header-actions {
      display: flex;
      gap: 8px;
    }
    .btn-sm {
      background: #181a20;
      color: #e4e4e7;
      border: 1px solid #262832;
      border-radius: 8px;
      padding: 7px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-sm:active {
      background: #262832;
    }
    #chat {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      -webkit-overflow-scrolling: touch;
    }
    .empty-state {
      margin: auto;
      text-align: center;
      color: #94a3b8;
      padding: 24px;
    }
    .empty-state h2 {
      margin: 0 0 6px;
      color: #fff;
      font-size: 20px;
    }
    .empty-state p {
      margin: 0;
      font-size: 14px;
    }
    .msg {
      max-width: 82%;
      padding: 11px 14px;
      border-radius: 16px;
      font-size: 15px;
      line-height: 1.45;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .msg.user {
      align-self: flex-end;
      background: #22d3ee;
      color: #0b0c0e;
      font-weight: 500;
      border-bottom-right-radius: 4px;
    }
    .msg.assistant {
      align-self: flex-start;
      background: #16181f;
      color: #e4e4e7;
      border: 1px solid #262832;
      border-bottom-left-radius: 4px;
    }
    .msg.typing {
      color: #94a3b8;
      font-style: italic;
    }
    .composer {
      display: flex;
      gap: 8px;
      padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
      background: #111216;
      border-top: 1px solid #262832;
      flex-shrink: 0;
    }
    #input {
      flex: 1;
      background: #181a20;
      color: #fff;
      border: 1px solid #262832;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 16px; /* prevents iOS zoom on focus */
      outline: none;
    }
    #input:focus {
      border-color: #22d3ee;
    }
    #sendBtn {
      background: #22d3ee;
      color: #0b0c0e;
      border: none;
      border-radius: 12px;
      padding: 0 18px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    #sendBtn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    /* Memory Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.72);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 50;
    }
    .modal-backdrop.open {
      display: flex;
    }
    .modal {
      width: 100%;
      max-width: 460px;
      background: #111216;
      border: 1px solid #262832;
      border-radius: 16px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .modal h3 {
      margin: 0;
      font-size: 16px;
      color: #fff;
    }
    .modal p {
      margin: 0;
      font-size: 13px;
      color: #94a3b8;
    }
    .modal textarea {
      width: 100%;
      min-height: 120px;
      background: #181a20;
      color: #fff;
      border: 1px solid #262832;
      border-radius: 10px;
      padding: 10px 12px;
      font-family: inherit;
      font-size: 14px;
      resize: vertical;
      outline: none;
    }
    .modal textarea:focus {
      border-color: #22d3ee;
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .btn-primary {
      background: #22d3ee;
      color: #0b0c0e;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="app">
    <header>
      <div class="header-left">
        <a href="/" class="back-btn">← Sylkin</a>
        <div class="brand">
          <h1>LoFi</h1>
          <span>AI Assistant</span>
        </div>
      </div>
      <div class="header-actions">
        <button class="btn-sm" id="memoryBtn" type="button">Memory</button>
        <button class="btn-sm" id="newChatBtn" type="button">New Chat</button>
      </div>
    </header>

    <main id="chat">
      <div class="empty-state" id="emptyState">
        <h2>Hey! I'm LoFi</h2>
        <p>Send a message to start</p>
      </div>
    </main>

    <form class="composer" id="form" autocomplete="off">
      <input id="input" type="text" placeholder="Ask LoFi..." />
      <button id="sendBtn" type="submit">Send</button>
    </form>
  </div>

  <!-- Long-Term Memory Modal -->
  <div class="modal-backdrop" id="memoryModal">
    <div class="modal">
      <h3>LoFi Memory</h3>
      <p>Add facts or preferences you want LoFi to always remember about you.</p>
      <textarea id="memoryInput" placeholder="Example: My name is... I like..."></textarea>
      <div class="modal-actions">
        <button class="btn-sm" id="closeMemoryBtn" type="button">Cancel</button>
        <button class="btn-primary" id="saveMemoryBtn" type="button">Save</button>
      </div>
    </div>
  </div>

  <script>
    const chatEl = document.getElementById("chat");
    const form = document.getElementById("form");
    const input = document.getElementById("input");
    const sendBtn = document.getElementById("sendBtn");
    const newChatBtn = document.getElementById("newChatBtn");
    const memoryBtn = document.getElementById("memoryBtn");
    const memoryModal = document.getElementById("memoryModal");
    const memoryInput = document.getElementById("memoryInput");
    const closeMemoryBtn = document.getElementById("closeMemoryBtn");
    const saveMemoryBtn = document.getElementById("saveMemoryBtn");

    // Ensure a persistent user ID exists on mobile (falls back to guest ID if not logged in)
    function getUserId() {
      let uid = localStorage.getItem("sylkin_uid");
      if (!uid) {
        uid = "guest_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem("sylkin_uid", uid);
      }
      return uid;
    }

    const USER_ID = getUserId();
    const HISTORY_KEY = `lofi_local_history_${USER_ID}`;
    let chatMessages = [];
    let isSending = false;

    function saveLocalHistory() {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(chatMessages.slice(-40)));
      } catch {}
    }

    function renderMessages() {
      chatEl.innerHTML = "";
      if (chatMessages.length === 0) {
        chatEl.innerHTML = `
          <div class="empty-state">
            <h2>Hey! I'm LoFi</h2>
            <p>Send a message to start</p>
          </div>`;
        return;
      }
      for (const m of chatMessages) {
        const div = document.createElement("div");
        div.className = `msg ${m.role}`;
        div.textContent = m.content;
        chatEl.appendChild(div);
      }
      chatEl.scrollTop = chatEl.scrollHeight;
    }

    function addMessage(role, content) {
      chatMessages.push({ role, content, at: Date.now() });
      saveLocalHistory();
      renderMessages();
    }

    // Load saved chat history from Worker KV (fallback to localStorage)
    async function loadHistory() {
      try {
        const res = await fetch("/api/ai/history", {
          headers: { "X-User-Id": USER_ID }
        });
        const data = await res.json();
        if (Array.isArray(data.history) && data.history.length > 0) {
          chatMessages = data.history;
          saveLocalHistory();
          renderMessages();
          return;
        }
      } catch {}

      try {
        const local = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
        if (Array.isArray(local) && local.length > 0) {
          chatMessages = local;
          renderMessages();
        }
      } catch {}
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSending) return;
      const text = input.value.trim();
      if (!text) return;

      const previousHistory = chatMessages.slice(-20).map((m) => ({
        role: m.role,
        content: m.content
      }));

      input.value = "";
      addMessage("user", text);

      isSending = true;
      sendBtn.disabled = true;

      const typingEl = document.createElement("div");
      typingEl.className = "msg assistant typing";
      typingEl.textContent = "Thinking...";
      chatEl.appendChild(typingEl);
      chatEl.scrollTop = chatEl.scrollHeight;

      try {
        const res = await fetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-Id": USER_ID
          },
          body: JSON.stringify({
            message: text,
            uid: USER_ID,
            history: previousHistory
          })
        });
        const data = await res.json();
        typingEl.remove();

        if (!res.ok) {
          addMessage("assistant", data.error || "Something went wrong.");
        } else {
          addMessage("assistant", data.reply || "I didn't catch that.");
        }
      } catch (err) {
        typingEl.remove();
        addMessage("assistant", "Network error. Please try again.");
      } finally {
        isSending = false;
        sendBtn.disabled = false;
      }
    });

    newChatBtn.addEventListener("click", () => {
      if (!confirm("Start a new chat? This clears your current screen.")) return;
      chatMessages = [];
      saveLocalHistory();
      renderMessages();
    });

    // Memory modal controls
    memoryBtn.addEventListener("click", async () => {
      memoryModal.classList.add("open");
      try {
        const res = await fetch("/api/ai/memory", {
          headers: { "X-User-Id": USER_ID }
        });
        const data = await res.json();
        memoryInput.value = data.memory || "";
      } catch {}
    });

    closeMemoryBtn.addEventListener("click", () => {
      memoryModal.classList.remove("open");
    });

    saveMemoryBtn.addEventListener("click", async () => {
      const memory = memoryInput.value.trim();
      saveMemoryBtn.disabled = true;
      try {
        await fetch("/api/ai/memory", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-Id": USER_ID
          },
          body: JSON.stringify({ memory })
        });
        memoryModal.classList.remove("open");
      } catch {
        alert("Failed to save memory.");
      } finally {
        saveMemoryBtn.disabled = false;
      }
    });

    loadHistory();
  </script>
</body>
</html>
