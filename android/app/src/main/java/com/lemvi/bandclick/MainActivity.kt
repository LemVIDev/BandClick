package com.lemvi.bandclick

import android.Manifest.permission.*
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager.PERMISSION_GRANTED
import android.net.Uri
import android.media.midi.*
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.*

private const val HOME = "https://bandclick-rwdl.onrender.com/"
private const val MEDIA = 1
private const val IMAGE = 2
private const val BACKUP = 3
private const val WIFI_NAME = 4

@Suppress("DEPRECATION")
class MainActivity : Activity() {
    private lateinit var page: WebView
    private var pending: PermissionRequest? = null
    private var backup: String? = null
    private var picker: ValueCallback<Array<Uri>>? = null

    private var port: WebMessagePort? = null
    private var current: LocalSession? = null
    private var generation = ""

    private fun shutdown() {
        generation = ""
        current?.close()
        current = null
        page.keepScreenOn = false
    }

    private fun interfaces() = java.net.NetworkInterface.getNetworkInterfaces().toList()
        .filter { !it.name.startsWith("rmnet") && !it.name.startsWith("ccmni") &&
            runCatching { it.isUp && !it.isLoopback && !it.isPointToPoint }.getOrDefault(false) }
        .sortedBy { if (it.name.startsWith("ap") || it.name.contains("softap")) 0 else if (it.name.startsWith("wlan")) 1 else 2 }
        .flatMap { it.inetAddresses.toList() }
        .filter { it is java.net.Inet4Address && it.isSiteLocalAddress }
        .mapNotNull { it.hostAddress }.distinct()

