package com.harmonyhaven.booking.sync

import android.content.Context
import androidx.work.*
import com.harmonyhaven.booking.data.HavenDao
import com.harmonyhaven.booking.network.AppsScriptClient
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class BookingSyncWorker(
    appContext: Context,
    params: WorkerParameters,
    private val dao: HavenDao,
    private val getToken: () -> String?
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val token = getToken() ?: return Result.retry()
        val pending = dao.getPendingMutations()
        for (item in pending) {
            val res = try {
                AppsScriptClient.call(item.action, token, JSONObject(item.payloadJson))
            } catch (_: Exception) {
                return Result.retry()
            }

            if (res.optBoolean("expired", false)) {
                return Result.failure()
            }
            if (res.optBoolean("ok", false)) {
                dao.deleteMutation(item.queueId)
                item.tempId?.let { dao.deleteBooking(it) }
            }
        }
        return Result.success()
    }

    companion object {
        fun scheduleOnReconnect(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<BookingSyncWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
                .build()

            WorkManager.getInstance(context).enqueueUniqueWork(
                "harmony_haven_sync",
                ExistingWorkPolicy.REPLACE,
                request
            )
        }
    }
}
