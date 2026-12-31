package sk.spotrebujte.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import java.io.File;
import java.util.Locale;

/** Jediná obrazovka appky: spustí server hry a ukáže TV stránku na celú obrazovku. */
public class MainActivity extends Activity {
    private static final int PORT = 8123;
    private static final String HOME = "http://localhost:" + PORT + "/tv";
    // Späť robí v hre pauzu alebo krok späť, z hlavného menu appku zavrie
    private static final String BACK = "(function(){if(typeof mode==='undefined'||mode==='home'||mode==='intro'||mode==='closed')return 'exit';"
            + "dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));return 'ok';})()";

    private static final long PATIENCE = 45000; // dovtedy musí stránka odpovedať, inak sa ukáže hláška
    private static int crashes; // pády zobrazovania po sebe, aby sa hra nenačítavala donekonečna
    private static long lastCrash;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private GameServer server;
    private WebView web;
    private boolean alive;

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
            fail(webView() == null ? Problem.WEBVIEW : Problem.START, e.getMessage());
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
        web.addJavascriptInterface(new Appka(), "Appka");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !r.getUrl().toString().startsWith("http://localhost:" + PORT + "/"); // nič cudzie sa tu neotvorí
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                long now = SystemClock.elapsedRealtime();
                crashes = now - lastCrash < 120000 ? crashes + 1 : 1;
                lastCrash = now;
                if (crashes < 3) recreate(); // televízoru došla pamäť, stránka sa načíta znova
                else {
                    crashes = 0;
                    fail(Problem.WEBVIEW, "render");
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) fail(Problem.START, String.valueOf(e.getDescription()));
            }
        });
        setContentView(web);
        web.loadUrl(HOME);
        web.requestFocus();
        handler.postDelayed(this::check, 5000);
        handler.postDelayed(() -> {
            if (!alive && hasWindowFocus()) fail(Problem.WEBVIEW, "timeout");
        }, PATIENCE);
    }

    /** Stránka odpovie, len keď ju WebView naozaj načítal. Vlastné chyby už potom ukáže sama (stare.js). */
    private void check() {
        if (web == null || alive) return;
        web.evaluateJavascript("typeof HRA!=='undefined'||typeof mode!=='undefined'", r -> alive |= "true".equals(r));
        handler.postDelayed(this::check, 5000);
    }

    /** Stránka hry cez toto appku vypne po rozlúčke, netreba druhýkrát stláčať Späť. Cudzia stránka sa sem nedostane. */
    private final class Appka {
        @JavascriptInterface
        public void zavri() {
            handler.post(MainActivity.this::finish);
        }
    }

    private enum Problem { START, WEBVIEW }

    private static PackageInfo webView() {
        try {
            return WebView.getCurrentWebViewPackage();
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Namiesto čiernej obrazovky povie, čo sa stalo a čo s tým. */
    private void fail(Problem problem, String detail) {
        handler.removeCallbacksAndMessages(null);
        if (web != null) {
            WebView old = web;
            web = null;
            setContentView(new View(this));
            handler.post(old::destroy); // nie počas jeho vlastného hlásenia
        }
        String lang = Locale.getDefault().getLanguage(), text;
        boolean sk = lang.equals("sk") || lang.equals("cs"), uk = lang.equals("uk");
        if (problem == Problem.START)
            text = sk ? "Hru sa nepodarilo spustiť.\n\nZavri ju a otvor znova. Ak to nepomôže, reštartuj televízor."
                    : uk ? "Не вдалося запустити гру.\n\nЗакрий її й відкрий знову. Якщо не допоможе, перезапусти телевізор."
                    : "The game could not start.\n\nClose it and open it again. If that does not help, restart the TV.";
        else
            text = sk ? "Televízor nevie zobraziť hru.\n\nV Obchode Play aktualizuj „Android System WebView“ (alebo Google Chrome), prípadne systém v Nastaveniach televízora. Potom televízor vypni a zapni a hru otvor znova."
                    : uk ? "Телевізор не може показати гру.\n\nУ Google Play онови «Android System WebView» (або Google Chrome) чи систему в налаштуваннях телевізора. Потім вимкни й увімкни телевізор і відкрий гру знову."
                    : "The TV cannot display the game.\n\nIn the Play Store, update “Android System WebView” (or Google Chrome), or update the system in the TV settings. Then turn the TV off and on and open the game again.";
        PackageInfo p = webView();
        TextView t = new TextView(this);
        t.setText(text + "\n\nWebView " + (p == null ? "–" : p.versionName) + (detail == null ? "" : " · " + detail));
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
        handler.removeCallbacksAndMessages(null);
        if (web != null) {
            web.destroy();
            web = null;
        }
        if (server != null) server.stop();
        super.onDestroy();
    }
}
