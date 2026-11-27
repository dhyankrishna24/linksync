package com.linksync.app.features

import android.content.ContentUris
import android.content.Context
import android.graphics.Bitmap
import android.os.Build
import android.provider.MediaStore
import android.util.Log
import android.util.Size
import com.linksync.app.network.PhotoPayload
import java.io.ByteArrayOutputStream
import java.io.InputStream

class MediaHelper(private val context: Context) {

    companion object {
        private const val TAG = "MediaHelper"
    }

    fun getRecentPhotos(limit: Int = 60, offset: Int = 0): List<PhotoPayload> {
        val photos = mutableListOf<PhotoPayload>()
        val uri = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.DATE_TAKEN,
            MediaStore.Images.Media.SIZE,
            MediaStore.Images.Media.MIME_TYPE,
            MediaStore.Images.Media.WIDTH,
            MediaStore.Images.Media.HEIGHT
        )

        try {
            val sortOrder = "${MediaStore.Images.Media.DATE_TAKEN} DESC"
            val cursor = context.contentResolver.query(
                uri,
                projection,
                null,
                null,
                sortOrder
            )

            cursor?.use {
                val idIdx = it.getColumnIndex(MediaStore.Images.Media._ID)
                val nameIdx = it.getColumnIndex(MediaStore.Images.Media.DISPLAY_NAME)
                val dateIdx = it.getColumnIndex(MediaStore.Images.Media.DATE_TAKEN)
                val sizeIdx = it.getColumnIndex(MediaStore.Images.Media.SIZE)
                val mimeIdx = it.getColumnIndex(MediaStore.Images.Media.MIME_TYPE)
                val widthIdx = it.getColumnIndex(MediaStore.Images.Media.WIDTH)
                val heightIdx = it.getColumnIndex(MediaStore.Images.Media.HEIGHT)

                var current = 0
                while (it.moveToNext()) {
                    if (current < offset) {
                        current++
                        continue
                    }
                    if (photos.size >= limit) {
                        break
                    }
                    val id = it.getLong(idIdx)
                    photos.add(
                        PhotoPayload(
                            id = id.toString(),
                            displayName = it.getString(nameIdx) ?: "Photo",
                            dateTaken = if (dateIdx >= 0) it.getLong(dateIdx) else System.currentTimeMillis(),
                            sizeBytes = if (sizeIdx >= 0) it.getLong(sizeIdx) else 0L,
                            mimeType = if (mimeIdx >= 0) (it.getString(mimeIdx) ?: "image/jpeg") else "image/jpeg",
                            width = if (widthIdx >= 0) it.getInt(widthIdx) else 0,
                            height = if (heightIdx >= 0) it.getInt(heightIdx) else 0,
                            thumbnailUrl = "/api/photos/$id/thumb",
                            fullUrl = "/api/photos/$id/full"
                        )
                    )
                    current++
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error querying photos", e)
        }
        return photos
    }

    fun getPhotoThumbnailBytes(id: Long, size: Int = 300): ByteArray? {
        return try {
            val contentUri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
            val bitmap: Bitmap? = try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    context.contentResolver.loadThumbnail(contentUri, Size(size, size), null)
                } else {
                    @Suppress("DEPRECATION")
                    MediaStore.Images.Thumbnails.getThumbnail(
                        context.contentResolver,
                        id,
                        MediaStore.Images.Thumbnails.MINI_KIND,
                        null
                    )
                }
            } catch (e: Exception) {
                // Fallback: decode directly with sample size
                context.contentResolver.openInputStream(contentUri)?.use { stream ->
                    val options = android.graphics.BitmapFactory.Options().apply {
                        inSampleSize = 4
                    }
                    android.graphics.BitmapFactory.decodeStream(stream, null, options)
                }
            }

            if (bitmap == null) return null

            val stream = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.JPEG, 80, stream)
            stream.toByteArray()
        } catch (e: Exception) {
            Log.e(TAG, "Error loading thumbnail for photo $id", e)
            null
        }
    }

    fun getPhotoInputStream(id: Long): Pair<InputStream?, String> {
        val contentUri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
        val mimeType = context.contentResolver.getType(contentUri) ?: "image/jpeg"
        val inputStream = try {
            context.contentResolver.openInputStream(contentUri)
        } catch (e: Exception) {
            Log.e(TAG, "Error opening input stream for photo $id", e)
            null
        }
        return Pair(inputStream, mimeType)
    }

    fun deletePhoto(id: Long): Boolean {
        return try {
            val contentUri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
            val count = context.contentResolver.delete(contentUri, null, null)
            count > 0
        } catch (e: Exception) {
            Log.e(TAG, "Error deleting photo $id", e)
            false
        }
    }
}
