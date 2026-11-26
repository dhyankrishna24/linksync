package com.linksync.app.network

import kotlinx.serialization.Serializable

@Serializable
data class DeviceInfo(
    val id: String,
    val name: String,
    val model: String,
    val androidVersion: String,
    val ip: String,
    val httpPort: Int = 8080,
    val wsPort: Int = 8088,
    val batteryLevel: Int = 0,
    val isCharging: Boolean = false,
    val chargingType: String = "none",
    val wifiSsid: String = "Unknown",
    val wifiSignalLevel: Int = 0,
    val carrierName: String = "Unknown",
    val networkType: String = "Unknown",
    val ringerMode: String = "normal", // normal, vibrate, silent
    val isDndActive: Boolean = false,
    val paired: Boolean = false,
    val connected: Boolean = false
)

@Serializable
data class TelemetryUpdate(
    val batteryLevel: Int,
    val isCharging: Boolean,
    val chargingType: String,
    val wifiSsid: String,
    val wifiSignalLevel: Int,
    val carrierName: String,
    val networkType: String,
    val ringerMode: String
)

@Serializable
data class NotificationPayload(
    val id: String,
    val key: String,
    val packageName: String,
    val appName: String,
    val title: String,
    val text: String,
    val subText: String? = null,
    val timestamp: Long,
    val canReply: Boolean = false
)

@Serializable
data class SmsMessagePayload(
    val id: String,
    val threadId: String,
    val address: String,
    val contactName: String? = null,
    val body: String,
    val date: Long,
    val type: String, // inbox, sent, draft
    val read: Boolean = true
)

@Serializable
data class SmsThreadPayload(
    val threadId: String,
    val address: String,
    val contactName: String? = null,
    val snippet: String,
    val date: Long,
    val unreadCount: Int = 0
)

@Serializable
data class SmsSendRequest(
    val address: String,
    val message: String
)

@Serializable
data class CallLogPayload(
    val id: String,
    val number: String,
    val name: String? = null,
    val type: String, // incoming, outgoing, missed, rejected
    val date: Long,
    val durationSeconds: Long
)

@Serializable
data class CallStatePayload(
    val state: String, // ringing, offhook, idle
    val incomingNumber: String? = null,
    val callerName: String? = null,
    val timestamp: Long = System.currentTimeMillis()
)

@Serializable
data class DialRequest(
    val number: String
)

@Serializable
data class ClipboardPayload(
    val text: String,
    val timestamp: Long = System.currentTimeMillis(),
    val source: String = "phone" // phone or desktop
)

@Serializable
data class ContactPayload(
    val id: String,
    val name: String,
    val phoneNumber: String,
    val email: String? = null
)

@Serializable
data class PhotoPayload(
    val id: String,
    val displayName: String,
    val dateTaken: Long,
    val sizeBytes: Long,
    val mimeType: String,
    val width: Int,
    val height: Int,
    val thumbnailUrl: String,
    val fullUrl: String
)

@Serializable
data class MediaPlaybackPayload(
    val isPlaying: Boolean,
    val trackTitle: String,
    val artist: String,
    val album: String,
    val durationMs: Long = 0,
    val positionMs: Long = 0
)

@Serializable
data class TouchEventPayload(
    val action: String, // tap, swipe, back, home
    val x: Float = 0f,
    val y: Float = 0f,
    val endX: Float = 0f,
    val endY: Float = 0f
)

@Serializable
data class WebSocketEnvelope(
    val type: String,
    val data: String // JSON payload
)
