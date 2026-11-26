package com.linksync.app.features

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.CallLog
import android.telecom.TelecomManager
import android.util.Log
import com.linksync.app.network.CallLogPayload

class CallHelper(private val context: Context) {

    companion object {
        private const val TAG = "CallHelper"
    }

    fun getCallLogs(limit: Int = 50): List<CallLogPayload> {
        val logs = mutableListOf<CallLogPayload>()
        try {
            val cursor = context.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(
                    CallLog.Calls._ID,
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DATE,
                    CallLog.Calls.DURATION
                ),
                null,
                null,
                "${CallLog.Calls.DATE} DESC LIMIT $limit"
            )

            cursor?.use {
                val idIdx = it.getColumnIndex(CallLog.Calls._ID)
                val numIdx = it.getColumnIndex(CallLog.Calls.NUMBER)
                val nameIdx = it.getColumnIndex(CallLog.Calls.CACHED_NAME)
                val typeIdx = it.getColumnIndex(CallLog.Calls.TYPE)
                val dateIdx = it.getColumnIndex(CallLog.Calls.DATE)
                val durIdx = it.getColumnIndex(CallLog.Calls.DURATION)

                while (it.moveToNext()) {
                    val typeInt = it.getInt(typeIdx)
                    val typeStr = when (typeInt) {
                        CallLog.Calls.INCOMING_TYPE -> "incoming"
                        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                        CallLog.Calls.MISSED_TYPE -> "missed"
                        CallLog.Calls.REJECTED_TYPE -> "rejected"
                        else -> "other"
                    }
                    val number = it.getString(numIdx) ?: "Unknown"
                    var name = it.getString(nameIdx)
                    if (name.isNullOrBlank()) {
                        name = ContactHelper(context).getContactNameByNumber(number)
                    }

                    logs.add(
                        CallLogPayload(
                            id = it.getString(idIdx) ?: "",
                            number = number,
                            name = name,
                            type = typeStr,
                            date = it.getLong(dateIdx),
                            durationSeconds = it.getLong(durIdx)
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching call logs", e)
        }
        return logs
    }

    @SuppressLint("MissingPermission")
    fun dialNumber(number: String): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_CALL).apply {
                data = Uri.parse("tel:${Uri.encode(number)}")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            context.startActivity(intent)
            Log.i(TAG, "Initiated call to $number")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to call $number, attempting ACTION_DIAL fallback", e)
            try {
                val fallbackIntent = Intent(Intent.ACTION_DIAL).apply {
                    data = Uri.parse("tel:${Uri.encode(number)}")
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                context.startActivity(fallbackIntent)
                true
            } catch (ex: Exception) {
                Log.e(TAG, "Fallback dial also failed", ex)
                false
            }
        }
    }

    @SuppressLint("MissingPermission")
    fun endCall(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val telecom = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            return try {
                telecom?.endCall() ?: false
            } catch (e: Exception) {
                Log.e(TAG, "Failed to end call", e)
                false
            }
        }
        return false
    }

    @SuppressLint("MissingPermission")
    fun acceptCall(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val telecom = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            return try {
                telecom?.acceptRingingCall()
                true
            } catch (e: Exception) {
                Log.e(TAG, "Failed to accept call", e)
                false
            }
        }
        return false
    }
}
