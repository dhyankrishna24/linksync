package com.linksync.app.services

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.os.IBinder
import android.telephony.TelephonyManager
import android.util.Base64
import android.util.Log
import androidx.core.app.NotificationCompat
import com.linksync.app.MainActivity
import com.linksync.app.R
import com.linksync.app.features.CallHelper
import com.linksync.app.features.DeviceControlHelper
import com.linksync.app.features.SmsHelper
import com.linksync.app.network.*
import kotlinx.coroutines.*
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.java_websocket.WebSocket
import java.net.Inet4Address
import java.net.NetworkInterface

class LinkSyncForegroundService : Service() {

    companion object {
        private const val TAG = "LinkSyncSvc"
        private const val NOTIFICATION_ID = 1001
        private const val FILE_NOTIFICATION_ID = 1002
        private const val CHANNEL_ID = "linksync_service_channel"

        var instance: LinkSyncForegroundService? = null
            private set

        const val ACTION_START = "com.linksync.app.action.START"
        const val ACTION_STOP = "com.linksync.app.action.STOP"
    }

    private val serviceScope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val json = Json { ignoreUnknownKeys = true }

    private var httpServer: LinkSyncHttpServer? = null
    private var wsServer: LinkSyncWebSocketServer? = null
    private var udpDiscovery: UdpDiscoveryServer? = null
    private var clipboardMonitor: ClipboardMonitor? = null

    private lateinit var deviceControl: DeviceControlHelper
    private lateinit var smsHelper: SmsHelper
    private lateinit var callHelper: CallHelper

