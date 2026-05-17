import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let arguments = CommandLine.arguments
guard arguments.count >= 4 else {
    fputs("Usage: swift extract_frames.swift <video> <output-dir> <count>\n", stderr)
    exit(2)
}

let videoURL = URL(fileURLWithPath: arguments[1])
let outputURL = URL(fileURLWithPath: arguments[2], isDirectory: true)
let frameCount = max(1, Int(arguments[3]) ?? 12)

try FileManager.default.createDirectory(at: outputURL, withIntermediateDirectories: true)

let asset = AVURLAsset(url: videoURL)
let durationSeconds = CMTimeGetSeconds(asset.duration)
guard durationSeconds.isFinite, durationSeconds > 0 else {
    fputs("Could not read video duration\n", stderr)
    exit(1)
}

let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
generator.maximumSize = CGSize(width: 900, height: 900)

for index in 0..<frameCount {
    let fraction = frameCount == 1 ? 0.0 : Double(index) / Double(frameCount - 1)
    let seconds = durationSeconds * fraction
    let time = CMTime(seconds: seconds, preferredTimescale: 600)

    do {
        let image = try generator.copyCGImage(at: time, actualTime: nil)
        let filename = String(format: "frame_%02d_%.2fs.jpg", index, seconds)
        let destinationURL = outputURL.appendingPathComponent(filename)
        guard let destination = CGImageDestinationCreateWithURL(destinationURL as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
            throw NSError(domain: "extract_frames", code: 1)
        }

        CGImageDestinationAddImage(destination, image, [
            kCGImageDestinationLossyCompressionQuality: 0.88
        ] as CFDictionary)

        if !CGImageDestinationFinalize(destination) {
            throw NSError(domain: "extract_frames", code: 2)
        }

        print(destinationURL.path)
    } catch {
        fputs("Failed frame \(index) at \(seconds)s: \(error)\n", stderr)
    }
}
