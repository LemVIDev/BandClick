import SwiftUI
import AVKit

extension Color {
    static let lime = Color(red:0.78,green:1,blue:0.29)
    static let ink = Color(red:0.06,green:0.067,blue:0.058)
}
extension View {
    func panel() -> some View {
        padding(18).background(.white.opacity(0.055),in:RoundedRectangle(cornerRadius:21))
            .overlay(RoundedRectangle(cornerRadius:21).stroke(.white.opacity(0.085)))
    }
}
struct Lime: ButtonStyle {
    func makeBody(configuration:Configuration) -> some View {
        configuration.label.font(.headline).frame(maxWidth:.infinity).padding(.vertical,16)
            .foregroundStyle(Color.ink).background(Color.lime,in:RoundedRectangle(cornerRadius:16))
            .opacity(configuration.isPressed ? 0.65 : 1)
    }
}
struct Mark: View {
    var body: some View {
        HStack(spacing:3) {
            ForEach([8,24,40,20,28,9],id:\.self) { h in
                Capsule().fill(LinearGradient(colors:[Color.lime,.mint],startPoint:.top,endPoint:.bottom))
                    .frame(width:4,height:CGFloat(h))
            }
        }
        .accessibilityHidden(true)
    }
}
@main @MainActor struct BandClickApp: App {
    @StateObject private var audio: Playback
    @StateObject private var band: Band
    init() {
        let audio = Playback()
        _audio = StateObject(wrappedValue:audio)
        _band = StateObject(wrappedValue:Band(audio))
    }
    var body: some Scene {
        WindowGroup {
            Home().environmentObject(audio).environmentObject(band)
                .tint(.lime).preferredColorScheme(.dark)
        }
    }
}

struct Home: View {
    @EnvironmentObject var audio: Playback
    @EnvironmentObject var band: Band
    @AppStorage("tourDone") var done = false
    @AppStorage("selectedSong") var selected = 0
    @State private var tab = 0
    @State private var songs = Library.load()
    @State private var editor: Draft?
    @State private var settings = false
    @State private var replay = false
    var body: some View {
        VStack(spacing:0) {
            HStack {
                Mark().scaleEffect(0.78)
                Text("BandClick").font(.title2.bold()).tracking(-0.8)
                Spacer()
                Text(band.code.isEmpty ? "Solo" : band.code).font(.subheadline.bold()).foregroundStyle(.secondary)
                Button { settings = true } label: { Image(systemName:"gearshape").font(.title2).frame(width:44,height:44) }.accessibilityLabel("Settings")
            }.padding(.horizontal).padding(.vertical,6)
            Divider()
            TabView(selection:$tab) {
                page { PlayerScreen(songs:songs,selected:$selected) }
                    .tabItem { Label("Play",systemImage:"play.fill") }.tag(0)
                page {
                    Library(songs:$songs,selected:$selected,editor:$editor) { tab = 0 }
                }.tabItem { Label("Songs",systemImage:"music.note.list") }.tag(1)
                page { Tools() }.tabItem { Label("Tools",systemImage:"waveform.path.ecg") }.tag(2)
                page { BandScreen() }.tabItem { Label("Band",systemImage:"person.2") }.tag(3)
            }
        }
        .background(Color.ink)
        .onAppear { if !songs.indices.contains(selected) { selected = 0 } }
        .onChange(of:songs) { _,value in Library.save(value) }
        .onChange(of:audio.current?.startAt) { _,start in if start != nil { tab = 0 } }
        .onReceive(NotificationCenter.default.publisher(for:AVAudioSession.interruptionNotification)) { n in
            if n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue { band.stop() }
        }
        .onReceive(NotificationCenter.default.publisher(for:AVAudioSession.routeChangeNotification)) { n in
            if n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { band.stop() }
        }
        .sheet(item:$editor) { draft in
            Editor(song:draft.song) { song in
                if let i = draft.index { songs[i] = song; selected = i }
                else { songs.append(song); selected = songs.count-1 }
                tab = 0
            }
        }
        .sheet(isPresented:$settings) {
            NavigationStack {
                Form {
                    Section("Playback") { Stepper("Count-in: \(count) bars",value:$count,in:0...2) }
                    Section("Help & about") {
                        Button("Replay tutorial") { settings = false; replay = true }.disabled(audio.current != nil)
                        Text("BandClick for iOS · 1.0")
                    }
                }.navigationTitle("Settings")
                    .toolbar { Button("Done") { settings = false } }
            }
        }
        .fullScreenCover(isPresented: Binding(get:{ !done || (replay && !settings) },set:{ if !$0 { done = true; replay = false } })) {
            Tour { done = true; replay = false }
        }
        .alert("BandClick",isPresented:Binding(get:{audio.error != nil},set:{_ in audio.error = nil})) {
            Button("OK") { audio.error = nil }
        } message: { Text(audio.error ?? "") }
    }
    @AppStorage("count") var count = 2
    func page<V:View>(@ViewBuilder content:()->V) -> some View {
        ScrollView {
            content().frame(maxWidth:600).padding(20).frame(maxWidth:.infinity)
        }.background(Color.ink)
    }
}

