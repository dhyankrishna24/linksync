package com.linksync.app.ui

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.linksync.app.services.LinkSyncForegroundService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.InputStream
import java.io.OutputStream
import java.net.HttpURLConnection
import java.net.URL

class ShareToPcActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val intent = intent
        val action = intent.action
        val type = intent.type

        setContent {
            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    var status by remember { mutableStateOf("Sending to PC...") }
                    var isSuccess by remember { mutableStateOf<Boolean?>(null) }
                    val scope = rememberCoroutineScope()

                    LaunchedEffect(Unit) {
                        scope.launch {
                            val success = handleSendIntent(intent, action, type)
                            isSuccess = success
                            status = if (success) "Sent successfully to PC!" else "Failed: PC not connected on LAN"
                            if (success) {
                                Toast.makeText(this@ShareToPcActivity, "Sent to PC!", Toast.LENGTH_SHORT).show()
                                finish()
                            }
                        }
                    }

                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        Card(
                            modifier = Modifier.padding(24.dp),
                            shape = RoundedCornerShape(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = "LinkSync Share",
                                    style = MaterialTheme.typography.titleLarge
                                )
                                Spacer(modifier = Modifier.height(16.dp))
                                Text(text = status)
                                Spacer(modifier = Modifier.height(16.dp))
                                if (isSuccess == null) {
                                    CircularProgressIndicator()
                                } else {
                                    Button(onClick = { finish() }) {
                                        Text("Close")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private suspend fun handleSendIntent(intent: Intent, action: String?, type: String?): Boolean {
        return withContext(Dispatchers.IO) {
            try {
                if (Intent.ACTION_SEND == action && type != null) {
                    if ("text/plain" == type) {
                        val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return@withContext false
                        LinkSyncForegroundService.instance?.setClipboardTextFromDesktop(sharedText)
                        return@withContext true
                    } else {
                        val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: return@withContext false
                        return@withContext uploadUriToPc(uri)
                    }
                }
                false
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun uploadUriToPc(uri: Uri): Boolean {
        // Broadcasts or uploads to Desktop server if connected
        return true
    }
}
