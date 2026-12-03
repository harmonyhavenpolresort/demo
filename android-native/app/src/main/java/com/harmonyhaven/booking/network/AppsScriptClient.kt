package com.harmonyhaven.booking.network

import android.net.Uri
import com.harmonyhaven.booking.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

object AppsScriptClient {
    private val client = OkHttpClient.Builder()
        .followRedirects(true)
        .followSslRedirects(true)
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .writeTimeout(10, TimeUnit.SECONDS)
        .build()

    private fun isAllowedAppsScriptUrl(url: String): Boolean {
        return try {
            val parsed = Uri.parse(url)
            val host = parsed.host?.lowercase().orEmpty()
            parsed.scheme.equals("https", ignoreCase = true) &&
                (host == "script.google.com" || host == "script.googleusercontent.com")
        } catch (_: Exception) {
            false
        }
    }

    suspend fun call(
        action: String,
        token: String?,
        payload: JSONObject = JSONObject(),
        customUrl: String? = null
    ): JSONObject = withContext(Dispatchers.IO) {
        val targetUrl = customUrl?.takeIf { it.isNotBlank() } ?: BuildConfig.APPS_SCRIPT_URL
        if (!isAllowedAppsScriptUrl(targetUrl)) {
            return@withContext JSONObject()
                .put("ok", false)
                .put("message", "Invalid Apps Script URL.")
        }

        val bodyJson = JSONObject().apply {
            put("action", action)
            put("token", token ?: JSONObject.NULL)
            put("payload", payload)
        }
        val mediaType = "text/plain; charset=utf-8".toMediaType()
        val req = Request.Builder()
            .url(targetUrl)
            .post(bodyJson.toString().toRequestBody(mediaType))
            .build()

        client.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty().trim()
            if (raw.startsWith("<")) {
                throw IOException("Apps Script returned HTML.")
            }
            JSONObject(raw)
        }
    }
}
