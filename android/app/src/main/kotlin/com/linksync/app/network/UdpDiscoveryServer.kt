package com.linksync.app.network

import android.util.Log
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.util.concurrent.atomic.AtomicBoolean

class UdpDiscoveryServer(
    private val port: Int = 53535,
    private val getDeviceInfo: () -> DeviceInfo
) {
    companion object {
        private const val TAG = "UdpDiscovery"
    }

    private val running = AtomicBoolean(false)
    private var socket: DatagramSocket? = null
    private var thread: Thread? = null
    private val json = Json { ignoreUnknownKeys = true }

    @Serializable
    data class DiscoveryPing(
        val type: String = "LINKSYNC_DISCOVERY_PING",
        val client: String = "desktop"
    )

    @Serializable
    data class DiscoveryPong(
        val type: String = "LINKSYNC_DISCOVERY_PONG",
        val device: DeviceInfo
    )

    fun start() {
        if (running.getAndSet(true)) return

        thread = Thread({
            try {
                socket = DatagramSocket(port).apply {
                    broadcast = true
                    reuseAddress = true
                }
                Log.i(TAG, "UDP Discovery server listening on port $port")

                val buffer = ByteArray(1024)
                while (running.get()) {
                    val packet = DatagramPacket(buffer, buffer.size)
                    socket?.receive(packet)

                    val receivedText = String(packet.data, 0, packet.length).trim()
                    if (receivedText.contains("LINKSYNC_DISCOVERY")) {
                        val response = DiscoveryPong(device = getDeviceInfo())
                        val responseBytes = json.encodeToString(response).toByteArray()
                        val replyPacket = DatagramPacket(
                            responseBytes,
                            responseBytes.size,
                            packet.address,
                            packet.port
                        )
                        socket?.send(replyPacket)
                        Log.d(TAG, "Replied to discovery ping from ${packet.address}")
                    }
                }
            } catch (e: Exception) {
                if (running.get()) {
                    Log.e(TAG, "UDP Discovery server error", e)
                }
            } finally {
                socket?.close()
                socket = null
            }
        }, "LinkSync-UDP-Discovery").apply { isDaemon = true; start() }
    }

    fun stop() {
        running.set(false)
        try {
            socket?.close()
        } catch (_: Exception) {}
        thread?.interrupt()
        thread = null
    }
}
