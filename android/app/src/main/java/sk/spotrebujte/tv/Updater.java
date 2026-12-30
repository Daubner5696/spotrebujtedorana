package sk.spotrebujte.tv;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Iterator;
import java.util.regex.Pattern;

/**
 * Obsah hry a jeho aktualizácie z verejného GitHub repozitára. Robí to isté ako updater.py.
 * Stiahnutá verzia sa použije, až keď je kompletná a sedia kontrolné súčty. Ak sa ani raz nerozbehne, zahodí sa.
 */
public final class Updater {
    static final int SHELL = 1; // verzia appky, obsah môže vyžadovať novšiu
    static final Pattern SAFE_PATH = Pattern.compile("[a-z0-9_-]+(/[a-z0-9_-]+)*\\.(html|js|css|json|svg|png|webp|mp3)");
    private static final String[] REQUIRED = {"tv.html", "tv.js", "phone.html", "qr.js", "art.js", "fx.js", "content/lang.json",
            "content/packs.json", "content/modes.json", "content/themes.json", "content/estimates.json", "content/sorts.json"};
    private static final int MAX_FILE = 8 * 1024 * 1024, MAX_FILES = 300;

    /** Pribalené súbory: v televízore sú v appke, pri skúšaní v počítači v priečinku web. */
    public interface Bundled {
        InputStream open(String name) throws IOException;
    }

    private final Bundled bundled;
    private final File data, active;
    private final String base;
    private volatile File dir; // null = hrá sa pribalená verzia
    private volatile int version;
    private volatile boolean confirmed = true;

    /** base je adresa priečinka web na GitHube, prázdna aktualizácie vypne */
    public Updater(Bundled bundled, File data, String base) throws IOException, JSONException {
        this.bundled = bundled;
        this.data = data;
        this.base = base;
        active = new File(data, "active.json");
        version = new JSONObject(text(all(bundled.open("version.json")))).getInt("version");
        try {
            JSONObject state = new JSONObject(text(all(new FileInputStream(active))));
            if (!state.getBoolean("ok")) {
                remove(folder(state.getInt("version")));
                state = new JSONObject().put("version", state.getInt("previous")).put("ok", true);
                save(state);
            }
            File f = folder(state.getInt("version"));
            if (state.getInt("version") > version && f.isDirectory()) {
                dir = f;
                version = state.getInt("version");
            }
        } catch (IOException | JSONException ignored) {
            // nič stiahnuté, hrá sa pribalená verzia
        }
    }

    public int version() {
        return version;
    }

    /** Súbor hry alebo null, keď neexistuje. Meno musí byť overené cez SAFE_PATH. */
    byte[] read(String name) {
        File d = dir;
        try {
            return all(d == null ? bundled.open(name) : new FileInputStream(new File(d, name)));
        } catch (IOException e) {
            return null;
        }
    }

    /** TV stránka sa rozbehla, novú verziu si môžeme nechať. */
    synchronized void confirm() {
        if (confirmed) return;
        try {
            save(new JSONObject().put("version", version).put("ok", true));
            confirmed = true;
        } catch (IOException | JSONException ignored) {
        }
    }

    JSONObject check() throws IOException, JSONException {
        if (base.isEmpty()) return new JSONObject().put("current", version).put("available", false).put("configured", false);
        JSONObject m = manifest();
        String notes = m.optString("notes");
        return new JSONObject().put("current", version).put("configured", true).put("version", m.getInt("version"))
                .put("available", m.getInt("version") > version).put("notes", notes.substring(0, Math.min(600, notes.length())))
                .put("needsApp", m.optInt("shell", 1) > SHELL);
    }

    synchronized int install() throws IOException, JSONException {
        if (base.isEmpty()) throw new IOException("Repozitár nie je nastavený");
        JSONObject m = manifest(), files = m.getJSONObject("files");
        int next = m.getInt("version"), previous = version;
        if (next <= previous) return previous;
        if (m.optInt("shell", 1) > SHELL) throw new IOException("Treba novšiu appku");
        File folder = folder(next), tmp = new File(data, "v" + next + ".tmp");
        remove(tmp);
        try {
            for (Iterator<String> it = files.keys(); it.hasNext(); ) {
                String path = it.next();
                byte[] body = fetch(base + "/" + path);
                if (!sha256(body).equals(files.getString(path))) throw new IOException("Súbor sa nestiahol správne: " + path);
                write(new File(tmp, path), body);
            }
            remove(folder);
            if (!tmp.renameTo(folder)) throw new IOException("Novú verziu sa nepodarilo uložiť");
        } finally {
            remove(tmp);
        }
        save(new JSONObject().put("version", next).put("ok", false).put("previous", previous));
        confirmed = false;
        version = next;
        dir = folder;
        return next;
    }

    private JSONObject manifest() throws IOException, JSONException {
        JSONObject m = new JSONObject(text(fetch(base + "/version.json"))), files = m.getJSONObject("files");
        boolean good = m.getInt("version") > 0 && files.length() <= MAX_FILES;
        for (String r : REQUIRED) good &= files.has(r);
        for (Iterator<String> it = files.keys(); it.hasNext(); ) good &= SAFE_PATH.matcher(it.next()).matches();
        if (!good) throw new IOException("Neplatný súbor version.json");
        return m;
    }

    private File folder(int v) {
        return new File(data, "v" + v);
    }

    private void save(JSONObject state) throws IOException {
        File tmp = new File(data, "active.tmp");
        write(tmp, state.toString().getBytes(StandardCharsets.UTF_8));
        if (!tmp.renameTo(active)) { // niektoré systémy existujúci súbor neprepíšu
            active.delete();
            if (!tmp.renameTo(active)) throw new IOException("Stav sa nepodarilo uložiť");
        }
    }

    private static void write(File f, byte[] body) throws IOException {
        File parent = f.getParentFile();
        if (!parent.isDirectory() && !parent.mkdirs()) throw new IOException("Priečinok sa nedá vytvoriť");
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(body);
        }
    }

    private static void remove(File f) {
        File[] list = f.listFiles();
        if (list != null) for (File x : list) remove(x);
        f.delete();
    }

    private static byte[] fetch(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("Odpoveď " + c.getResponseCode());
            return all(c.getInputStream());
        } finally {
            c.disconnect();
        }
    }

    private static byte[] all(InputStream stream) throws IOException {
        try (InputStream in = stream; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) {
                out.write(buf, 0, n);
                if (out.size() > MAX_FILE) throw new IOException("Súbor je príliš veľký");
            }
            return out.toByteArray();
        }
    }

    private static String text(byte[] b) {
        return new String(b, StandardCharsets.UTF_8);
    }

    private static String sha256(byte[] body) throws IOException {
        try {
            StringBuilder s = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(body)) s.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }
}
