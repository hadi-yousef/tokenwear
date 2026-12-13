// App-Symbol, im Code gezeichnet: ein offener Schrank aus gebürstetem Stahl auf nachtblauem Grund, innen hängen vier Skins in den Farben der
// Stile (Neo-Brutalism gelb mit schwarzer Kante, Memphis pink mit Konfetti, Flat türkis, Glas durchsichtig). Ein Bild app/icon.png geht vor.
//   swift app/icon.swift <ziel.png>   → 1024×1024 (app/bauen.sh und app/dev.mjs machen daraus AppIcon.icns und public/favicon.png)
import AppKit

let S: CGFloat = 1024
let raum = CGColorSpaceCreateDeviceRGB()
let ctx = CGContext(data: nil, width: Int(S), height: Int(S), bitsPerComponent: 8, bytesPerRow: 0, space: raum,
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
func hex(_ h: UInt32, _ a: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: raum, components: [CGFloat((h >> 16) & 0xff) / 255, CGFloat((h >> 8) & 0xff) / 255, CGFloat(h & 0xff) / 255, a])!
}
func verlauf(_ f: [CGColor], _ l: [CGFloat]? = nil) -> CGGradient { CGGradient(colorsSpace: raum, colors: f as CFArray, locations: l)! }
// Punkte von oben links gezählt wie in einer SVG; CoreGraphics zählt von unten
func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: S - y) }
func rr(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) -> CGPath {
    CGPath(roundedRect: CGRect(x: x, y: S - y - h, width: w, height: h), cornerWidth: r, cornerHeight: r, transform: nil)
}
func flaeche(_ punkte: [CGPoint]) -> CGPath { let m = CGMutablePath(); m.addLines(between: punkte); m.closeSubpath(); return m }
func fuellen(_ pfad: CGPath, _ malen: () -> Void) { ctx.saveGState(); ctx.addPath(pfad); ctx.clip(); malen(); ctx.restoreGState() }
func linear(_ pfad: CGPath, _ f: [CGColor], _ a: CGPoint, _ b: CGPoint) {
    fuellen(pfad) { ctx.drawLinearGradient(verlauf(f), start: a, end: b, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]) }
}
func mitSchatten(_ blur: CGFloat, _ dy: CGFloat, _ a: CGFloat, _ malen: () -> Void) {
    ctx.saveGState(); ctx.setShadow(offset: CGSize(width: 0, height: -dy), blur: blur, color: hex(0x000000, a)); malen(); ctx.restoreGState()
}

// Grund: abgerundetes Quadrat (824 px Inhalt, 100 px Rand) mit Schatten, nachtblau mit Licht von oben links
let feld = CGRect(x: 100, y: 100, width: 824, height: 824)
let grund = CGPath(roundedRect: feld, cornerWidth: 186, cornerHeight: 186, transform: nil)
mitSchatten(28, 10, 0.45) { ctx.addPath(grund); ctx.setFillColor(hex(0x111622)); ctx.fillPath() }
ctx.saveGState(); ctx.addPath(grund); ctx.clip()
ctx.drawRadialGradient(verlauf([hex(0x2b3a55), hex(0x111622)]), startCenter: p(430, 300), startRadius: 0, endCenter: p(430, 300), endRadius: 720, options: [.drawsAfterEndLocation])

