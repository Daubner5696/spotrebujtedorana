package sk.spotrebujte.tv;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * Malý server v televízore: posiela stránky a prepája TV s mobilmi. Robí to isté ako server.py.
 * Pravidlá hry tu nie sú, tie má TV stránka. Nepoužíva nič z Androidu, aby sa dal skúšať aj v počítači.
 */
public final class GameServer {
    private static final int MAX_MESSAGE = 64 * 1024, MAX_HEAD = 16 * 1024, MAX_PHONES = 24, MAX_QUEUE = 300;
    private static final byte[] END = new byte[0];

    private final int port;
    private final Updater updater;
    private final Object lock = new Object();
    private final Map<String, Ws> phones = new LinkedHashMap<>();
    private Ws tv;
    private ServerSocket server;

    public GameServer(int port, Updater updater) {
        this.port = port;
        this.updater = updater;
    }

    public void start() throws IOException {
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress(port));
        server = s;
        thread("prijem", () -> {
            while (!s.isClosed()) {
                try {
                    Socket c = s.accept();
                    thread("spojenie", () -> handle(c));
                } catch (IOException e) {
                    if (s.isClosed()) return;
                }
            }
        });
    }

    public void stop() {
        List<Ws> open;
        synchronized (lock) {
            open = new ArrayList<>(phones.values());
            if (tv != null) open.add(tv);
        }
        try {
            if (server != null) server.close();
        } catch (IOException ignored) {
        }
        for (Ws w : open) w.close(1001);
    }

    private static void thread(String name, Runnable r) {
        Thread t = new Thread(r, "kviz-" + name);
        t.setDaemon(true);
        t.start();
    }

    /** Adresa televízora v domácej sieti. Kábel a Wi‑Fi majú prednosť pred ostatnými sieťami. */
    static String lanIp() {
        String best = "127.0.0.1";
        int score = 0;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress() || a.isLinkLocalAddress()) continue;
                    String name = n.getName();
                    int s = (a.isSiteLocalAddress() ? 2 : 1) + (name.startsWith("eth") || name.startsWith("wlan") ? 4 : 0);
                    if (s > score) {
                        score = s;
                        best = a.getHostAddress();
                    }
                }
            }
        } catch (IOException ignored) {
        }
        return best;
    }

    /* ---------- HTTP ---------- */

    private void handle(Socket c) {
        try (Socket socket = c) {
            socket.setTcpNoDelay(true);
            socket.setSoTimeout(10000);
            DataInputStream in = new DataInputStream(new BufferedInputStream(socket.getInputStream()));
            OutputStream out = socket.getOutputStream();
            String[] lines = readHead(in).split("\r\n");
            String[] first = lines[0].split(" ");
            if (first.length != 3) return;
            Map<String, String> headers = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int k = lines[i].indexOf(':');
                if (k > 0) headers.put(lines[i].substring(0, k).toLowerCase(Locale.ROOT), lines[i].substring(k + 1).trim());
            }
            int q = first[1].indexOf('?');
            String method = first[0], path = q < 0 ? first[1] : first[1].substring(0, q), query = q < 0 ? "" : first[1].substring(q + 1);
            if (path.equals("/ws") && headers.containsKey("sec-websocket-key")) {
                // Cudzia webová stránka sa nesmie pripojiť do hry.
                if (!sameOrigin(headers)) {
                    respond(out, "403 Forbidden", "text/plain", new byte[0]);
                    return;
                }
                byte[] hash = MessageDigest.getInstance("SHA-1").digest(
                        (headers.get("sec-websocket-key") + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII));
                out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "
                        + base64(hash) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                out.flush();
                socket.setSoTimeout(0);
                Ws ws = new Ws(socket, in, out);
                if ("tv".equals(param(query, "role"))) runTv(ws);
                else runPhone(ws, param(query, "id"));
                ws.drain();
            } else if (path.equals("/info") && method.equals("GET")) {
                respond(out, "200 OK", type("a.json"), utf8(new JSONObject().put("url", "http://" + lanIp() + ":" + port).toString()));
            } else if (path.startsWith("/update/")) {
                update(out, method, path.substring(8), socket.getInetAddress().isLoopbackAddress(), sameOrigin(headers));
            } else {
                String name = path.equals("/") ? "phone.html" : path.equals("/tv") ? "tv.html" : path.substring(1);
                byte[] body = method.equals("GET") && Updater.SAFE_PATH.matcher(name).matches() ? updater.read(name) : null;
                if (body == null) respond(out, "404 Not Found", "text/plain", utf8("404"));
                else respond(out, "200 OK", type(name), body);
            }
        } catch (Exception ignored) {
            // prerušené alebo pokazené spojenie, hra beží ďalej
        }
    }

    private static String readHead(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        while (b.length() < MAX_HEAD) {
            int c = in.read();
            if (c < 0) throw new IOException("koniec");
            b.append((char) c);
            int n = b.length();
            if (c == '\n' && n >= 4 && b.charAt(n - 2) == '\r' && b.charAt(n - 3) == '\n' && b.charAt(n - 4) == '\r') return b.substring(0, n - 4);
        }
        throw new IOException("dlhá hlavička");
    }

    private static boolean sameOrigin(Map<String, String> headers) {
        String origin = headers.get("origin"), host = headers.get("host");
        if (origin == null || host == null) return false;
        try {
            return host.equals(URI.create(origin).getRawAuthority());
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static String param(String query, String key) {
        for (String part : query.split("&")) if (part.startsWith(key + "=")) return part.substring(key.length() + 1);
        return "";
    }

    private static void respond(OutputStream out, String status, String type, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length
                + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static String type(String name) {
        switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript; charset=utf-8";
            case "css": return "text/css; charset=utf-8";
            case "json": return "application/json; charset=utf-8";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "webp": return "image/webp";
            default: return "audio/mpeg";
        }
    }

    /** Kontrola a inštalácia nového obsahu, smie to iba samotná TV. */
    private void update(OutputStream out, String method, String action, boolean local, boolean same) throws IOException, JSONException {
        String status = "200 OK";
        JSONObject result;
        try {
            if (action.equals("check") && method.equals("GET") && local) result = updater.check();
            else if (action.equals("install") && method.equals("POST") && local && same) result = new JSONObject().put("version", updater.install());
            else {
                status = "403 Forbidden";
                result = new JSONObject().put("error", "Aktualizovať sa dá iba na TV");
            }
        } catch (IOException | JSONException | RuntimeException e) {
            status = "502 Bad Gateway";
            result = new JSONObject().put("error", "Aktualizácia sa nepodarila");
        }
        respond(out, status, type("a.json"), utf8(result.toString()));
    }

    /* ---------- Prepájanie TV a mobilov ---------- */

    private void runTv(Ws ws) throws IOException {
        updater.confirm();
        synchronized (lock) {
            if (tv != null) tv.close(4000); // hru prevzala iná obrazovka
            tv = ws;
            for (Ws p : phones.values()) p.send(hello("hello"));
        }
        try {
            for (JSONObject m; (m = ws.read()) != null; ) {
                Object data = m.opt("data");
                synchronized (lock) {
                    Ws phone = phones.get(m.optString("to"));
                    if (tv == ws && phone != null && data instanceof JSONObject) phone.send(data.toString());
                }
            }
        } finally {
            synchronized (lock) {
                if (tv == ws) {
                    tv = null;
                    for (Ws p : phones.values()) p.send("{\"v\":\"notv\"}");
                }
            }
        }
    }

    private void runPhone(Ws ws, String id) throws IOException, JSONException {
        synchronized (lock) {
            if (id.isEmpty() || id.length() > 40 || (!phones.containsKey(id) && phones.size() >= MAX_PHONES)) {
                ws.close(4001);
                return;
            }
            Ws old = phones.put(id, ws);
            if (old != null) old.close(4000);
            ws.send(hello(tv != null ? "hello" : "notv"));
        }
        try {
            for (JSONObject m; (m = ws.read()) != null; ) toTv(ws, id, m);
        } finally {
            synchronized (lock) {
                if (phones.get(id) == ws) {
                    toTv(ws, id, new JSONObject().put("t", "leave"));
                    phones.remove(id);
                }
            }
        }
    }

    private void toTv(Ws ws, String id, JSONObject data) throws JSONException {
        synchronized (lock) {
            if (tv != null && phones.get(id) == ws) tv.send(new JSONObject().put("from", id).put("data", data).toString());
        }
    }

    private String hello(String view) {
        return "{\"v\":\"" + view + "\",\"ver\":" + updater.version() + "}";
    }

    /* ---------- WebSocket ---------- */

    /** Odosiela vlastným vláknom, aby jeden uspatý mobil nezdržal ostatných. */
    private static final class Ws {
        private final Socket socket;
        private final DataInputStream in;
        private final LinkedBlockingQueue<byte[]> queue = new LinkedBlockingQueue<>(MAX_QUEUE);
        private final Thread writer;
        private volatile boolean closing;

        Ws(Socket socket, DataInputStream in, OutputStream out) {
            this.socket = socket;
            this.in = in;
            writer = new Thread(() -> {
                try {
                    for (byte[] b; (b = queue.take()) != END; ) {
                        out.write(b);
                        out.flush();
                    }
                    socket.shutdownOutput();
                } catch (IOException | InterruptedException e) {
                    kill();
                }
            }, "kviz-odosielanie");
            writer.setDaemon(true);
            writer.start();
        }

        void send(String text) {
            frame(1, utf8(text));
        }

        void close(int code) {
            if (closing) return;
            frame(8, new byte[]{(byte) (code >> 8), (byte) code});
            closing = true;
            if (!queue.offer(END)) kill();
        }

        private void frame(int opcode, byte[] data) {
            if (closing) return;
            int n = data.length, h = n < 126 ? 2 : n < 65536 ? 4 : 10;
            byte[] f = new byte[h + n];
            f[0] = (byte) (0x80 | opcode);
            if (h == 2) f[1] = (byte) n;
            else {
                f[1] = (byte) (h == 4 ? 126 : 127);
                for (int i = 0; i < h - 2; i++) f[h - 1 - i] = i < 4 ? (byte) (n >>> (8 * i)) : 0;
            }
            System.arraycopy(data, 0, f, h, n);
            if (!queue.offer(f)) kill(); // mobil dlho nečíta, pripojí sa znova
        }

        private void kill() {
            closing = true;
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }

        /** Po skončení čítania nechá dopísať, čo je v rade. */
        void drain() {
            close(1000);
            try {
                writer.join(2000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }

        /** Ďalšia správa, alebo null, keď sa spojenie skončilo. */
        JSONObject read() throws IOException {
            while (true) {
                int a = in.readUnsignedByte(), b = in.readUnsignedByte();
                long n = b & 127;
                if (n == 126) n = in.readUnsignedShort();
                else if (n == 127) n = in.readLong();
                if (n < 0 || n > MAX_MESSAGE || (b & 128) == 0) return null;
                byte[] mask = new byte[4], data = new byte[(int) n];
                in.readFully(mask);
                in.readFully(data);
                for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
                int opcode = a & 15;
                if (opcode == 8) return null;
                if (opcode == 9) frame(10, data);
                else if (opcode == 1) {
                    try {
                        return new JSONObject(new String(data, StandardCharsets.UTF_8));
                    } catch (JSONException ignored) {
                        // nie je to správa hry
                    }
                }
            }
        }
    }

    static byte[] utf8(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }

    // java.util.Base64 je v Androide až od verzie 8, staršie televízory ho nemajú
    static String base64(byte[] d) {
        String abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int left = d.length - i, x = (d[i] & 255) << 16 | (left > 1 ? (d[i + 1] & 255) << 8 : 0) | (left > 2 ? d[i + 2] & 255 : 0);
            s.append(abc.charAt(x >> 18)).append(abc.charAt(x >> 12 & 63)).append(left > 1 ? abc.charAt(x >> 6 & 63) : '=').append(left > 2 ? abc.charAt(x & 63) : '=');
        }
        return s.toString();
    }
}
