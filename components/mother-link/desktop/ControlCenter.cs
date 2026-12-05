using System.Diagnostics;
using System.Drawing;
using System.Text.Json;
using System.Windows.Forms;

namespace MotherLink.Desktop;

sealed class ControlCenter : Form
{
    static readonly Color Ink = Color.FromArgb(153, 216, 164);
    static readonly Color Dim = Color.FromArgb(130, 158, 139);
    static readonly Color Panel = Color.FromArgb(24, 35, 29);
    readonly Label state = new() { AutoSize = true };
    readonly Label gpu = new() { AutoSize = true, MaximumSize = new Size(780, 0) };
    readonly Label stamp = new() { AutoSize = true };
    readonly ListView models = new() { View = View.Details, FullRowSelect = true, Dock = DockStyle.Fill };
    readonly HttpClient http = new(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(3) };
    readonly System.Windows.Forms.Timer timer = new() { Interval = 5000 };
    readonly CancellationTokenSource lifetime = new();
    readonly Func<string> serviceState;
    bool busy;

    public ControlCenter(Func<string> serviceState)
    {
        this.serviceState = serviceState;
        Text = "MOTHER LINK / COMPUTE CONTROL";
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(860, 620);
        MinimumSize = new Size(640, 450);
        BackColor = Color.FromArgb(13, 20, 16);
        ForeColor = Ink;
        Font = new Font("Consolas", 10);
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(22), ColumnCount = 1, RowCount = 6 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        for (int i = 0; i < 4; i++) layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        var heading = new Label { Text = "M O T H E R   /   L I N K", AutoSize = true, Font = new Font("Consolas", 21, FontStyle.Bold), Margin = new Padding(0, 0, 0, 16) };
        state.Text = "INITIALISATION";
        state.Margin = new Padding(0, 0, 0, 10);
        gpu.Text = "GPU : lecture en cours";
        gpu.Margin = new Padding(0, 0, 0, 16);
        var bar = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 8) };
        bar.Controls.Add(new Label { Text = "INVENTAIRE DISTRIBUÉ", AutoSize = true, Margin = new Padding(0, 8, 24, 0) });
        var refresh = new Button { Text = "ACTUALISER", AutoSize = true, FlatStyle = FlatStyle.Flat, ForeColor = Ink, BackColor = Panel };
        refresh.Click += async (_, _) => await RefreshData();
        bar.Controls.Add(refresh);
        models.BackColor = Panel; models.ForeColor = Ink;
        models.Columns.Add("NŒUD", 85); models.Columns.Add("MODÈLE", 300); models.Columns.Add("TAILLE", 95); models.Columns.Add("RÉSIDENT", 95); models.Columns.Add("VRAM", 95);
        stamp.ForeColor = Dim;
        stamp.Text = "LAN : non vérifié depuis ce poste";
        layout.Controls.Add(heading, 0, 0); layout.Controls.Add(state, 0, 1); layout.Controls.Add(gpu, 0, 2);
        layout.Controls.Add(bar, 0, 3); layout.Controls.Add(models, 0, 4); layout.Controls.Add(stamp, 0, 5);
        Controls.Add(layout);
        timer.Tick += async (_, _) => await RefreshData();
        Shown += async (_, _) => { timer.Start(); await RefreshData(); };
        FormClosed += (_, _) => { timer.Stop(); timer.Dispose(); lifetime.Cancel(); http.Dispose(); lifetime.Dispose(); };
    }

    async Task<JsonDocument> Get(string path, CancellationToken token)
    {
        using var r = await http.GetAsync("http://127.0.0.1:11434" + path, token);
        r.EnsureSuccessStatusCode();
        return JsonDocument.Parse(await r.Content.ReadAsStringAsync(token));
    }
    static string ModelName(JsonElement x) => x.TryGetProperty("name", out var n) ? n.GetString() ?? "?" : "?";
    static long Number(JsonElement x, string key) => x.TryGetProperty(key, out var n) && n.TryGetInt64(out long value) ? value : 0;
    static string SizeText(long n) => $"{n / 1073741824.0:F2} GiB";
    async Task RefreshData()
    {
        if (busy || IsDisposed) return;
        busy = true;
        var token = lifetime.Token;
        try
        {
            var gpuTask = ReadGpu(token);
            var remoteTask = ReadRemote(token);
            string engine = "INDISPONIBLE";
            var rows = new List<ListViewItem>();
            try
            {
                using var tags = await Get("/api/tags", token);
                var resident = new Dictionary<string, long>(StringComparer.Ordinal);
                bool psKnown = false;
                try
                {
                    using var ps = await Get("/api/ps", token);
                    foreach (var m in ps.RootElement.GetProperty("models").EnumerateArray()) resident[ModelName(m)] = Number(m, "size_vram");
                    psKnown = true;
                }
                catch when (!token.IsCancellationRequested) { }
                foreach (var m in tags.RootElement.GetProperty("models").EnumerateArray().Take(256))
                {
                    string name = ModelName(m);
                    bool loaded = resident.TryGetValue(name, out long vram);
                    rows.Add(new ListViewItem(new[] { "local", name, SizeText(Number(m, "size")), psKnown ? (loaded ? "OUI" : "NON") : "?", loaded ? SizeText(vram) : "—" }));
                }
                engine = "ACCESSIBLE / " + rows.Count + " MODÈLES";
            }
            catch when (!token.IsCancellationRequested) { }
            var gpuText = await gpuTask;
            var remoteText = await remoteTask;
            if (token.IsCancellationRequested || IsDisposed) return;
            state.Text = "SERVICE : " + serviceState().ToUpperInvariant() + "   |   OLLAMA : " + engine;
            gpu.Text = "LOCAL / " + gpuText + "\nDISTANT / " + remoteText.Gpu + "\nINVENTAIRE DISTANT : " + remoteText.InventoryState;
            foreach(var row in remoteText.Models) rows.Add(new ListViewItem(row));
            models.BeginUpdate();
            try { models.Items.Clear(); models.Items.AddRange(rows.ToArray()); }
            finally { models.EndUpdate(); }
            stamp.Text = $"SONDE LOCALE : {DateTime.Now:HH:mm:ss}   |   ACTUALISATION RÉSEAU : 5 S";
        }
        catch (OperationCanceledException) { }
        finally { busy = false; }
    }

    static async Task<RemoteSnapshot> ReadRemote(CancellationToken token)
    {
        try { return await RemoteTelemetry.Read(token); }
        catch (Exception e) when (!token.IsCancellationRequested) { return new("hors ligne / " + e.GetType().Name,"hors ligne",new()); }
    }

    static async Task<string> ReadGpu(CancellationToken token)
    {
        // Only fixed trusted driver installation locations, never PATH or network input.
        string[] candidates = {
            Path.Combine(Environment.SystemDirectory, "nvidia-smi.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "NVIDIA Corporation", "NVSMI", "nvidia-smi.exe")
        };
        var executable = candidates.FirstOrDefault(File.Exists);
        if (executable == null) return "GPU NVIDIA : sonde indisponible";
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
            timeout.CancelAfter(TimeSpan.FromSeconds(3));
            using var p = Process.Start(new ProcessStartInfo(executable,
                "--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu,power.draw --format=csv,noheader,nounits")
            { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true });
            if (p == null) return "GPU : sonde indisponible";
            try
            {
                var stdout = p.StandardOutput.ReadToEndAsync(timeout.Token);
                var stderr = p.StandardError.ReadToEndAsync(timeout.Token);
                await p.WaitForExitAsync(timeout.Token);
                var output = await stdout; await stderr;
                if (p.ExitCode != 0) return "GPU : mesure indisponible";
                var lines = output.Split('\n', StringSplitOptions.RemoveEmptyEntries).Take(8).Select(line => {
                    var cells = line.Split(',').Select(x => x.Trim()).ToArray();
                    return cells.Length == 6 ? $"{cells[0]}\nVRAM {cells[1]} / {cells[2]} MiB | GPU {cells[3]} % | {cells[4]} °C | {cells[5]} W" : "GPU : format non reconnu";
                });
                return string.Join("\n", lines);
            }
            catch (OperationCanceledException) { if (!p.HasExited) p.Kill(); return "GPU : sonde interrompue"; }
        }
        catch { return "GPU : mesure indisponible"; }
    }
}