    // Match the SSID to its Wi-Fi address, never to a concurrent hotspot.
    private fun reportNetworks(requested: Boolean = false) {
        val ips = runCatching { interfaces() }.getOrDefault(emptyList())
        val allowed = checkSelfPermission(ACCESS_FINE_LOCATION) == PERMISSION_GRANTED
        val info = org.json.JSONObject().put("ips", org.json.JSONArray(ips))
            .put("allowed", allowed).put("requested", requested)
        runCatching {
            val cm = getSystemService(android.net.ConnectivityManager::class.java)
            val wifi = cm.allNetworks.filter {
                cm.getNetworkCapabilities(it)?.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) == true
            }.flatMap { cm.getLinkProperties(it)?.linkAddresses.orEmpty() }
                .mapNotNull { it.address.hostAddress }.filter { it in ips }
            info.put("wifi", org.json.JSONArray(wifi))
            if (allowed && wifi.isNotEmpty()) {
                val manager = applicationContext.getSystemService(android.net.wifi.WifiManager::class.java)
                val connection = manager.connectionInfo
                val address = android.text.format.Formatter.formatIpAddress(connection.ipAddress)
                val name = connection.ssid?.removeSurrounding("\"")
                if (address in wifi && !name.isNullOrBlank() && name != android.net.wifi.WifiManager.UNKNOWN_SSID) {
                    info.put("ssid", name).put("address", address)
                }
            }
        }
        port?.postMessage(WebMessage("0|networks|$info"))
    }

    // Prefer the on-link Wi-Fi route even when Android keeps mobile data as default.
    private fun wifiSocket(address: java.net.InetAddress): java.net.Socket {
        val cm = getSystemService(android.net.ConnectivityManager::class.java)
        for (network in cm.allNetworks) {
            if (cm.getNetworkCapabilities(network)?.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) != true) continue
            if (cm.getLinkProperties(network)?.routes?.any { !it.isDefaultRoute && it.matches(address) } == true)
                return network.socketFactory.createSocket()
        }
        return java.net.Socket()
    }

    private var midi: MidiDevice? = null
    private var midiOut: MidiOutputPort? = null
    private fun media(action: String) { port?.postMessage(WebMessage("0|media|$action")) }
    private fun pedals() {
        val manager = getSystemService(MidiManager::class.java)
        val info = manager?.devices?.firstOrNull { it.outputPortCount > 0 }
            ?: return media("info:Connect a MIDI input and retry.")
        manager.openDevice(info, { device ->
            if (isDestroyed) { device?.close(); return@openDevice }
            midiOut?.close()
            midi?.close()
            midi = device
            midiOut = device?.openOutputPort(0)
            midiOut?.connect(object : MidiReceiver() {
                override fun onSend(data: ByteArray, offset: Int, count: Int, time: Long) {
                    for (i in offset until offset + count - 2) {
                        val note = data[i+1].toInt()
                        if ((data[i].toInt() and 240) == 144 && note in 60..64 && data[i+2] > 0)
                            page.post { media("midi:$note") }
                    }
                }
            })
            media(if (midiOut == null) "info:MIDI unavailable" else "info:Listening for notes 60–64")
        }, android.os.Handler(mainLooper))
    }
    private fun receive(data: String) {
        val fields = data.split('|', limit = 3)
        if (fields.size != 3) return
        val (id, action, value) = fields
        if (action == "backup") {
            if (backup != null) return
            backup = value
            runCatching {
                startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, "BandClick-backup.json")
                }, BACKUP)
            }.onFailure { backup = null; media("info:Could not open file picker") }
            return
        }
        if (action == "midi") { runCatching { pedals() }.onFailure { media("info:MIDI unavailable") }; return }
        if (action == "media") {
            val service = Intent(this, PlayerService::class.java)
            if (value == "playing") runCatching { startForegroundService(service) }
                .onFailure { media("info:Keep BandClick visible for playback") }
            else if (value == "stopped") stopService(service)
            return
        }
        if (action == "list") { reportNetworks(); return }
        if (action == "wifiName") {
            if (checkSelfPermission(ACCESS_FINE_LOCATION) == PERMISSION_GRANTED) reportNetworks(true)
            else requestPermissions(arrayOf(ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION), WIFI_NAME)
            return
        }
        if (action == "host" || action == "join") {
            shutdown()
            generation = id
            page.keepScreenOn = true
            val session = LocalSession(::wifiSocket) { reply ->
                page.post {
                    if (generation == id) port?.postMessage(WebMessage("$id|$reply"))
                }
            }
            current = session
            if (action == "host") session.host(value)
            else session.join(value.substringBefore('|'), value.substringAfter('|'))
        } else if (generation == id) {
            when (action) {
                "ping" -> current?.ping(value)
                "data" -> current?.side(value)
                "cmd" -> current?.broadcast(value)
                "close" -> shutdown()
            }
        }
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        page = WebView(this)
        setContentView(page)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.decorView.setOnApplyWindowInsetsListener { view, insets ->
                val edges = insets.getInsets(WindowInsets.Type.systemBars() or
                    WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom)
                WindowInsets.CONSUMED
            }
        }
        page.setBackgroundColor(0xff10110f.toInt())
        CookieManager.getInstance().setAcceptThirdPartyCookies(page, false)
        page.settings.apply {
            safeBrowsingEnabled = true
            javaScriptCanOpenWindowsAutomatically = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        page.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                if (url.substringBefore('#') != HOME || port != null) return
                val pair = view.createWebMessageChannel()
                port = pair[0]
                pair[0].setWebMessageCallback(object : WebMessagePort.WebMessageCallback() {
                    override fun onMessage(channel: WebMessagePort, message: WebMessage) {
                        message.data?.let { receive(it) }
                    }
                })
                view.postWebMessage(WebMessage("bandclick-local", arrayOf(pair[1])), Uri.parse(HOME))
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                request.url.buildUpon().fragment(null).build().toString() != HOME

            // Preserve the production origin for secure media, API calls and band sockets.
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val path = request.url.path.orEmpty()
                if (request.url.toString().startsWith(HOME + "ocr/") &&
                    path.matches(Regex("/ocr/[A-Za-z0-9._-]+"))) {
                    val mime = if (path.endsWith(".js")) "application/javascript" else "application/octet-stream"
                    // A missing scanner asset must fail the request without killing WebView.
                    return try {
                        WebResourceResponse(mime, null, assets.open(path.drop(1)))
                    } catch (_: java.io.IOException) {
                        WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                            emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                    }
                }
                if (!request.isForMainFrame || request.url.buildUpon().fragment(null).build().toString() != HOME)
                    return null
                return WebResourceResponse("text/html", "utf-8", assets.open("index.html"))
            }
        }
        page.webChromeClient = object : WebChromeClient() {
            override fun getDefaultVideoPoster(): android.graphics.Bitmap =
                android.graphics.Bitmap.createBitmap(1, 1, android.graphics.Bitmap.Config.ARGB_8888)
            override fun onPermissionRequest(request: PermissionRequest) {
                val permission = when (request.resources.singleOrNull()) {
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> RECORD_AUDIO
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> CAMERA
                    else -> return request.deny()
                }
                if (request.origin.toString().trimEnd('/') + "/" != HOME || pending != null)
                    return request.deny()
                if (checkSelfPermission(permission) == PERMISSION_GRANTED)
                    return request.grant(request.resources)
                pending = request
                requestPermissions(arrayOf(permission), MEDIA)
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (request === pending) pending = null
            }

            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>,
                                           params: FileChooserParams): Boolean {
                if (picker != null) return false
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (params.acceptTypes.any { it.startsWith("audio/") }) "audio/*" else if (params.acceptTypes.any { it.contains("json") }) "*/*" else "image/*"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                }
                picker = callback
                try {
                    startActivityForResult(intent, IMAGE)
                } catch (_: android.content.ActivityNotFoundException) {
                    picker = null
                    return false
                }
                return true
            }
        }
        PlayerService.dispatch = ::media
        page.loadUrl(HOME)
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        if (code == WIFI_NAME) { reportNetworks(true); return }
        if (code != MEDIA) return
        val request = pending ?: return
        pending = null
        if (results.singleOrNull() == PERMISSION_GRANTED) request.grant(request.resources)
        else request.deny()
    }

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        if (code == BACKUP) {
            val payload = backup
            backup = null
            val uri = data?.data
            if (result == RESULT_OK && payload != null && uri != null && uri.scheme == "content") {
                Thread {
                    val ok = runCatching {
                        requireNotNull(contentResolver.openOutputStream(uri, "wt")).use { it.write(payload.toByteArray()) }
                    }.isSuccess
                    page.post { if (!isDestroyed) media(if (ok) "info:Backup saved" else "info:Backup failed") }
                }.start()
            }
            return
        }
        if (code != IMAGE) return
        val uris = data?.clipData?.let { clip -> (0 until minOf(8, clip.itemCount)).map { clip.getItemAt(it).uri } }
            ?: listOfNotNull(data?.data)
        picker?.onReceiveValue(uris.filter { it?.scheme == "content" }.toTypedArray().takeIf { result == RESULT_OK && it.isNotEmpty() })
        picker = null
    }

    @Deprecated("Compatibility with Android 8 and later")
    override fun onBackPressed() {
        page.evaluateJavascript(
            "(()=>{const d=Array.from(document.querySelectorAll('dialog[open]')).pop();if(!d)return window.back5?.()||false;" +
            "if(d.dispatchEvent(new Event('cancel',{cancelable:true}))&&d.open)d.close();return true})()"
        ) { handled ->
            if (handled != "true" && !isDestroyed) {
                if (page.canGoBack()) page.goBack() else moveTaskToBack(true)
            }
        }
    }

    override fun onDestroy() {
        PlayerService.dispatch = null
        stopService(Intent(this, PlayerService::class.java))
        midiOut?.close()
        midi?.close()
        shutdown()
        port?.close()
        port = null
        pending?.deny()
        picker?.onReceiveValue(null)
        page.destroy()
        super.onDestroy()
    }
}
