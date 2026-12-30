import UniformTypeIdentifiers
import SwiftUI
import PhotosUI
import Vision
import ImageIO

struct Draft: Identifiable {
    let id = UUID()
    var index: Int?
    var song: Song
}

struct Library: View {
    @Binding var songs: [Song]
    @Binding var selected: Int
    @Binding var editor: Draft?
    let play: ()->Void
    @State private var image: PhotosPickerItem?
    @State private var scanning = false
    @State private var error: String?
    @State private var remove: Int?
    static func load() -> [Song] {
        if let data = UserDefaults.standard.data(forKey:"songs"),
           let list = try? JSONDecoder().decode([Song].self,from:data),
           !list.isEmpty, list.allSatisfy(\.valid) { return list }
        return [.demo]
    }
    static func save(_ songs:[Song]) {
        if let data = try? JSONEncoder().encode(songs) {
            UserDefaults.standard.set(data,forKey:"songs")
        }
    }
    var body: some View {
        VStack(alignment:.leading,spacing:16) {
            Text("My songs").font(.largeTitle.bold())
            Button { editor = Draft(song:Song(name:"",bpm:120,sections:[Part(name:"Intro",bars:4)])) } label: {
                Label("New song",systemImage:"plus")
            }.buttonStyle(Lime())
            PhotosPicker(selection:$image,matching:.images) {
                Label(scanning ? "Reading on device…" : "Import screenshot",systemImage:"text.viewfinder")
                    .frame(maxWidth:.infinity,minHeight:40)
            }.buttonStyle(.bordered).disabled(scanning)
            Text("Include BPM and one part per row, like “Verse 8 bars”. Review the timing before saving.").font(.footnote).foregroundStyle(.secondary)
            ImportSongs(songs:$songs)
            if let error { Text(error).foregroundStyle(.orange) }
            ForEach(songs.indices,id:\.self) { i in
                let song = songs[i]
                HStack {
                    Button {
                        selected = i
                        play()
                    } label: {
                        VStack(alignment:.leading,spacing:6) {
                            Text(song.name).font(.headline).foregroundStyle(.white)
                            Text("\(Int(song.bpm)) BPM · \(song.beats)/\(song.den) · \(song.start(song.sections.count)-1) bars")
                                .foregroundStyle(.secondary).font(.footnote)
                        }.frame(maxWidth:.infinity,alignment:.leading)
                    }
                    Menu {
                        Button("Edit") { editor = Draft(index:i,song:song) }
                        Button("Duplicate") { var copy = song; copy.name += " copy"; editor = Draft(song:copy) }
                        if songs.count > 1 { Button("Delete",role:.destructive) { remove = i } }
                    } label: { Image(systemName:"ellipsis").frame(width:44,height:44) }
                }.panel()
            }
        }
        .confirmationDialog("Delete song?",isPresented:Binding(get:{remove != nil},set:{ if !$0 { remove = nil } }),presenting:remove) { i in
            Button("Delete song",role:.destructive) { songs.remove(at:i); selected = 0 }
        }
        .onChange(of:image) { _,item in
            guard let item else { return }
            scanning = true
            error = nil
            Task {
                defer { scanning = false; image = nil }
                do {
                    guard let data = try await item.loadTransferable(type:Data.self),
                          let song = try await Self.recognize(data) else {
                        error = "No bar counts found. Try a clear crop with section names and bars."
                        return
                    }
                    editor = Draft(song:song)
                } catch { self.error = "Couldn’t read this image. Try a smaller screenshot." }
            }
        }
    }
    nonisolated static func recognize(_ data:Data) async throws -> Song? {
        let options = [kCGImageSourceCreateThumbnailFromImageAlways:true,
                       kCGImageSourceThumbnailMaxPixelSize:4096,
                       kCGImageSourceCreateThumbnailWithTransform:true] as CFDictionary
        guard let src = CGImageSourceCreateWithData(data as CFData,nil),
              let img = CGImageSourceCreateThumbnailAtIndex(src,0,options) else { return nil }
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate
        req.recognitionLanguages = ["en-US"]
        try VNImageRequestHandler(cgImage:img,options:[:]).perform([req])
        var rows = [[VNRecognizedTextObservation]]()
        for item in (req.results ?? []).sorted(by:{ $0.boundingBox.midY > $1.boundingBox.midY }) {
            if let last = rows.last?.first, abs(last.boundingBox.midY-item.boundingBox.midY) < max(last.boundingBox.height,item.boundingBox.height)*0.55 {
                rows[rows.count-1].append(item)
            } else { rows.append([item]) }
        }
        let lines = rows.map { row in
            row.sorted { $0.boundingBox.minX < $1.boundingBox.minX }.compactMap { $0.topCandidates(1).first?.string }.joined(separator:" ")
        }
        return Scan.parse(lines.joined(separator:"\n"))
    }
}

