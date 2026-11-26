package com.linksync.app

import android.app.Application
import android.util.Log

class LinkSyncApp : Application() {
    companion object {
        const val TAG = "LinkSyncApp"
        lateinit var instance: LinkSyncApp
            private set
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        Log.i(TAG, "LinkSync Application initialized")
    }
}
