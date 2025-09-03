document.addEventListener("DOMContentLoaded", () => {
    const state = {
        username: null,
        ws: null,
        isConnecting: false,
        reconnectDelayMs: 1000,
        maxReconnectDelayMs: 15000,
    };

    const welcomeScreen = document.getElementById("welcome-screen");
    const chatScreen = document.getElementById("chat-screen");
    const welcomeForm = document.getElementById("welcome-form");
    const usernameInput = document.getElementById("username");
    const currentUser = document.getElementById("current-user");
    const connectionStatus = document.getElementById("connection-status");
    const chatForm = document.getElementById("chat-form");
    const messageInput = document.getElementById("message-input");
    const messagesEl = document.getElementById("messages");
    const chatListEl = document.getElementById("chat-list");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("overlay");

    function setConnectionStatus(status) {
        connectionStatus.dataset.status = status;
        const text = status.charAt(0).toUpperCase() + status.slice(1);
        connectionStatus.textContent = `● ${text}`;
    }

    function renderUsers(users) {
        const list = document.getElementById("user-list");
        if (!list) return;
        list.innerHTML = "";
        const others = users.filter(u => u !== state.username);
        others.sort((a, b) => a.localeCompare(b));
        for (const u of others) {
            const li = document.createElement("li");
            li.textContent = u;
            li.dataset.username = u;
            li.addEventListener("click", () => startPrivateChat(u));
            list.appendChild(li);
        }
    }

    function startPrivateChat(peer) {
        state.activePeer = peer;
        const title = document.getElementById("chat-title");
        const subtitle = document.getElementById("chat-subtitle");
        if (title) title.textContent = peer;
        if (subtitle) subtitle.textContent = "Direct message";
        messagesEl.innerHTML = "";
        bumpChat(peer);
        // Close sidebar on mobile after selecting a chat
        if (window.innerWidth <= 800) {
            closeSidebar();
        }
    }

    function appendMessage({ author, text, outgoing, timestamp }) {
        const row = document.createElement("li");
        row.className = `message-row ${outgoing ? "outgoing" : "incoming"}`;

        const bubble = document.createElement("div");
        bubble.className = `message ${outgoing ? "outgoing" : ""}`;

        const authorEl = document.createElement("span");
        authorEl.className = "author";
        authorEl.textContent = author;

        const textEl = document.createElement("span");
        textEl.className = "text";
        textEl.textContent = text;

        const metaEl = document.createElement("span");
        metaEl.className = "meta";
        metaEl.textContent = timestamp ? new Date(timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();

        bubble.appendChild(authorEl);
        bubble.appendChild(textEl);
        bubble.appendChild(metaEl);
        row.appendChild(bubble);
        messagesEl.appendChild(row);
        messagesEl.scrollTop = messagesEl.scrollHeight;
        const peer = outgoing ? state.activePeer : author;
        if (peer) bumpChat(peer);
    }

    const recentChats = new Map(); // peer -> lastTimestamp
    function bumpChat(peer) {
        const now = Date.now();
        recentChats.set(peer, now);
        renderChatList();
    }
    function renderChatList() {
        if (!chatListEl) return;
        chatListEl.innerHTML = "";
        const items = Array.from(recentChats.entries()).sort((a, b) => b[1] - a[1]);
        for (const [peer, ts] of items) {
            const li = document.createElement("li");
            li.textContent = `${peer}`;
            li.dataset.username = peer;
            if (state.activePeer === peer) li.style.background = "#202c33";
            li.addEventListener("click", () => startPrivateChat(peer));
            chatListEl.appendChild(li);
        }
    }

    function toggleSidebar() {
        if (sidebar.classList.contains("open")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    }

    function openSidebar() {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    }

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    function connectWebSocket() {
        if (state.isConnecting || state.ws) return;
        state.isConnecting = true;
        setConnectionStatus("connecting");

        const protocol = location.protocol === "https:" ? "wss" : "ws";
        const wsUrl = `${protocol}://${location.host}/ws?username=${encodeURIComponent(state.username)}`;
        const ws = new WebSocket(wsUrl);
        state.ws = ws;

        ws.onopen = () => {
            state.isConnecting = false;
            state.reconnectDelayMs = 1000;
            setConnectionStatus("connected");
            // Request user list on connect
            ws.send(JSON.stringify({ type: "list" }));
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data && data.type === "users" && Array.isArray(data.users)) {
                    renderUsers(data.users);
                    return;
                }
                if (data && data.type === "presence") {
                    // refresh users list
                    ws.send(JSON.stringify({ type: "list" }));
                    return;
                }
                if (data && (data.author || data.content)) {
                    appendMessage({
                        author: data.author || "",
                        text: data.content || String(event.data),
                        outgoing: data.author === state.username,
                        timestamp: data.created_at || Date.now(),
                    });
                    return;
                }
            } catch (_) {
                // Fallback: plain text
                appendMessage({ author: "Server", text: event.data, outgoing: false });
            }
        };

        ws.onclose = () => {
            setConnectionStatus("disconnected");
            state.ws = null;
            state.isConnecting = false;
            scheduleReconnect();
        };

        ws.onerror = () => {
            ws.close();
        };
    }

    function scheduleReconnect() {
        if (!state.username) return;
        const delay = Math.min(state.reconnectDelayMs, state.maxReconnectDelayMs);
        state.reconnectDelayMs = Math.min(delay * 2, state.maxReconnectDelayMs);
        setTimeout(connectWebSocket, delay);
    }

    welcomeForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const username = usernameInput.value.trim();
        if (!username) return;
        state.username = username;
        currentUser.textContent = `@${username}`;
        welcomeScreen.classList.add("hidden");
        chatScreen.classList.remove("hidden");
        connectWebSocket();
        appendMessage({ author: "System", text: `Welcome, ${username}!`, outgoing: false });
    });

    // Mobile sidebar toggle
    if (sidebarToggle) {
        sidebarToggle.addEventListener("click", toggleSidebar);
    }
    if (overlay) {
        overlay.addEventListener("click", closeSidebar);
    }

    chatForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = messageInput.value.trim();
        if (!text) return;
        if (state.ws && state.ws.readyState === WebSocket.OPEN) {
            if (state.activePeer) {
                state.ws.send(JSON.stringify({ type: "message", to: state.activePeer, content: text }));
                appendMessage({ author: state.username || "Me", text, outgoing: true });
            } else {
                appendMessage({ author: "System", text: "Select a user to start a chat", outgoing: false });
                return;
            }
        } else {
            appendMessage({ author: "System", text: "Disconnected. Message not sent.", outgoing: false });
            return;
        }
        messageInput.value = "";
        messageInput.focus();
    });
});