package com.linksync.app.receivers

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.linksync.app.services.LinkSyncForegroundService

class SmsBroadcastReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        if (intent?.action == Telephony.Sms.Intents.SMS_RECEIVED_ACTION) {
            val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
            for (sms in messages) {
                val address = sms.displayOriginatingAddress ?: sms.originatingAddress ?: "Unknown"
                val body = sms.displayMessageBody ?: sms.messageBody ?: ""
                LinkSyncForegroundService.instance?.onIncomingSms(address, body)
            }
        }
    }
}
