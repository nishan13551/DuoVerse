package games.duoverse.arena;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import java.io.IOException;

public class MainActivity extends Activity {
    private WebView game;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        setContentView(game);
        game.setKeepScreenOn(true);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                android.net.Uri url = req.getUrl();
                String host = url.getHost();
                if (!"http".equals(url.getScheme()) || host == null) return true;
                if ("127.0.0.1".equals(host) && url.getPort() == 8791) return false;
                return url.getPort() != 8790 || !"/".equals(url.getPath()) ||
                    !host.matches("(10[.]\\d+|192[.]168|172[.](1[6-9]|2\\d|3[01]))[.]\\d+[.]\\d+");
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                if (!"127.0.0.1".equals(req.getUrl().getHost())) return null;
                if ("http://127.0.0.1:8791/discover".equals(req.getUrl().toString())) {
                    byte[] data = Discovery.find().getBytes(java.nio.charset.StandardCharsets.US_ASCII);
                    return new WebResourceResponse("text/plain", "UTF-8", 200, "OK",
                        java.util.Collections.singletonMap("Cache-Control", "no-store"),
                        new java.io.ByteArrayInputStream(data));
                }
                String file = req.getUrl().getPath().substring(1);
                if (file.isEmpty()) file = "index.html";
                String type = file.endsWith(".js") ? "text/javascript" :
                    file.endsWith(".css") ? "text/css" : file.endsWith(".png") ? "image/png" :
                    file.endsWith(".ttf") ? "font/ttf" : "text/html";
                try {
                    if (file.matches("[a-z]+[.](js|css|png|ttf|html|txt)"))
                        return new WebResourceResponse(type, type.startsWith("text") ? "UTF-8" : null, getAssets().open(file));
                } catch (IOException ignored) {}
                return new WebResourceResponse(type, null, null);
            }
        });
        game.loadUrl("http://127.0.0.1:8791/");
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) game.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onBackPressed() {
        if (game.getUrl() != null && !game.getUrl().startsWith("http://127.0.0.1:8791/"))
            game.loadUrl("http://127.0.0.1:8791/");
        else super.onBackPressed();
    }
    @Override protected void onPause() {game.onPause();super.onPause();}
    @Override protected void onResume() {super.onResume();game.onResume();}
    @Override protected void onDestroy() {game.destroy();super.onDestroy();}
}
