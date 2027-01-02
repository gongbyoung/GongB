package com.cosmic.scenicmv

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var assetServer: LocalAssetServer? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = mutableListOf<Uri>()
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val data = result.data!!
            val clipData = data.clipData
            if (clipData != null) {
                for (i in 0 until clipData.itemCount) {
                    clipData.getItemAt(i).uri?.let { uris.add(it) }
                }
            } else {
                data.data?.let { uris.add(it) }
            }
        }
        filePathCallback?.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this)
        setContentView(webView)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true

        webView.addJavascriptInterface(AndroidSaverBridge(), "AndroidSaver")
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                // Blob URL 다운로드 시 Android MediaStore로 자동 저장 브릿지 주입
                view?.evaluateJavascript(
                    """
                    (function() {
                      if (window.__androidBlobHooked) return;
                      window.__androidBlobHooked = true;
                      const origCreate = HTMLAnchorElement.prototype.click;
                      document.addEventListener('click', function(e) {
                        const a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
                        if (a && a.href && (a.href.startsWith('blob:') || a.href.startsWith('data:'))) {
                          e.preventDefault();
                          const fname = a.getAttribute('download') || ('cosmic_' + Date.now() + '.mp4');
                          fetch(a.href).then(r => r.blob()).then(blob => {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              const b64 = (reader.result || '').split(',')[1];
                              if (b64 && window.AndroidSaver) {
                                window.AndroidSaver.saveBase64(b64, fname, blob.type || 'application/octet-stream');
                              }
                            };
                            reader.readAsDataURL(blob);
                          });
                        }
                      }, true);
                    })();
                    """.trimIndent(),
                    null
                )
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback

                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }
                fileChooserLauncher.launch(Intent.createChooser(intent, "파일 선택"))
                return true
            }
        }

        assetServer = LocalAssetServer(this).apply { start() }
        val port = assetServer?.port ?: 0
        if (port > 0) {
            webView.loadUrl("http://127.0.0.1:$port/index.html")
        }
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        assetServer?.stop()
        webView.destroy()
        super.onDestroy()
    }

    inner class AndroidSaverBridge {
        @JavascriptInterface
        fun saveBase64(base64Data: String, fileName: String, mimeType: String) {
            try {
                val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                        put(MediaStore.Downloads.MIME_TYPE, mimeType)
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CosmicScenicMV")
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    if (uri != null) {
                        contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    }
                }
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "다운로드 저장됨: $fileName", Toast.LENGTH_LONG).show()
                }
            } catch (e: Exception) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "저장 실패: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    /**
     * 외부 의존성 없이 assets/www 를 ES Module CORS 호환 HTTP로 서빙하는 경량 로컬 서버
     */
    inner class LocalAssetServer(private val activity: Activity) {
        private var serverSocket: ServerSocket? = null
        private val executor = Executors.newCachedThreadPool()
        @Volatile private var running = false
        var port: Int = 0
            private set

        fun start() {
            serverSocket = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
            port = serverSocket!!.localPort
            running = true
            executor.execute {
                while (running) {
                    try {
                        val client = serverSocket?.accept() ?: break
                        executor.execute { handleClient(client) }
                    } catch (_: Exception) {
                        break
                    }
                }
            }
        }

        private fun handleClient(socket: Socket) {
            socket.use { s ->
                val reader = BufferedReader(InputStreamReader(s.getInputStream()))
                val reqLine = reader.readLine() ?: return
                val parts = reqLine.split(" ")
                if (parts.size < 2) return
                var path = parts[1].substringBefore("?").trimStart('/')
                if (path.isEmpty()) path = "index.html"

                val assetPath = "www/$path"
                val out = s.getOutputStream()
                try {
                    val data = activity.assets.open(assetPath).use { it.readBytes() }
                    val mime = when {
                        path.endsWith(".html") -> "text/html; charset=utf-8"
                        path.endsWith(".js") -> "application/javascript; charset=utf-8"
                        path.endsWith(".css") -> "text/css; charset=utf-8"
                        path.endsWith(".json") -> "application/json; charset=utf-8"
                        path.endsWith(".png") -> "image/png"
                        path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
                        else -> "application/octet-stream"
                    }
                    val header = "HTTP/1.1 200 OK\r\nContent-Type: $mime\r\nContent-Length: ${data.size}\r\nAccess-Control-Allow-Origin: *\r\n\r\n"
                    out.write(header.toByteArray())
                    out.write(data)
                } catch (_: Exception) {
                    val msg = "Not Found".toByteArray()
                    out.write("HTTP/1.1 404 Not Found\r\nContent-Length: ${msg.size}\r\n\r\n".toByteArray())
                    out.write(msg)
                }
                out.flush()
            }
        }

        fun stop() {
            running = false
            try { serverSocket?.close() } catch (_: Exception) {}
            executor.shutdownNow()
        }
    }
}
