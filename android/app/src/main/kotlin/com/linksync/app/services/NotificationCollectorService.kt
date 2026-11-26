package com.linksync.app.services

import android.app.Notification
import android.app.PendingIntent
import android.app.RemoteInput
import android.content.Intent
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import androidx.core.app.NotificationCompat
import com.linksync.app.network.NotificationPayload

class NotificationCollectorService : NotificationListenerService() {

    companion object {
        private const val TAG = "NotifCollector"
        var instance: NotificationCollectorService? = null
            private set
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
        Log.i(TAG, "Notification listener connected")
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        instance = null
        Log.i(TAG, "Notification listener disconnected")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || sbn.isOngoing) return

        // Skip our own notifications to avoid recursion
        if (sbn.packageName == packageName) return

        val extras = sbn.notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString() ?: ""

        if (title.isBlank() && text.isBlank()) return

        val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString()
        val appName = try {
            val pm = packageManager
            val appInfo = pm.getApplicationInfo(sbn.packageName, 0)
            pm.getApplicationLabel(appInfo).toString()
        } catch (_: Exception) {
            sbn.packageName
        }

        val hasReplyAction = findQuickReplyAction(sbn.notification) != null

        val payload = NotificationPayload(
            id = sbn.id.toString(),
            key = sbn.key,
            packageName = sbn.packageName,
            appName = appName,
            title = title,
            text = text,
            subText = subText,
            timestamp = sbn.postTime,
            canReply = hasReplyAction
        )

        LinkSyncForegroundService.instance?.onNotificationPosted(payload)
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        if (sbn == null) return
        LinkSyncForegroundService.instance?.onNotificationRemoved(sbn.key)
    }

    fun dismissNotificationByKey(key: String): Boolean {
        return try {
            cancelNotification(key)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to dismiss notification $key", e)
            false
        }
    }

    fun replyToNotification(key: String, replyText: String): Boolean {
        val sbn = activeNotifications?.firstOrNull { it.key == key } ?: return false
        val actionAndInput = findQuickReplyAction(sbn.notification) ?: return false
        val (action, remoteInput) = actionAndInput

        return try {
            val intent = Intent()
            val bundle = Bundle().apply {
                putCharSequence(remoteInput.resultKey, replyText)
            }
            RemoteInput.addResultsToIntent(arrayOf(remoteInput), intent, bundle)
            val pendingIntent = action.actionIntent ?: return false
            pendingIntent.send(this, 0, intent)
            Log.i(TAG, "Sent quick reply for notification $key")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error sending quick reply to $key", e)
            false
        }
    }

    private fun findQuickReplyAction(notification: Notification): Pair<NotificationCompat.Action, RemoteInput>? {
        val actions = notification.actions ?: return null
        for (nativeAction in actions) {
            val remoteInputs = nativeAction.remoteInputs ?: continue
            for (ri in remoteInputs) {
                if (ri.allowFreeFormInput) {
                    val compatAction = NotificationCompat.Action(
                        nativeAction.icon,
                        nativeAction.title,
                        nativeAction.actionIntent
                    )
                    return Pair(compatAction, ri)
                }
            }
        }
        return null
    }

    fun getActiveNotificationList(): List<NotificationPayload> {
        val list = mutableListOf<NotificationPayload>()
        val notifications = activeNotifications ?: return list

        for (sbn in notifications) {
            if (sbn.isOngoing || sbn.packageName == packageName) continue
            val extras = sbn.notification.extras ?: continue
            val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
            val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""
            if (title.isBlank() && text.isBlank()) continue

            val appName = try {
                val pm = packageManager
                val appInfo = pm.getApplicationInfo(sbn.packageName, 0)
                pm.getApplicationLabel(appInfo).toString()
            } catch (_: Exception) {
                sbn.packageName
            }

            list.add(
                NotificationPayload(
                    id = sbn.id.toString(),
                    key = sbn.key,
                    packageName = sbn.packageName,
                    appName = appName,
                    title = title,
                    text = text,
                    subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString(),
                    timestamp = sbn.postTime,
                    canReply = findQuickReplyAction(sbn.notification) != null
                )
            )
        }
        return list
    }
}