// Schrank: Korpus aus Stahl mit Schatten am Boden
let korpus = rr(372, 186, 344, 660, 30)
mitSchatten(36, 18, 0.55) { ctx.addPath(korpus); ctx.setFillColor(hex(0x9aa8bd)); ctx.fillPath() }
linear(korpus, [hex(0xeef3fa), hex(0xb9c5d6), hex(0x8e9cb2)], p(372, 186), p(716, 846))
// Innenraum: dunkel, oben etwas Licht
let innen = rr(402, 216, 284, 600, 14)
linear(innen, [hex(0x2a3346), hex(0x0e121b)], p(544, 216), p(544, 816))
// Stange und vier Skins auf Bügeln
ctx.setLineCap(.round)
ctx.move(to: p(420, 276)); ctx.addLine(to: p(668, 276)); ctx.setStrokeColor(hex(0xcdd6e4)); ctx.setLineWidth(10); ctx.strokePath()
func jacke(_ x: CGFloat, _ b: CGFloat) -> CGPath {
    // Jacke mit Schultern: oben schmal am Bügel, Schultern rund, unten gerade
    let m = CGMutablePath()
    m.move(to: p(x + b / 2 - 10, 300)); m.addLine(to: p(x + b / 2 + 10, 300))
    m.addQuadCurve(to: p(x + b, 344), control: p(x + b - 4, 304))
    m.addLine(to: p(x + b, 720)); m.addQuadCurve(to: p(x + b - 10, 730), control: p(x + b, 730))
    m.addLine(to: p(x + 10, 730)); m.addQuadCurve(to: p(x, 720), control: p(x, 730))
    m.addLine(to: p(x, 344)); m.addQuadCurve(to: p(x + b / 2 - 10, 300), control: p(x + 4, 304)); m.closeSubpath()
    return m
}
let breite: CGFloat = 54
let xs: [CGFloat] = [416, 476, 536, 596]
for x in xs {   // Haken am Bügel
    ctx.move(to: p(x + breite / 2, 300)); ctx.addLine(to: p(x + breite / 2, 282)); ctx.setStrokeColor(hex(0xcdd6e4)); ctx.setLineWidth(5); ctx.strokePath()
}
// Neo-Brutalism: gelb mit schwarzer Kante und hartem Versatz
let j1 = jacke(xs[0], breite)
ctx.saveGState(); ctx.translateBy(x: 8, y: -8); ctx.addPath(j1); ctx.setFillColor(hex(0x000000)); ctx.fillPath(); ctx.restoreGState()
ctx.addPath(j1); ctx.setFillColor(hex(0xffe500)); ctx.fillPath()
ctx.addPath(j1); ctx.setStrokeColor(hex(0x000000)); ctx.setLineWidth(6); ctx.strokePath()
// Memphis: pink mit Konfetti (Punkte statt Zickzack: das Zickzack las sich im Großen wie ein „W“)
let j2 = jacke(xs[1], breite)
linear(j2, [hex(0xff7ab8), hex(0xf0478f)], p(xs[1], 300), p(xs[1] + breite, 730))
fuellen(j2) {
    for (dx, dy, f) in [(CGFloat(14), CGFloat(420), UInt32(0x1b1b1b)), (38, 470, 0xffe500), (18, 540, 0x23c4b0), (40, 610, 0x1b1b1b)] {
        ctx.addEllipse(in: CGRect(x: xs[1] + dx - 6, y: S - dy - 6, width: 12, height: 12)); ctx.setFillColor(hex(f)); ctx.fillPath()
    }
}
// Flat: türkis, flach mit Schatten-Kante
let j3 = jacke(xs[2], breite)
ctx.addPath(j3); ctx.setFillColor(hex(0x1abc9c)); ctx.fillPath()
fuellen(j3) { ctx.setFillColor(hex(0x16a085)); ctx.fill(CGRect(x: xs[2] + breite / 2, y: S - 730, width: breite, height: 430)) }
// Glas: durchsichtig mit Lichtkante
let j4 = jacke(xs[3], breite)
linear(j4, [hex(0xffffff, 0.55), hex(0x9fd3ff, 0.28)], p(xs[3], 300), p(xs[3] + breite, 730))
ctx.addPath(j4); ctx.setStrokeColor(hex(0xffffff, 0.85)); ctx.setLineWidth(3); ctx.strokePath()

// Tür: nach links offen, Innenseite zum Betrachter, mit drei Lüftungsschlitzen
let tuer = flaeche([p(372, 190), p(246, 240), p(246, 794), p(372, 842)])
mitSchatten(24, 10, 0.45) { ctx.addPath(tuer); ctx.setFillColor(hex(0x8e9cb2)); ctx.fillPath() }
linear(tuer, [hex(0x7d8aa1), hex(0xc9d4e4)], p(246, 500), p(372, 500))
ctx.addPath(tuer); ctx.setStrokeColor(hex(0xf2f6fc, 0.9)); ctx.setLineWidth(4); ctx.setLineJoin(.round); ctx.strokePath()
for i in 0..<3 {
    let y = 300 + CGFloat(i) * 38
    ctx.move(to: p(350, y)); ctx.addLine(to: p(278, y + 26))
    ctx.setStrokeColor(hex(0x3c4658)); ctx.setLineWidth(13); ctx.setLineCap(.round); ctx.strokePath()
}
// Lichtkante oben am Korpus
ctx.addPath(rr(372, 186, 344, 660, 30)); ctx.setStrokeColor(hex(0xffffff, 0.55)); ctx.setLineWidth(3); ctx.strokePath()
ctx.restoreGState()

let bild = NSBitmapImageRep(cgImage: ctx.makeImage()!)
try! bild.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
