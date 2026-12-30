import Foundation
import Network
import Darwin

// Interoperate with Android LocalSession's length-prefixed BC2 frames.
final class LocalBand {
    private let port: NWEndpoint.Port = 42816
    private let emit: (String)->Void
    private var listener: NWListener?
    private var upstream: Peer?
    private var members = [Int:Peer]()
    private var serial = 0
    private var pin = ""
    private var stopped = false
    init(_ emit:@escaping (String)->Void) { self.emit = emit }
    static func privateIP(_ ip:String) -> Bool {
        let parts = ip.components(separatedBy:".")
        guard parts.count == 4, parts.allSatisfy({UInt8($0).map {String($0)} == $0}) else { return false }
        return parts[0] == "10" || (parts[0] == "192" && parts[1] == "168") ||
            (parts[0] == "172" && (16...31).contains(Int(parts[1]) ?? 0))
    }
    static func addresses() -> [String] {
        var list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0, let first = list else { return [] }
        defer { freeifaddrs(first) }
        var current = list
        var result = [String]()
        while let entry = current?.pointee {
            current = entry.ifa_next
            guard let a = entry.ifa_addr, a.pointee.sa_family == UInt8(AF_INET),
                  entry.ifa_flags & UInt32(IFF_UP) != 0,
                  entry.ifa_flags & UInt32(IFF_LOOPBACK | IFF_POINTOPOINT) == 0,
                  !String(cString:entry.ifa_name).hasPrefix("pdp_ip") else { continue }
            var buffer = [CChar](repeating:0,count:Int(NI_MAXHOST))
            guard getnameinfo(a,socklen_t(a.pointee.sa_len),&buffer,socklen_t(buffer.count),nil,0,NI_NUMERICHOST)==0 else { continue }
            let ip = String(cString:buffer)
            if privateIP(ip) { result.append(ip) }
        }
        return result
    }
    private static var clock: Double { ProcessInfo.processInfo.systemUptime*1000 }
    private func count() { emit("members|\(1+members.values.filter(\.ready).count)") }
    func host(_ ip:String) {
        guard Self.addresses().contains(ip) else { emit("error|Choose an active Wi-Fi address."); return }
        pin = String(Int.random(in:100000...999999))
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        params.requiredLocalEndpoint = .hostPort(host:NWEndpoint.Host(ip),port:port)
        do {
            let server = try NWListener(using:params)
            listener = server
            server.stateUpdateHandler = { [weak self] state in
                guard let self, !self.stopped else { return }
                switch state {
                case .ready: self.emit("host|"+self.pin)
                case .failed: self.emit("error|Could not host. Check Wi-Fi and Local Network permission.")
                default: break
                }
            }
            server.newConnectionHandler = { [weak self] conn in
                guard let self, !self.stopped, self.members.count < 24,
                      case .hostPort(.ipv4(let ip),_) = conn.endpoint,
                      Self.privateIP(ip.debugDescription.components(separatedBy:"%")[0]) else { conn.cancel(); return }
                self.serial += 1
                let id = self.serial
                let peer = Peer(conn)
                self.members[id] = peer
                peer.closed = { [weak self] in
                    if self?.members.removeValue(forKey:id)?.ready == true { self?.count() }
                }
                peer.start { [weak self,weak peer] frame in
                    guard let self, let peer else { return }
                    if !peer.ready {
                        guard frame == "BC2|"+self.pin else { peer.cancel(); return }
                        peer.ready = true
                        peer.send("ok")
                        peer.send("cmd|{\"cmd\":\"hello2\"}")
                        self.count()
                    } else if frame.hasPrefix("data|") {
                        peer.modern = true
                        self.emit("data|\(id)|"+frame.dropFirst(5))
                    } else if let stamp = Double(frame), stamp.isFinite {
                        peer.send("pong|\(frame)|\(Self.clock)")
                    } else { peer.cancel() }
                }
            }
            server.start(queue:.main)
        } catch { emit("error|Could not host on this address.") }
    }
    func join(_ target:String) {
        let fields = target.components(separatedBy:"|")
        guard fields.count == 2, Self.privateIP(fields[0]), fields[1].count == 6,
              fields[1].allSatisfy(\.isNumber) else { emit("error|Check the address and code."); return }
        pin = fields[1]
        let peer = Peer(NWConnection(host:NWEndpoint.Host(fields[0]),port:port,using:.tcp))
        upstream = peer
        peer.closed = { [weak self] in
            guard let self, !self.stopped else { return }
            self.emit(self.upstream?.ready == true ? "closed|" : "error|Check Wi-Fi, Local Network permission and the six-digit code.")
        }
        peer.start { [weak self,weak peer] frame in
            guard let self, let peer else { return }
            if !peer.ready {
                guard frame == "ok" else { peer.cancel(); return }
                peer.ready = true
                self.emit("joined|"+self.pin)
            } else if frame.hasPrefix("cmd|") || frame.hasPrefix("pong|") || frame.hasPrefix("data|host|") {
                self.emit(frame)
            } else { peer.cancel() }
        }
        peer.send("BC2|"+pin)
    }
    func send(_ kind:String,_ value:String) {
        switch kind {
        case "ping":
            if listener != nil { emit("pong|\(value)|\(Self.clock)") }
            else { upstream?.send(value) }
        case "cmd":
            for peer in members.values where peer.ready { peer.send("cmd|"+value) }
        case "data":
            let pair = value.split(separator:"|",maxSplits:1)
            guard pair.count == 2 else { return }
            if let upstream { upstream.send("data|"+pair[1]) }
            else {
                for (id,p) in members where p.modern && (pair[0] == "*" || String(id) == pair[0]) {
                    p.send("data|host|"+pair[1])
                }
            }
        default: break
        }
    }
    func stop() {
        stopped = true
        listener?.cancel()
        upstream?.cancel()
        for peer in Array(members.values) { peer.closed = nil; peer.cancel() }
        members.removeAll()
    }
    deinit { stop() }
}

