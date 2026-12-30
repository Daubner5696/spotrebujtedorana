package sk.spotrebujte.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import java.io.File;

/** Jediná obrazovka appky: spustí server hry a ukáže TV stránku na celú obrazovku. */
public class MainActivity extends Activity {
    private static final int PORT = 8123;
    private static final String HOME = "http://localhost:" + PORT + "/tv";
    // Späť robí v hre pauzu alebo krok späť, z hlavného menu appku zavrie
    private static final String BACK = "(function(){if(typeof mode==='undefined'||mode==='home'||mode==='intro'||mode==='closed')return 'exit';"
            + "dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));return 'ok';})()";

    private GameServer server;
    private WebView web;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // stránka je naša, beží v tomto televízore
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            String repo = BuildConfig.REPO;
            Updater updater = new Updater(name -> getAssets().open("web/" + name), new File(getFilesDir(), "data"),
                    repo.isEmpty() ? "" : "https://raw.githubusercontent.com/" + repo + "/" + BuildConfig.BRANCH + "/web");
            server = new GameServer(PORT, updater);
            server.start();
            web = new WebView(this);
        } catch (Exception e) {
            fail("Hru sa nepodarilo spustiť. Zavri ju a otvor znova.\n\n" + e.getMessage());
            return;
        }
        web.setBackgroundColor(Color.rgb(16, 37, 43));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !r.getUrl().toString().startsWith("http://localhost:" + PORT + "/"); // nič cudzie sa tu neotvorí
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate(); // televízoru došla pamäť, stránka sa načíta znova
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(HOME);
        web.requestFocus();
    }

    private void fail(String message) {
        TextView t = new TextView(this);
        t.setText(message);
        t.setTextSize(26);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(Color.WHITE);
        t.setBackgroundColor(Color.rgb(16, 37, 43));
        t.setPadding(80, 80, 80, 80);
        setContentView(t);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_BACK || web == null) return super.dispatchKeyEvent(e);
        if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled())
            web.evaluateJavascript(BACK, r -> {
                if (!"\"ok\"".equals(r)) finish();
            });
        return true;
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.evaluateJavascript("if(typeof setPaused==='function')setPaused(true)", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        if (server != null) server.stop();
        super.onDestroy();
    }
}
