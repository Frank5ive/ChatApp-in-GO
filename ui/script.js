document.addEventListener("DOMContentLoaded", () => {
    const state = {
        username: null,
        ws: null,
        isConnecting: false,
        reconnectDelayMs: 1000,
        maxReconnectDelayMs: 15000,
        activePeer: null,
        recentChats: new Map(),
    };

    const ui = {
        welcomeScreen: document.getElementById("welcome-screen"),
        chatScreen: document.getElementById("chat-screen"),
        welcomeForm: document.getElementById("welcome-form"),
        usernameInput: document.getElementById("username"),
        currentUser: document.getElementById("current-user"),
        connectionStatus: document.getElementById("connection-status"),
        chatForm: document.getElementById("chat-form"),
        messageInput: document.getElementById("message-input"),
        messagesEl: document.getElementById("messages"),
        chatListEl: document.getElementById("chat-list"),
        userListEl: document.getElementById("user-list"),
        chatTitle: document.getElementById("chat-title"),
        chatSubtitle: document.getElementById("chat-subtitle"),
        chatListView: document.getElementById("chat-list-view"),
        chatBoxView: document.getElementById("chat-box-view"),
        backToListBtn: document.getElementById("back-to-list"),
    };

    const tabs = {
        users: document.getElementById("tab-users"),
        chats: document.getElementById("tab-chats"),
    };

    function setView(view) {
        if (window.innerWidth > 800) return;

        if (view === 'chat') {
            ui.chatListView.classList.add('slide-out');
            ui.chatBoxView.classList.add('slide-in');
            ui.chatBoxView.style.display = 'flex';
            ui.backToListBtn.style.display = 'block';
        } else { // 'list'
            ui.chatListView.classList.remove('slide-out');
            ui.chatBoxView.classList.remove('slide-in');
            // Give the animation time to complete before hiding the element
            setTimeout(() => {
                if (!ui.chatBoxView.classList.contains('slide-in')) {
                    ui.chatBoxView.style.display = 'none';
                }
            }, 300);
            ui.backToListBtn.style.display = 'none';
        }
    }

    function setConnectionStatus(status) {
        ui.connectionStatus.dataset.status = status;
        const text = status.charAt(0).toUpperCase() + status.slice(1);
        ui.connectionStatus.textContent = text;
    }

    function renderUsers(users) {
        if (!ui.userListEl) return;
        ui.userListEl.innerHTML = "";
        const others = users.filter(u => u !== state.username);
        others.sort((a, b) => a.localeCompare(b));
        for (const u of others) {
            const li = document.createElement("li");
            li.textContent = u;
            li.dataset.username = u;
            li.addEventListener("click", () => startPrivateChat(u));
            ui.userListEl.appendChild(li);
        }
    }

    function startPrivateChat(peer) {
        state.activePeer = peer;
        if (ui.chatTitle) ui.chatTitle.textContent = peer;
        if (ui.chatSubtitle) ui.chatSubtitle.textContent = "Direct message";
        ui.messagesEl.innerHTML = "";
        bumpChat(peer);
        renderChatList();
        setView('chat');
    }

    function appendMessage({ author, text, outgoing, timestamp }) {
        const row = document.createElement("li");
        row.className = `message-row ${outgoing ? "outgoing" : "incoming"}`;

        const bubble = document.createElement("div");
        bubble.className = `message ${outgoing ? "outgoing" : "incoming"}`;

        if (!outgoing) {
            const authorEl = document.createElement("span");
            authorEl.className = "author";
            authorEl.textContent = author;
            bubble.appendChild(authorEl);
        }

        const textEl = document.createElement("span");
        textEl.className = "text";
        textEl.textContent = text;

        const metaEl = document.createElement("span");
        metaEl.className = "meta";
        metaEl.textContent = timestamp ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        bubble.appendChild(textEl);
        bubble.appendChild(metaEl);
        row.appendChild(bubble);
        ui.messagesEl.appendChild(row);
        ui.messagesEl.scrollTop = ui.messagesEl.scrollHeight;

        const peer = outgoing ? state.activePeer : author;
        if (peer && peer !== state.username) bumpChat(peer);
    }

    function bumpChat(peer) {
        const now = Date.now();
        state.recentChats.set(peer, now);
        renderChatList();
    }

    function renderChatList() {
        if (!ui.chatListEl) return;
        const items = Array.from(state.recentChats.entries()).sort((a, b) => b[1] - a[1]);
        
        // Mark all items for removal
        const userlis = ui.userListEl.querySelectorAll('li');
        userlis.forEach(li => li.classList.remove('active'));

        const chatlis = ui.chatListEl.querySelectorAll('li');
        chatlis.forEach(li => li.classList.remove('active'));

        for (const [peer] of items) {
            let li = ui.chatListEl.querySelector(`[data-username='${peer}']`);
            if (!li) {
                li = document.createElement("li");
                li.dataset.username = peer;
                li.addEventListener("click", () => startPrivateChat(peer));
                ui.chatListEl.appendChild(li);
            }
            li.textContent = peer;

            if (state.activePeer === peer) {
                li.classList.add('active');
            }
        }
    }

    function connectWebSocket() {
        if (state.isConnecting || state.ws) return;
        state.isConnecting = true;
        setConnectionStatus("connecting");

        const protocol = location.protocol === "https:" ? "wss" : "ws";
        const wsUrl = `${protocol}://${location.host}/ws?username=${encodeURIComponent(state.username)}`;
        
        try {
            const ws = new WebSocket(wsUrl);
            state.ws = ws;

            ws.onopen = () => {
                state.isConnecting = false;
                state.reconnectDelayMs = 1000;
                setConnectionStatus("connected");
                ws.send(JSON.stringify({ type: "list" }));
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    handleWebSocketMessage(data, event.data);
                } catch (_) {
                    appendMessage({ author: "Server", text: event.data, outgoing: false });
                }
            };

            ws.onclose = () => {
                setConnectionStatus("disconnected");
                state.ws = null;
                state.isConnecting = false;
                scheduleReconnect();
            };

            ws.onerror = (err) => {
                console.error("WebSocket error:", err);
                ws.close();
            };
        } catch (error) {
            console.error("Failed to create WebSocket:", error);
            state.isConnecting = false;
            scheduleReconnect();
        }
    }

    function handleWebSocketMessage(data, rawData) {
        switch (data.type) {
            case "users":
                if (Array.isArray(data.users)) renderUsers(data.users);
                break;
            case "presence":
                if (state.ws) state.ws.send(JSON.stringify({ type: "list" }));
                break;
            default:
                if (data.author && data.content) {
                    if (data.author === state.username) {
                        return; // Don't append self-messages from the server
                    }
                    appendMessage({
                        author: data.author,
                        text: data.content,
                        outgoing: false,
                        timestamp: data.created_at || Date.now(),
                    });
                } else {
                    console.log(`Unknown message format: ${rawData}`)
                }
                break;
        }
    }

    function scheduleReconnect() {
        if (!state.username) return;
        const delay = Math.min(state.reconnectDelayMs, state.maxReconnectDelayMs);
        setTimeout(connectWebSocket, delay);
        state.reconnectDelayMs = Math.min(delay * 2, state.maxReconnectDelayMs);
    }

    function setActiveTab(tab) {
        if (!tabs.users || !tabs.chats) return;
        if (tab === 'users') {
            tabs.users.classList.add('active');
            tabs.users.setAttribute('aria-selected', 'true');
            tabs.chats.classList.remove('active');
            tabs.chats.setAttribute('aria-selected', 'false');
            if (ui.userListEl) ui.userListEl.style.display = '';
            if (ui.chatListEl) ui.chatListEl.style.display = 'none';
        } else {
            tabs.chats.classList.add('active');
            tabs.chats.setAttribute('aria-selected', 'true');
            tabs.users.classList.remove('active');
            tabs.users.setAttribute('aria-selected', 'false');
            if (ui.userListEl) ui.userListEl.style.display = 'none';
            if (ui.chatListEl) ui.chatListEl.style.display = '';
        }
    }

    const unreadCounts = new Map(); // peer -> count
    function incrementUnread(peer) {
        if (state.activePeer === peer) return;
        unreadCounts.set(peer, (unreadCounts.get(peer) || 0) + 1);
        updateChatBadges();
    }
    function clearUnread(peer) {
        unreadCounts.delete(peer);
        updateChatBadges();
    }
    function updateChatBadges() {
        if (!ui.chatListEl) return;
        const items = ui.chatListEl.querySelectorAll('li');
        items.forEach(li => {
            const peer = li.dataset.username;
            const count = unreadCounts.get(peer) || 0;
            let badge = li.querySelector('.badge');
            if (count > 0) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'badge';
                    li.appendChild(badge);
                }
                badge.textContent = count > 9 ? '9+' : String(count);
            } else if (badge) {
                badge.remove();
            }
        });
    }

    // Hook into appendMessage to bump unread
    const originalAppendMessage = appendMessage;
    appendMessage = function({ author, text, outgoing, timestamp }) {
        originalAppendMessage({ author, text, outgoing, timestamp });
        const peer = outgoing ? state.activePeer : author;
        if (!outgoing && peer) incrementUnread(peer);
    };

    // Clear unread when opening a chat
    const originalStartChat = startPrivateChat;
    startPrivateChat = function(peer) {
        originalStartChat(peer);
        clearUnread(peer);
        setActiveTab('chats');
    };

    // Defaults
    setActiveTab('users');

    // --- Event Listeners ---
    ui.welcomeForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const username = ui.usernameInput.value.trim();
        if (!username) return;
        state.username = username;
        ui.currentUser.textContent = `@${username}`;
        ui.welcomeScreen.classList.add("hidden");
        ui.chatScreen.classList.remove("hidden");
        setView('list');
        connectWebSocket();
    });

    ui.chatForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = ui.messageInput.value.trim();
        if (!text) return;

        if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
            appendMessage({ author: "System", text: "You are disconnected. Cannot send message.", outgoing: false });
            return;
        }

        if (!state.activePeer) {
            alert("Please select a user to start a chat.");
            return;
        }

        state.ws.send(JSON.stringify({ type: "message", to: state.activePeer, content: text }));
        appendMessage({ author: state.username || "Me", text, outgoing: true });
        ui.messageInput.value = "";
        ui.messageInput.focus();
    });

    ui.backToListBtn.addEventListener('click', () => {
        setView('list');
        state.activePeer = null;
        renderChatList();
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth > 800) {
            ui.chatListView.style.transform = 'translateX(0)';
            ui.chatBoxView.style.transform = 'translateX(0)';
            ui.chatBoxView.style.display = 'flex';
            ui.backToListBtn.style.display = 'none';
        } else {
            if (!state.activePeer) {
                setView('list');
            } else {
                setView('chat');
            }
        }
    });

    // Initial setup
    if (window.innerWidth <= 800) {
        setView('list');
    }
});
