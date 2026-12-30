import SwiftUI
import CoreImage.CIFilterBuiltins
import VisionKit

@MainActor final class Band: ObservableObject {
    static let server = "wss://bandclick-rwdl.onrender.com"
    @Published var code = ""
    @Published var members = 0
    @Published var host = false
    @Published var busy = false
    @Published var message = ""
    @Published var offset: Double?
    private var socket: URLSessionWebSocketTask?
    private var sync: Task<Void,Never>?
    private var samples = [(Double,Double)]()
    private let audio: Playback
    var member: Bool { !code.isEmpty && !host }
    init(_ audio: Playback) { self.audio = audio }

    func connect(_ key: String? = nil) {
        leave()
        busy = true
        message = "Connecting…"
        let ws = URLSession.shared.webSocketTask(with: URL(string: Self.server)!)
        socket = ws
        ws.resume()
        sync = Task { [weak self] in
            var i = 0
            while !Task.isCancelled {
                self?.send(["t":"ping","c":nowMS()])
                i += 1
                try? await Task.sleep(nanoseconds: i < 6 ? 250_000_000 : 8_000_000_000)
            }
        }
        if let key { send(["t":"join","code":key.uppercased()]) }
        else { send(["t":"create"]) }
        Task { [weak self] in
            do {
                while self?.socket === ws {
                    let packet = try await ws.receive()
                    guard self?.socket === ws else { return }
                    if case let .string(s) = packet,
                       let json = try JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String:Any] {
                        self?.handle(json)
                    }
                }
            } catch {
                if self?.socket === ws { self?.leave("Connection lost. Check your network and try again.") }
            }
        }
    }
    private func send(_ obj: [String:Any]) {
        guard let ws = socket, let bytes = try? JSONSerialization.data(withJSONObject: obj) else { return }
        ws.send(.string(String(decoding:bytes, as:UTF8.self))) { [weak self, weak ws] error in
            guard error != nil else { return }
            Task { @MainActor in
                if let ws, self?.socket === ws { self?.leave("Could not reach the session.") }
            }
        }
    }
    private func handle(_ m: [String:Any]) {
        let kind = m["t"] as? String
        switch kind {
        case "pong":
            guard let c = m["c"] as? Double, let s = m["s"] as? Double else { return }
            let rtt = nowMS() - c
            samples.append((rtt,s - c - rtt/2))
            if samples.count > 20 { samples.removeFirst() }
            offset = samples.min { $0.0 < $1.0 }?.1
        case "created","joined":
            busy = false
            host = kind == "created"
            code = m["code"] as? String ?? ""
            members = m["n"] as? Int ?? 1
            message = ""
        case "members":
            let old = members
            members = m["n"] as? Int ?? 1
            if members > old, host, let last = audio.current { broadcast(last) }
        case "cmd":
            guard member else { return }
            if m["cmd"] as? String == "stop" { audio.stop(); return }
            guard m["cmd"] as? String == "play", let offset,
                  let bytes = try? JSONSerialization.data(withJSONObject: m),
                  let command = try? JSONDecoder().decode(Command.self,from: bytes) else {
                message = "Couldn’t read that track. Ask the host to restart."; return
            }
            if audio.current?.startAt != command.startAt { audio.start(command,offset:offset) }
        case "closed","error": leave(m["error"] as? String ?? "Session ended.")
        default: break
        }
    }
    func broadcast(_ command: Command) {
        if host, let data = try? JSONEncoder().encode(command),
           let body = try? JSONSerialization.jsonObject(with:data) {
            send(["t":"cmd","payload":body])
        }
    }
    func stop() {
        if host { send(["t":"cmd","payload":["cmd":"stop"]]) }
        audio.stop()
    }
    func leave(_ note: String = "") {
        sync?.cancel()
        socket?.cancel(with:.goingAway,reason:nil)
        socket = nil
        audio.stop()
        samples.removeAll()
        offset = nil
        busy = false
        host = false
        code = ""
        members = 0
        message = note
    }
}

struct BandScreen: View {
    @EnvironmentObject var band: Band
    @State private var key = ""
    @State private var scanning = false
    @State private var warning = ""
    var body: some View {
        VStack(spacing:20) {
            if band.busy { ProgressView() }
            else if band.code.isEmpty {
                Button("Host online session") { band.connect() }.buttonStyle(Lime())
                Text("Join a session").font(.title2.bold())
                TextField("4-letter code",text:$key).textInputAutocapitalization(.characters)
                    .autocorrectionDisabled().multilineTextAlignment(.center).font(.title.monospaced()).panel()
                Button("Join") { band.connect(key) }.buttonStyle(Lime()).disabled(key.count != 4)
                if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
                    Button("Scan QR code",systemImage:"qrcode.viewfinder") { scanning = true }
                }
                Text("Use the online session code from another iPhone, Android phone or browser.").foregroundStyle(.secondary)
            } else {
                Text(band.host ? "Hosting online" : "Connected to host")
                Text(band.code).font(.system(size:48,weight:.black,design:.monospaced)).foregroundStyle(Color.lime)
                if band.host, let image = qr() {
                    Image(uiImage:image).interpolation(.none).resizable().frame(width:200,height:200).padding().background(.white,in:RoundedRectangle(cornerRadius:18))
                }
                Text("\(band.members) connected · " + (band.offset == nil ? "Syncing…" : "Clock synced"))
                Text(band.host ? "Start a track from Play when everyone is ready." : "The host controls playback.").foregroundStyle(.secondary)
            }
            Text(band.message.isEmpty ? warning : band.message)
            if band.busy || !band.code.isEmpty { Button("Leave session",role:.destructive) { band.leave() } }
        }
        .fullScreenCover(isPresented:$scanning) {
            ZStack(alignment:.topTrailing) {
                Scanner { result in
                    scanning = false
                    let prefix = "BC1|"+Band.server+"|"
                    guard result.hasPrefix(prefix),result.count == prefix.count+4 else {
                        warning = "Scan an online BandClick code or enter it manually."; return
                    }
                    band.connect(String(result.suffix(4)))
                }.ignoresSafeArea()
                Button("Close") { scanning = false }.buttonStyle(.borderedProminent).padding()
            }
        }
    }
    func qr() -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data("BC1|\(Band.server)|\(band.code)".utf8)
        guard let output = filter.outputImage, let cg = CIContext().createCGImage(output,from:output.extent) else { return nil }
        return UIImage(cgImage:cg)
    }
}

struct Scanner: UIViewControllerRepresentable {
    let result: (String)->Void
    class Delegate: NSObject, DataScannerViewControllerDelegate {
        var result: ((String)->Void)?
        func dataScanner(_ scanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
            for case .barcode(let b) in addedItems {
                if let code = b.payloadStringValue { result?(code); result = nil; break }
            }
        }
    }
    func makeCoordinator() -> Delegate { let d = Delegate(); d.result = result; return d }
    func makeUIViewController(context: Context) -> DataScannerViewController {
        let vc = DataScannerViewController(recognizedDataTypes:[.barcode(symbologies:[.qr])])
        vc.delegate = context.coordinator
        do { try vc.startScanning() } catch { DispatchQueue.main.async { result("") } }
        return vc
    }
    func updateUIViewController(_ vc: DataScannerViewController,context: Context) {}
    static func dismantleUIViewController(_ vc: DataScannerViewController, coordinator: Delegate) { vc.stopScanning() }
}
