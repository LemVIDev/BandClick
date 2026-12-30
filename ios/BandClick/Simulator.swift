#if targetEnvironment(simulator)
import WebKit

// Opt-in smoke test. No automation code is compiled into the iPhone device target.
extension BandClickController {
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        guard ProcessInfo.processInfo.arguments.contains("--check-tabs") else { return }
        Task { @MainActor in
            let docs = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0]
            var log = ""
            do {
                let pages = [("play","Play"),("songs","Songs"),("tuner","Tools"),("band","Band")]
                for (id,name) in pages {
                    _ = try await webView.evaluateJavaScript("document.querySelector('[data-tab=\(id)]').click(); true")
                    try await Task.sleep(nanoseconds: 750_000_000)
                    let info = try await webView.evaluateJavaScript("""
                    JSON.stringify({
                      selected: document.querySelector('#tabs .on').dataset.tab,
                      visible: !!document.querySelector('#tab-\(id).on'),
                      ready: !document.querySelector('.welcome5[open]') && !!window.bandClickReceive,
                      tools: document.querySelectorAll('#toolTiles button').length,
                      secure: window.isSecureContext, microphone: !!navigator.mediaDevices,
                      overflow: document.documentElement.scrollWidth > innerWidth + 1
                    })
                    """)
                    log += (info as? String ?? "{}") + "\n"
                    let image = try await webView.takeSnapshot(configuration:nil)
                    try image.pngData()?.write(to:docs.appendingPathComponent("Tab"+name+".png"))
                }
                _ = try await webView.evaluateJavaScript("document.querySelector('[data-tab=play]').click();document.getElementById('playBtn').click(); true")
                try await Task.sleep(nanoseconds: 2_000_000_000)
                let active = try await webView.evaluateJavaScript("document.body.classList.contains('onstage')")
                if (active as? Bool) == true && UIApplication.shared.isIdleTimerDisabled {
                    let stage = try await webView.takeSnapshot(configuration:nil)
                    try stage.pngData()?.write(to:docs.appendingPathComponent("TabStage.png"))
                }
                _ = try await webView.evaluateJavaScript("document.getElementById('playBtn').click(); true")
            } catch { log += "Error: "+error.localizedDescription }
            try? log.write(to:docs.appendingPathComponent("tabs.txt"),atomically:true,encoding:.utf8)
        }
    }
}
#endif
