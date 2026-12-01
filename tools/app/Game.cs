// GALACTIC COMMAND, ITS OWN APP (GC 0.99.11): the game in a window of its own, with no browser opened (Ramzies, 1 December
// 2026: "The game keeps opening in a web page ... sometimes Windows Edge versus Chrome or Opera. Can we just have it run
// without needing that"). The window holds the game through WebView2, the engine that comes with Windows 11, so it is the
// same engine every time, whatever browsers are installed and whichever is the default. Only where WebView2 is missing
// does it fall back to an Edge window of the game's own; never to the default browser.
//
// One source, two builds, told apart by the exe's name:
//   GalacticCommand.exe        the game as downloaded or installed (PLAY.bat, INSTALL.bat; tools\app\play.ps1 builds it).
//                              http://localhost:8765, the profile GalacticCommand\app.
//   GalacticCommandLatest.exe  the game as it is in the project folder right now, to play after each change (Ramzies, 30
//                              November 2026; tools\app\latest\build.ps1 builds it and puts it on the desktop).
//                              http://localhost:8775, the profile GalacticCommand\app-latest; nothing cached at all.
//
// It serves the game's folder (it looks up from its own folder for index.html) to this computer only. Each build's own
// port and profile keep its saves apart from the other's; the first time, it brings over the saves of the Edge window it
// replaces (the same address, so the same saves). One copy at a time: opening it again brings the open game to the front.
// Closing the window stops it. F11: full screen and back. F5: the files read again. No console window, no admin rights.
// Built with the C# compiler that comes with Windows, against Microsoft's WebView2 files in tools\app\webview2.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class GameApp {
  static int Port = 8765;
  static string Title = "Orbital Fury: Galactic Command", Cache = "no-cache", One = "GalacticCommand.app";
  static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
    { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" },
    { ".css", "text/css; charset=utf-8" }, { ".json", "application/json" }, { ".webmanifest", "application/manifest+json" },
    { ".svg", "image/svg+xml" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" }, { ".webp", "image/webp" },
    { ".ico", "image/x-icon" }, { ".glb", "model/gltf-binary" }, { ".gltf", "model/gltf+json" }, { ".bin", "application/octet-stream" },
    { ".hdr", "application/octet-stream" }, { ".woff", "font/woff" }, { ".woff2", "font/woff2" }, { ".ttf", "font/ttf" }, { ".otf", "font/otf" },
    { ".mp3", "audio/mpeg" }, { ".ogg", "audio/ogg" }, { ".wav", "audio/wav" }, { ".mp4", "video/mp4" }, { ".webm", "video/webm" }, { ".txt", "text/plain; charset=utf-8" } };
  static string root;
  static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GalacticCommand");
  static string EdgeProfile = Path.Combine(Home, "edge");     // the Edge window's profile (before 0.99.11, and the fallback's)
  static string AppProfile = Path.Combine(Home, "app");       // the app's own

  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

  [STAThread]
  static void Main(string[] args) {
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    if (Path.GetFileNameWithoutExtension(Application.ExecutablePath).IndexOf("Latest", StringComparison.OrdinalIgnoreCase) >= 0) {      // the build that plays the project folder
      Port = 8775; Title += " (latest)"; Cache = "no-store"; One = "GalacticCommandLatest.app";
      EdgeProfile = Path.Combine(Home, "edge-latest"); AppProfile = Path.Combine(Home, "app-latest");
    }
    bool first; var one = new Mutex(true, One, out first);
    if (!first) {      // already open: bring it to the front, and that is all
      IntPtr h = FindWindow(null, Title); if (h != IntPtr.Zero) { if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); }
      return;
    }
    root = args.Length > 0 && File.Exists(Path.Combine(args[0], "index.html")) ? Path.GetFullPath(args[0]) : FindRoot();
    if (root == null) { MessageBox.Show("Could not find the game: this program belongs inside the game's folder (or give it the folder as its argument).", Title); return; }
    string url = "http://localhost:" + Port + "/index.html?app=1";
    var listener = new HttpListener(); listener.Prefixes.Add("http://localhost:" + Port + "/");
    try { listener.Start(); }
    catch { MessageBox.Show("Another program is using this computer's port " + Port + ", which the game needs. If an older copy of the game is open, close it and start again.", Title); return; }
    var server = new Thread(() => Serve(listener)) { IsBackground = true }; server.Start();
    BringSaves();
    var form = new Game(url);
    Application.Run(form);
    if (form.NoWebView) {      // no WebView2 on this computer: the Edge window, as before, until it closes
      OpenEdge(url);
      Thread.Sleep(4000);
      while (EdgeOpen()) Thread.Sleep(2000);
    }
    try { listener.Stop(); } catch { }
    GC.KeepAlive(one);
  }

  // The game's window.
  sealed class Game : Form {
    readonly WebView2 web = new WebView2();
    readonly string url;
    bool full; FormWindowState was = FormWindowState.Maximized;
    public bool NoWebView;

    // Asks the window for what a browser would have done with these keys: F11 full screen, F5 the files read again,
    // Ctrl+Shift+I the developer tools. In every frame (the ground fight runs in one), sent through the top window.
    const string Keys = @"(() => { const send = (m) => { try { (window.top.chrome && window.top.chrome.webview || window.chrome.webview).postMessage(m); } catch (e) {} };
      addEventListener('keydown', (e) => {
        if (e.key === 'F11') { e.preventDefault(); send('full'); }
        else if (e.key === 'F5') { e.preventDefault(); send('reload'); }
        else if (e.key === 'I' && e.ctrlKey && e.shiftKey) { e.preventDefault(); send('tools'); }
      }, true); })();";

    public Game(string url) {
      this.url = url;
      Text = Title; BackColor = Color.Black; StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(1600, 900); MinimumSize = new Size(960, 600);
      WindowState = FormWindowState.Maximized;
      try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
      web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = Color.Black;
      Controls.Add(web);
      Shown += async (s, e) => { await Begin(); };
    }

    async Task Begin() {
      try {
        Directory.CreateDirectory(AppProfile);
        // sound without a first click, as a game has it; no "translate this page", no first-run pages
        var opts = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --disable-features=Translate,msSmartScreenProtection --no-first-run");
        var env = await CoreWebView2Environment.CreateAsync(null, AppProfile, opts);
        await web.EnsureCoreWebView2Async(env);
      } catch (Exception) { NoWebView = true; Close(); return; }
      var w = web.CoreWebView2; var s = w.Settings;
      // a game's window, not a browser's: none of the browser's own menus, bars, zoom, swipes or shortcuts
      s.IsStatusBarEnabled = false; s.AreDefaultContextMenusEnabled = false; s.IsZoomControlEnabled = false;
      s.AreBrowserAcceleratorKeysEnabled = false; s.IsBuiltInErrorPageEnabled = true;
      try { s.IsPinchZoomEnabled = false; s.IsSwipeNavigationEnabled = false; s.IsPasswordAutosaveEnabled = false; s.IsGeneralAutofillEnabled = false; } catch { }
      w.ContainsFullScreenElementChanged += (o, a) => Full(w.ContainsFullScreenElement);      // the game's own FULL SCREEN (OPTIONS, and at the first click)
      w.WindowCloseRequested += (o, a) => Close();
      w.NewWindowRequested += (o, a) => {      // a link out of the game (the project's page, a community link): the user's own browser
        a.Handled = true;
        try { if (a.Uri != null && (a.Uri.StartsWith("http://") || a.Uri.StartsWith("https://")) && a.Uri.IndexOf("localhost:" + Port, StringComparison.OrdinalIgnoreCase) < 0) Process.Start(new ProcessStartInfo(a.Uri) { UseShellExecute = true }); } catch { }
      };
      w.WebMessageReceived += (o, a) => {
        string m; try { m = a.TryGetWebMessageAsString(); } catch { return; }
        if (m == "full") { if (w.ContainsFullScreenElement) w.ExecuteScriptAsync("document.exitFullscreen && document.exitFullscreen()"); else Full(!full); }
        else if (m == "reload") w.Reload();
        else if (m == "tools") w.OpenDevToolsWindow();
      };
      await w.AddScriptToExecuteOnDocumentCreatedAsync(Keys);
      w.Navigate(url);
      web.Focus();
    }

    // Full screen: the window without its frame over the whole of its screen, and back to how it was.
    void Full(bool on) {
      if (on == full) return; full = on;
      if (on) { was = WindowState; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Normal; Bounds = Screen.FromControl(this).Bounds; }
      else { FormBorderStyle = FormBorderStyle.Sizable; WindowState = was == FormWindowState.Minimized ? FormWindowState.Maximized : was; }
      web.Focus();
    }
  }

  // The first time the app runs: the saves made in the Edge window it replaces (the same address, so the same saves).
  static void BringSaves() {
    try {
      string to = Path.Combine(AppProfile, "EBWebView", "Default", "Local Storage"), from = Path.Combine(EdgeProfile, "Default", "Local Storage");
      if (Directory.Exists(Path.Combine(AppProfile, "EBWebView")) || !Directory.Exists(from)) return;
      foreach (string dir in Directory.GetDirectories(from, "*", SearchOption.AllDirectories)) Directory.CreateDirectory(dir.Replace(from, to));
      Directory.CreateDirectory(to);
      foreach (string f in Directory.GetFiles(from, "*", SearchOption.AllDirectories)) { if (Path.GetFileName(f) == "LOCK") continue; File.Copy(f, f.Replace(from, to), true); }
    } catch { try { Directory.Delete(Path.Combine(AppProfile, "EBWebView"), true); } catch { } }      // could not be read (that window is open): start clean
  }

  static string FindRoot() {
    string d = AppDomain.CurrentDomain.BaseDirectory;
    for (int i = 0; i < 6 && d != null; i++) {
      if (File.Exists(Path.Combine(d, "index.html")) && File.Exists(Path.Combine(d, "js", "main.js"))) return Path.GetFullPath(d);
      d = Path.GetDirectoryName(d.TrimEnd(Path.DirectorySeparatorChar));
    }
    return null;
  }

  // The fallback where WebView2 is missing: an Edge window of the game's own. Never the default browser.
  static void OpenEdge(string url) {
    string[] paths = { Environment.GetEnvironmentVariable("ProgramFiles(x86)") + @"\Microsoft\Edge\Application\msedge.exe",
      Environment.GetEnvironmentVariable("ProgramFiles") + @"\Microsoft\Edge\Application\msedge.exe",
      Environment.GetEnvironmentVariable("LOCALAPPDATA") + @"\Microsoft\Edge\Application\msedge.exe" };
    foreach (var p in paths) {
      if (!File.Exists(p)) continue;
      Directory.CreateDirectory(EdgeProfile);
      string a = "--app=\"" + url + "\" --user-data-dir=\"" + EdgeProfile + "\" --start-maximized --no-first-run --disable-features=msEdgeSidebarV2,TranslateUI --autoplay-policy=no-user-gesture-required";
      Process.Start(new ProcessStartInfo(p, a) { UseShellExecute = false }); return;
    }
    MessageBox.Show("Galactic Command needs Microsoft Edge WebView2 to open its window, and it is not on this computer. Install \"WebView2 Runtime\" from Microsoft, then start the game again.", Title);
  }

  static bool EdgeOpen() {
    try {
      using (var q = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE Name = 'msedge.exe'"))
        foreach (ManagementObject o in q.Get()) { var c = o["CommandLine"] as string; if (c != null && c.IndexOf(EdgeProfile, StringComparison.OrdinalIgnoreCase) >= 0) return true; }
    } catch { return false; }
    return false;
  }

  // A file as it is this instant, also while another program is writing it (the project's folder being updated under an
  // open game): shared with writers, and tried again for a moment if it cannot be opened.
  static byte[] ReadNow(string path) {
    for (int i = 0; ; i++) {
      try {
        using (var f = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
          var data = new byte[f.Length]; int n = 0;
          while (n < data.Length) { int r = f.Read(data, n, data.Length - n); if (r <= 0) break; n += r; }
          if (n == data.Length) return data;
          var part = new byte[n]; Array.Copy(data, part, n); return part;
        }
      } catch (IOException) { if (i >= 8) throw; Thread.Sleep(120); }
    }
  }

  static void Serve(HttpListener l) {
    while (l.IsListening) {
      HttpListenerContext ctx;
      try { ctx = l.GetContext(); } catch { return; }
      ThreadPool.QueueUserWorkItem(_ => Answer(ctx));
    }
  }

  static void Answer(HttpListenerContext ctx) {
    var res = ctx.Response;
    try {
      string rel = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath).TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
      if (rel.Length == 0) rel = "index.html";
      string full = Path.GetFullPath(Path.Combine(root, rel));
      if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full)) { res.StatusCode = 404; res.Close(); return; }
      string type; if (!Types.TryGetValue(Path.GetExtension(full), out type)) type = "application/octet-stream";
      res.ContentType = type;
      res.Headers["Cache-Control"] = Cache;      // the latest build: always the files as they are now; the installed game: checked each time
      byte[] data = ReadNow(full);
      res.ContentLength64 = data.Length; res.OutputStream.Write(data, 0, data.Length); res.Close();
    } catch { try { res.StatusCode = 500; res.Close(); } catch { } }
  }
}
