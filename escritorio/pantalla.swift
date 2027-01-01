// Elige en un Mac de pruebas la pantalla más grande hasta 1920 puntos de ancho, con doble resolución si la hay.
import CoreGraphics
let d = CGMainDisplayID(), o = [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary
let m = (CGDisplayCopyAllDisplayModes(d, o) as! [CGDisplayMode]).filter { $0.width <= 1920 && $0.width >= 1280 }
for x in m { print(x.width, x.height, x.pixelWidth) }
if let x = m.max(by: { ($0.pixelWidth / $0.width, $0.width, $0.height) < ($1.pixelWidth / $1.width, $1.width, $1.height) }) {
  var c: CGDisplayConfigRef?; CGBeginDisplayConfiguration(&c); CGConfigureDisplayWithDisplayMode(c, d, x, nil)
  print("elegida", x.width, x.height, x.pixelWidth, CGCompleteDisplayConfiguration(c, .permanently).rawValue) // sin esto, vuelve a la anterior al terminar
}
