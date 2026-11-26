package com.linksync.app.features

import android.content.Context
import android.database.Cursor
import android.os.Build
import android.provider.Telephony
import android.telephony.SmsManager
import android.util.Log
import com.linksync.app.network.SmsMessagePayload
import com.linksync.app.network.SmsThreadPayload

class SmsHelper(private val context: Context) {

    companion object {
        private const val TAG = "SmsHelper"
    }

    fun getAllThreads(limit: Int = 50): List<SmsThreadPayload> {
        val threads = mutableListOf<SmsThreadPayload>()
        val uri = Telephony.Sms.Conversations.CONTENT_URI
        val projection = arrayOf(
            Telephony.Sms.Conversations.THREAD_ID,
            Telephony.Sms.Conversations.SNIPPET,
            Telephony.Sms.Conversations.MESSAGE_COUNT
        )

        try {
            val cursor = context.contentResolver.query(
                uri,
                projection,
                null,
                null,
                "${Telephony.Sms.Conversations.DEFAULT_SORT_ORDER} LIMIT $limit"
            )

            cursor?.use {
                val threadIdIdx = it.getColumnIndex(Telephony.Sms.Conversations.THREAD_ID)
                val snippetIdx = it.getColumnIndex(Telephony.Sms.Conversations.SNIPPET)

                while (it.moveToNext()) {
                    val threadId = it.getString(threadIdIdx) ?: continue
                    val snippet = it.getString(snippetIdx) ?: ""

                    // Get latest message in this thread for address and date
                    val (address, date) = getThreadDetails(threadId)
                    val contactName = ContactHelper(context).getContactNameByNumber(address)

                    threads.add(
                        SmsThreadPayload(
                            threadId = threadId,
                            address = address,
                            contactName = contactName,
                            snippet = snippet,
                            date = date,
                            unreadCount = 0
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching SMS threads", e)
        }
        return threads
    }

    private fun getThreadDetails(threadId: String): Pair<String, Long> {
        var address = "Unknown"
        var date = System.currentTimeMillis()
        try {
            val cursor = context.contentResolver.query(
                Telephony.Sms.CONTENT_URI,
                arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.DATE),
                "${Telephony.Sms.THREAD_ID} = ?",
                arrayOf(threadId),
                "${Telephony.Sms.DATE} DESC LIMIT 1"
            )
            cursor?.use {
                if (it.moveToFirst()) {
                    val addrIdx = it.getColumnIndex(Telephony.Sms.ADDRESS)
                    val dateIdx = it.getColumnIndex(Telephony.Sms.DATE)
                    if (addrIdx >= 0) address = it.getString(addrIdx) ?: "Unknown"
                    if (dateIdx >= 0) date = it.getLong(dateIdx)
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error getting thread details for $threadId", e)
        }
        return Pair(address, date)
    }

    fun getMessagesForThread(threadId: String, limit: Int = 100): List<SmsMessagePayload> {
        val messages = mutableListOf<SmsMessagePayload>()
        try {
            val cursor = context.contentResolver.query(
                Telephony.Sms.CONTENT_URI,
                arrayOf(
                    Telephony.Sms._ID,
                    Telephony.Sms.THREAD_ID,
                    Telephony.Sms.ADDRESS,
                    Telephony.Sms.BODY,
                    Telephony.Sms.DATE,
                    Telephony.Sms.TYPE,
                    Telephony.Sms.READ
                ),
                "${Telephony.Sms.THREAD_ID} = ?",
                arrayOf(threadId),
                "${Telephony.Sms.DATE} ASC LIMIT $limit"
            )

            cursor?.use {
                val idIdx = it.getColumnIndex(Telephony.Sms._ID)
                val addrIdx = it.getColumnIndex(Telephony.Sms.ADDRESS)
                val bodyIdx = it.getColumnIndex(Telephony.Sms.BODY)
                val dateIdx = it.getColumnIndex(Telephony.Sms.DATE)
                val typeIdx = it.getColumnIndex(Telephony.Sms.TYPE)
                val readIdx = it.getColumnIndex(Telephony.Sms.READ)

                while (it.moveToNext()) {
                    val typeInt = it.getInt(typeIdx)
                    val typeStr = when (typeInt) {
                        Telephony.Sms.MESSAGE_TYPE_INBOX -> "inbox"
                        Telephony.Sms.MESSAGE_TYPE_SENT -> "sent"
                        Telephony.Sms.MESSAGE_TYPE_OUTBOX -> "outbox"
                        else -> "other"
                    }
                    val addr = it.getString(addrIdx) ?: ""
                    messages.add(
                        SmsMessagePayload(
                            id = it.getString(idIdx) ?: "",
                            threadId = threadId,
                            address = addr,
                            contactName = ContactHelper(context).getContactNameByNumber(addr),
                            body = it.getString(bodyIdx) ?: "",
                            date = it.getLong(dateIdx),
                            type = typeStr,
                            read = it.getInt(readIdx) == 1
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching messages for thread $threadId", e)
        }
        return messages
    }

    fun sendSms(address: String, text: String): Boolean {
        return try {
            val smsManager: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                context.getSystemService(SmsManager::class.java)
            } else {
                @Suppress("DEPRECATION")
                SmsManager.getDefault()
            }

            val parts = smsManager.divideMessage(text)
            if (parts.size > 1) {
                smsManager.sendMultipartTextMessage(address, null, parts, null, null)
            } else {
                smsManager.sendTextMessage(address, null, text, null, null)
            }
            Log.i(TAG, "Sent SMS to $address")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to send SMS to $address", e)
            false
        }
    }
}
