package com.linksync.app.features

import android.content.Context
import android.hardware.camera2.CameraManager
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log

class DeviceControlHelper(private val context: Context) {

    companion object {
        private const val TAG = "DeviceControl"
        private var ringtone: Ringtone? = null
        private var isRinging = false
    }

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    fun toggleFindMyPhone(): Boolean {
        return if (isRinging) {
            stopFindMyPhone()
            false
        } else {
            startFindMyPhone()
            true
        }
    }

    fun startFindMyPhone() {
        try {
            stopFindMyPhone()
            isRinging = true

            // Maximize alarm volume
            val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            audioManager.setStreamVolume(AudioManager.STREAM_ALARM, maxVol, 0)

            val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)

            ringtone = RingtoneManager.getRingtone(context, alarmUri).apply {
                audioAttributes = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                play()
            }

            // Continuous vibration pattern
            val vibrator = getVibrator()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator?.vibrate(
                    VibrationEffect.createWaveform(longArrayOf(0, 500, 200, 500, 200), 0)
                )
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(longArrayOf(0, 500, 200, 500, 200), 0)
            }

            Log.i(TAG, "Find My Phone triggered - ringing alarm")
        } catch (e: Exception) {
            Log.e(TAG, "Error playing Find My Phone alarm", e)
        }
    }

    fun stopFindMyPhone() {
        try {
            ringtone?.stop()
            ringtone = null
            getVibrator()?.cancel()
            isRinging = false
            Log.i(TAG, "Find My Phone stopped")
        } catch (e: Exception) {
            Log.e(TAG, "Error stopping Find My Phone", e)
        }
    }

    fun setRingerMode(mode: String): Boolean {
        return try {
            when (mode.lowercase()) {
                "normal" -> audioManager.ringerMode = AudioManager.RINGER_MODE_NORMAL
                "vibrate" -> audioManager.ringerMode = AudioManager.RINGER_MODE_VIBRATE
                "silent" -> audioManager.ringerMode = AudioManager.RINGER_MODE_SILENT
                else -> return false
            }
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error setting ringer mode to $mode", e)
            false
        }
    }

    fun getRingerMode(): String {
        return when (audioManager.ringerMode) {
            AudioManager.RINGER_MODE_NORMAL -> "normal"
            AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
            AudioManager.RINGER_MODE_SILENT -> "silent"
            else -> "normal"
        }
    }

    fun setTorchMode(enabled: Boolean): Boolean {
        return try {
            val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = cameraManager.cameraIdList.firstOrNull { id ->
                try {
                    val chars = cameraManager.getCameraCharacteristics(id)
                    chars.get(android.hardware.camera2.CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                } catch (_: Exception) {
                    false
                }
            } ?: cameraManager.cameraIdList.firstOrNull() ?: "0"
            cameraManager.setTorchMode(cameraId, enabled)
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error toggling flashlight", e)
            false
        }
    }

    private fun getVibrator(): Vibrator? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vibratorManager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vibratorManager?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }
}