struct PlayerScreen: View {
    @EnvironmentObject var audio: Playback
    @EnvironmentObject var band: Band
    let songs: [Song]
    @Binding var selected: Int
    @AppStorage("count") var count = 2
    @AppStorage("tempo") var tempo = 100
    @State private var beats = 4
    @State private var sub = 1
    @State private var metro = false
    @State private var part = 0
    @State private var loop = false
    @State private var taps = [Double]()
    var track: Song {
        if let active = audio.current { return active.song }
        if !metro { return songs.indices.contains(selected) ? songs[selected] : .demo }
        var s = Song.metro
        s.bpm = Double(tempo); s.beats = beats; s.sub = sub
        return s
    }
    var active: Int { min(audio.pulse?.part ?? (metro || band.member ? 0 : part),track.sections.count-1) }
    var body: some View {
        VStack(spacing:18) {
            if audio.current == nil && !band.member {
                Picker("Mode",selection:$metro) {
                    Text("Songs").tag(false); Text("Metronome").tag(true)
                }.pickerStyle(.segmented)
            }
            VStack(spacing:19) {
                if !metro && !band.member && audio.current == nil {
                    Picker("Song",selection:$selected) {
                        ForEach(songs.indices,id:\.self) { i in Text(songs[i].name).tag(i) }
                    }.onChange(of:selected) { _,_ in part = 0 }
                } else { Text(track.name).font(.headline) }
                Text("\(Int(track.bpm)) BPM   ·   \(track.beats)/\(track.den)").font(.subheadline.monospacedDigit()).foregroundStyle(.secondary)
                Text(audio.pulse?.counting == true ? "COUNT-IN" : audio.current == nil ? "READY" : "NOW PLAYING")
                    .font(.caption.bold()).tracking(2).foregroundStyle(Color.lime)
                Text(track.sections[active].name.uppercased())
                    .font(.system(size:50,weight:.black,design:.rounded)).minimumScaleFactor(0.4).lineLimit(1)
                if let pulse = audio.pulse, !pulse.counting, track.plain != true {
                    Text("Bar \(pulse.bar) of \(track.sections[active].bars)").monospacedDigit()
                }
                LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:6),count:min(8,audio.pulse?.beats ?? track.beats))) {
                    ForEach(0..<(audio.pulse?.beats ?? track.beats),id:\.self) { i in
                        let on = audio.pulse?.beat == i
                        Text("\(i+1)").font(.title3.bold()).foregroundStyle(on ? Color.ink : .white)
                            .frame(maxWidth:.infinity,minHeight:48).background(on ? Color.lime : .white.opacity(0.06),in:RoundedRectangle(cornerRadius:12))
                    }
                }
                if band.member && audio.current == nil { Text("Waiting for host…") }
                else {
                    Button(action:toggle) {
                        Label(audio.current == nil ? "Start" : "Stop",systemImage:audio.current == nil ? "play.fill" : "stop.fill")
                    }.buttonStyle(Lime()).disabled(band.busy || (band.host && band.offset == nil))
                }
            }.panel()
            if audio.current == nil && !band.member {
                if metro {
                    VStack(spacing:14) {
                        Stepper("\(tempo) BPM",value:$tempo,in:20...400)
                        Slider(value:Binding(get:{Double(tempo)},set:{tempo = Int($0)}),in:20...400,step:1)
                        Button("Tap tempo") { tap() }.buttonStyle(.bordered)
                        Stepper("\(beats) beats per bar",value:$beats,in:1...16)
                        Stepper("Subdivision ×\(sub)",value:$sub,in:1...4)
                    }.panel()
                } else {
                    VStack {
                        Picker("Start from",selection:Binding(get:{active},set:{part = $0})) {
                            ForEach(track.sections.indices,id:\.self) { i in Text(track.sections[i].name).tag(i) }
                        }.pickerStyle(.menu)
                        Toggle("Loop part",isOn:$loop)
                    }.panel()
                }
                Picker("Count-in",selection:$count) {
                    Text("No count").tag(0); Text("1 bar").tag(1); Text("2 bars").tag(2)
                }.pickerStyle(.segmented)
            }
        }
    }
    func toggle() {
        if audio.current != nil { band.stop(); return }
        let offset = band.offset ?? 0
        let command = Command(song:track,startAt:nowMS()+offset+(band.host ? 1800 : 250),fromBar:track.start(active),countIn:count,loop:metro || loop)
        audio.start(command,offset:offset)
        if audio.current != nil { band.broadcast(command) }
    }
    func tap() {
        let now = ProcessInfo.processInfo.systemUptime
        if now - (taps.last ?? 0) > 3 { taps = [] }
        taps = Array((taps+[now]).suffix(6))
        if taps.count > 1 { tempo = min(400,max(20,Int((60*Double(taps.count-1)/(now-taps[0])).rounded()))) }
    }
}

struct Tour: View {
    let finish: ()->Void
    @State private var index = -1
    @State private var player = AVPlayer()
    let names = ["Host","Click-Track","Import"]
    let labels = ["Host a session","Make a click track","Import a screenshot"]
    var body: some View {
        VStack(spacing:22) {
            if index < 0 {
                Spacer()
                Mark().scaleEffect(1.8).padding(24)
                Text("Welcome to").foregroundStyle(.secondary)
                Text("BandClick").font(.largeTitle.bold())
                Text("One band. One click.").foregroundStyle(Color.lime)
                Spacer()
                Text("The videos show the Android layout. On iOS, start a new song or import a screenshot in Songs.").font(.footnote).foregroundStyle(.secondary)
            } else {
                Text(labels[index]).font(.headline)
                VideoPlayer(player:player)
            }
            Button(index < 0 ? "Show me how" : index == 2 ? "Done" : "Next") {
                if index == 2 { finish(); return }
                index += 1
                if let url = Bundle.main.url(forResource:names[index],withExtension:"mp4") {
                    player.replaceCurrentItem(with:AVPlayerItem(url:url))
                    player.play()
                }
            }.buttonStyle(Lime())
            Button("Skip for now",action:finish)
            Text("Watch later in Settings → Replay tutorial").font(.caption).foregroundStyle(.secondary)
        }.multilineTextAlignment(.center).padding(24).background(Color.ink).onDisappear { player.pause() }
    }
}
