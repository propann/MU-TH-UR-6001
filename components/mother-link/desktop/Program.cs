using System.Diagnostics;
using System.Drawing;
using System.Net.Http;
using System.Windows.Forms;

namespace MotherLink.Desktop;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var mutex = new Mutex(true, @"Local\MotherLink.Desktop", out bool first);
        if (!first) return;
        ApplicationConfiguration.Initialize();
        Application.Run(new LinkTray());
    }
}

sealed class LinkTray : ApplicationContext
{
    readonly NotifyIcon icon = new();
    readonly ToolStripMenuItem status = new("Service : vérification…") { Enabled = false };
    readonly ToolStripMenuItem engine = new("Ollama : vérification…") { Enabled = false };
    readonly System.Windows.Forms.Timer timer = new() { Interval = 5000 };
    readonly HttpClient http = new(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false })
    { Timeout = TimeSpan.FromSeconds(2) };
    bool refreshing, disposed;
    ControlCenter? center;
    void OpenCenter()
    {
        if (center == null || center.IsDisposed) center = new ControlCenter(() => (status.Text ?? "inconnu").Replace("Service : ", ""));
        center.Show();
        if (center.WindowState == FormWindowState.Minimized) center.WindowState = FormWindowState.Normal;
        center.Activate();
    }

    public LinkTray()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add(new ToolStripMenuItem("MOTHER LINK") { Enabled = false });
        menu.Items.Add("Ouvrir Control Center", null, (_, _) => OpenCenter());
        menu.Items.Add(status);
        menu.Items.Add(engine);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Actualiser", null, async (_, _) => await Refresh());
        menu.Items.Add("Services Windows", null, (_, _) =>
        {
            try { Process.Start(new ProcessStartInfo("services.msc") { UseShellExecute = true }); }
            catch { MessageBox.Show("Impossible d’ouvrir les services Windows."); }
        });
        menu.Items.Add("Quitter l’interface", null, (_, _) => ExitThread());
        icon.ContextMenuStrip = menu;
        icon.Icon = SystemIcons.Application;
        icon.Text = "Mother Link";
        icon.Visible = true;
        icon.DoubleClick += (_, _) => OpenCenter();
        timer.Tick += async (_, _) => await Refresh();
        timer.Start();
        _ = Refresh();
    }

    async Task Refresh()
    {
        if (refreshing || disposed) return;
        refreshing = true;
        try
        {
            string service = "inconnu";
            try
            {
                // Appel fixe, aucune commande ou argument provenant du réseau.
                using var p = Process.Start(new ProcessStartInfo(
                    Path.Combine(Environment.SystemDirectory, "sc.exe"), "query MotherLink")
                { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true });
                if (p != null)
                {
                    using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(3));
                    try
                    {
                        var output = p.StandardOutput.ReadToEndAsync(timeout.Token);
                        var errors = p.StandardError.ReadToEndAsync(timeout.Token);
                        await p.WaitForExitAsync(timeout.Token);
                        var text = await output; await errors;
                        service = p.ExitCode != 0 ? "non disponible" :
                            System.Text.RegularExpressions.Regex.IsMatch(text, @"(?m)^\s*(?:STATE|ETAT|ÉTAT)\s*:\s*4\b", System.Text.RegularExpressions.RegexOptions.IgnoreCase)
                            ? "en cours" : "arrêté / transition";
                    }
                    catch (OperationCanceledException) { if (!p.HasExited) p.Kill(); service = "timeout"; }
                }
            }
            catch { }
            bool local = false;
            try
            {
                using var response = await http.GetAsync("http://127.0.0.1:11434/api/tags", HttpCompletionOption.ResponseHeadersRead);
                local = response.IsSuccessStatusCode;
            }
            catch { }
            if (disposed) return;
            status.Text = "Service : " + service;
            engine.Text = "Ollama : " + (local ? "accessible" : "indisponible");
            icon.Icon = service == "en cours" && local ? SystemIcons.Information : SystemIcons.Warning;
            icon.Text = "Mother Link — " + (local ? "Ollama disponible" : "Ollama indisponible");
        }
        finally { refreshing = false; }
    }

    protected override void ExitThreadCore()
    {
        disposed = true;
        center?.Close();
        timer.Stop(); timer.Dispose(); http.Dispose();
        icon.Visible = false; icon.ContextMenuStrip?.Dispose(); icon.Dispose();
        base.ExitThreadCore();
    }
}