    private var batteryLevel = 0
    private var isCharging = false
    private var chargingType = "none"

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
        deviceControl = DeviceControlHelper(this)
        smsHelper = SmsHelper(this)
        callHelper = CallHelper(this)

        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildForegroundNotification("LinkSync is initializing..."))

        registerBatteryReceiver()
        initServers()
        initClipboard()
        startTelemetryLoop()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        updateForegroundNotification()
        return START_STICKY
    }

    private fun initServers() {
        serviceScope.launch {
            try {
                httpServer = LinkSyncHttpServer(8080, this@LinkSyncForegroundService).apply { start() }
                Log.i(TAG, "HTTP Server started on port 8080")

                wsServer = LinkSyncWebSocketServer(8088, this@LinkSyncForegroundService).apply { start() }
                Log.i(TAG, "WebSocket Server started on port 8088")

                udpDiscovery = UdpDiscoveryServer(53535) { getDeviceInfo() }.apply { start() }
                Log.i(TAG, "UDP Discovery started")
            } catch (e: Exception) {
                Log.e(TAG, "Error starting LinkSync servers", e)
            }
        }
    }

    private fun initClipboard() {
        clipboardMonitor = ClipboardMonitor(this) { newClipText ->
            Log.i(TAG, "Local clipboard changed, syncing to desktop")
            val payload = ClipboardPayload(text = newClipText, source = "phone")
            wsServer?.broadcastEvent("CLIPBOARD_UPDATE", json.encodeToString(payload))
        }.apply { start() }
    }

    fun getClipboardText(): String {
        return clipboardMonitor?.getLatestClipText() ?: ""
    }

    fun setClipboardTextFromDesktop(text: String) {
        clipboardMonitor?.setClipboardTextFromDesktop(text)
    }

    fun onClientConnected(conn: WebSocket) {
        // Send initial device state on connection
        val deviceInfo = getDeviceInfo()
        wsServer?.sendToClient(conn, "DEVICE_CONNECTED", json.encodeToString(deviceInfo))
        updateForegroundNotification()
    }

    fun onClientDisconnected() {
        updateForegroundNotification()
    }

    fun handleIncomingWebSocketMessage(type: String, data: String) {
        when (type) {
            "SEND_CLIPBOARD" -> {
                val payload = json.decodeFromString<ClipboardPayload>(data)
                setClipboardTextFromDesktop(payload.text)
            }
            "DISMISS_NOTIFICATION" -> {
                NotificationCollectorService.instance?.dismissNotificationByKey(data)
            }
            "REPLY_NOTIFICATION" -> {
                // data format: {"key":"...", "message":"..."}
                val regex = Regex("\"key\"\\s*:\\s*\"([^\"]*)\",\\s*\"message\"\\s*:\\s*\"([^\"]*)\"")
                val match = regex.find(data)
                if (match != null) {
                    val key = match.groupValues[1]
                    val reply = match.groupValues[2]
                    NotificationCollectorService.instance?.replyToNotification(key, reply)
                }
            }
            "SEND_SMS" -> {
                val req = json.decodeFromString<SmsSendRequest>(data)
                smsHelper.sendSms(req.address, req.message)
            }
            "DIAL_PHONE" -> {
                val req = json.decodeFromString<DialRequest>(data)
                callHelper.dialNumber(req.number)
            }
            "FIND_PHONE" -> {
                deviceControl.toggleFindMyPhone()
            }
            "SET_RING_MODE" -> {
                deviceControl.setRingerMode(data.replace("\"", ""))
            }
            "TOUCH_EVENT" -> {
                val touch = json.decodeFromString<TouchEventPayload>(data)
                handleRemoteTouchEvent(touch)
            }
        }
    }

    private fun handleRemoteTouchEvent(touch: TouchEventPayload) {
        val accessibility = RemoteAccessibilityService.instance ?: return
        val metrics = resources.displayMetrics
        when (touch.action) {
            "tap" -> accessibility.performTap(touch.x, touch.y, metrics.widthPixels, metrics.heightPixels)
            "swipe" -> accessibility.performSwipe(
                touch.x, touch.y, touch.endX, touch.endY,
                metrics.widthPixels, metrics.heightPixels
            )
            "back", "home", "recents", "notifications" -> accessibility.performGlobalActionRemote(touch.action)
        }
    }

    fun onNotificationPosted(payload: NotificationPayload) {
        wsServer?.broadcastEvent("NOTIFICATION_POSTED", json.encodeToString(payload))
    }

    fun onNotificationRemoved(key: String) {
        wsServer?.broadcastEvent("NOTIFICATION_REMOVED", "{\"key\":\"$key\"}")
    }

    fun onIncomingSms(address: String, body: String) {
        val payload = SmsMessagePayload(
            id = System.currentTimeMillis().toString(),
            threadId = "0",
            address = address,
            body = body,
            date = System.currentTimeMillis(),
            type = "inbox"
        )
        wsServer?.broadcastEvent("SMS_RECEIVED", json.encodeToString(payload))
    }

    fun onCallStateChanged(state: String, incomingNumber: String?) {
        val payload = CallStatePayload(
            state = state,
            incomingNumber = incomingNumber,
            callerName = incomingNumber?.let { com.linksync.app.features.ContactHelper(this).getContactNameByNumber(it) }
        )
        wsServer?.broadcastEvent("CALL_STATE_CHANGED", json.encodeToString(payload))
    }

    fun broadcastScreenFrame(jpegBytes: ByteArray) {
        val base64 = Base64.encodeToString(jpegBytes, Base64.NO_WRAP)
        wsServer?.broadcastEvent("SCREEN_FRAME", "{\"frame\":\"$base64\"}")
    }

    fun notifyFileReceived(fileName: String, path: String) {
        val manager = getSystemService(NotificationManager::class.java)
        val notif = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("File received from PC")
            .setContentText("$fileName saved to Downloads/LinkSync")
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setAutoCancel(true)
            .build()
        manager.notify(FILE_NOTIFICATION_ID, notif)
    }

    fun getDeviceInfo(): DeviceInfo {
        val wifiSsid = getWifiSsid()
        val carrierName = getCarrierName()
        val ringerMode = deviceControl.getRingerMode()

        return DeviceInfo(
            id = Build.SERIAL.ifBlank { Build.MODEL },
            name = "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}",
            model = Build.MODEL,
            androidVersion = Build.VERSION.RELEASE,
            ip = getLocalIpAddress(),
            batteryLevel = batteryLevel,
            isCharging = isCharging,
            chargingType = chargingType,
            wifiSsid = wifiSsid,
            wifiSignalLevel = 100,
            carrierName = carrierName,
            networkType = getNetworkType(),
            ringerMode = ringerMode,
            connected = (wsServer?.clientCount ?: 0) > 0
        )
    }

    private fun startTelemetryLoop() {
        serviceScope.launch {
            while (isActive) {
                delay(5000)
                if ((wsServer?.clientCount ?: 0) > 0) {
                    val info = getDeviceInfo()
                    val update = TelemetryUpdate(
                        batteryLevel = info.batteryLevel,
                        isCharging = info.isCharging,
                        chargingType = info.chargingType,
                        wifiSsid = info.wifiSsid,
                        wifiSignalLevel = info.wifiSignalLevel,
                        carrierName = info.carrierName,
                        networkType = info.networkType,
                        ringerMode = info.ringerMode
                    )
                    wsServer?.broadcastEvent("TELEMETRY_UPDATE", json.encodeToString(update))
                }
            }
        }
    }

    private fun registerBatteryReceiver() {
        val filter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
        registerReceiver(object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                if (intent == null) return
                val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
                if (level >= 0 && scale > 0) {
                    batteryLevel = (level * 100) / scale
                }
                val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                        status == BatteryManager.BATTERY_STATUS_FULL

                val chargePlug = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1)
                chargingType = when (chargePlug) {
                    BatteryManager.BATTERY_PLUGGED_USB -> "usb"
                    BatteryManager.BATTERY_PLUGGED_AC -> "ac"
                    BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
                    else -> "none"
                }
            }
        }, filter)
    }

    private fun getLocalIpAddress(): String {
        try {
            val interfaces = NetworkInterface.getNetworkInterfaces()
            while (interfaces.hasMoreElements()) {
                val intf = interfaces.nextElement()
                val addrs = intf.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (!addr.isLoopbackAddress && addr is Inet4Address) {
                        return addr.hostAddress ?: "127.0.0.1"
                    }
                }
            }
        } catch (_: Exception) {}
        return "127.0.0.1"
    }

    private fun getWifiSsid(): String {
        return try {
            val wifiManager = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
            val info = wifiManager.connectionInfo
            val ssid = info.ssid
            if (ssid != null && ssid != "<unknown ssid>") ssid.replace("\"", "") else "Wi-Fi"
        } catch (_: Exception) {
            "Wi-Fi"
        }
    }

    private fun getCarrierName(): String {
        return try {
            val telephony = getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager
            telephony.networkOperatorName.ifBlank { "Mobile" }
        } catch (_: Exception) {
            "Mobile"
        }
    }

    private fun getNetworkType(): String {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val capabilities = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "Disconnected"
        return when {
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Cellular"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
            else -> "Connected"
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply { description = getString(R.string.channel_desc) }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildForegroundNotification(contentText: String): Notification {
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("LinkSync Active")
            .setContentText(contentText)
            .setSmallIcon(android.R.drawable.ic_popup_sync)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build()
    }

    private fun updateForegroundNotification() {
        val count = wsServer?.clientCount ?: 0
        val text = if (count > 0) "Connected to PC ($count active session)" else "Listening on ${getLocalIpAddress()}:8080"
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, buildForegroundNotification(text))
    }

    override fun onDestroy() {
        clipboardMonitor?.stop()
        httpServer?.stop()
        try { wsServer?.stop() } catch (_: Exception) {}
        udpDiscovery?.stop()
        serviceScope.cancel()
        instance = null
        super.onDestroy()
    }
}
