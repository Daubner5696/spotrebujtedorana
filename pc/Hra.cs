// PC verzia hry pre Windows: malý server (to isté ako server.py a appka v televízore) a prehliadač na celú obrazovku.
// Prekladá sa prekladačom, ktorý je súčasťou Windows, preto je kód v staršom C# 5. Zostavenie: py pc/zostav.py
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Spotrebujte do rána")]
[assembly: AssemblyProduct("Spotrebujte do rána")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Hra {
    static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SpotrebujteDoRana");
    static Process okno;
    static volatile bool koniec;

    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    static string Jazyk(string sk, string en, string uk) {
        string l = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;
        return l == "sk" || l == "cs" ? sk : l == "uk" ? uk : en;
    }

    [STAThread]
    static int Main(string[] args) {
        // --skuska: len tento počítač a bez otázok, s --okno aj prehliadač, s --uvod len prvé okno (na testovanie)
        bool skuska = args.Contains("--skuska");
        bool prvy;
        using (Mutex jeden = new Mutex(true, "Local\\SpotrebujteDoRana" + (skuska ? "Skuska" : ""), out prvy)) {
            if (!prvy) return 0; // hra už beží
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            try {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                string data = skuska ? Path.Combine(Path.GetTempPath(), "SpotrebujteSkuska") : Data;
                Directory.CreateDirectory(data);
                Aktualizacie obsah = new Aktualizacie(data);
                Server server = new Server(obsah, skuska ? IPAddress.Loopback : IPAddress.Any);
                server.Start(skuska ? 8151 : 8123);
                server.Zavri = Zavri;
                if (args.Contains("--uvod")) { PrveSpustenie(); return 0; }
                if (skuska && args.Contains("--okno")) { Otvor("http://127.0.0.1:" + server.Port + "/tv", data, true); return 0; }
                if (skuska) { new ManualResetEvent(false).WaitOne(); return 0; }
                string znacka = Path.Combine(data, "uz-spustene.txt");
                if (!File.Exists(znacka)) {
                    if (!PrveSpustenie()) return 0;
                    File.WriteAllText(znacka, "1");
                }
                SetThreadExecutionState(0x80000000 | 1 | 2); // obrazovka ani počítač počas hry nezaspia
                Otvor("http://127.0.0.1:" + server.Port + "/tv", data);
                return 0;
            } catch (Exception e) {
                MessageBox.Show(Jazyk("Hru sa nepodarilo spustiť.", "The game could not start.", "Не вдалося запустити гру.") + "\n\n" + e.Message, "Spotrebujte do rána", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return 1;
            }
        }
    }

    /// Brána Windows sa pri prvom spustení pýta na sieť. Okno s hrou by otázku zakrylo, preto najprv vysvetlenie.
    static bool PrveSpustenie() {
        using (Form f = new Form()) {
            f.Text = "Spotrebujte do rána"; f.AutoScaleMode = AutoScaleMode.Font; f.Font = new Font("Segoe UI", 12f);
            f.FormBorderStyle = FormBorderStyle.FixedDialog; f.MaximizeBox = f.MinimizeBox = false; f.StartPosition = FormStartPosition.CenterScreen;
            f.BackColor = Color.FromArgb(255, 253, 246); f.AutoSize = true; f.AutoSizeMode = AutoSizeMode.GrowAndShrink; f.Padding = new Padding(28);
            f.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            FlowLayoutPanel p = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, AutoSize = true, WrapContents = false, Dock = DockStyle.Fill };
            int w = f.Font.Height * 24;
            p.Controls.Add(new Label { AutoSize = true, MaximumSize = new Size(w, 0), Font = new Font("Segoe UI Semibold", 17f), Margin = new Padding(0, 0, 0, 12),
                Text = Jazyk("Ešte jedna vec pred hrou", "One thing before you play", "Ще одне перед грою") });
            p.Controls.Add(new Label { AutoSize = true, MaximumSize = new Size(w, 0), Margin = new Padding(0, 0, 0, 20),
                Text = Jazyk("Ak sa Windows opýta na prístup k sieti, daj Povoliť. Bez toho sa mobily k hre nepripoja. Mobily musia byť na rovnakej Wi-Fi sieti ako počítač.\n\nHra sa otvorí na celú obrazovku. Ukončíš ju klávesom Esc v hlavnom menu.",
                    "If Windows asks about network access, choose Allow. Without it, phones cannot join. Phones must be on the same Wi-Fi network as this computer.\n\nThe game opens in full screen. To quit, press Esc in the main menu.",
                    "Якщо Windows запитає про доступ до мережі, вибери «Дозволити». Без цього телефони не під’єднаються. Телефони мають бути в тій самій мережі Wi-Fi, що й комп’ютер.\n\nГра відкриється на весь екран. Щоб вийти, натисни Esc у головному меню.") });
            Button b = new Button { AutoSize = true, Padding = new Padding(18, 8, 18, 8), Margin = new Padding(0), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(226, 56, 45), ForeColor = Color.White, DialogResult = DialogResult.OK,
                Text = Jazyk("Spustiť hru", "Start the game", "Запустити гру") };
            b.FlatAppearance.BorderSize = 0;
            p.Controls.Add(b); f.Controls.Add(p); f.AcceptButton = b;
            return f.ShowDialog() == DialogResult.OK;
        }
    }

    static string Prehliadac() {
        foreach (string exe in new[] { "msedge.exe", "chrome.exe", "brave.exe" })
            foreach (RegistryKey k in new[] { Registry.LocalMachine, Registry.CurrentUser })
                foreach (string v in new[] { "SOFTWARE\\", "SOFTWARE\\WOW6432Node\\" })
                    using (RegistryKey a = k.OpenSubKey(v + "Microsoft\\Windows\\CurrentVersion\\App Paths\\" + exe)) {
                        string cesta = a == null ? null : a.GetValue(null) as string;
                        if (cesta != null && File.Exists(cesta = cesta.Trim('"'))) return cesta;
                    }
        return null;
    }

    /// Adresa je číselná, lebo pri mene localhost skúša Windows najprv IPv6 a štart by sa zdržal.
    /// Vlastný profil prehliadača: hra sa neotvorí ako karta medzi ostatnými, zvuk ide hneď a po zavretí okna skončí aj server.
    static void Otvor(string url, string data, bool ticho = false) {
        string exe = Prehliadac();
        if (exe == null) {
            Process.Start(url); // iný prehliadač: hra v bežnom okne, server beží, kým sa nezavrie toto hlásenie
            MessageBox.Show(Jazyk("Hra beží v prehliadači. Celú obrazovku zapneš klávesom F11.\n\nKeď dohráte, stlač OK a hra sa vypne.",
                "The game is running in your browser. Press F11 for full screen.\n\nWhen you are done, press OK to stop the game.",
                "Гра працює у браузері. Натисни F11 для повного екрана.\n\nКоли закінчите, натисни OK, і гра вимкнеться."), "Spotrebujte do rána");
            return;
        }
        string profil = Path.Combine(data, "okno");
        okno = Process.Start(new ProcessStartInfo(exe, "--kiosk \"" + url + "\"" + (exe.EndsWith("msedge.exe", StringComparison.OrdinalIgnoreCase) ? " --edge-kiosk-type=fullscreen" : "")
            + " --user-data-dir=\"" + profil + "\" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required"
            + " --disable-session-crashed-bubble --disable-features=Translate --disable-pinch --overscroll-history-navigation=0" + (ticho ? " --mute-audio" : "")) { UseShellExecute = false });
        okno.WaitForExit();
    }

    static void Zavri() {
        if (koniec) return;
        koniec = true;
        Process p = okno;
        if (p == null) return;
        try { p.CloseMainWindow(); if (!p.WaitForExit(3000)) p.Kill(); } catch (Exception) { }
    }
}

/// Obsah hry: pribalený v tomto súbore a novšie verzie stiahnuté z GitHubu. Robí to isté ako updater.py.
class Aktualizacie {
    const int Obal = 1, MaxSubor = 8 * 1024 * 1024, MaxSuborov = 300;
    public static readonly Regex Cesta = new Regex("\\A[a-z0-9_-]+(/[a-z0-9_-]+)*\\.(html|js|css|json|svg|png|webp|mp3)\\z");
    static readonly string[] Treba = { "tv.html", "tv.js", "phone.html", "qr.js", "art.js", "fx.js", "content/lang.json", "content/packs.json",
        "content/modes.json", "content/themes.json", "content/estimates.json", "content/sorts.json" };
    readonly ZipArchive zip;
    readonly string data, stav, zdroj;
    volatile string dir;
    bool potvrdene = true;
    public volatile int Verzia;

    public Aktualizacie(string data) {
        this.data = data; stav = Path.Combine(data, "active.json");
        Assembly a = Assembly.GetExecutingAssembly();
        zip = new ZipArchive(a.GetManifestResourceStream("web.zip"), ZipArchiveMode.Read);
        zdroj = new StreamReader(a.GetManifestResourceStream("zdroj.txt")).ReadToEnd().Trim();
        Verzia = Convert.ToInt32(Json(Citaj("version.json"))["version"]);
        try {
            IDictionary<string, object> s = Json(File.ReadAllBytes(stav));
            int v = Convert.ToInt32(s["version"]);
            if (!(bool)s["ok"]) { // nová verzia sa ani raz nerozbehla
                Zmaz(Priecinok(v)); v = Convert.ToInt32(s["previous"]); Uloz(v, true, 0);
            }
            if (v > Verzia && Directory.Exists(Priecinok(v))) { dir = Priecinok(v); Verzia = v; }
        } catch (Exception) { } // nič stiahnuté, hrá sa pribalená verzia
    }

    string Priecinok(int v) { return Path.Combine(data, "v" + v); }
    static void Zmaz(string p) { if (Directory.Exists(p)) Directory.Delete(p, true); }
    static IDictionary<string, object> Json(byte[] b) { return Server.Citac().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(b).TrimStart('\uFEFF')); }

    void Uloz(int v, bool ok, int pred) {
        string t = "{\"version\":" + v + ",\"ok\":" + (ok ? "true" : "false") + (ok ? "" : ",\"previous\":" + pred) + "}";
        File.WriteAllText(stav + ".tmp", t); if (File.Exists(stav)) File.Delete(stav); File.Move(stav + ".tmp", stav);
    }

    public byte[] Citaj(string meno) {
        try {
            string d = dir;
            if (d != null) return File.ReadAllBytes(Path.Combine(d, meno.Replace('/', '\\')));
            lock (zip) {
                ZipArchiveEntry e = zip.GetEntry(meno);
                if (e == null) return null;
                using (Stream s = e.Open()) using (MemoryStream m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); }
            }
        } catch (IOException) { return null; }
    }

    public void Potvrd() { lock (this) { if (potvrdene) return; try { Uloz(Verzia, true, 0); potvrdene = true; } catch (IOException) { } } }

    byte[] Stiahni(string cesta) {
        HttpWebRequest r = (HttpWebRequest)WebRequest.Create(zdroj + "/" + cesta);
        r.Timeout = r.ReadWriteTimeout = 15000; r.UserAgent = "Hra"; r.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
        using (WebResponse o = r.GetResponse()) using (Stream s = o.GetResponseStream()) using (MemoryStream m = new MemoryStream()) {
            byte[] b = new byte[16384];
            for (int n; (n = s.Read(b, 0, b.Length)) > 0;) { m.Write(b, 0, n); if (m.Length > MaxSubor) throw new IOException("Súbor je príliš veľký"); }
            return m.ToArray();
        }
    }

    IDictionary<string, object> Zoznam() {
        IDictionary<string, object> m = Json(Stiahni("version.json")), f = (IDictionary<string, object>)m["files"];
        if (Convert.ToInt32(m["version"]) <= 0 || f.Count > MaxSuborov || !Treba.All(f.ContainsKey) || !f.Keys.All(k => Cesta.IsMatch(k))) throw new IOException("Neplatný súbor version.json");
        return m;
    }
    static int ObalZ(IDictionary<string, object> m) { return m.ContainsKey("shell") ? Convert.ToInt32(m["shell"]) : 1; }

    public object Skontroluj() {
        IDictionary<string, object> m = Zoznam(); int v = Convert.ToInt32(m["version"]);
        string pozn = m.ContainsKey("notes") ? Convert.ToString(m["notes"]) : "";
        return new { current = Verzia, configured = true, version = v, available = v > Verzia, notes = pozn.Substring(0, Math.Min(600, pozn.Length)), needsApp = ObalZ(m) > Obal };
    }

    public object Nainstaluj() {
        lock (this) {
            IDictionary<string, object> m = Zoznam(); int v = Convert.ToInt32(m["version"]), pred = Verzia;
            if (v <= pred) return new { version = pred };
            if (ObalZ(m) > Obal) throw new IOException("Treba novšiu appku");
            string tmp = Priecinok(v) + ".tmp"; Zmaz(tmp);
            try {
                foreach (KeyValuePair<string, object> x in (IDictionary<string, object>)m["files"]) {
                    byte[] b = Stiahni(x.Key); string h;
                    using (SHA256 s = SHA256.Create()) h = BitConverter.ToString(s.ComputeHash(b)).Replace("-", "").ToLowerInvariant();
                    if (h != (string)x.Value) throw new IOException("Súbor sa nestiahol správne: " + x.Key);
                    string c = Path.Combine(tmp, x.Key.Replace('/', '\\')); Directory.CreateDirectory(Path.GetDirectoryName(c)); File.WriteAllBytes(c, b);
                }
                Zmaz(Priecinok(v)); Directory.Move(tmp, Priecinok(v));
            } finally { try { Zmaz(tmp); } catch (IOException) { } }
            Uloz(v, false, pred); potvrdene = false; dir = Priecinok(v); Verzia = v;
            return new { version = v };
        }
    }
}

