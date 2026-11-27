package com.linksync.app

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.media.projection.MediaProjectionManager
import androidx.core.content.ContextCompat
import com.linksync.app.services.LinkSyncForegroundService
import com.linksync.app.services.NotificationCollectorService
import com.linksync.app.services.ScreenMirrorService
import com.linksync.app.services.RemoteAccessibilityService

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Auto-start foreground service on launch
        startLinkSyncService()

        setContent {
            LinkSyncTheme {
                MainScreen(
                    onToggleService = { start ->
                        if (start) startLinkSyncService() else stopLinkSyncService()
                    },
                    onRequestNotificationAccess = { openNotificationListenerSettings() },
                    onRequestAccessibility = { openAccessibilitySettings() },
                    onRequestBatteryExemption = { requestIgnoreBatteryOptimizations() }
                )
            }
        }
    }

    private fun startLinkSyncService() {
        val intent = Intent(this, LinkSyncForegroundService::class.java).apply {
            action = LinkSyncForegroundService.ACTION_START
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }

    private fun stopLinkSyncService() {
        val intent = Intent(this, LinkSyncForegroundService::class.java).apply {
            action = LinkSyncForegroundService.ACTION_STOP
        }
        startService(intent)
    }

    private fun openNotificationListenerSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        startActivity(intent)
    }

    private fun openAccessibilitySettings() {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        startActivity(intent)
    }

    private fun requestIgnoreBatteryOptimizations() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:$packageName")
            }
            try {
                startActivity(intent)
            } catch (_: Exception) {
                startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(
    onToggleService: (Boolean) -> Unit,
    onRequestNotificationAccess: () -> Unit,
    onRequestAccessibility: () -> Unit,
    onRequestBatteryExemption: () -> Unit
) {
    val context = LocalContext.current
    var isServiceRunning by remember { mutableStateOf(LinkSyncForegroundService.instance != null) }
    var ipAddress by remember { mutableStateOf("127.0.0.1") }
    var isConnectedToPc by remember { mutableStateOf(false) }
    var isScreenMirrorActive by remember { mutableStateOf(ScreenMirrorService.isStreaming.get()) }

    // Check permissions
    var hasSmsPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED)
    }
    var hasCallLogPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED)
    }
    var hasContactsPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED)
    }
    val storagePermission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Manifest.permission.READ_MEDIA_IMAGES
    } else {
        Manifest.permission.READ_EXTERNAL_STORAGE
    }
    var hasStoragePermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, storagePermission) == PackageManager.PERMISSION_GRANTED)
    }
    var hasCameraPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        hasSmsPermission = results[Manifest.permission.READ_SMS] == true
        hasCallLogPermission = results[Manifest.permission.READ_CALL_LOG] == true
        hasContactsPermission = results[Manifest.permission.READ_CONTACTS] == true
        hasStoragePermission = results[storagePermission] == true
        hasCameraPermission = results[Manifest.permission.CAMERA] == true
    }

    val mediaProjectionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == android.app.Activity.RESULT_OK && result.data != null) {
            val serviceIntent = Intent(context, ScreenMirrorService::class.java).apply {
                action = ScreenMirrorService.ACTION_START
                putExtra(ScreenMirrorService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(ScreenMirrorService.EXTRA_RESULT_DATA, result.data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent)
            } else {
                context.startService(serviceIntent)
            }
            isScreenMirrorActive = true
            Toast.makeText(context, "Screen Mirroring started!", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(context, "Screen Mirroring permission denied", Toast.LENGTH_SHORT).show()
        }
    }

    LaunchedEffect(Unit) {
        val info = LinkSyncForegroundService.instance?.getDeviceInfo()
        if (info != null) {
            ipAddress = info.ip
            isConnectedToPc = info.connected
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.Sync,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(28.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "LinkSync",
                            fontWeight = FontWeight.Bold,
                            fontSize = 22.sp
                        )
                    }
                },
                actions = {
                    IconButton(onClick = {
                        val info = LinkSyncForegroundService.instance?.getDeviceInfo()
                        if (info != null) {
                            ipAddress = info.ip
                            isConnectedToPc = info.connected
                        }
                        Toast.makeText(context, "Refreshed network status", Toast.LENGTH_SHORT).show()
                    }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh")
                    }
                }
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Status Banner
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (isConnectedToPc) Color(0xFF1B5E20) else MaterialTheme.colorScheme.primaryContainer
                    )
                ) {
                    Column(modifier = Modifier.padding(20.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .size(12.dp)
                                        .background(
                                            if (isConnectedToPc) Color(0xFF00E676) else Color(0xFFFFB300),
                                            CircleShape
                                        )
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (isConnectedToPc) "Connected to Desktop" else "Ready to Connect",
                                    fontWeight = FontWeight.Bold,
                                    color = if (isConnectedToPc) Color.White else MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            }
                            Switch(
                                checked = isServiceRunning,
                                onCheckedChange = { checked ->
                                    isServiceRunning = checked
                                    onToggleService(checked)
                                }
                            )
                        }

                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "Phone IP: $ipAddress",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (isConnectedToPc) Color.White else MaterialTheme.colorScheme.onPrimaryContainer
                        )
                        Text(
                            text = "HTTP: 8080 | WebSocket: 8088",
                            fontSize = 13.sp,
                            color = if (isConnectedToPc) Color(0xFFE0E0E0) else MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "Open LinkSync on your PC. It will automatically detect this phone, or you can connect directly using the IP above.",
                            fontSize = 12.sp,
                            color = if (isConnectedToPc) Color(0xFFE0E0E0) else MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.7f)
                        )
                    }
                }
            }

            // Quick Clipboard Sync Test Card
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.ContentPaste, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(modifier = Modifier.width(10.dp))
                            Text("Clipboard Sync", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        val currentClip = LinkSyncForegroundService.instance?.getClipboardText() ?: "Empty"
                        Text(
                            text = "Current Clipboard: \"${currentClip.take(40)}${if (currentClip.length > 40) "..." else ""}\"",
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = {
                                LinkSyncForegroundService.instance?.setClipboardTextFromDesktop("Test from Phone at ${System.currentTimeMillis()}")
                                Toast.makeText(context, "Copied test snippet to phone clipboard!", Toast.LENGTH_SHORT).show()
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Copy Test Text to Clipboard")
                        }
                    }
                }
            }

            // Live Screen Mirror Stream Card
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (isScreenMirrorActive) Color(0xFF1E3A8A) else MaterialTheme.colorScheme.surface
                    )
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    Icons.Default.Smartphone,
                                    contentDescription = null,
                                    tint = if (isScreenMirrorActive) Color(0xFF60A5FA) else MaterialTheme.colorScheme.primary
                                )
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text("Live Screen Mirror Stream", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                                    Text(
                                        text = if (isScreenMirrorActive) "Stream is active (30 FPS to PC)" else "Stream screen to PC in real time",
                                        fontSize = 12.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Button(
                            onClick = {
                                if (isScreenMirrorActive) {
                                    val stopIntent = Intent(context, ScreenMirrorService::class.java).apply {
                                        action = ScreenMirrorService.ACTION_STOP
                                    }
                                    context.startService(stopIntent)
                                    isScreenMirrorActive = false
                                } else {
                                    val projectionManager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                                    mediaProjectionLauncher.launch(projectionManager.createScreenCaptureIntent())
                                }
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isScreenMirrorActive) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (isScreenMirrorActive) "Stop Screen Streaming" else "Start Screen Stream to PC")
                        }
                    }
                }
            }

            // Permissions Checklist
            item {
                Text(
                    text = "Feature Permissions",
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    modifier = Modifier.padding(vertical = 4.dp)
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.Notifications,
                    title = "Notification Mirroring",
                    subtitle = "Allows PC to display notifications and send quick replies",
                    granted = NotificationCollectorService.instance != null,
                    onGrant = onRequestNotificationAccess
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.Chat,
                    title = "SMS & Messaging",
                    subtitle = "Allows PC to read threads and send SMS messages",
                    granted = hasSmsPermission,
                    onGrant = {
                        permissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.READ_SMS,
                                Manifest.permission.SEND_SMS,
                                Manifest.permission.RECEIVE_SMS
                            )
                        )
                    }
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.Call,
                    title = "Calls & Dialpad",
                    subtitle = "Allows PC to alert incoming calls, view history & dial",
                    granted = hasCallLogPermission,
                    onGrant = {
                        permissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.READ_PHONE_STATE,
                                Manifest.permission.READ_CALL_LOG,
                                Manifest.permission.CALL_PHONE
                            )
                        )
                    }
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.Contacts,
                    title = "Contacts",
                    subtitle = "Syncs contact names with incoming calls and messages",
                    granted = hasContactsPermission,
                    onGrant = {
                        permissionLauncher.launch(arrayOf(Manifest.permission.READ_CONTACTS))
                    }
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.Image,
                    title = "Photos & Storage Access",
                    subtitle = "Allows PC to browse, view, and save phone photos",
                    granted = hasStoragePermission,
                    onGrant = {
                        permissionLauncher.launch(arrayOf(storagePermission))
                    }
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.CameraAlt,
                    title = "Camera & Flashlight",
                    subtitle = "Allows PC to toggle phone flashlight remotely",
                    granted = hasCameraPermission,
                    onGrant = {
                        permissionLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                    }
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.TouchApp,
                    title = "Remote Screen Touch (Accessibility)",
                    subtitle = "Enables mouse clicks and swipe control from your PC",
                    granted = RemoteAccessibilityService.instance != null,
                    onGrant = onRequestAccessibility
                )
            }

            item {
                PermissionItem(
                    icon = Icons.Default.BatteryChargingFull,
                    title = "Background Battery Exemption",
                    subtitle = "Ensures LinkSync stays active when screen is turned off",
                    granted = true,
                    onGrant = onRequestBatteryExemption
                )
            }

            item {
                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}

@Composable
fun PermissionItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    granted: Boolean,
    onGrant: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = if (granted) Color(0xFF00C853) else MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(28.dp)
                )
                Spacer(modifier = Modifier.width(14.dp))
                Column {
                    Text(text = title, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    Text(
                        text = subtitle,
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            if (granted) {
                Icon(
                    Icons.Default.CheckCircle,
                    contentDescription = "Granted",
                    tint = Color(0xFF00C853),
                    modifier = Modifier.size(24.dp)
                )
            } else {
                Button(
                    onClick = onGrant,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text("Enable", fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
fun LinkSyncTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Color(0xFF6366F1),
            primaryContainer = Color(0xFF312E81),
            onPrimaryContainer = Color(0xFFEEF2FF),
            background = Color(0xFF0F172A),
            surface = Color(0xFF1E293B),
            onSurface = Color(0xFFF8FAFC)
        ),
        content = content
    )
}
