// GALACTIC COMMAND (LATEST): the game as it is in this folder right now, to play after each change (Ramzies, 30 November 2026:
// "a desktop exe I can click to open to play after each of the changes"). Build: tools\app\latest\build.ps1, which writes
// dist\GalacticCommandLatest.exe and puts "Galactic Command (latest)" on the desktop.
//
// It serves the repository it sits in (it looks up from its own folder for index.html) to this computer only, on
// http://localhost:8775, and opens it full screen in its own Microsoft Edge window. Nothing is cached, so a change merged
// since the last game is there the next time. Its own port and Edge profile keep its saves apart from the installed game's
// (that one is on :8765). Closing the game's window stops it. No console window, no admin rights.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net;
using System.Threading;
using System.Windows.Forms;

static class Latest {
  const int Port = 8775;
  static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
    { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" },
    { ".css", "text/css; charset=utf-8" }, { ".json", "application/json" }, { ".webmanifest", "application/manifest+json" },
    { ".svg", "image/svg+xml" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" }, { ".webp", "image/webp" },
    { ".ico", "image/x-icon" }, { ".glb", "model/gltf-binary" }, { ".gltf", "model/gltf+json" }, { ".bin", "application/octet-stream" },
    { ".hdr", "application/octet-stream" }, { ".woff", "font/woff" }, { ".woff2", "font/woff2" }, { ".ttf", "font/ttf" }, { ".otf", "font/otf" },
    { ".mp3", "audio/mpeg" }, { ".ogg", "audio/ogg" }, { ".wav", "audio/wav" }, { ".mp4", "video/mp4" }, { ".webm", "video/webm" }, { ".txt", "text/plain; charset=utf-8" } };
  static string root;
  static readonly string Profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GalacticCommand", "edge-latest");

  [STAThread]
  static void Main(string[] args) {
    root = args.Length > 0 && File.Exists(Path.Combine(args[0], "index.html")) ? Path.GetFullPath(args[0]) : FindRoot();
    if (root == null) { MessageBox.Show("Could not find the game: put GalacticCommandLatest.exe inside the game's folder (or give the folder as its argument).", "Galactic Command (latest)"); return; }
    string url = "http://localhost:" + Port + "/index.html";
    var listener = new HttpListener(); listener.Prefixes.Add("http://localhost:" + Port + "/");
    try { listener.Start(); }
    catch { OpenWindow(url); return; }      // already serving (the game is open): just open another window onto it
    var server = new Thread(() => Serve(listener)) { IsBackground = true }; server.Start();
    Process edge = OpenWindow(url);
    // until the game's window closes: Edge with its own profile; checked by that profile in the command line, as Edge
    // may hand the start over to another of its processes
    Thread.Sleep(4000);
    while (EdgeOpen()) Thread.Sleep(2000);
    try { listener.Stop(); } catch { }
  }

  static string FindRoot() {
    string d = AppDomain.CurrentDomain.BaseDirectory;
    for (int i = 0; i < 6 && d != null; i++) {
      if (File.Exists(Path.Combine(d, "index.html")) && File.Exists(Path.Combine(d, "js", "main.js"))) return Path.GetFullPath(d);
      d = Path.GetDirectoryName(d.TrimEnd(Path.DirectorySeparatorChar));
    }
    return null;
  }

  static Process OpenWindow(string url) {
    string[] paths = { Environment.GetEnvironmentVariable("ProgramFiles(x86)") + @"\Microsoft\Edge\Application\msedge.exe",
      Environment.GetEnvironmentVariable("ProgramFiles") + @"\Microsoft\Edge\Application\msedge.exe",
      Environment.GetEnvironmentVariable("LOCALAPPDATA") + @"\Microsoft\Edge\Application\msedge.exe" };
    foreach (var p in paths) {
      if (!File.Exists(p)) continue;
      Directory.CreateDirectory(Profile);
      string a = "--app=\"" + url + "?app=1\" --user-data-dir=\"" + Profile + "\" --start-maximized --no-first-run --disable-features=msEdgeSidebarV2,TranslateUI --autoplay-policy=no-user-gesture-required";
      return Process.Start(new ProcessStartInfo(p, a) { UseShellExecute = false });
    }
    return Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });      // no Edge: the default browser
  }

  static bool EdgeOpen() {
    try {
      using (var q = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE Name = 'msedge.exe'"))
        foreach (ManagementObject o in q.Get()) { var c = o["CommandLine"] as string; if (c != null && c.IndexOf(Profile, StringComparison.OrdinalIgnoreCase) >= 0) return true; }
    } catch { return true; }      // cannot tell: keep serving
    return false;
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
      res.Headers["Cache-Control"] = "no-store";      // always the files as they are now
      byte[] data = File.ReadAllBytes(full);
      res.ContentLength64 = data.Length; res.OutputStream.Write(data, 0, data.Length); res.Close();
    } catch { try { res.StatusCode = 500; res.Close(); } catch { } }
  }
}
