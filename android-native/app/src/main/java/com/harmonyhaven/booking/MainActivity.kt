package com.harmonyhaven.booking

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import androidx.webkit.WebViewAssetLoader
import com.harmonyhaven.booking.sync.AppForegroundState
import com.harmonyhaven.booking.sync.BookingSyncWorker
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private class AndroidSyncBridge(private val context: Context) {
        private val appContext = context.applicationContext

        @JavascriptInterface
        fun saveSyncState(rawJson: String) {
            val prefs = appContext.getSharedPreferences(BookingSyncWorker.PREFS_NAME, Context.MODE_PRIVATE)
            var shouldSchedule = false
            try {
                val obj = JSONObject(rawJson)
                val scriptUrl = obj.optString("scriptUrl", BuildConfig.APPS_SCRIPT_URL)
                val token = if (obj.isNull("token")) "" else obj.optString("token", "")
                val username = obj.optString("username", "")
                val password = obj.optString("password", "")
                val incomingQueue = obj.optJSONArray("queue") ?: JSONArray()

                synchronized(BookingSyncWorker.prefLock) {
                    val editor = prefs.edit()
                        .putString(BookingSyncWorker.KEY_SCRIPT_URL, scriptUrl)
                        .putString(BookingSyncWorker.KEY_TOKEN, token)
                        .putString(BookingSyncWorker.KEY_USERNAME, username)
                        .putString(BookingSyncWorker.KEY_PASSWORD, password)

                    if (!BookingSyncWorker.isRunning) {
                        val completedIds = BookingSyncWorker.readStringArray(
                            prefs.getString(BookingSyncWorker.KEY_COMPLETED_QUEUE_IDS, "[]")
                        ).toSet()
                        val filteredQueue = JSONArray()
                        for (i in 0 until incomingQueue.length()) {
                            val item = incomingQueue.optJSONObject(i) ?: continue
                            val qId = item.optString("queueId", "")
                            if (qId.isNotBlank() && !completedIds.contains(qId)) {
                                filteredQueue.put(item)
                            }
                        }
                        editor.putString(BookingSyncWorker.KEY_QUEUE_JSON, filteredQueue.toString())
                        shouldSchedule = filteredQueue.length() > 0
                    } else {
                        shouldSchedule = true
                    }
                    editor.commit()
                }

                if (shouldSchedule) {
                    BookingSyncWorker.schedule(appContext)
                } else {
                    BookingSyncWorker.cancel(appContext)
                }
            } catch (_: Exception) {
            }
        }

        @JavascriptInterface
        fun isBackgroundSyncRunning(): Boolean {
            return BookingSyncWorker.isRunning
        }

        @JavascriptInterface
        fun consumeBackgroundSyncResults(): String {
            val prefs = appContext.getSharedPreferences(BookingSyncWorker.PREFS_NAME, Context.MODE_PRIVATE)
            return synchronized(BookingSyncWorker.prefLock) {
                val completedQueue = prefs.getString(BookingSyncWorker.KEY_COMPLETED_QUEUE_IDS, "[]") ?: "[]"
                val completedTemp = prefs.getString(BookingSyncWorker.KEY_COMPLETED_TEMP_IDS, "[]") ?: "[]"
                val rejected = prefs.getString(BookingSyncWorker.KEY_REJECTED_ITEMS, "[]") ?: "[]"
                val syncedCount = prefs.getInt(BookingSyncWorker.KEY_SYNCED_COUNT, 0)
                val refreshedToken = prefs.getString(BookingSyncWorker.KEY_REFRESHED_TOKEN, "") ?: ""

                prefs.edit()
                    .putString(BookingSyncWorker.KEY_COMPLETED_QUEUE_IDS, "[]")
                    .putString(BookingSyncWorker.KEY_COMPLETED_TEMP_IDS, "[]")
                    .putString(BookingSyncWorker.KEY_REJECTED_ITEMS, "[]")
                    .putInt(BookingSyncWorker.KEY_SYNCED_COUNT, 0)
                    .remove(BookingSyncWorker.KEY_REFRESHED_TOKEN)
                    .commit()

                JSONObject()
                    .put("completedQueueIds", JSONArray(completedQueue))
                    .put("completedTempIds", JSONArray(completedTemp))
                    .put("rejectedItems", JSONArray(rejected))
                    .put("syncedCount", syncedCount)
                    .put("refreshedToken", refreshedToken)
                    .toString()
            }
        }

        @JavascriptInterface
        fun getAppVersionInfo(): String {
            return JSONObject()
                .put("versionCode", BuildConfig.VERSION_CODE)
                .put("versionName", BuildConfig.VERSION_NAME)
                .put("commit", BuildConfig.APP_COMMIT)
                .put("builtAtMs", BuildConfig.APP_BUILT_AT_MS)
                .toString()
        }

        @JavascriptInterface
        fun openExternalUrl(rawUrl: String) {
            val trimmed = rawUrl.trim()
            if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
                return
            }
            try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(trimmed)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                appContext.startActivity(intent)
            } catch (_: Exception) {
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val charcoal = Color.parseColor("#3A3A3A")
        window.statusBarColor = charcoal
        window.navigationBarColor = charcoal

        val container = FrameLayout(this).apply {
            setBackgroundColor(charcoal)
        }

        webView = WebView(this)
        container.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(container)

        WindowCompat.getInsetsController(window, container).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        ViewCompat.setOnApplyWindowInsetsListener(container) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars()
                    or WindowInsetsCompat.Type.displayCutout()
                    or WindowInsetsCompat.Type.ime()
            )
            view.updatePadding(
                left = insets.left,
                top = insets.top,
                right = insets.right,
                bottom = insets.bottom
            )
            WindowInsetsCompat.CONSUMED
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        webView.addJavascriptInterface(AndroidSyncBridge(this), "HarmonyAndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()
                if (url.startsWith("https://appassets.androidplatform.net/")) {
                    return false
                }
                if (url.startsWith("tel:") || url.startsWith("mailto:") || url.startsWith("http")) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    } catch (_: Exception) {
                    }
                    return true
                }
                return false
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        )

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://appassets.androidplatform.net/www/index.html")
        }
    }

    override fun onResume() {
        super.onResume()
        AppForegroundState.isForeground = true
    }

    override fun onPause() {
        AppForegroundState.isForeground = false
        super.onPause()
    }

    override fun onStop() {
        AppForegroundState.isForeground = false
        BookingSyncWorker.scheduleIfPending(this)
        super.onStop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }
}
