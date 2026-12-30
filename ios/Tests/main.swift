import Foundation
var clockTest = SequenceClock(Command(song: .demo, startAt: 0, countIn: 2))!
var ticks = [Pulse]()
while let p = clockTest.next() { ticks.append(p) }
precondition(ticks.count == 104 && ticks[8].time == 5 && ticks[24].part == 1)
var loopTest = SequenceClock(Command(song: .demo, startAt: 0, fromBar: 5, loop: true))!
for _ in 0..<100 { precondition(loopTest.next()?.part == 1) }
let sample = Scan.parse("96 BPM 6/8\nIntro 4 bars\nVerse 2 8 bars\nChorus 12 bars")!
precondition(sample.bpm == 96 && sample.den == 8 && sample.sections.map(\.bars) == [4,8,12])
precondition(Scan.parse("No sections") == nil)
var compound = SequenceClock(Command(song: sample,startAt: 0))!
_ = compound.next()
precondition(compound.next()?.time == 0.3125)
print("Timing, count-in, part loops and screenshot parsing passed")
