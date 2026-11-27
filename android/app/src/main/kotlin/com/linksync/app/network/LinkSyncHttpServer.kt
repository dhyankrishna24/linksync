package com.linksync.app.network

import android.os.Environment
import android.util.Log
import com.linksync.app.features.*
import com.linksync.app.services.LinkSyncForegroundService
import com.linksync.app.services.NotificationCollectorService
import fi.iki.elonen.NanoHTTPD
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream

class LinkSyncHttpServer(
    port: Int,
    private val service: LinkSyncForegroundService
) : NanoHTTPD(port) {

    companion object {
        private const val TAG = "LinkSyncHttp"
    }

    private val json = Json { ignoreUnknownKeys = true }
    private val smsHelper = SmsHelper(service)
    private val callHelper = CallHelper(service)
    private val contactHelper = ContactHelper(service)
    private val mediaHelper = MediaHelper(service)
    private val deviceControl = DeviceControlHelper(service)

    override fun serve(session: IHTTPSession): Response {
        val uri = session.uri
        val method = session.method

        // Enable CORS & Private Network Access for all requests
        val response = try {
            handleRequest(session, uri, method)
        } catch (e: Exception) {
            Log.e(TAG, "Error handling HTTP request $uri", e)
            newFixedLengthResponse(Response.Status.INTERNAL_ERROR, "application/json", "{\"error\":\"${e.message}\"}")
        }

        response.addHeader("Access-Control-Allow-Origin", "*")
        response.addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        response.addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Range, X-Requested-With, Access-Control-Request-Private-Network")
        response.addHeader("Access-Control-Allow-Private-Network", "true")
        response.addHeader("Access-Control-Max-Age", "86400")
        return response
    }

    private fun handleRequest(session: IHTTPSession, uri: String, method: Method): Response {
        if (method == Method.OPTIONS) {
            val preflight = newFixedLengthResponse(Response.Status.OK, "text/plain", "OK")
            preflight.addHeader("Access-Control-Allow-Origin", "*")
            preflight.addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            preflight.addHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Range, X-Requested-With, Access-Control-Request-Private-Network")
            preflight.addHeader("Access-Control-Allow-Private-Network", "true")
            return preflight
        }

        return when {
            // Status & Info
            uri == "/api/status" -> {
                val info = service.getDeviceInfo()
                jsonResponse(json.encodeToString(info))
            }

            // Clipboard
            uri == "/api/clipboard" && method == Method.GET -> {
                val clipText = service.getClipboardText()
                jsonResponse(json.encodeToString(ClipboardPayload(text = clipText)))
            }
            uri == "/api/clipboard" && method == Method.POST -> {
                val body = getBodyText(session)
                val payload = json.decodeFromString<ClipboardPayload>(body)
                service.setClipboardTextFromDesktop(payload.text)
                jsonResponse("{\"success\":true}")
            }

            // Notifications
            uri == "/api/notifications" && method == Method.GET -> {
                val notifs = NotificationCollectorService.instance?.getActiveNotificationList() ?: emptyList()
                jsonResponse(json.encodeToString(notifs))
            }
            uri == "/api/notifications/dismiss" && method == Method.POST -> {
                val key = session.parms["key"] ?: ""
                val success = NotificationCollectorService.instance?.dismissNotificationByKey(key) ?: false
                jsonResponse("{\"success\":$success}")
            }
            uri == "/api/notifications/reply" && method == Method.POST -> {
                val body = getBodyText(session)
                val map = parseFormOrJson(body)
                val key = map["key"] ?: ""
                val message = map["message"] ?: ""
                val success = NotificationCollectorService.instance?.replyToNotification(key, message) ?: false
                jsonResponse("{\"success\":$success}")
            }

            // SMS
            uri == "/api/sms/threads" && method == Method.GET -> {
                val threads = smsHelper.getAllThreads()
                jsonResponse(json.encodeToString(threads))
            }
            uri.startsWith("/api/sms/messages") && method == Method.GET -> {
                val threadId = session.parms["threadId"] ?: ""
                val messages = smsHelper.getMessagesForThread(threadId)
                jsonResponse(json.encodeToString(messages))
            }
            uri == "/api/sms/send" && method == Method.POST -> {
                val body = getBodyText(session)
                val req = json.decodeFromString<SmsSendRequest>(body)
                val success = smsHelper.sendSms(req.address, req.message)
                jsonResponse("{\"success\":$success}")
            }

            // Calls
            uri == "/api/calls" && method == Method.GET -> {
                val logs = callHelper.getCallLogs()
                jsonResponse(json.encodeToString(logs))
            }
            uri == "/api/calls/dial" && method == Method.POST -> {
                val body = getBodyText(session)
                val req = json.decodeFromString<DialRequest>(body)
                val success = callHelper.dialNumber(req.number)
                jsonResponse("{\"success\":$success}")
            }

            // Contacts
            uri.startsWith("/api/contacts") && method == Method.GET -> {
                val query = session.parms["q"]
                val contacts = contactHelper.getContacts(query)
                jsonResponse(json.encodeToString(contacts))
            }

            // Photos
            uri == "/api/photos" && method == Method.GET -> {
                val offset = session.parms["offset"]?.toIntOrNull() ?: 0
                val limit = session.parms["limit"]?.toIntOrNull() ?: 60
                val photos = mediaHelper.getRecentPhotos(limit, offset)
                jsonResponse(json.encodeToString(photos))
            }
            uri.matches(Regex("/api/photos/\\d+/thumb")) && method == Method.GET -> {
                val idStr = uri.split("/")[3]
                val id = idStr.toLongOrNull() ?: return notFound()
                val bytes = mediaHelper.getPhotoThumbnailBytes(id) ?: return notFound()
                newFixedLengthResponse(Response.Status.OK, "image/jpeg", bytes.inputStream(), bytes.size.toLong())
            }
            uri.matches(Regex("/api/photos/\\d+/full")) && method == Method.GET -> {
                val idStr = uri.split("/")[3]
                val id = idStr.toLongOrNull() ?: return notFound()
                val (stream, mime) = mediaHelper.getPhotoInputStream(id)
                if (stream == null) return notFound()
                newChunkedResponse(Response.Status.OK, mime, stream)
            }
            uri.matches(Regex("/api/photos/\\d+")) && method == Method.DELETE -> {
                val idStr = uri.split("/")[3]
                val id = idStr.toLongOrNull() ?: return notFound()
                val deleted = mediaHelper.deletePhoto(id)
                jsonResponse("{\"success\":$deleted}")
            }

            // File Upload (from PC to Phone)
            uri == "/api/files/upload" && method == Method.POST -> {
                handleFileUpload(session)
            }

            // Device Controls
            uri == "/api/control/find-phone" && method == Method.POST -> {
                val ringing = deviceControl.toggleFindMyPhone()
                jsonResponse("{\"isRinging\":$ringing}")
            }
            uri == "/api/control/ring-mode" && method == Method.POST -> {
                val mode = session.parms["mode"] ?: "normal"
                val success = deviceControl.setRingerMode(mode)
                jsonResponse("{\"success\":$success}")
            }
            uri == "/api/control/torch" && method == Method.POST -> {
                val enabled = session.parms["enabled"]?.toBoolean() ?: true
                val success = deviceControl.setTorchMode(enabled)
                jsonResponse("{\"success\":$success}")
            }

            else -> notFound()
        }
    }

    private fun handleFileUpload(session: IHTTPSession): Response {
        val files = HashMap<String, String>()
        session.parseBody(files)

        val fileName = session.parms["filename"] ?: "received_file_${System.currentTimeMillis()}"
        val tempFilePath = files["file"] ?: files.values.firstOrNull() ?: return badRequest("No file found in request")

        val downloadsDir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "LinkSync")
        if (!downloadsDir.exists()) downloadsDir.mkdirs()

        val destFile = File(downloadsDir, fileName)
        FileInputStream(File(tempFilePath)).use { input ->
            FileOutputStream(destFile).use { output ->
                input.copyTo(output)
            }
        }

        service.notifyFileReceived(destFile.name, destFile.absolutePath)
        return jsonResponse("{\"success\":true,\"path\":\"${destFile.absolutePath}\"}")
    }

    private fun getBodyText(session: IHTTPSession): String {
        val files = HashMap<String, String>()
        session.parseBody(files)
        return files["postData"] ?: ""
    }

    private fun parseFormOrJson(body: String): Map<String, String> {
        val map = mutableMapOf<String, String>()
        if (body.startsWith("{")) {
            // Simple json key extraction
            val regex = Regex("\"([^\"]+)\"\\s*:\\s*\"([^\"]*)\"")
            regex.findAll(body).forEach {
                map[it.groupValues[1]] = it.groupValues[2]
            }
        }
        return map
    }

    private fun jsonResponse(jsonStr: String): Response {
        return newFixedLengthResponse(Response.Status.OK, "application/json", jsonStr)
    }

    private fun notFound(): Response {
        return newFixedLengthResponse(Response.Status.NOT_FOUND, "application/json", "{\"error\":\"Not Found\"}")
    }

    private fun badRequest(msg: String): Response {
        return newFixedLengthResponse(Response.Status.BAD_REQUEST, "application/json", "{\"error\":\"$msg\"}")
    }
}
