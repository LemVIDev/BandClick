import SwiftUI

struct Tools: View {
    @EnvironmentObject var audio: Playback
    @State private var quiz = false
    @State private var root = 0
    @State private var scale = 0
    @State private var all = false
    static let notes = ["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"]
    let scales = [("Major",[0,2,4,5,7,9,11]),("Natural minor",[0,2,3,5,7,8,10]),("Minor pentatonic",[0,3,5,7,10]),("Blues",[0,3,5,6,7,10])]
    var body: some View {
        VStack(alignment:.leading,spacing:18) {
            Text("Tools").font(.largeTitle.bold())
            Button { quiz = true } label: { Label("Ear Training",systemImage:"ear") }.buttonStyle(Lime())
                .disabled(audio.current != nil)
            Text("Scale Library").font(.title2.bold())
            HStack {
                Picker("Root",selection:$root) {
                    ForEach(0..<12,id:\.self) { i in Text(Self.notes[i]).tag(i) }
                }
                Picker("Scale",selection:$scale) {
                    ForEach(scales.indices,id:\.self) { i in Text(scales[i].0).tag(i) }
                }
            }
            Text(scales[scale].1.map { Self.notes[(root+$0)%12] }.joined(separator:"   ")).font(.headline)
            Toggle("Show all notes",isOn:$all)
            ScrollView(.horizontal) {
                VStack(spacing:2) {
                    HStack(spacing:2) {
                        ForEach(0...12,id:\.self) { i in Text("\(i)").font(.caption).frame(width:42) }
                    }
                    ForEach([64,59,55,50,45,40],id:\.self) { base in
                        HStack(spacing:2) {
                            ForEach(0...12,id:\.self) { n in fret(base+n) }
                        }
                    }
                }.padding(8).background(LinearGradient(colors:[.brown.opacity(0.24),.brown.opacity(0.5)],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:15))
            }
            Text(audio.current == nil ? "Guitar · Swipe for 12 frets. Tap a note to hear it." : "Stop playback to practice notes.").font(.footnote).foregroundStyle(.secondary)
        }
        .sheet(isPresented:$quiz){ Quiz() }
        .onChange(of:audio.current?.startAt) { _,start in if start != nil { quiz = false } }
    }
    func fret(_ midi:Int) -> some View {
        let note = midi%12, hit = scales[scale].1.contains((midi-root+12)%12)
        return Button { audio.listen([midi]) } label: {
            ZStack {
                Rectangle().fill(Color.white.opacity(0.35)).frame(height:1)
                if hit || all {
                    Text(Self.notes[note]).font(.subheadline.bold()).foregroundStyle(note == root ? Color.ink : Color.white)
                        .frame(width:34,height:34).background(note == root ? Color.lime : Color.ink,in:Circle())
                        .overlay(Circle().stroke(hit ? Color.white : Color.clear)).opacity(hit ? 1 : 0.6)
                }
            }.frame(width:42,height:42)
        }.disabled(audio.current != nil || (!hit && !all))
    }
}

struct EarChoice: Hashable {
    let root: Int
    let quality: Int
    static let types = ["","m","sus2","sus4","dim","aug","maj7","7","m7","dim7","6","m6","add9","m7♭5"]
    static let intervals = [[0,4,7],[0,3,7],[0,2,7],[0,5,7],[0,3,6],[0,4,8],[0,4,7,11],[0,4,7,10],[0,3,7,10],[0,3,6,9],[0,4,7,9],[0,3,7,9],[0,4,7,14],[0,3,6,10]]
    var name: String { Tools.notes[root] + (quality < 0 ? "" : Self.types[quality]) }
    var tones: [Int] { quality < 0 ? [60+root] : Self.intervals[quality].map {48+root+$0} }
}
struct Quiz: View {
    @EnvironmentObject var audio: Playback
    @Environment(\.dismiss) var dismiss
    @State private var chords = true
    @State private var level = 0
    @State private var choices = [EarChoice]()
    @State private var target = 0
    @State private var pick: Int?
    @State private var answers = [Bool]()
    @State private var missed = [EarChoice]()
    @State private var roots = [Int]()
    let levels = ["Beginner","Intermediate","Advanced","Expert"]
    var score: Int { answers.filter { $0 }.count }
    var grade: String { ["F","F","F","F","F","F","D","C","B","A","A"][score] }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing:20) {
                    if choices.isEmpty {
                        Picker("Mode",selection:$chords) { Text("Note").tag(false); Text("Chord").tag(true) }.pickerStyle(.segmented)
                        if chords {
                            Picker("Difficulty",selection:$level) { ForEach(0..<4,id:\.self) { i in Text(levels[i]).tag(i) } }
                            Text(level == 0 ? "Major and minor chords" : "Listen for the root and chord quality.")
                        }
                        Button("Start 10 questions") { roots = Array(0..<12).shuffled(); next() }.buttonStyle(Lime())
                    } else {
                        ProgressView(value:Double(answers.count),total:10)
                        if answers.count == 10 {
                            Text("Final grade").font(.headline)
                            Text("\(grade) · \(score*10)%").font(.largeTitle.bold()).foregroundStyle(Color.lime)
                            Text("\(score) of 10 correct")
                            Button("New quiz") { choices = []; answers = []; missed = [] }.buttonStyle(Lime())
                            if !missed.isEmpty { Text("Replay missed answers").font(.headline) }
                            ForEach(missed,id:\.self) { c in Button("▶  "+c.name) { audio.listen(c.tones) } }
                        } else {
                            Text(chords ? "What chord is playing?" : "What note is playing?").font(.title2.bold())
                            Button("Listen again",systemImage:"waveform") { audio.listen(choices[target].tones) }
                            LazyVGrid(columns:[GridItem(.flexible()),GridItem(.flexible())]) {
                                ForEach(choices.indices,id:\.self) { i in choice(i) }
                            }
                            if let pick {
                                Text(pick == target ? "Correct!" : "Answer: "+choices[target].name)
                                Text("\(score)/\(answers.count) correct · \(100*score/answers.count)%")
                                Button("Next question",action:next).buttonStyle(Lime())
                            }
                        }
                    }
                }.padding()
            }.navigationTitle("Ear Training").toolbar { Button("Close") { dismiss() } }
        }
    }
    func choice(_ i:Int) -> some View {
        Button {
            guard pick == nil else { return }
            pick = i
            answers.append(i == target)
            if i != target { missed.append(choices[target]) }
        } label: {
            Text(choices[i].name).font(.title2.bold()).frame(maxWidth:.infinity,minHeight:76)
                .foregroundStyle(pick != nil && i == target ? Color.ink : .white)
                .background(pick != nil && i == target ? Color.lime : (pick == i ? Color.red.opacity(0.45) : Color.white.opacity(0.08)),in:RoundedRectangle(cornerRadius:16))
        }
    }
    func next() {
        let root = roots.removeLast()
        let notes = [root]+Array((0..<12).filter{$0 != root}.shuffled().prefix(3))
        let types = level == 0 ? [0,0,1,1].shuffled() : Array(0..<[2,6,10,14][level]).shuffled()
        choices = (0..<4).map { EarChoice(root:notes[$0],quality:chords ? types[$0] : -1) }.shuffled()
        target = choices.firstIndex { $0.root == root } ?? 0
        pick = nil
        audio.listen(choices[target].tones)
    }
}
