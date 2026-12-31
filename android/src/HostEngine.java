package games.duoverse.arena;

import android.app.Activity;
import android.webkit.*;
import java.io.IOException;

final class HostEngine {
    private final WebView engine;
    private final LanServer server;

    HostEngine(Activity activity, String ip, Runnable ready) throws IOException {
        server = new LanServer(activity.getAssets()::open);
        server.start();
        try { server.discover(); } catch (IOException ignored) {}
        engine = new WebView(activity);
        engine.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage error) {
                android.util.Log.e("DuoEngine",error.message());
                return true;
            }
        });
        activity.addContentView(engine, new android.widget.FrameLayout.LayoutParams(1, 1,
                android.view.Gravity.BOTTOM | android.view.Gravity.END));
        engine.setImportantForAccessibility(android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        engine.getSettings().setJavaScriptEnabled(true);
        engine.getSettings().setAllowFileAccess(false);
        engine.getSettings().setAllowContentAccess(false);
        engine.addJavascriptInterface(new Bridge(ip, ready), "LanEngine");
        engine.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if ("http://127.0.0.1:8791/engine.html".equals(r.getUrl().toString())) {
                    String html = "<script src='/engine.js'></script>";
                    return new WebResourceResponse("text/html", "UTF-8",
                        new java.io.ByteArrayInputStream(html.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
                }
                if ("http://127.0.0.1:8791/engine.js".equals(r.getUrl().toString())) {
                    try { return new WebResourceResponse("text/javascript", "UTF-8", activity.getAssets().open("engine.js")); }
                    catch (IOException ignored) {}
                }
                return new WebResourceResponse("text/plain", null, null);
            }
        });
        engine.loadUrl("http://127.0.0.1:8791/engine.html");
    }

    public final class Bridge {
        private final String ip;
        private final Runnable ready;
        Bridge(String ip, Runnable ready) { this.ip = ip; this.ready = ready; }
        @JavascriptInterface public String address() { return "http://" + ip + ":8790"; }
        @JavascriptInterface public String token() { return java.util.UUID.randomUUID().toString(); }
        @JavascriptInterface public String poll() { return server.poll(); }
        @JavascriptInterface public void send(int id, String data) { server.send(id, data); }
        @JavascriptInterface public void disconnect(int id) { server.closeClient(id); }
        @JavascriptInterface public void ready() { ready.run(); }
    }

    void stop() {
        ((android.view.ViewGroup)engine.getParent()).removeView(engine);
        engine.destroy();
        server.stop();
    }
}
