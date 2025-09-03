# Go Chat

A simple real-time chat application built with Go and WebSockets. This project serves as a demonstration of building a backend with Go, handling WebSocket connections for real-time communication, and creating a responsive, mobile-first user interface with vanilla HTML, CSS, and JavaScript.

## Features

- **Real-time Messaging:** Instantly send and receive messages with other users.
- **User Presence:** See who is currently online.
- **Private Chats:** Start one-on-one conversations with other users.
- **Responsive UI:** A clean and modern user interface that works on both desktop and mobile devices.
- **Mobile-First Design:** The UI is designed to provide a seamless experience on mobile devices first, then adapts to larger screens.

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- [Go](https://golang.org/doc/install) (version 1.18 or later)

### Installation

1. **Clone the repository:**
   ```sh
   git clone https://github.com/your-username/ChatApp-in-GO.git
   cd ChatApp-in-GO
   ```

2. **Run the server:**
   ```sh
   go run cmd/server/main.go
   ```

3. **Open the application:**
   Open your web browser and navigate to `http://localhost:8080`.

## API Documentation

The application uses a WebSocket-based API for real-time communication. All messages are sent and received as JSON objects.

### Connection

To connect to the WebSocket server, establish a connection to the following endpoint with your chosen username as a query parameter:

`ws://localhost:8080/ws?username=your_username`

### Message Types

There are two main categories of messages: **client-to-server** and **server-to-client**.

#### Client-to-Server Messages

These are messages that the client sends to the server.

- **`list`**: Requests the list of currently connected users.
  ```json
  {
    "type": "list"
  }
  ```

- **`message`**: Sends a private message to another user.
  ```json
  {
    "type": "message",
    "to": "recipient_username",
    "content": "Your message here"
  }
  ```

#### Server-to-Client Messages

These are messages that the server sends to the client.

- **`users`**: Provides the list of all currently connected users. This is sent in response to a `list` request or when a user joins or leaves.
  ```json
  {
    "type": "users",
    "users": ["user1", "user2", "user3"]
  }
  ```

- **`presence`**: A notification that a user has either connected or disconnected. Clients should re-request the user list upon receiving this message.
  ```json
  {
    "type": "presence"
  }
  ```

- **`message`**: A message from another user.
  ```json
  {
    "type": "message",
    "author": "sender_username",
    "content": "The message content",
    "created_at": "2025-09-03T12:00:00Z"
  }
  ```

## Folder Structure

```
.
├── cmd/server/main.go      # Main application entry point
├── internal/
│   ├── db/database.go        # (If used) Database connection and queries
│   ├── handlers/             # HTTP handlers
│   ├── models/               # Go structs for data models (User, Message, etc.)
│   ├── server/               # Server setup, routing, and configuration
│   └── websocket/            # WebSocket connection management and message handling
├── ui/                       # Frontend files
│   ├── index.html            # Main HTML file
│   ├── script.js             # JavaScript for the frontend
│   └── styles.css            # CSS for styling the frontend
├── go.mod                    # Go module definition
├── go.sum                    # Go module checksums
└── README.md                 # This file
```