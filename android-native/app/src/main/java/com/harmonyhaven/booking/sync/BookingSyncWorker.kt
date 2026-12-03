package com.harmonyhaven.booking.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.harmonyhaven.booking.BuildConfig
import com.harmonyhaven.booking.network.AppsScriptClient
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object AppForegroundState {
    @Volatile
    var isForeground: Boolean = false
}

class BookingSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        // When app is currently open in foreground, the WebView timer handles sync directly.
        if (AppForegroundState.isForeground) {
            return Result.success()
        }

        val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val initialSnapshot = synchronized(prefLock) {
            if (isRunning) return Result.retry()
            val queueRaw = prefs.getString(KEY_QUEUE_JSON, "[]") ?: "[]"
            val queue = try {
                JSONArray(queueRaw)
            } catch (_: Exception) {
                JSONArray()
            }
            if (queue.length() == 0) {
                return Result.success()
            }
            isRunning = true
            Snapshot(
                scriptUrl = prefs.getString(KEY_SCRIPT_URL, BuildConfig.APPS_SCRIPT_URL)
                    ?: BuildConfig.APPS_SCRIPT_URL,
                token = prefs.getString(KEY_TOKEN, "")?.takeIf { it.isNotBlank() },
                username = prefs.getString(KEY_USERNAME, "") ?: "",
                password = prefs.getString(KEY_PASSWORD, "") ?: "",
                queue = queue
            )
        }

        var currentToken = initialSnapshot.token
        var refreshedToken: String? = null
        val completedQueueIds = mutableListOf<String>()
        val completedTempIds = mutableListOf<String>()
        val rejectedItems = mutableListOf<JSONObject>()
        var syncedCount = 0
        var processedUpTo = 0
        var hitAuthFailure = false
        var hitNetworkError = false

        try {
            for (i in 0 until initialSnapshot.queue.length()) {
                if (AppForegroundState.isForeground) {
                    break
                }

                val item = initialSnapshot.queue.optJSONObject(i)
                if (item == null) {
                    processedUpTo = i + 1
                    continue
                }

                val queueId = item.optString("queueId", "")
                val action = item.optString("action", "")
                val tempId = item.optString("tempId", "")
                val summary = item.optString("summary", action)
                val payload = item.optJSONObject("payload") ?: JSONObject()

                if (currentToken.isNullOrBlank()) {
                    val fresh = trySilentLogin(
                        initialSnapshot.scriptUrl,
                        initialSnapshot.username,
                        initialSnapshot.password
                    )
                    if (fresh != null) {
                        currentToken = fresh
                        refreshedToken = fresh
                    } else {
                        hitAuthFailure = true
                        break
                    }
                }

                var res = try {
                    AppsScriptClient.call(action, currentToken, payload, initialSnapshot.scriptUrl)
                } catch (_: Exception) {
                    hitNetworkError = true
                    break
                }

                if (res.optBoolean("expired", false)) {
                    val fresh = trySilentLogin(
                        initialSnapshot.scriptUrl,
                        initialSnapshot.username,
                        initialSnapshot.password
                    )
                    if (fresh != null) {
                        currentToken = fresh
                        refreshedToken = fresh
                        res = try {
                            AppsScriptClient.call(action, currentToken, payload, initialSnapshot.scriptUrl)
                        } catch (_: Exception) {
                            hitNetworkError = true
                            break
                        }
                    } else {
                        hitAuthFailure = true
                        break
                    }
                }

                if (res.optBoolean("expired", false)) {
                    hitAuthFailure = true
                    break
                }

                processedUpTo = i + 1
                if (queueId.isNotBlank()) completedQueueIds.add(queueId)
                if (tempId.isNotBlank()) completedTempIds.add(tempId)

                if (res.optBoolean("ok", false)) {
                    syncedCount++
                } else {
                    val reason = res.optString("message", "").ifBlank { "Server rejected change." }
                    rejectedItems.add(
                        JSONObject()
                            .put("summary", summary)
                            .put("reason", reason)
                    )
                }
            }
        } finally {
            synchronized(prefLock) {
                val remaining = JSONArray()
                for (i in processedUpTo until initialSnapshot.queue.length()) {
                    initialSnapshot.queue.optJSONObject(i)?.let { remaining.put(it) }
                }

                val existingCompletedQueue = readStringArray(prefs.getString(KEY_COMPLETED_QUEUE_IDS, "[]"))
                completedQueueIds.forEach { if (!existingCompletedQueue.contains(it)) existingCompletedQueue.add(it) }

                val existingCompletedTemp = readStringArray(prefs.getString(KEY_COMPLETED_TEMP_IDS, "[]"))
                completedTempIds.forEach { if (!existingCompletedTemp.contains(it)) existingCompletedTemp.add(it) }

                val existingRejected = try {
                    JSONArray(prefs.getString(KEY_REJECTED_ITEMS, "[]") ?: "[]")
                } catch (_: Exception) {
                    JSONArray()
                }
                rejectedItems.forEach { existingRejected.put(it) }

                val totalBgSynced = prefs.getInt(KEY_SYNCED_COUNT, 0) + syncedCount

                val editor = prefs.edit()
                    .putString(KEY_QUEUE_JSON, remaining.toString())
                    .putString(KEY_COMPLETED_QUEUE_IDS, JSONArray(existingCompletedQueue).toString())
                    .putString(KEY_COMPLETED_TEMP_IDS, JSONArray(existingCompletedTemp).toString())
                    .putString(KEY_REJECTED_ITEMS, existingRejected.toString())
                    .putInt(KEY_SYNCED_COUNT, totalBgSynced)

                if (!refreshedToken.isNullOrBlank()) {
                    editor.putString(KEY_TOKEN, refreshedToken)
                    editor.putString(KEY_REFRESHED_TOKEN, refreshedToken)
                }

                editor.commit()
                isRunning = false
            }
        }

        return when {
            hitNetworkError -> Result.retry()
            hitAuthFailure -> Result.failure()
            else -> Result.success()
        }
    }

    private suspend fun trySilentLogin(
        scriptUrl: String,
        username: String,
        password: String
    ): String? {
        if (username.isBlank() || password.isBlank()) return null
        return try {
            val loginRes = AppsScriptClient.call(
                action = "login",
                token = null,
                payload = JSONObject()
                    .put("username", username)
                    .put("password", password),
                customUrl = scriptUrl
            )
            if (loginRes.optBoolean("ok", false)) {
                loginRes.optString("token", "").takeIf { it.isNotBlank() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    private data class Snapshot(
        val scriptUrl: String,
        val token: String?,
        val username: String,
        val password: String,
        val queue: JSONArray
    )

    companion object {
        const val WORK_NAME = "haven_appscript_bg_sync"
        const val PREFS_NAME = "haven_bg_sync"
        const val KEY_SCRIPT_URL = "script_url"
        const val KEY_TOKEN = "token"
        const val KEY_USERNAME = "username"
        const val KEY_PASSWORD = "password"
        const val KEY_QUEUE_JSON = "queue_json"
        const val KEY_COMPLETED_QUEUE_IDS = "completed_queue_ids"
        const val KEY_COMPLETED_TEMP_IDS = "completed_temp_ids"
        const val KEY_REJECTED_ITEMS = "bg_rejected_items"
        const val KEY_SYNCED_COUNT = "bg_synced_count"
        const val KEY_REFRESHED_TOKEN = "refreshed_token"

        val prefLock = Any()

        @Volatile
        var isRunning: Boolean = false

        fun readStringArray(raw: String?): MutableList<String> {
            val out = mutableListOf<String>()
            if (raw.isNullOrBlank()) return out
            try {
                val arr = JSONArray(raw)
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i, "")
                    if (v.isNotBlank()) out.add(v)
                }
            } catch (_: Exception) {
            }
            return out
        }

        fun schedule(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<BookingSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                request
            )
        }

        fun scheduleIfPending(context: Context) {
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val hasItems = synchronized(prefLock) {
                val raw = prefs.getString(KEY_QUEUE_JSON, "[]") ?: "[]"
                try {
                    JSONArray(raw).length() > 0
                } catch (_: Exception) {
                    false
                }
            }
            if (hasItems) {
                schedule(context)
            } else {
                cancel(context)
            }
        }

        fun cancel(context: Context) {
            WorkManager.getInstance(context.applicationContext).cancelUniqueWork(WORK_NAME)
        }
    }
}
