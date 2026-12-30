import Foundation
import CoreMIDI

final class Pedals {
    private var client = MIDIClientRef()
    private var port = MIDIPortRef()
    private var sources = Set<MIDIEndpointRef>()
    var report: (String)->Void = { _ in }
    func enable() {
        if client == 0 {
            guard MIDIClientCreateWithBlock("BandClick" as CFString,&client,{ [weak self] _ in
                DispatchQueue.main.async { self?.connect() }
            }) == noErr else { report("info:MIDI unavailable"); return }
        }
        if port == 0 {
            let result = MIDIInputPortCreateWithBlock(client,"Pedals" as CFString,&port) { [weak self] packets,_ in
                guard let offset = MemoryLayout<MIDIPacketList>.offset(of: \.packet) else { return }
                var packet = UnsafeRawPointer(packets).advanced(by:offset).assumingMemoryBound(to:MIDIPacket.self)
                for _ in 0..<packets.pointee.numPackets {
                    let length = Int(packet.pointee.length)
                    if let index = MemoryLayout<MIDIPacket>.offset(of: \.data) {
                        let bytes = UnsafeRawPointer(packet).advanced(by:index).assumingMemoryBound(to:UInt8.self)
                        var i = 0
                        while i+2 < length {
                            if bytes[i] & 0xf0 == 0x90 {
                                let n = bytes[i+1]
                                if (60...64).contains(n), bytes[i+2] > 0, bytes[i+2] < 128 {
                                    DispatchQueue.main.async { self?.report("midi:\(n)") }
                                }
                                i += 3
                            } else { i += 1 }
                        }
                    }
                    packet = UnsafePointer(MIDIPacketNext(packet))
                }
            }
            guard result == noErr else { report("info:MIDI unavailable"); return }
        }
        connect()
    }
    private func connect() {
        guard port != 0 else { return }
        let available = Set((0..<MIDIGetNumberOfSources()).map { MIDIGetSource($0) }.filter { $0 != 0 })
        for s in sources.subtracting(available) { MIDIPortDisconnectSource(port,s); sources.remove(s) }
        for s in available.subtracting(sources) {
            if MIDIPortConnectSource(port,s,nil) == noErr { sources.insert(s) }
        }
        report(sources.isEmpty ? "info:Connect a MIDI input and retry." : "info:Listening for notes 60–64")
    }
    deinit {
        if port != 0 { MIDIPortDispose(port) }
        if client != 0 { MIDIClientDispose(client) }
    }
}
