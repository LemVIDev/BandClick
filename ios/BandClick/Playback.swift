import AVFoundation
import SwiftUI

func nowMS() -> Double { Date().timeIntervalSince1970 * 1000 }

@MainActor final class Playback: ObservableObject {
    @Published var current: Command?
    @Published var pulse: Pulse?
    @Published var error: String?
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
    private var sounds = [AVAudioPCMBuffer]()
    private var tick: Timer?
    private var cursor: SequenceClock?
    private var upcoming: Pulse?
    private var pending = [Pulse]()
    private var epoch = 0.0
    private var elapsed: Double { ProcessInfo.processInfo.systemUptime - epoch }

    init() {
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: format)
        sounds = [tone([880], length: 0.012), tone([1580], length: 0.012)]
    }

    private func tone(_ frequencies: [Double], length: Double) -> AVAudioPCMBuffer {
        let frames = AVAudioFrameCount(length * format.sampleRate)
        let b = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames)!
        b.frameLength = frames
        let channel = b.floatChannelData![0]
        for i in 0..<Int(frames) {
            let t = Double(i) / format.sampleRate
            let envelope = min(1,t * 2000) * exp(-5 * t / length)
            let wave = frequencies.reduce(0.0) { $0 + sin(2 * .pi * $1 * t) }
            channel[i] = Float(0.65 * envelope * wave / Double(frequencies.count))
        }
        return b
    }

    private func activate() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default)
        try session.setActive(true)
        if !engine.isRunning { try engine.start() }
    }
    func listen(_ notes: [Int]) {
        guard current == nil, !notes.isEmpty else { return }
        stop()
        do {
            try activate()
            let sound = tone(notes.map { 440 * pow(2.0,Double($0-69)/12) }, length: 1.4)
            player.scheduleBuffer(sound)
            player.play()
            tick = Timer.scheduledTimer(withTimeInterval: 1.6, repeats: false) { [weak self] _ in
                Task { @MainActor in if self?.current == nil { self?.stop() } }
            }
        } catch { self.error = error.localizedDescription }
    }

    func start(_ request: Command, offset: Double) {
        stop()
        guard var timeline = SequenceClock(request) else { error = "Unsupported song or timing."; return }
        do {
            try activate()
            let delay = (request.startAt - offset - nowMS()) / 1000
            guard delay.isFinite, delay > -86400, delay < 30 else { stop(); error = "Check the session clock."; return }
            var first = timeline.next()
            while let e = first, e.time + delay < 0.025 { first = timeline.next() }
            guard first != nil else { stop(); return }
            cursor = timeline
            upcoming = first
            current = request
            epoch = ProcessInfo.processInfo.systemUptime + (request.startAt - offset - nowMS()) / 1000
            player.play()
            UIApplication.shared.isIdleTimerDisabled = true
            pump()
            let timer = Timer(timeInterval: 0.025, repeats: true) { [weak self] _ in
                Task { @MainActor in self?.pump() }
            }
            tick = timer
            RunLoop.main.add(timer, forMode: .common)
        } catch { stop(); self.error = error.localizedDescription }
    }
    private func pump() {
        guard current != nil else { return }
        let t = elapsed
        while let event = upcoming, event.time < t + 1.5 {
            if event.level > 0 && event.time > t {
                let delta = max(0,epoch + event.time - ProcessInfo.processInfo.systemUptime)
                let stamp = mach_absolute_time() + AVAudioTime.hostTime(forSeconds: delta)
                player.scheduleBuffer(sounds[event.level == 2 ? 1 : 0], at: AVAudioTime(hostTime: stamp))
            }
            if !event.subdivision { pending.append(event) }
            upcoming = cursor?.next()
        }
        while let event = pending.first, event.time <= t {
            pulse = pending.removeFirst()
        }
        if upcoming == nil && t >= (cursor?.time ?? 0) { stop() }
    }
    func stop() {
        tick?.invalidate()
        tick = nil
        player.stop()
        engine.stop()
        pending.removeAll()
        upcoming = nil
        cursor = nil
        current = nil
        pulse = nil
        UIApplication.shared.isIdleTimerDisabled = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