private final class Peer {
    let connection: NWConnection
    var closed: (()->Void)?
    var ready = false, modern = false
    private var waiting = 0
    private var deadline: DispatchWorkItem?
    private var ended = false
    init(_ connection:NWConnection) { self.connection = connection }
    func cancel() {
        guard !ended else { return }
        ended = true
        deadline?.cancel()
        connection.cancel()
        closed?()
    }
    func start(_ receive:@escaping(String)->Void) {
        connection.stateUpdateHandler = { [weak self] state in if case .failed = state { self?.cancel() } }
        connection.start(queue:.main)
        read(receive)
    }
    private func read(_ receive:@escaping(String)->Void) {
        deadline?.cancel()
        let timeout = DispatchWorkItem { [weak self] in self?.cancel() }
        deadline = timeout
        DispatchQueue.main.asyncAfter(deadline:.now() + (ready ? 15 : 7),execute:timeout)
        connection.receive(minimumIncompleteLength:4,maximumLength:4) { [weak self] data,_,_,_ in
            guard let self else { return }
            guard let data, data.count == 4 else { self.cancel(); return }
            let size = data.reduce(0){ ($0 << 8) + Int($1) }
            guard size > 0 && size <= (self.ready ? 262144 : 32) else { self.cancel(); return }
            self.connection.receive(minimumIncompleteLength:size,maximumLength:size) { [weak self] bytes,_,_,_ in
                guard let self else { return }
                guard let bytes,bytes.count == size,let text = String(data:bytes,encoding:.utf8) else { self.cancel(); return }
                receive(text)
                if !self.ended { self.read(receive) }
            }
        }
    }
    func send(_ text:String) {
        let data = Data(text.utf8)
        guard !ended, waiting < 32, data.count <= 262144 else { cancel(); return }
        var length = UInt32(data.count).bigEndian
        var frame = Data(bytes:&length,count:4)
        frame.append(data)
        waiting += 1
        connection.send(content:frame,completion:.contentProcessed { [weak self] err in
            self?.waiting -= 1
            if err != nil { self?.cancel() }
        })
    }
}