struct Editor: View {
    @Environment(\.dismiss) var dismiss
    @State var song: Song
    let save: (Song)->Void
    var body: some View {
        NavigationStack {
            Form {
                Section("Song") {
                    TextField("Song name",text:$song.name)
                    Stepper("\(Int(song.bpm)) BPM",value:$song.bpm,in:20...400)
                    Slider(value:$song.bpm,in:20...400,step:1)
                    Stepper("Beats per bar: \(song.beats)",value:$song.beats,in:1...32)
                    Picker("Beat unit",selection:$song.den) {
                        ForEach([1,2,4,8,16],id:\.self) { n in Text("1/\(n)").tag(n) }
                    }
                }
                Section {
                    ForEach(song.sections.indices,id:\.self) { i in
                        HStack {
                            TextField("Part",text:$song.sections[i].name)
                            Stepper("\(song.sections[i].bars)",value:$song.sections[i].bars,in:1...999).fixedSize()
                        }
                    }
                    .onDelete { song.sections.remove(atOffsets:$0) }
                    .onMove { song.sections.move(fromOffsets:$0,toOffset:$1) }
                    Button("Add part",systemImage:"plus") { song.sections.append(Part(name:"Verse",bars:8)) }
                } header: { Text("Parts · \(song.start(song.sections.count)-1) bars") }
                  footer: { Text("Use Edit to drag parts into order. Check each bar count and the tempo before saving.") }
            }
            .navigationTitle("Song editor").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItemGroup(placement:.primaryAction) {
                    EditButton()
                    Button("Save") { save(song); dismiss() }.disabled(!song.valid)
                }
            }
        }
    }
}

struct ImportSongs: View {
    @Binding var songs: [Song]
    @State private var picking = false
    @State private var additions = [Song]()
    @State private var message = ""
    var body: some View {
        VStack(alignment:.leading) {
            Button("Import songs from backup",systemImage:"square.and.arrow.down") { picking = true }
            if !message.isEmpty { Text(message).font(.footnote).foregroundStyle(.secondary) }
        }
        .fileImporter(isPresented:$picking,allowedContentTypes:[.json]) { result in
            do {
                let url = try result.get()
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                let file = try FileHandle(forReadingFrom:url)
                defer { try? file.close() }
                let data = try file.read(upToCount:2_000_001) ?? Data()
                guard data.count <= 2_000_000,
                      let items = try JSONDecoder().decode(SongBackup.self,from:data).additions(to:songs) else {
                    message = "Choose a BandClick backup under 2 MB with valid song timings."
                    return
                }
                additions = items
                message = items.isEmpty ? "These songs are already in your library." : ""
            } catch { message = "Couldn’t read this backup. Use a BandClick JSON export." }
        }
        .alert("Add \(additions.count) songs?",isPresented:Binding(get:{!additions.isEmpty},set:{_ in})) {
            Button("Cancel",role:.cancel) { additions = [] }
            Button("Add songs") {
                message = "Added \(additions.count) songs."
                songs.append(contentsOf:additions)
                additions = []
            }
        } message: {
            Text("Adds song parts and timing only. Existing songs stay in your library. Setlists, cues and progressions are skipped.")
        }
    }
}
