package com.harmonyhaven.booking.network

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
}
