import Foundation

struct Part: Codable, Equatable {
    var name: String
    var bars: Int
    var bpm: Double?
    var beats: Int?
    var den: Int?
    var sub: Int?
    var accent: String?
    var mute: Bool?
}

struct Song: Codable, Equatable {
    var name: String
    var bpm: Double
    var beats = 4
    var den = 4
    var sections: [Part]
    var plain: Bool?
    var sub: Int?
    var accent: String?

    static let demo = Song(name: "Signal Bloom", bpm: 96, sections: [
        Part(name: "Intro", bars: 4), Part(name: "Verse", bars: 8),
        Part(name: "Chorus", bars: 8), Part(name: "Outro", bars: 4)])
    static let metro = Song(name: "Metronome", bpm: 100, sections: [Part(name: "Pulse", bars: 1)], plain: true)
    var valid: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        (1...256).contains(sections.count) && sections.allSatisfy {
            !$0.name.isEmpty && (1...999).contains($0.bars) &&
            (20...400).contains($0.bpm ?? bpm) && (1...32).contains($0.beats ?? beats) &&
            [1,2,4,8,16].contains($0.den ?? den) && (1...4).contains($0.sub ?? sub ?? 1)
        }
    }
    func start(_ i: Int) -> Int { sections.prefix(i).reduce(1) { $0 + $1.bars } }
}

struct Command: Codable {
    var cmd = "play"
    var song: Song
    var startAt: Double
    var fromBar = 1
    var countIn = 0
    var loop = false
}

struct Pulse {
    let time: Double
    let part, bar, beat, beats, level: Int
    let subdivision, counting: Bool
}

// Same quarter-note BPM, count-in and part loop semantics as the online host.
struct SequenceClock {
    let command: Command
    var part = 0, bar = 1, beat = 0, sub = 0, remaining = 0
    var time = 0.0
    init?(_ command: Command) {
        let song = command.song
        guard song.valid, (0...2).contains(command.countIn),
              (1..<song.start(song.sections.count)).contains(command.fromBar) else { return nil }
        self.command = command
        remaining = command.countIn
        bar = command.fromBar
        while bar > song.sections[part].bars {
            bar -= song.sections[part].bars
            part += 1
        }
    }
    mutating func next() -> Pulse? {
        let song = command.song
        guard part < song.sections.count else { return nil }
        let p = song.sections[part]
        let n = p.beats ?? song.beats, divisions = p.sub ?? song.sub ?? 1
        let step = 240 / (p.bpm ?? song.bpm) / Double(p.den ?? song.den) / Double(divisions)
        let pattern = p.accent ?? song.accent ?? ""
        var level = beat == 0 ? 2 : 1
        if remaining == 0 && pattern.count == n { level = Array(pattern)[beat].wholeNumberValue ?? level }
        let event = Pulse(time: time, part: part, bar: bar, beat: beat, beats: n,
                          level: p.mute == true && remaining == 0 ? 0 : (sub == 0 ? level : 1),
                          subdivision: sub != 0, counting: remaining > 0)
        time += step
        sub += 1
        if sub == divisions {
            sub = 0
            beat += 1
            if beat == n {
                beat = 0
                if remaining > 0 { remaining -= 1 }
                else if bar < p.bars { bar += 1 }
                else {
                    bar = 1
                    if !command.loop { part += 1 }
                }
            }
        }
        return event
    }
}

enum Scan {
    static func parse(_ text: String) -> Song? {
        var song = Song(name: "Imported song", bpm: 120, sections: [])
        if let bpm = text.firstMatch(of: /(?i)\b(\d{2,3})\s*bpm\b/), let value = Double(bpm.1),
           (20...400).contains(value) { song.bpm = value }
        if let meter = text.firstMatch(of: /\b(\d{1,2})\s*\/\s*(2|4|8|16)\b/),
           let beats = Int(meter.1), let den = Int(meter.2), (1...32).contains(beats) {
            song.beats = beats
            song.den = den
        }
        for line in text.split(whereSeparator: \.isNewline) {
            if let m = line.firstMatch(of: /(?i)^\s*(.{1,48}?)\s*[:|–-]?\s+(\d{1,3})\s*bars?\b/),
               let bars = Int(m.2), bars > 0 {
                song.sections.append(Part(name: String(m.1), bars: bars))
            }
        }
        return song.valid ? song : nil
    }
}

struct SongBackup: Decodable {
    let format: String
    let songs: [Song]
    func additions(to existing:[Song]) -> [Song]? {
        guard format == "BC5", !songs.isEmpty, songs.count <= 1000,
              songs.allSatisfy({ $0.valid && $0.plain != true }) else { return nil }
        var added = [Song]()
        for song in songs where !existing.contains(song) && !added.contains(song) { added.append(song) }
        return added
    }
}
