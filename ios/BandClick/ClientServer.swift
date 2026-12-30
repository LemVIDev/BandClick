import Foundation
import Network

/// An app-only loopback origin lets WebKit use its standard camera, audio,
/// worker and storage APIs. Nothing is served on Wi-Fi or cellular interfaces.
final class ClientServer {
    private let queue = DispatchQueue(label:"BandClick.resources")
    private let listener: NWListener
    private let prefix = "/" + UUID().uuidString + "/"
    private let host: String
    var url: URL { URL(string:"http://" + host + prefix)! }
    private let files: [String:URL]
    private var connections = 0

    init() throws {
        let defaults = UserDefaults.standard
        let stored = defaults.integer(forKey:"BandClickOriginPort")
        let port = UInt16(exactly:stored == 0 ? Int.random(in:49152...64500) : stored)!
        defaults.set(Int(port),forKey:"BandClickOriginPort")
        host = "127.0.0.1:\(port)"
        let config = NWParameters.tcp
        config.allowLocalEndpointReuse = true
        config.requiredLocalEndpoint = .hostPort(host:"127.0.0.1",port:NWEndpoint.Port(rawValue:port)!)
        listener = try NWListener(using:config)
        let root = Bundle.main.resourceURL!
        let client = root.appendingPathComponent("Client")
        var map = ["":client.appendingPathComponent("index.html")]
        for name in ["Host","Click-Track","Import"] {
            map["tutorials/"+name+".mp4"] = root.appendingPathComponent(name+".mp4")
        }
        for item in try FileManager.default.contentsOfDirectory(at:client.appendingPathComponent("ocr"),includingPropertiesForKeys:nil) {
            map["ocr/"+item.lastPathComponent] = item
        }
        files = map
    }

    func start(_ status:@escaping (URL?)->Void) {
        listener.stateUpdateHandler = { [weak self] state in
            switch state {
            case .ready: status(self?.url)
            case .failed: status(nil)
            default: break
            }
        }
        listener.newConnectionHandler = { [weak self] connection in
            guard let self, self.connections < 32 else { connection.cancel(); return }
            self.connections += 1
            connection.stateUpdateHandler = { [weak self] state in
                if case .cancelled = state { self?.connections -= 1 }
                if case .failed = state { connection.cancel() }
                if case .cancelled = state { connection.stateUpdateHandler = nil }
            }
            connection.start(queue:self.queue)
            self.queue.asyncAfter(deadline:.now()+45) { [weak connection] in connection?.cancel() }
            self.receive(connection,Data())
        }
        listener.start(queue:queue)
    }
    deinit { listener.cancel() }

    private func receive(_ c:NWConnection,_ previous:Data) {
        c.receive(minimumIncompleteLength:1, maximumLength:16384) { [weak self] chunk,_,done,err in
            guard let self, let chunk, err == nil else { c.cancel(); return }
            let data = previous + chunk
            guard data.count <= 65536 else { c.cancel(); return }
            let boundary = Data("\r\n\r\n".utf8)
            guard let split = data.range(of:boundary) else {
                if done { c.cancel() } else { self.receive(c,data) }
                return
            }
            let lines = String(decoding:data[..<split.lowerBound],as:UTF8.self).components(separatedBy:"\r\n")
            let first = lines[0].split(separator:" ")
            var headers = [String:String]()
            for line in lines.dropFirst() {
                let pair = line.split(separator:":", maxSplits:1)
                if pair.count == 2 { headers[pair[0].lowercased()] = pair[1].trimmingCharacters(in:.whitespaces) }
            }
            guard first.count == 3, headers["host"] == self.host, first[1].hasPrefix(self.prefix) else {
                self.reply(c,"404 Not Found"); return
            }
            let key = String(first[1].dropFirst(self.prefix.count))
            if key == "api/song-finder", first[0] == "POST",
               headers["origin"] == "http://"+self.host,
               let length = Int(headers["content-length"] ?? ""), (1...8192).contains(length) {
                let payload = data[split.upperBound...]
                if payload.count < length && !done { self.receive(c,data); return }
                guard payload.count == length else { self.reply(c,"400 Bad Request"); return }
                var request = URLRequest(url:URL(string:"https://bandclick-rwdl.onrender.com/api/song-finder")!,timeoutInterval:35)
                request.httpMethod = "POST"
                request.setValue("application/json",forHTTPHeaderField:"Content-Type")
                request.httpBody = Data(payload)
                URLSession.shared.dataTask(with:request) { [weak self] body,response,_ in
                    let status = (response as? HTTPURLResponse)?.statusCode
                    self?.reply(c,status == 200 ? "200 OK" : status == 429 ? "429 Too Many Requests" : "502 Bad Gateway",
                                body ?? Data("{}".utf8),"application/json")
                }.resume()
                return
            }
            guard first[0] == "GET" || first[0] == "HEAD", let file = self.files[key],
                  let raw = try? Data(contentsOf:file,options:.mappedIfSafe) else {
                self.reply(c,"404 Not Found"); return
            }
            let mime = key.isEmpty ? "text/html; charset=utf-8" : key.hasSuffix(".js") ? "application/javascript" :
                key.hasSuffix(".mp4") ? "video/mp4" : "application/octet-stream"
            var status = "200 OK", extra = ""
            var body = raw
            if let range = headers["range"], range.hasPrefix("bytes=") {
                let bounds = range.dropFirst(6).split(separator:"-",maxSplits:1,omittingEmptySubsequences:false)
                guard bounds.count == 2, let start = Int(bounds[0]), raw.indices.contains(start) else {
                    self.reply(c,"416 Range Not Satisfiable"); return
                }
                let end = min(raw.count-1,Int(bounds[1]) ?? raw.count-1)
                guard end >= start else { self.reply(c,"416 Range Not Satisfiable"); return }
                status = "206 Partial Content"
                extra = "Content-Range: bytes \(start)-\(end)/\(raw.count)\r\n"
                body = raw[start...end]
            }
            self.reply(c,status,body,mime,extra,first[0] == "HEAD")
        }
    }
    private func reply(_ c:NWConnection,_ status:String,_ body:Data = Data(),_ type:String = "text/plain",
                       _ extra:String = "",_ head:Bool = false) {
        var response = Data(("HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\n" +
            "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nAccept-Ranges: bytes\r\n" +
            extra + "Connection: close\r\n\r\n").utf8)
        if !head { response.append(body) }
        c.send(content:response,completion:.contentProcessed { _ in c.cancel() })
    }
}
