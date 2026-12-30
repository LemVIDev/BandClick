import SwiftUI
import WebKit
import AVFoundation
import MediaPlayer

@main struct BandClickApp: App {
    var body: some Scene {
        WindowGroup {
            ClientView().background(Color(red:16/255,green:17/255,blue:15/255).ignoresSafeArea())
                .preferredColorScheme(.dark)
        }
    }
}

struct ClientView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> BandClickController { BandClickController() }
    func updateUIViewController(_ vc: BandClickController, context:Context) {}
}

private final class Bridge: NSObject, WKScriptMessageHandler {
    weak var owner: BandClickController?
    func userContentController(_ controller: WKUserContentController,didReceive message: WKScriptMessage) {
        guard let owner, message.frameInfo.isMainFrame, owner.owns(message.frameInfo.request.url),
              let text = message.body as? String else { return }
        owner.receive(text)
    }
}

final class BandClickController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private var browser: WKWebView!
    private var assets: ClientServer?
    private var band: LocalBand?
    private var generation = ""
    private var playing = false
    private var awake = false
    private var tick: Timer?
    private let midi = Pedals()
    private var remote: Any?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red:16/255,green:17/255,blue:15/255,alpha:1)
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = false
        config.preferences.inactiveSchedulingPolicy = .none
        let bridge = Bridge()
        bridge.owner = self
        config.userContentController.add(bridge,name:"bandclick")
        let defaults = UserDefaults.standard
        var seed = [String:String]()
        if let data = defaults.data(forKey:"songs"),let songs = try? JSONDecoder().decode([Song].self,from:data),
           !songs.isEmpty, songs.allSatisfy(\.valid) {
            seed["bc.songs"] = String(decoding:data,as:UTF8.self)
            seed["bc.version"] = "2"
        }
        if defaults.bool(forKey:"tourDone") { seed["bc.tourDone"] = "true" }
        if let data = try? JSONEncoder().encode(seed) {
            let script = "for(const [k,v] of Object.entries(\(String(decoding:data,as:UTF8.self)))) if(localStorage.getItem(k)===null) localStorage.setItem(k,v)"
            config.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        browser = WKWebView(frame:.zero,configuration:config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.isOpaque = false
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.bounces = false
        browser.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(browser)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([browser.topAnchor.constraint(equalTo:safe.topAnchor),
            browser.bottomAnchor.constraint(equalTo:safe.bottomAnchor),browser.leadingAnchor.constraint(equalTo:safe.leadingAnchor),
            browser.trailingAnchor.constraint(equalTo:safe.trailingAnchor)])
        midi.report = { [weak self] event in self?.send("0|media|"+event) }
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback,mode:.default)
        NotificationCenter.default.addObserver(self,selector:#selector(interrupted(_:)),name:AVAudioSession.interruptionNotification,object:session)
        NotificationCenter.default.addObserver(self,selector:#selector(route(_:)),name:AVAudioSession.routeChangeNotification,object:session)
        launch()
    }
    func owns(_ url:URL?) -> Bool {
        guard let url, let assets else { return false }
        return url.scheme == "http" && url.host == "127.0.0.1" && url.port == assets.url.port && url.path == assets.url.path
    }
    private func launch() {
        do {
            let server = try ClientServer()
            assets = server
            server.start { [weak self] url in
                DispatchQueue.main.async {
                    guard let url else { self?.unavailable(); return }
                    self?.browser.load(URLRequest(url:url))
                }
            }
        } catch { unavailable() }
    }
    private func unavailable() {
        assets = nil
        let alert = UIAlertController(title:"BandClick",message:"Couldn’t open the offline library. Close other BandClick windows and retry.",preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Retry",style:.default) { [weak self] _ in self?.launch() })
        present(alert,animated:true)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        if action.targetFrame?.isMainFrame == true && owns(action.request.url) { decisionHandler(.allow); return }
        if action.navigationType == .linkActivated, let url = action.request.url,url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }
    func webView(_ webView:WKWebView,requestMediaCapturePermissionFor origin:WKSecurityOrigin,initiatedByFrame frame:WKFrameInfo,
                 type:WKMediaCaptureType,decisionHandler:@escaping(WKPermissionDecision)->Void) {
        decisionHandler(frame.isMainFrame && owns(frame.request.url) ? .prompt : .deny)
    }
    func webView(_ webView:WKWebView,runJavaScriptConfirmPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping(Bool)->Void) {
        guard presentedViewController == nil else { completionHandler(false); return }
        let alert = UIAlertController(title:"BandClick",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Cancel",style:.cancel){_ in completionHandler(false)})
        alert.addAction(UIAlertAction(title:"OK",style:.default){_ in completionHandler(true)})
        present(alert,animated:true)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        closeBand()
        media("stopped")
        if let assets { webView.load(URLRequest(url:assets.url)) }
    }
    private func send(_ text:String) {
        guard owns(browser.url) else { return }
        browser.callAsyncJavaScript("window.bandClickReceive?.(value)",arguments:["value":text],in:nil,in:.page,completionHandler:nil)
    }
    private func closeBand() {
        generation = ""
        band?.stop()
        band = nil
        UIApplication.shared.isIdleTimerDisabled = awake
    }
    func receive(_ text:String) {
        let fields = text.split(separator:"|",maxSplits:2,omittingEmptySubsequences:false).map(String.init)
        guard fields.count == 3 else { return }
        let id = fields[0], kind = fields[1], value = fields[2]
        switch kind {
        case "list": send("0|list|"+LocalBand.addresses().joined(separator:","))
        case "midi": midi.enable()
        case "vibrate": UIImpactFeedbackGenerator(style:value=="40" ? .medium : .light).impactOccurred()
        case "backup": backup(value)
        case "media": media(value)
        case "host","join":
            closeBand()
            generation = id
            let peer = LocalBand { [weak self] reply in
                if self?.generation == id { self?.send(id+"|"+reply) }
            }
            band = peer
            UIApplication.shared.isIdleTimerDisabled = true
            if kind == "host" { peer.host(value) } else { peer.join(value) }
        default:
            guard generation == id else { return }
            if kind == "close" { closeBand() } else { band?.send(kind,value) }
        }
    }
    private func backup(_ data:String) {
        do {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            let url = dir.appendingPathComponent("BandClick-backup.json")
            try Data(data.utf8).write(to:url,options:[.atomic,.completeFileProtection])
            let share = UIActivityViewController(activityItems:[url],applicationActivities:nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
            share.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at:dir) }
            present(share,animated:true)
        } catch { send("0|media|info:Backup failed") }
    }
    @objc private func interrupted(_ note:Notification) {
        if note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue { send("0|media|stop") }
    }
    @objc private func route(_ note:Notification) {
        if note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { send("0|media|stop") }
    }
    private func media(_ action:String) {
        playing = action == "playing" || action == "background"
        awake = action == "playing"
        UIApplication.shared.isIdleTimerDisabled = awake || band != nil
        tick?.invalidate()
        let stop = MPRemoteCommandCenter.shared().stopCommand
        if let remote { stop.removeTarget(remote); self.remote = nil }
        if playing {
            try? AVAudioSession.sharedInstance().setActive(true)
            MPNowPlayingInfoCenter.default().nowPlayingInfo = [MPMediaItemPropertyTitle:"BandClick", MPNowPlayingInfoPropertyPlaybackRate:1.0]
            remote = stop.addTarget { [weak self] _ in
                DispatchQueue.main.async { self?.send("0|media|stop") }
                return .success
            }
            tick = Timer.scheduledTimer(withTimeInterval:0.25,repeats:true) { [weak self] _ in
                if UIApplication.shared.applicationState == .background { self?.send("0|media|tick") }
            }
        } else { MPNowPlayingInfoCenter.default().nowPlayingInfo = nil }
    }
}
