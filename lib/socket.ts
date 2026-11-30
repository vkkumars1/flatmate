// The socket.io connection used for live chat.
// There is only one socket for the whole app, and it always uses the latest access token.

import { io, type Socket } from 'socket.io-client'
import { getAccessToken, subscribeToAccessToken } from './api'

// Socket server address. Falls back to the API address, and drops any trailing slash.
const URL = (process.env.NEXT_PUBLIC_SOCKET_URL ?? process.env.NEXT_PUBLIC_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')
let socket: Socket | null = null

// When the access token changes, update the socket to match.
// No token means the user logged out, so we disconnect.
// A new token while connected means we reconnect, so the server sees the fresh token.
subscribeToAccessToken((token) => {
  if (!socket) return
  socket.auth = { token }
  if (!token) {
    socket.disconnect()
  } else if (socket.connected) {
    socket.disconnect()
    socket.connect()
  }
})

/**
 * Returns the shared socket, creating it the first time.
 * If the socket exists but has dropped, it reconnects with the current token.
 */
export function getSocket(): Socket {
  if (socket) {
    if (!socket.connected && !socket.active) {
      socket.auth = { token: getAccessToken() }
      socket.connect()
    }
    return socket
  }
  socket = io(URL, {
    auth: { token: getAccessToken() },
    autoConnect: true,
    transports: ['websocket', 'polling'],
    withCredentials: true,
  })
  return socket
}

/** Closes the socket and forgets it. Used on logout. */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}
