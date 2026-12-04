export const APPS_SCRIPT_DOPOST_BRIDGE = `/**
 * Paste this doPost(e) function at the bottom of your existing Code.gs
 * in Google Apps Script, then click Deploy -> Manage deployments -> Edit -> New version.
 * It connects your Android Native / PWA app directly to your existing Sheet functions!
 */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action || '';
    var token = body.token || null;
    var p = body.payload || {};
    var out;

    if (action === 'ping') {
      out = { ok: true, pong: true, app: 'Haven Booking API', timestamp: new Date().toISOString() };
    } else if (action === 'login') {
      out = login(p.username || '', p.password || '');
    } else if (action === 'viewerLogin') {
      out = viewerLogin(p.code || '');
    } else if (action === 'checkSession') {
      out = checkSession(token);
    } else if (action === 'getFormData') {
      out = getFormData(token);
    } else if (action === 'getBookings') {
      out = getBookings(Number(p.year), Number(p.month), token);
    } else if (action === 'getAvailableRooms') {
      out = getAvailableRooms(token, p.checkIn, p.checkOut, p.type, p.excludeId || '');
    } else if (action === 'addBooking') {
      out = addBooking(token, p.data);
    } else if (action === 'updateBooking') {
      out = updateBooking(token, p.id, p.data);
    } else if (action === 'setRoomStatus') {
      out = setRoomStatus(token, p.id, p.actionType);
    } else if (action === 'getVersion') {
      out = getVersion(token);
    } else if (action === 'batchSync') {
      out = batchSync(token, p.items || []);
    } else if (action === 'cancelBooking') {
      out = cancelBooking(token, p.id, Boolean(p.whole));
    } else {
      out = { ok: false, message: 'Unknown action: ' + action };
    }

    return ContentService
      .createTextOutput(JSON.stringify(out))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, message: err && err.message ? err.message : String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export interface AndroidSourceFile {
  path: string;
  title: string;
  description: string;
  code: string;
}

export const ANDROID_NATIVE_FILES: AndroidSourceFile[] = [
  {
    path: 'app/build.gradle.kts',
    title: 'Gradle Dependencies (Room + WorkManager + Retrofit + Compose)',
    description: 'Module build file configuring offline Room database, background WorkManager sync, and Jetpack Compose.',
    code: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.harmonyhaven.booking"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.harmonyhaven.booking"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        buildConfigField(
            "String",
            "APPS_SCRIPT_URL",
            "\\"https://script.google.com/macros/s/AKfycbwVlppuXRJcjUgeMWRXl4MLGGpFdtEEK-5bl82sFT53BtetFUlJQzErSnPNSIfW0pXp/exec\\""
        )
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.02.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.10.0")

    // Offline local SQLite cache & mutation queue
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    // Automatic background sync when internet reconnects
    implementation("androidx.work:work-runtime-ktx:2.10.0")

    // HTTP client with redirect support for script.google.com -> script.googleusercontent.com
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.0")
}`,
  },
  {
    path: 'app/src/main/java/com/harmonyhaven/booking/data/OfflineEntities.kt',
    title: 'Room Entities & Offline Mutation Queue',
    description: 'Stores cached bookings, rooms, and pending offline edits/cancellations in SQLite.',
    code: `package com.harmonyhaven.booking.data

import androidx.room.*

@Entity(tableName = "bookings")
data class BookingEntity(
    @PrimaryKey val id: String,
    val name: String,
    val phone: String,
    val ci: String,
    val co: String,
    val room: String,
    val type: String,
    val roomsJson: String,
    val guests: Int,
    val deposit: String,
    val depositAmount: String,
    val status: String,
    val request: String,
    val pendingSync: Boolean = false
)

@Entity(tableName = "sync_queue")
data class SyncMutationEntity(
    @PrimaryKey(autoGenerate = true) val queueId: Long = 0,
    val createdAt: Long = System.currentTimeMillis(),
    val action: String, // addBooking, updateBooking, setRoomStatus, cancelBooking
    val tempId: String? = null,
    val payloadJson: String,
    val attempts: Int = 0
)

@Dao
interface HavenDao {
    @Query("SELECT * FROM bookings ORDER BY ci ASC, room ASC")
    fun observeBookings(): kotlinx.coroutines.flow.Flow<List<BookingEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBookings(items: List<BookingEntity>)

    @Query("DELETE FROM bookings WHERE id = :id")
    suspend fun deleteBooking(id: String)

    @Query("SELECT * FROM sync_queue ORDER BY createdAt ASC")
    suspend fun getPendingMutations(): List<SyncMutationEntity>

    @Insert
    suspend fun enqueueMutation(item: SyncMutationEntity)

    @Query("DELETE FROM sync_queue WHERE queueId = :queueId")
    suspend fun deleteMutation(queueId: Long)
}`,
  },
  {
    path: 'app/src/main/java/com/harmonyhaven/booking/network/AppsScriptClient.kt',
    title: 'Apps Script HTTP Client (Follows Google Redirects)',
    description: 'Sends JSON actions to your Apps Script /exec URL and follows the 302 redirect cleanly.',
    code: `package com.harmonyhaven.booking.network

import com.harmonyhaven.booking.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

object AppsScriptClient {
    private val client = OkHttpClient.Builder()
        .followRedirects(true)
        .followSslRedirects(true)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .build()

    suspend fun call(
        action: String,
        token: String?,
        payload: JSONObject = JSONObject()
    ): JSONObject = withContext(Dispatchers.IO) {
        val bodyJson = JSONObject().apply {
            put("action", action)
            put("token", token ?: JSONObject.NULL)
            put("payload", payload)
        }
        val mediaType = "text/plain; charset=utf-8".toMediaType()
        val req = Request.Builder()
            .url(BuildConfig.APPS_SCRIPT_URL)
            .post(bodyJson.toString().toRequestBody(mediaType))
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty().trim()
            if (raw.startsWith("<")) {
                JSONObject().put("ok", false).put("message", "Apps Script returned HTML. Check doPost() deployment.")
            } else {
                JSONObject(raw)
            }
        }
    }
}`,
  },
  {
    path: 'app/src/main/java/com/harmonyhaven/booking/sync/BookingSyncWorker.kt',
    title: 'WorkManager Auto-Sync When Internet Returns',
    description: 'Automatically runs in the background as soon as Android detects NetworkType.CONNECTED.',
    code: `package com.harmonyhaven.booking.sync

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
                "haven_appscript_sync",
                ExistingWorkPolicy.REPLACE,
                request
            )
        }
    }
}`,
  },
];
