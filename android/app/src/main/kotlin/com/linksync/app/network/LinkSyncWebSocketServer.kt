package com.linksync.app.network

import android.util.Log
import com.linksync.app.services.LinkSyncForegroundService
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import java.net.InetSocketAddress
import java.util.concurrent.CopyOnWriteArrayList

class LinkSyncWebSocketServer(
    port: Int,
    private val service: LinkSyncForegroundService
) : WebSocketServer(InetSocketAddress(port)) {

    companion object {
        private const val TAG = "LinkSyncWSS"
    }

    private val json = Json { ignoreUnknownKeys = true }
    private val connectedClients = CopyOnWriteArrayList<WebSocket>()

    val clientCount: Int
        get() = connectedClients.size

    override fun onStart() {
        Log.i(TAG, "WebSocket server started on port $port")
        connectionLostTimeout = 30
    }

    override fun onOpen(conn: WebSocket?, handshake: ClientHandshake?) {
        if (conn != null) {
            connectedClients.add(conn)
            Log.i(TAG, "New client connected: ${conn.remoteSocketAddress}")
            service.onClientConnected(conn)
        }
    }

    override fun onClose(conn: WebSocket?, code: Int, reason: String?, remote: Boolean) {
        if (conn != null) {
            connectedClients.remove(conn)
            Log.i(TAG, "Client disconnected: ${conn.remoteSocketAddress}, reason: $reason")
            service.onClientDisconnected()
        }
    }

    override fun onMessage(conn: WebSocket?, message: String?) {
        if (message == null || conn == null) return
        try {
            val envelope = json.decodeFromString<WebSocketEnvelope>(message)
            service.handleIncomingWebSocketMessage(envelope.type, envelope.data)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to parse incoming WebSocket message: $message", e)
        }
    }

    override fun onError(conn: WebSocket?, ex: Exception?) {
        Log.e(TAG, "WebSocket error on connection: ${conn?.remoteSocketAddress}", ex)
    }

    fun broadcastEvent(type: String, dataJson: String) {
        val message = json.encodeToString(WebSocketEnvelope(type = type, data = dataJson))
        for (client in connectedClients) {
            if (client.isOpen) {
                try {
                    client.send(message)
                } catch (e: Exception) {
                    Log.e(TAG, "Error sending to client", e)
                }
            }
        }
    }

    fun sendToClient(conn: WebSocket, type: String, dataJson: String) {
        if (conn.isOpen) {
            val message = json.encodeToString(WebSocketEnvelope(type = type, data = dataJson))
            try {
                conn.send(message)
            } catch (e: Exception) {
                Log.e(TAG, "Error sending message to specific client", e)
            }
        }
    }
}
