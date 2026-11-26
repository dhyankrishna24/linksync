package com.linksync.app.services

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log

class ClipboardMonitor(
    private val context: Context,
    private val onClipboardChanged: (String) -> Unit
) {
    companion object {
        private const val TAG = "ClipboardMonitor"
    }

    private val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastSyncedText: String = ""
    private var isUpdatingFromDesktop = false

    private val clipListener = ClipboardManager.OnPrimaryClipChangedListener {
        if (isUpdatingFromDesktop) return@OnPrimaryClipChangedListener
        readAndSyncCurrentClip()
    }

    fun start() {
        mainHandler.post {
            try {
                clipboard.addPrimaryClipChangedListener(clipListener)
                readAndSyncCurrentClip()
                Log.i(TAG, "Clipboard monitor started")
            } catch (e: Exception) {
                Log.e(TAG, "Error starting clipboard monitor", e)
            }
        }
    }

    fun stop() {
        mainHandler.post {
            try {
                clipboard.removePrimaryClipChangedListener(clipListener)
                Log.i(TAG, "Clipboard monitor stopped")
            } catch (_: Exception) {}
        }
    }

    fun getLatestClipText(): String {
        return try {
            val clip = clipboard.primaryClip
            if (clip != null && clip.itemCount > 0) {
                clip.getItemAt(0).text?.toString() ?: ""
            } else ""
        } catch (e: Exception) {
            Log.e(TAG, "Error reading clipboard", e)
            ""
        }
    }

    fun setClipboardTextFromDesktop(text: String) {
        if (text == lastSyncedText) return
        mainHandler.post {
            try {
                isUpdatingFromDesktop = true
                lastSyncedText = text
                val clip = ClipData.newPlainText("LinkSync", text)
                clipboard.setPrimaryClip(clip)
                Log.i(TAG, "Updated phone clipboard from desktop (${text.take(30)}...)")
            } catch (e: Exception) {
                Log.e(TAG, "Error setting clipboard from desktop", e)
            } finally {
                mainHandler.postDelayed({ isUpdatingFromDesktop = false }, 300)
            }
        }
    }

    private fun readAndSyncCurrentClip() {
        val currentText = getLatestClipText()
        if (currentText.isNotBlank() && currentText != lastSyncedText) {
            lastSyncedText = currentText
            onClipboardChanged(currentText)
        }
    }
}
