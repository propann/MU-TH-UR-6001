using System.Diagnostics;
using System.Text.Json;

namespace MotherLink.Desktop;

// One TLS implementation: the installed Go agent, invoked without shell or elevation.
static class RemoteTelemetry
{
    public static async Task<string> Read(CancellationToken token)
    {
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MotherLink");
        if (!File.Exists(Path.Combine(dir,"peer.json"))) return "non appairé";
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
                return "hors ligne / " + (message.Length > 240 ? message[..240] : message);
            }
            using var doc = JsonDocument.Parse(output);
            var root = doc.RootElement;
            string id = root.GetProperty("nodeId").GetString() ?? "?";
            if (root.GetProperty("state").GetString() != "available") return id + " : GPU non mesurable";
            static string Value(JsonElement e,string k) => e.TryGetProperty(k,out var v) && v.ValueKind == JsonValueKind.Number ? v.ToString() : "—";
            return id + " / " + string.Join("\n",root.GetProperty("gpus").EnumerateArray().Take(8).Select(g =>
                g.GetProperty("name").GetString() + " | VRAM " + Value(g,"usedMiB") + "/" + Value(g,"totalMiB") +
                " MiB | GPU " + Value(g,"utilization") + " % | " + Value(g,"temperature") + " °C | " + Value(g,"powerW") + " W"));
        }
        catch (OperationCanceledException)
        {
            if (!p.HasExited) p.Kill();
            if (token.IsCancellationRequested) throw;
            return "hors ligne / délai de sonde dépassé";
        }
    }
}
