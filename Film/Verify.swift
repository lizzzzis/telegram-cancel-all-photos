import AVFoundation
import Foundation

let src = AVURLAsset(url: URL(fileURLWithPath: CommandLine.arguments[1]))
let video = src.tracks(withMediaType: .video)[0]
precondition(src.tracks(withMediaType: .audio).isEmpty)
precondition(video.naturalSize == CGSize(width: 1920, height: 1920))
precondition(abs(video.nominalFrameRate - 60) < 0.001 && abs(src.duration.seconds - 15) < 0.00001)
let reader = try AVAssetReader(asset: src)
let stream = AVAssetReaderTrackOutput(track: video, outputSettings: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
])
stream.alwaysCopiesSampleData = false
reader.add(stream)
precondition(reader.startReading())
var index = 0
var first = [UInt8]()
var seam = 0.0
while let sample = stream.copyNextSampleBuffer() {
    autoreleasepool {
        let t = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        precondition(abs(t - Double(index)/60.0) < 0.0001)
        let pixels = CMSampleBufferGetImageBuffer(sample)!
        if index == 0 || index == 899 {
            CVPixelBufferLockBaseAddress(pixels, .readOnly)
            defer { CVPixelBufferUnlockBaseAddress(pixels, .readOnly) }
            let bytes = CVPixelBufferGetBytesPerRow(pixels)
            let data = CVPixelBufferGetBaseAddress(pixels)!.assumingMemoryBound(to: UInt8.self)
            for y in 0..<1920 {
                let row = data + y * bytes
                if index == 0 {
                    first.append(contentsOf: UnsafeBufferPointer(start: row, count: 1920 * 4))
                } else {
                    for i in 0..<(1920 * 4) where i % 4 != 3 {
                        seam += Double(abs(Int(row[i]) - Int(first[y * 1920 * 4 + i])))
                    }
                }
            }
        }
        index += 1
    }
}
seam /= 1920 * 1920 * 3
print("Frames", index, "1920 × 1920, 60 fps, 15 s, silent. Mean absolute RGB difference at loop boundary", seam)
precondition(index == 900 && reader.status == .completed && seam < 2)

