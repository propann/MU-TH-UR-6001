using System.Diagnostics;
using System.Text.Json;

namespace MotherLink.Desktop;

// One TLS implementation: the installed Go agent, invoked without shell or elevation.
record RemoteSnapshot(string Gpu, string InventoryState, List<string[]> Models);
static class RemoteTelemetry
{
    public static async Task<RemoteSnapshot> Read(CancellationToken token)
    {
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MotherLink");
        if (!File.Exists(Path.Combine(dir,"peer.json"))) return new("non appairé","non appairé",new());
        string exe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"MotherLink","mother-link.exe");
        var start = new ProcessStartInfo(exe) { UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true };
        start.ArgumentList.Add("telemetry"); start.ArgumentList.Add("-dir"); start.ArgumentList.Add(dir);
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromSeconds(9));
        using var p = Process.Start(start) ?? throw new InvalidOperationException("Sonde Go indisponible");
        try
        {
            var stdout = p.StandardOutput.ReadToEndAsync(timeout.Token);
            var stderr = p.StandardError.ReadToEndAsync(timeout.Token);
            await p.WaitForExitAsync(timeout.Token);
            string output = await stdout, error = await stderr;
            if (p.ExitCode != 0)
            {
                string message = error.Replace("\r"," ").Replace("\n"," ").Trim();
                return new("hors ligne / " + (message.Length > 240 ? message[..240] : message),"hors ligne",new());
            }
            using var doc = JsonDocument.Parse(output);
            var root = doc.RootElement;
            string id = root.GetProperty("nodeId").GetString() ?? "?";
            var rows = new List<string[]>();
            string inventoryState = "non disponible (pair ancien ou erreur)";
            if (root.TryGetProperty("inventory", out var inv))
            {
                inventoryState = inv.GetProperty("state").GetString() ?? "?";
                foreach (var m in inv.GetProperty("models").EnumerateArray().Take(32))
                {
                    var resident = m.GetProperty("resident");
                    string active = resident.ValueKind == JsonValueKind.True ? "OUI" : resident.ValueKind == JsonValueKind.False ? "NON" : "?";
                    string vram = m.TryGetProperty("sizeVram",out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out long bytes) ? $"{bytes/1073741824.0:F2} GiB" : "—";
                    rows.Add(new[]{id,m.GetProperty("name").GetString() ?? "?", $"{m.GetProperty("size").GetInt64()/1073741824.0:F2} GiB",active,vram});
                }
            }
            if (root.GetProperty("state").GetString() != "available") return new(id + " : GPU non mesurable",inventoryState,rows);
            static string Value(JsonElement e,string k) => e.TryGetProperty(k,out var v) && v.ValueKind == JsonValueKind.Number ? v.ToString() : "—";
            string gpu = id + " / " + string.Join("\n",root.GetProperty("gpus").EnumerateArray().Take(8).Select(g =>
                g.GetProperty("name").GetString() + " | VRAM " + Value(g,"usedMiB") + "/" + Value(g,"totalMiB") +
                " MiB | GPU " + Value(g,"utilization") + " % | " + Value(g,"temperature") + " °C | " + Value(g,"powerW") + " W"));
            return new(gpu,inventoryState,rows);
        }
        catch (OperationCanceledException)
        {
            if (!p.HasExited) p.Kill();
            if (token.IsCancellationRequested) throw;
            return new("hors ligne / délai de sonde dépassé","hors ligne",new());
        }
    }
}