/// Posiela stránky a prepája obrazovku s mobilmi. Pravidlá hry tu nie sú, tie má stránka tv.html.
class Server {
    const int MaxSprava = 64 * 1024, MaxMobilov = 24;
    static readonly UTF8Encoding Utf = new UTF8Encoding(false);
    readonly Aktualizacie obsah;
    readonly IPAddress adresa;
    readonly object zamok = new object();
    readonly Dictionary<string, Ws> mobily = new Dictionary<string, Ws>();
    Ws tv;
    public int Port;
    public Action Zavri = delegate { };

    public Server(Aktualizacie obsah, IPAddress adresa) { this.obsah = obsah; this.adresa = adresa; }
    public static JavaScriptSerializer Citac() { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 60 }; }

    static void Vlakno(Action a) { Thread t = new Thread(() => a()) { IsBackground = true }; t.Start(); }

    public void Start(int port) {
        TcpListener l = null;
        for (int i = 0; ; i++) {
            try { l = new TcpListener(adresa, port + i) { ExclusiveAddressUse = true }; l.Start(100); Port = port + i; break; }
            catch (SocketException) { if (i >= 9) throw; } // port má iný program, skúsi sa ďalší
        }
        Vlakno(() => { while (true) { try { TcpClient c = l.AcceptTcpClient(); Vlakno(() => Obsluz(c)); } catch (SocketException) { Thread.Sleep(50); } } });
    }

    /// Adresa v domácej sieti: sieť s bránou má prednosť, potom kábel a Wi-Fi. Virtuálne siete a VPN idú na koniec.
    static string Lan() {
        string naj = "127.0.0.1"; int skore = 0;
        foreach (NetworkInterface n in NetworkInterface.GetAllNetworkInterfaces()) {
            if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            IPInterfaceProperties p = n.GetIPProperties();
            bool brana = p.GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork && !g.Address.Equals(IPAddress.Any));
            bool karta = n.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 || n.NetworkInterfaceType == NetworkInterfaceType.Ethernet || n.NetworkInterfaceType == NetworkInterfaceType.GigabitEthernet;
            bool virt = Regex.IsMatch(n.Description + n.Name, "virtual|vethernet|hyper-v|vmware|vpn|tap-|wintun|wireguard", RegexOptions.IgnoreCase);
            foreach (UnicastIPAddressInformation u in p.UnicastAddresses) {
                byte[] b = u.Address.GetAddressBytes();
                if (b.Length != 4 || b[0] == 169 && b[1] == 254) continue;
                int s = 1 + (brana ? 8 : 0) + (karta ? 4 : 0) + (virt ? 0 : 6) + (b[0] == 192 && b[1] == 168 || b[0] == 10 || b[0] == 172 && b[1] >= 16 && b[1] < 32 ? 2 : 0);
                if (s > skore) { skore = s; naj = u.Address.ToString(); }
            }
        }
        return naj;
    }

    static string Hlavicka(Stream s) {
        StringBuilder b = new StringBuilder();
        while (b.Length < 16384) {
            int c = s.ReadByte(); if (c < 0) throw new IOException("koniec");
            b.Append((char)c); int n = b.Length;
            if (c == '\n' && n >= 4 && b[n - 2] == '\r' && b[n - 3] == '\n' && b[n - 4] == '\r') return b.ToString(0, n - 4);
        }
        throw new IOException("dlhá hlavička");
    }

    static void Odpovedz(Stream s, string stav, string typ, byte[] telo) {
        byte[] h = Encoding.ASCII.GetBytes("HTTP/1.1 " + stav + "\r\nContent-Type: " + typ + "\r\nContent-Length: " + telo.Length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        s.Write(h, 0, h.Length); s.Write(telo, 0, telo.Length); s.Flush();
    }
    static void Odpovedz(Stream s, string stav, object o) { Odpovedz(s, stav, "application/json; charset=utf-8", Utf.GetBytes(Citac().Serialize(o))); }

    static string Typ(string meno) {
        switch (meno.Substring(meno.LastIndexOf('.') + 1)) {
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

    static string Parameter(string q, string k) { foreach (string c in q.Split('&')) if (c.StartsWith(k + "=")) return Uri.UnescapeDataString(c.Substring(k.Length + 1)); return ""; }

    void Obsluz(TcpClient c) {
        try {
            using (c) {
                c.NoDelay = true; c.ReceiveTimeout = 10000;
                Stream s = new BufferedStream(c.GetStream(), 8192), von = c.GetStream();
                string[] r = Hlavicka(s).Split(new[] { "\r\n" }, StringSplitOptions.None), prvy = r[0].Split(' ');
                if (prvy.Length != 3) return;
                Dictionary<string, string> h = new Dictionary<string, string>();
                for (int i = 1; i < r.Length; i++) { int k = r[i].IndexOf(':'); if (k > 0) h[r[i].Substring(0, k).ToLowerInvariant()] = r[i].Substring(k + 1).Trim(); }
                int q = prvy[1].IndexOf('?');
                string metoda = prvy[0], cesta = q < 0 ? prvy[1] : prvy[1].Substring(0, q), dotaz = q < 0 ? "" : prvy[1].Substring(q + 1);
                Uri povod; string host, ori;
                bool vlastna = h.TryGetValue("origin", out ori) && h.TryGetValue("host", out host) && Uri.TryCreate(ori, UriKind.Absolute, out povod) && povod.Authority == host;
                bool tu = IPAddress.IsLoopback(((IPEndPoint)c.Client.RemoteEndPoint).Address);
                if (cesta == "/ws" && h.ContainsKey("sec-websocket-key")) {
                    if (!vlastna) { Odpovedz(von, "403 Forbidden", "text/plain", new byte[0]); return; } // cudzia stránka sa nesmie pripojiť do hry
                    string kluc; using (SHA1 a = SHA1.Create()) kluc = Convert.ToBase64String(a.ComputeHash(Encoding.ASCII.GetBytes(h["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
                    byte[] o = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + kluc + "\r\n\r\n");
                    von.Write(o, 0, o.Length); c.ReceiveTimeout = 0;
                    Ws ws = new Ws(c, s, von);
                    try { if (Parameter(dotaz, "role") == "tv") BezTv(ws); else BezMobil(ws, Parameter(dotaz, "id")); } finally { ws.Dopis(); }
                } else if (cesta == "/info" && metoda == "GET") Odpovedz(von, "200 OK", new { url = "http://" + Lan() + ":" + Port, pc = true });
                else if (cesta == "/zavri") {
                    bool smie = metoda == "POST" && tu && vlastna;
                    Odpovedz(von, smie ? "200 OK" : "403 Forbidden", new { ok = smie });
                    if (smie) Vlakno(Zavri);
                } else if (cesta.StartsWith("/update/")) {
                    object vysledok; string stav = "200 OK";
                    try {
                        if (cesta == "/update/check" && metoda == "GET" && tu) vysledok = obsah.Skontroluj();
                        else if (cesta == "/update/install" && metoda == "POST" && tu && vlastna) vysledok = obsah.Nainstaluj();
                        else { stav = "403 Forbidden"; vysledok = new { error = "Aktualizovať sa dá iba na počítači s hrou" }; }
                    } catch (Exception) { stav = "502 Bad Gateway"; vysledok = new { error = "Aktualizácia sa nepodarila" }; }
                    Odpovedz(von, stav, vysledok);
                } else {
                    string meno = cesta == "/" ? "phone.html" : cesta == "/tv" ? "tv.html" : cesta.Substring(1);
                    byte[] telo = metoda == "GET" && Aktualizacie.Cesta.IsMatch(meno) ? obsah.Citaj(meno) : null;
                    if (telo == null) Odpovedz(von, "404 Not Found", "text/plain", Utf.GetBytes("404")); else Odpovedz(von, "200 OK", Typ(meno), telo);
                }
            }
        } catch (Exception) { } // prerušené alebo pokazené spojenie, hra beží ďalej
    }

    string Ahoj(string v) { return "{\"v\":\"" + v + "\",\"ver\":" + obsah.Verzia + "}"; }

    void BezTv(Ws ws) {
        obsah.Potvrd();
        lock (zamok) { if (tv != null) tv.Zavri(4000); tv = ws; foreach (Ws m in mobily.Values) m.Posli(Ahoj("hello")); }
        try {
            for (IDictionary<string, object> m; (m = ws.Citaj()) != null;) {
                object komu, co; Ws mobil;
                if (!m.TryGetValue("to", out komu) || !(komu is string) || !m.TryGetValue("data", out co) || !(co is IDictionary)) continue;
                string text = Citac().Serialize(co);
                lock (zamok) if (tv == ws && mobily.TryGetValue((string)komu, out mobil)) mobil.Posli(text);
            }
        } finally { lock (zamok) if (tv == ws) { tv = null; foreach (Ws m in mobily.Values) m.Posli("{\"v\":\"notv\"}"); } }
    }

    void BezMobil(Ws ws, string id) {
        lock (zamok) {
            Ws stary;
            if (id == "" || id.Length > 40 || !mobily.ContainsKey(id) && mobily.Count >= MaxMobilov) { ws.Zavri(4001); return; }
            if (mobily.TryGetValue(id, out stary)) stary.Zavri(4000);
            mobily[id] = ws; ws.Posli(Ahoj(tv != null ? "hello" : "notv"));
        }
        try { for (IDictionary<string, object> m; (m = ws.Citaj()) != null;) NaTv(ws, id, m); }
        finally { lock (zamok) { Ws teraz; if (mobily.TryGetValue(id, out teraz) && teraz == ws) { NaTv(ws, id, new { t = "leave" }); mobily.Remove(id); } } }
    }

    void NaTv(Ws ws, string id, object data) {
        string text = Citac().Serialize(new Dictionary<string, object> { { "from", id }, { "data", data } });
        lock (zamok) { Ws teraz; if (tv != null && mobily.TryGetValue(id, out teraz) && teraz == ws) tv.Posli(text); }
    }

    /// Jedno spojenie. Odosiela vlastným vláknom, aby jeden uspatý mobil nezdržal ostatných.
    class Ws {
        readonly TcpClient c; readonly Stream dnu, von; readonly Queue<byte[]> rad = new Queue<byte[]>(); readonly Thread pisar; bool zatvara;

        public Ws(TcpClient c, Stream dnu, Stream von) {
            this.c = c; this.dnu = dnu; this.von = von;
            pisar = new Thread(Pis) { IsBackground = true }; pisar.Start();
        }
        void Pis() {
            try {
                while (true) {
                    byte[] b;
                    lock (rad) { while (rad.Count == 0) Monitor.Wait(rad); b = rad.Dequeue(); }
                    if (b == null) { c.Client.Shutdown(SocketShutdown.Send); return; }
                    von.Write(b, 0, b.Length);
                }
            } catch (Exception) { Zabi(); }
        }
        void Zabi() { zatvara = true; try { c.Close(); } catch (Exception) { } }
        public void Posli(string t) { Ramec(1, Utf.GetBytes(t)); }
        public void Zavri(int kod) { lock (rad) { if (zatvara) return; Ramec(8, new[] { (byte)(kod >> 8), (byte)kod }); zatvara = true; rad.Enqueue(null); Monitor.Pulse(rad); } }
        public void Dopis() { Zavri(1000); pisar.Join(2000); }

        void Ramec(int typ, byte[] d) {
            int n = d.Length, h = n < 126 ? 2 : n < 65536 ? 4 : 10; byte[] f = new byte[h + n];
            f[0] = (byte)(0x80 | typ); f[1] = (byte)(h == 2 ? n : h == 4 ? 126 : 127);
            if (h > 2) for (int i = 0; i < h - 2; i++) f[h - 1 - i] = i < 4 ? (byte)(n >> 8 * i) : (byte)0;
            Buffer.BlockCopy(d, 0, f, h, n);
            lock (rad) { if (zatvara) return; if (rad.Count > 300) { Zabi(); return; } rad.Enqueue(f); Monitor.Pulse(rad); } // mobil dlho nečíta, pripojí sa znova
        }
        byte[] Presne(int n) { byte[] b = new byte[n]; for (int i = 0, k; i < n; i += k) if ((k = dnu.Read(b, i, n - i)) <= 0) throw new IOException("koniec"); return b; }

        /// Ďalšia správa, alebo null, keď sa spojenie skončilo
        public IDictionary<string, object> Citaj() {
            while (true) {
                byte[] a = Presne(2); long n = a[1] & 127;
                if (n == 126) { byte[] b = Presne(2); n = b[0] << 8 | b[1]; } else if (n == 127) return null;
                if (n > MaxSprava || (a[1] & 128) == 0) return null;
                byte[] maska = Presne(4), d = Presne((int)n);
                for (int i = 0; i < d.Length; i++) d[i] ^= maska[i & 3];
                int typ = a[0] & 15;
                if (typ == 8) return null;
                if (typ == 9) Ramec(10, d);
                else if (typ == 1) try { IDictionary<string, object> m = Citac().DeserializeObject(Utf.GetString(d)) as IDictionary<string, object>; if (m != null) return m; } catch (ArgumentException) { } catch (InvalidOperationException) { }
            }
        }
    }
}
