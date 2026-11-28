using System.Net;
using System.Net.Security;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;

namespace MotherLink.Desktop;

// Independent desktop client identity, never the coordinator's private key.
// Explicit enrollment in the current user's local configuration only.
sealed class RemoteTelemetry : IDisposable
{
    readonly HttpClient http;
    readonly X509Certificate2 client;
    readonly X509Certificate2 server;
    readonly Uri endpoint;
    readonly string nodeId;
    RemoteTelemetry(HttpClient http, X509Certificate2 client, X509Certificate2 server, Uri endpoint, string nodeId)
    { this.http = http; this.client = client; this.server = server; this.endpoint = endpoint; this.nodeId = nodeId; }
    public static RemoteTelemetry? Load()
    {
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MotherLink");
        string path = Path.Combine(dir, "peer.json");
        if (!File.Exists(path)) return null;
        using var doc = JsonDocument.Parse(File.ReadAllText(path));
        var root = doc.RootElement;
        string id = root.GetProperty("nodeId").GetString() ?? "";
        var uri = new Uri(root.GetProperty("url").GetString() ?? "");
        if (uri.Scheme != "https" || !IPAddress.TryParse(uri.Host, out _) || uri.IsDefaultPort ||
            uri.AbsolutePath != "/" || uri.Query != "" || uri.Fragment != "" || uri.UserInfo != "" ||
            !System.Text.RegularExpressions.Regex.IsMatch(id, "^[a-z0-9][a-z0-9-]{0,62}$"))
            throw new InvalidDataException("Pairing invalid");
        var server = X509Certificate2.CreateFromPemFile(Path.Combine(dir, "peer.crt"));
        X509Certificate2? client = null;
        try
        {
            using var pem = X509Certificate2.CreateFromPemFile(Path.Combine(dir,"identity","identity.crt"), Path.Combine(dir,"identity","identity.key"));
            client = new X509Certificate2(pem.Export(X509ContentType.Pkcs12), (string?)null, X509KeyStorageFlags.EphemeralKeySet);
            var expected = server.GetCertHash(HashAlgorithmName.SHA256);
            var handler = new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false,
                SslProtocols = SslProtocols.Tls13, ClientCertificateOptions = ClientCertificateOption.Manual };
            handler.ClientCertificates.Add(client);
            handler.ServerCertificateCustomValidationCallback = (_, cert, _, errors) =>
                cert != null &&
                (errors & ~SslPolicyErrors.RemoteCertificateChainErrors) == SslPolicyErrors.None &&
                DateTime.UtcNow >= cert.NotBefore.ToUniversalTime() && DateTime.UtcNow <= cert.NotAfter.ToUniversalTime() &&
                CryptographicOperations.FixedTimeEquals(expected, cert.GetCertHash(HashAlgorithmName.SHA256));
            return new RemoteTelemetry(new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(5), MaxResponseContentBufferSize = 65536 }, client, server, uri, id);
        }
        catch { client?.Dispose(); server.Dispose(); throw; }
    }
    public async Task<string> Read(CancellationToken token)
    {
        using var r = await http.GetAsync(new Uri(endpoint,"/v1/gpu"), token);
        r.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await r.Content.ReadAsStringAsync(token));
        var root = doc.RootElement;
        if (root.GetProperty("nodeId").GetString() != nodeId) throw new InvalidDataException("Node mismatch");
        if (root.GetProperty("state").GetString() != "available") return nodeId + " : GPU non mesurable";
        var observed = root.GetProperty("observedAt").GetDateTimeOffset();
        if (Math.Abs((DateTimeOffset.UtcNow - observed).TotalSeconds) > 30) return nodeId + " : mesure périmée";
        static string Value(JsonElement e,string k) => e.TryGetProperty(k,out var v) && v.ValueKind == JsonValueKind.Number ? v.ToString() : "—";
        return nodeId + " / " + string.Join("\n",root.GetProperty("gpus").EnumerateArray().Take(8).Select(g =>
            g.GetProperty("name").GetString() + " | VRAM " + Value(g,"usedMiB") + "/" + Value(g,"totalMiB") +
            " MiB | GPU " + Value(g,"utilization") + " % | " + Value(g,"temperature") + " °C | " + Value(g,"powerW") + " W"));
    }
    public void Dispose() { http.Dispose(); client.Dispose(); server.Dispose(); }
}
