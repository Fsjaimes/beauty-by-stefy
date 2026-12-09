import Foundation
import PDFKit
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

// MARK: - Plan de entrada (generado por normalizar.py)

struct RectPDF: Codable {
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct XObjPlan: Codable {
    let indice: Int
    let nombre: String
    let rect: RectPDF
    let ctm: [Double]
}

struct FotoPlanItem: Codable {
    let codigo: String
    let pagina: Int
    let fotoRect: RectPDF?
    let xobjects: [XObjPlan]
    let recorteMitad: String?
}

struct FotoLimpiadaInfo: Codable {
    let codigo: String
    let pagina: Int
    let xobjectsRemovidos: Int
}

struct FotoPendienteInfo: Codable {
    let codigo: String
    let pagina: Int
    let score: Double
}

struct ReporteFotos: Codable {
    let totalFotos: Int
    let detectadasConTachado: Int
    let limpiadasSinX: Int
    let xobjectsRemovidosTotal: Int
    let pendientesConTachado: Int
    let limpiadas: [FotoLimpiadaInfo]
    let conTachadoPendiente: [FotoPendienteInfo]
}

// MARK: - Decodificación de ColorSpace y XObject Image + SMask

func decodeColorSpace(_ obj: CGPDFObjectRef) -> CGColorSpace {
    var namePtr: UnsafePointer<Int8>?
    if CGPDFObjectGetValue(obj, .name, &namePtr), let p = namePtr {
        switch String(cString: p) {
        case "DeviceRGB": return CGColorSpaceCreateDeviceRGB()
        case "DeviceGray": return CGColorSpaceCreateDeviceGray()
        case "DeviceCMYK": return CGColorSpaceCreateDeviceCMYK()
        default: return CGColorSpaceCreateDeviceRGB()
        }
    }
    var arr: CGPDFArrayRef?
    if CGPDFObjectGetValue(obj, .array, &arr), let arr = arr, CGPDFArrayGetCount(arr) >= 1 {
        var firstPtr: UnsafePointer<Int8>?
        if CGPDFArrayGetName(arr, 0, &firstPtr), let fp = firstPtr {
            let csType = String(cString: fp)
            if csType == "ICCBased", CGPDFArrayGetCount(arr) >= 2 {
                var iccStream: CGPDFStreamRef?
                if CGPDFArrayGetStream(arr, 1, &iccStream), let iccStream = iccStream {
                    var fmt: CGPDFDataFormat = .raw
                    if let iccData = CGPDFStreamCopyData(iccStream, &fmt) as Data?,
                       let iccCS = CGColorSpace(iccData: iccData as CFData) {
                        return iccCS
                    }
                    if let iccDict = CGPDFStreamGetDictionary(iccStream) {
                        var n: CGPDFInteger = 3
                        CGPDFDictionaryGetInteger(iccDict, "N", &n)
                        if n == 1 { return CGColorSpaceCreateDeviceGray() }
                        if n == 4 { return CGColorSpaceCreateDeviceCMYK() }
                    }
                }
            } else if csType == "Indexed", CGPDFArrayGetCount(arr) >= 4 {
                var baseObj: CGPDFObjectRef?
                var hival: CGPDFInteger = 255
                if CGPDFArrayGetObject(arr, 1, &baseObj), let baseObj = baseObj {
                    let baseCS = decodeColorSpace(baseObj)
                    CGPDFArrayGetInteger(arr, 2, &hival)
                    var lookupData: Data?
                    var str: CGPDFStringRef?
                    var strm: CGPDFStreamRef?
                    if CGPDFArrayGetString(arr, 3, &str), let str = str, let ptr = CGPDFStringGetBytePtr(str) {
                        lookupData = Data(bytes: ptr, count: CGPDFStringGetLength(str))
                    } else if CGPDFArrayGetStream(arr, 3, &strm), let strm = strm {
                        var fmt: CGPDFDataFormat = .raw
                        lookupData = CGPDFStreamCopyData(strm, &fmt) as Data?
                    }
                    if let ld = lookupData {
                        let res = ld.withUnsafeBytes { rawBuf -> CGColorSpace? in
                            guard let basePtr = rawBuf.bindMemory(to: UInt8.self).baseAddress else { return nil }
                            return CGColorSpace(indexedBaseSpace: baseCS, last: Int(hival), colorTable: basePtr)
                        }
                        if let res = res { return res }
                    }
                }
            } else if csType == "CalGray" || csType == "DeviceGray" {
                return CGColorSpaceCreateDeviceGray()
            } else if csType == "DeviceCMYK" {
                return CGColorSpaceCreateDeviceCMYK()
            }
        }
    }
    return CGColorSpaceCreateDeviceRGB()
}

func decodeImageStream(_ stream: CGPDFStreamRef) -> (image: CGImage, hasAlpha: Bool)? {
    guard let dict = CGPDFStreamGetDictionary(stream) else { return nil }
    var w: CGPDFInteger = 0
    var h: CGPDFInteger = 0
    var bpc: CGPDFInteger = 8
    CGPDFDictionaryGetInteger(dict, "Width", &w)
    CGPDFDictionaryGetInteger(dict, "Height", &h)
    CGPDFDictionaryGetInteger(dict, "BitsPerComponent", &bpc)
    guard w > 0, h > 0 else { return nil }

    var fmt: CGPDFDataFormat = .raw
    guard let cfData = CGPDFStreamCopyData(stream, &fmt) else { return nil }
    let data = cfData as Data

    var baseImg: CGImage? = nil
    if fmt == .jpegEncoded {
        if let provider = CGDataProvider(data: cfData) {
            baseImg = CGImage(jpegDataProviderSource: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
        }
    } else if fmt == .JPEG2000 {
        if let src = CGImageSourceCreateWithData(cfData, nil) {
            baseImg = CGImageSourceCreateImageAtIndex(src, 0, nil)
        }
    } else {
        var csObj: CGPDFObjectRef?
        let cs: CGColorSpace = (CGPDFDictionaryGetObject(dict, "ColorSpace", &csObj) && csObj != nil)
            ? decodeColorSpace(csObj!)
            : CGColorSpaceCreateDeviceRGB()
        let comps = cs.numberOfComponents
        let bitsPerPixel = Int(bpc) * comps
        let bytesPerRow = (Int(w) * bitsPerPixel + 7) / 8
        let expectedBytes = bytesPerRow * Int(h)
        if data.count >= expectedBytes, let provider = CGDataProvider(data: cfData) {
            baseImg = CGImage(
                width: Int(w),
                height: Int(h),
                bitsPerComponent: Int(bpc),
                bitsPerPixel: bitsPerPixel,
                bytesPerRow: bytesPerRow,
                space: cs,
                bitmapInfo: CGBitmapInfo(rawValue: 0),
                provider: provider,
                decode: nil,
                shouldInterpolate: true,
                intent: .defaultIntent
            )
        }
    }

    guard let img = baseImg else { return nil }

    var smaskStream: CGPDFStreamRef?
    if CGPDFDictionaryGetStream(dict, "SMask", &smaskStream), let smaskStream = smaskStream,
       let smDict = CGPDFStreamGetDictionary(smaskStream) {
        var sw: CGPDFInteger = 0, sh: CGPDFInteger = 0, sbpc: CGPDFInteger = 8
        CGPDFDictionaryGetInteger(smDict, "Width", &sw)
        CGPDFDictionaryGetInteger(smDict, "Height", &sh)
        CGPDFDictionaryGetInteger(smDict, "BitsPerComponent", &sbpc)
        var sfmt: CGPDFDataFormat = .raw
        if let sData = CGPDFStreamCopyData(smaskStream, &sfmt) {
            var maskImg: CGImage? = nil
            if sfmt == .raw {
                let sBytesPerRow = (Int(sw) * Int(sbpc) + 7) / 8
                if let sp = CGDataProvider(data: sData) {
                    maskImg = CGImage(
                        width: Int(sw),
                        height: Int(sh),
                        bitsPerComponent: Int(sbpc),
                        bitsPerPixel: Int(sbpc),
                        bytesPerRow: sBytesPerRow,
                        space: CGColorSpaceCreateDeviceGray(),
                        bitmapInfo: CGBitmapInfo(rawValue: 0),
                        provider: sp,
                        decode: nil,
                        shouldInterpolate: true,
                        intent: .defaultIntent
                    )
                }
            } else if let src = CGImageSourceCreateWithData(sData, nil) {
                maskImg = CGImageSourceCreateImageAtIndex(src, 0, nil)
            }
            if let m = maskImg {
                let outW = img.width
                let outH = img.height
                let rgbaCS = CGColorSpaceCreateDeviceRGB()
                if let ctx = CGContext(data: nil, width: outW, height: outH, bitsPerComponent: 8, bytesPerRow: 0, space: rgbaCS, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) {
                    let rect = CGRect(x: 0, y: 0, width: outW, height: outH)
                    ctx.clip(to: rect, mask: m)
                    ctx.draw(img, in: rect)
                    if let masked = ctx.makeImage() {
                        return (masked, true)
                    }
                }
            }
        }
    }
    return (img, false)
}

// MARK: - Extracción de todos los XObjects de una página en orden

struct ClipEntry {
    let path: CGPath
    let evenOdd: Bool
}

struct DecodedXObj {
    let indice: Int
    let image: CGImage
    let hasAlpha: Bool
    let ctm: CGAffineTransform
    let rect: CGRect
    let clips: [ClipEntry]
}

class PageXObjCtx {
    var ctmStack: [CGAffineTransform] = [.identity]
    var clipStack: [[ClipEntry]] = [[]]
    var currentPath = CGMutablePath()
    var pendingClipEvenOdd: Bool? = nil
    var resourcesStack: [CGPDFDictionaryRef] = []
    var streamStack: [CGPDFContentStreamRef] = []
    var neededIndices: Set<Int> = []
    var currentIndex = 0
    var decoded: [Int: DecodedXObj] = [:]
    var currentCTM: CGAffineTransform {
        get { ctmStack.last ?? .identity }
        set { ctmStack[ctmStack.count - 1] = newValue }
    }
    func commitPath() {
        if let eo = pendingClipEvenOdd, !currentPath.isEmpty {
            var t = currentCTM
            if let transformed = currentPath.copy(using: &t) {
                let bb = transformed.boundingBoxOfPath
                // Ignorar clips de página completa (~1440x810) para no recortar bordes por 1pt
                if !(bb.width >= 1420 && bb.height >= 790) && bb.width > 1 && bb.height > 1 {
                    clipStack[clipStack.count - 1].append(ClipEntry(path: transformed, evenOdd: eo))
                }
            }
        }
        pendingClipEvenOdd = nil
        currentPath = CGMutablePath()
    }
}

func scanPageXObjects(_ stream: CGPDFContentStreamRef, ctx: PageXObjCtx) {
    let table = CGPDFOperatorTableCreate()!
    CGPDFOperatorTableSetCallback(table, "q") { _, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        c.ctmStack.append(c.currentCTM)
        c.clipStack.append(c.clipStack.last ?? [])
    }
    CGPDFOperatorTableSetCallback(table, "Q") { _, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        if c.ctmStack.count > 1 { c.ctmStack.removeLast() }
        if c.clipStack.count > 1 { c.clipStack.removeLast() }
    }
    CGPDFOperatorTableSetCallback(table, "m") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var y: CGPDFReal = 0, x: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &y), CGPDFScannerPopNumber(scanner, &x) else { return }
        c.currentPath.move(to: CGPoint(x: x, y: y))
    }
    CGPDFOperatorTableSetCallback(table, "l") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var y: CGPDFReal = 0, x: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &y), CGPDFScannerPopNumber(scanner, &x) else { return }
        c.currentPath.addLine(to: CGPoint(x: x, y: y))
    }
    CGPDFOperatorTableSetCallback(table, "c") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var y3: CGPDFReal = 0, x3: CGPDFReal = 0, y2: CGPDFReal = 0, x2: CGPDFReal = 0, y1: CGPDFReal = 0, x1: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &y3), CGPDFScannerPopNumber(scanner, &x3),
              CGPDFScannerPopNumber(scanner, &y2), CGPDFScannerPopNumber(scanner, &x2),
              CGPDFScannerPopNumber(scanner, &y1), CGPDFScannerPopNumber(scanner, &x1) else { return }
        c.currentPath.addCurve(to: CGPoint(x: x3, y: y3), control1: CGPoint(x: x1, y: y1), control2: CGPoint(x: x2, y: y2))
    }
    CGPDFOperatorTableSetCallback(table, "v") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var y3: CGPDFReal = 0, x3: CGPDFReal = 0, y2: CGPDFReal = 0, x2: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &y3), CGPDFScannerPopNumber(scanner, &x3),
              CGPDFScannerPopNumber(scanner, &y2), CGPDFScannerPopNumber(scanner, &x2) else { return }
        let cur = c.currentPath.isEmpty ? CGPoint(x: x2, y: y2) : c.currentPath.currentPoint
        c.currentPath.addCurve(to: CGPoint(x: x3, y: y3), control1: cur, control2: CGPoint(x: x2, y: y2))
    }
    CGPDFOperatorTableSetCallback(table, "y") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var y3: CGPDFReal = 0, x3: CGPDFReal = 0, y1: CGPDFReal = 0, x1: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &y3), CGPDFScannerPopNumber(scanner, &x3),
              CGPDFScannerPopNumber(scanner, &y1), CGPDFScannerPopNumber(scanner, &x1) else { return }
        c.currentPath.addCurve(to: CGPoint(x: x3, y: y3), control1: CGPoint(x: x1, y: y1), control2: CGPoint(x: x3, y: y3))
    }
    CGPDFOperatorTableSetCallback(table, "h") { _, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        c.currentPath.closeSubpath()
    }
    CGPDFOperatorTableSetCallback(table, "re") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var h: CGPDFReal = 0, w: CGPDFReal = 0, y: CGPDFReal = 0, x: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &h), CGPDFScannerPopNumber(scanner, &w),
              CGPDFScannerPopNumber(scanner, &y), CGPDFScannerPopNumber(scanner, &x) else { return }
        c.currentPath.addRect(CGRect(x: x, y: y, width: w, height: h))
    }
    CGPDFOperatorTableSetCallback(table, "W") { _, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        c.pendingClipEvenOdd = false
    }
    CGPDFOperatorTableSetCallback(table, "W*") { _, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        c.pendingClipEvenOdd = true
    }
    for op in ["n", "S", "s", "f", "F", "f*", "B", "B*", "b", "b*"] {
        CGPDFOperatorTableSetCallback(table, op) { _, info in
            let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
            c.commitPath()
        }
    }
    CGPDFOperatorTableSetCallback(table, "cm") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var f: CGPDFReal = 0, e: CGPDFReal = 0, d: CGPDFReal = 0, cc: CGPDFReal = 0, b: CGPDFReal = 0, a: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &f), CGPDFScannerPopNumber(scanner, &e),
              CGPDFScannerPopNumber(scanner, &d), CGPDFScannerPopNumber(scanner, &cc),
              CGPDFScannerPopNumber(scanner, &b), CGPDFScannerPopNumber(scanner, &a) else { return }
        c.currentCTM = CGAffineTransform(a: a, b: b, c: cc, d: d, tx: e, ty: f).concatenating(c.currentCTM)
    }
    CGPDFOperatorTableSetCallback(table, "Do") { scanner, info in
        let c = Unmanaged<PageXObjCtx>.fromOpaque(info!).takeUnretainedValue()
        var namePtr: UnsafePointer<Int8>?
        guard CGPDFScannerPopName(scanner, &namePtr), let namePtr = namePtr else { return }
        let name = String(cString: namePtr)
        guard let res = c.resourcesStack.last else { return }
        var xobjDict: CGPDFDictionaryRef?
        guard CGPDFDictionaryGetDictionary(res, "XObject", &xobjDict), let xobjDict = xobjDict else { return }
        var xobjStream: CGPDFStreamRef?
        guard CGPDFDictionaryGetStream(xobjDict, name, &xobjStream), let xobjStream = xobjStream else { return }
        guard let dict = CGPDFStreamGetDictionary(xobjStream) else { return }
        var subtypePtr: UnsafePointer<Int8>?
        guard CGPDFDictionaryGetName(dict, "Subtype", &subtypePtr), let subtypePtr = subtypePtr else { return }
        let subtype = String(cString: subtypePtr)

        if subtype == "Image" {
            let idx = c.currentIndex
            c.currentIndex += 1
            if c.neededIndices.contains(idx), let resImg = decodeImageStream(xobjStream) {
                let t = c.currentCTM
                let p0 = CGPoint(x: 0, y: 0).applying(t)
                let p1 = CGPoint(x: 1, y: 0).applying(t)
                let p2 = CGPoint(x: 0, y: 1).applying(t)
                let p3 = CGPoint(x: 1, y: 1).applying(t)
                let r = CGRect(
                    x: min(p0.x, p1.x, p2.x, p3.x),
                    y: min(p0.y, p1.y, p2.y, p3.y),
                    width: max(p0.x, p1.x, p2.x, p3.x) - min(p0.x, p1.x, p2.x, p3.x),
                    height: max(p0.y, p1.y, p2.y, p3.y) - min(p0.y, p1.y, p2.y, p3.y)
                )
                var visibleRect = r
                let activeClips = c.clipStack.last ?? []
                for cl in activeClips {
                    let inter = visibleRect.intersection(cl.path.boundingBoxOfPath)
                    if !inter.isNull && inter.width > 1 && inter.height > 1 {
                        visibleRect = inter
                    }
                }
                c.decoded[idx] = DecodedXObj(indice: idx, image: resImg.image, hasAlpha: resImg.hasAlpha, ctm: t, rect: visibleRect, clips: activeClips)
            }
        } else if subtype == "Form" {
            c.ctmStack.append(c.currentCTM)
            c.clipStack.append(c.clipStack.last ?? [])
            var matArr: CGPDFArrayRef?
            if CGPDFDictionaryGetArray(dict, "Matrix", &matArr), let matArr = matArr, CGPDFArrayGetCount(matArr) == 6 {
                var vals = [CGPDFReal](repeating: 0, count: 6)
                for i in 0..<6 { CGPDFArrayGetNumber(matArr, i, &vals[i]) }
                let m = CGAffineTransform(a: vals[0], b: vals[1], c: vals[2], d: vals[3], tx: vals[4], ty: vals[5])
                c.currentCTM = m.concatenating(c.currentCTM)
            }
            var formRes: CGPDFDictionaryRef?
            let pushed = CGPDFDictionaryGetDictionary(dict, "Resources", &formRes) && formRes != nil
            if pushed { c.resourcesStack.append(formRes!) }
            if let parent = c.streamStack.last {
                let fcs = CGPDFContentStreamCreateWithStream(xobjStream, dict, parent)
                c.streamStack.append(fcs)
                scanPageXObjects(fcs, ctx: c)
                c.streamStack.removeLast()
                CGPDFContentStreamRelease(fcs)
            }
            if pushed { c.resourcesStack.removeLast() }
            c.clipStack.removeLast()
            c.ctmStack.removeLast()
        }
    }
    let scanner = CGPDFScannerCreate(stream, table, Unmanaged.passUnretained(ctx).toOpaque())
    CGPDFScannerScan(scanner)
    CGPDFScannerRelease(scanner)
    CGPDFOperatorTableRelease(table)
}

// MARK: - Detección de tachados rojos (X de tonos agotados)

/// Detecta si un XObject con canal alfa corresponde al ícono de «X roja» superpuesto en Canva.
func esXObjectTachadoRojo(_ obj: DecodedXObj) -> Bool {
    guard obj.hasAlpha else { return false }
    let sz = 64
    var px = [UInt8](repeating: 0, count: sz * sz * 4)
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: &px,
        width: sz,
        height: sz,
        bitsPerComponent: 8,
        bytesPerRow: sz * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return false }
    ctx.draw(obj.image, in: CGRect(x: 0, y: 0, width: sz, height: sz))

    var opacos = 0
    var rojoPuro = 0
    for i in 0..<(sz * sz) {
        let a = Int(px[i * 4 + 3])
        if a > 32 {
            opacos += 1
            let r = min(255, Int(px[i * 4 + 0]) * 255 / a)
            let g = min(255, Int(px[i * 4 + 1]) * 255 / a)
            let b = min(255, Int(px[i * 4 + 2]) * 255 / a)
            if r > 170 && g < 60 && b < 60 {
                rojoPuro += 1
            }
        }
    }
    guard opacos > 0 else { return false }
    let opFrac = Double(opacos) / Double(sz * sz)
    let redFrac = Double(rojoPuro) / Double(opacos)
    return redFrac >= 0.90 && opFrac >= 0.25 && opFrac <= 0.65
}

/// Detecta si la imagen final aún contiene una «X roja» incrustada en el raster original
/// (que no se puede quitar sin dejar un hueco evidente).
func detectarTachadoIncrustado(_ img: CGImage) -> Double? {
    let w = 320
    let h = max(1, Int(round(Double(img.height) * Double(w) / Double(img.width))))
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: &px,
        width: w,
        height: h,
        bitsPerComponent: 8,
        bytesPerRow: w * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))

    var bestScore = 0.0
    let umbrales: [(minR: Int, maxGB: Int, minDiff: Int)] = [
        (200, 50, 160),
        (185, 60, 150),
    ]

    for u in umbrales {
        var mask = [Bool](repeating: false, count: w * h)
        for i in 0..<(w * h) {
            let r = Int(px[i * 4 + 0])
            let g = Int(px[i * 4 + 1])
            let b = Int(px[i * 4 + 2])
            if r >= u.minR && g <= u.maxGB && b <= u.maxGB && (r - g) >= u.minDiff {
                mask[i] = true
            }
        }

        var visited = [Bool](repeating: false, count: w * h)

        for y in 0..<h {
            for x in 0..<w {
                let start = y * w + x
                if !mask[start] || visited[start] { continue }
                var queue = [start]
                visited[start] = true
                var head = 0
                var minX = x, maxX = x, minY = y, maxY = y
                var area = 0
                while head < queue.count {
                    let cur = queue[head]; head += 1
                    area += 1
                    let cx = cur % w, cy = cur / w
                    if cx < minX { minX = cx }
                    if cx > maxX { maxX = cx }
                    if cy < minY { minY = cy }
                    if cy > maxY { maxY = cy }
                    for (dx, dy) in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)] {
                        let nx = cx + dx, ny = cy + dy
                        if nx >= 0 && nx < w && ny >= 0 && ny < h {
                            let ni = ny * w + nx
                            if mask[ni] && !visited[ni] {
                                visited[ni] = true
                                queue.append(ni)
                            }
                        }
                    }
                }
                let bw = maxX - minX + 1
                let bh = maxY - minY + 1
                if bw < 8 || bh < 8 { continue }
                let fill = Double(area) / Double(bw * bh)
                let aspect = Double(min(bw, bh)) / Double(max(bw, bh))
                if aspect < 0.84 || fill < 0.20 || fill > 0.55 { continue }

                func sampleRed(_ fx: Double, _ fy: Double) -> Double {
                    let rx = minX + Int(round(fx * Double(bw - 1)))
                    let ry = minY + Int(round(fy * Double(bh - 1)))
                    var hits = 0, tot = 0
                    let rad = max(1, min(bw, bh) / 14)
                    for dy in -rad...rad {
                        for dx in -rad...rad {
                            let sx = rx + dx, sy = ry + dy
                            if sx >= 0 && sx < w && sy >= 0 && sy < h {
                                tot += 1
                                if mask[sy * w + sx] { hits += 1 }
                            }
                        }
                    }
                    return tot > 0 ? Double(hits) / Double(tot) : 0
                }

                let center = sampleRed(0.5, 0.5)
                let corners = (sampleRed(0.15, 0.15) + sampleRed(0.85, 0.15) + sampleRed(0.15, 0.85) + sampleRed(0.85, 0.85)) / 4.0
                let edges = (sampleRed(0.5, 0.08) + sampleRed(0.5, 0.92) + sampleRed(0.08, 0.5) + sampleRed(0.92, 0.5)) / 4.0
                let score = center * 0.35 + corners * 0.45 + (1.0 - edges) * 0.20
                if center >= 0.60 && corners >= 0.48 && edges <= 0.25 && score > bestScore {
                    bestScore = score
                }
            }
        }
    }
    return bestScore >= 0.73 ? bestScore : nil
}

// MARK: - Recorte de márgenes transparentes + composición sobre blanco

func recorteOpaco(_ img: CGImage) -> CGRect {
    let w = img.width
    let h = img.height
    let bytesPerRow = w * 4
    var pixels = [UInt8](repeating: 0, count: bytesPerRow * h)
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: &pixels,
        width: w,
        height: h,
        bitsPerComponent: 8,
        bytesPerRow: bytesPerRow,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        return CGRect(x: 0, y: 0, width: w, height: h)
    }
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))

    var minX = w, minY = h, maxX = -1, maxY = -1
    for y in 0..<h {
        let rowOffset = y * bytesPerRow
        for x in 0..<w {
            let a = pixels[rowOffset + x * 4 + 3]
            if a > 16 {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
            }
        }
    }
    if maxX < minX || maxY < minY {
        return CGRect(x: 0, y: 0, width: w, height: h)
    }
    return CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
}

func renderSobreBlanco(rgba: CGImage, hasAlpha: Bool, ladoMayorMin: Int, ladoMayorMax: Int) -> CGImage? {
    let recortado: CGImage
    if hasAlpha {
        let box = recorteOpaco(rgba)
        recortado = rgba.cropping(to: box) ?? rgba
    } else {
        recortado = rgba
    }

    let cw = CGFloat(recortado.width)
    let ch = CGFloat(recortado.height)
    let pad = max(cw, ch) * 0.06
    let totalW = cw + pad * 2
    let totalH = ch + pad * 2

    let natMax = max(totalW, totalH)
    let targetMax = max(CGFloat(ladoMayorMin), min(CGFloat(ladoMayorMax), natMax))
    let scale = targetMax / natMax

    let outW = max(1, Int(round(totalW * scale)))
    let outH = max(1, Int(round(totalH * scale)))
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil,
        width: outW,
        height: outH,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
    ) else { return nil }

    ctx.interpolationQuality = .high
    ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))

    let drawRect = CGRect(
        x: pad * scale,
        y: pad * scale,
        width: cw * scale,
        height: ch * scale
    )
    ctx.draw(recortado, in: drawRect)
    return ctx.makeImage()
}

func redimensionarJPEG(_ img: CGImage, ladoMayor: Int) -> CGImage? {
    let w = CGFloat(img.width)
    let h = CGFloat(img.height)
    let scale = CGFloat(ladoMayor) / max(w, h)
    let outW = max(1, Int(round(w * scale)))
    let outH = max(1, Int(round(h * scale)))
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil,
        width: outW,
        height: outH,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
    ) else { return nil }
    ctx.interpolationQuality = .high
    ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
    ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: outW, height: outH))
    return ctx.makeImage()
}

func guardarJPEG(_ img: CGImage, en url: URL, calidad: Double) -> Bool {
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
        return false
    }
    CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: calidad] as CFDictionary)
    return CGImageDestinationFinalize(dest)
}

func componerProducto(item: FotoPlanItem, decodedMap: [Int: DecodedXObj], page: PDFPage) -> (image: CGImage, metodo: String, xRemovidos: Int)? {
    let objsOriginal = item.xobjects.sorted { $0.indice < $1.indice }.compactMap { decodedMap[$0.indice] }

    // Omitir XObjects que sean únicamente la «X roja» de agotado, siempre que quede al menos 1 imagen de producto
    var xRemovidos = 0
    let objs: [DecodedXObj]
    if objsOriginal.count > 1 {
        let filtrados = objsOriginal.filter { !esXObjectTachadoRojo($0) }
        if !filtrados.isEmpty {
            xRemovidos = objsOriginal.count - filtrados.count
            objs = filtrados
        } else {
            objs = objsOriginal
        }
    } else {
        objs = objsOriginal
    }

    if objs.count == 1 {
        let obj = objs[0]
        let t = obj.ctm
        let sinRotacion = abs(t.b) < 0.01 && abs(t.c) < 0.01 && t.a > 0 && t.d > 0
        if sinRotacion && obj.clips.isEmpty {
            var img = obj.image
            if let mitad = item.recorteMitad {
                let w = img.width
                let h = img.height
                let cropBox = (mitad == "izq")
                    ? CGRect(x: 0, y: 0, width: Int(Double(w) * 0.52), height: h)
                    : CGRect(x: Int(Double(w) * 0.48), y: 0, width: w - Int(Double(w) * 0.48), height: h)
                if let c = img.cropping(to: cropBox) { img = c }
            }
            if let final = renderSobreBlanco(rgba: img, hasAlpha: obj.hasAlpha, ladoMayorMin: 800, ladoMayorMax: 1200) {
                return (final, "xobject_unico", xRemovidos)
            }
        }
    }

    if !objs.isEmpty {
        // Composición multi-XObject (o con transformación/rotación) respetando CTM y z-order sobre fondo transparente
        var unionBox = objs[0].rect
        for o in objs.dropFirst() { unionBox = unionBox.union(o.rect) }
        // Evitar dimensiones degeneradas
        if unionBox.width > 1 && unionBox.height > 1 {
            let canvasMax: CGFloat = 1400.0
            let scale = canvasMax / max(unionBox.width, unionBox.height)
            let cw = max(1, Int(ceil(unionBox.width * scale)))
            let ch = max(1, Int(ceil(unionBox.height * scale)))
            let cs = CGColorSpaceCreateDeviceRGB()
            if let ctx = CGContext(
                data: nil,
                width: cw,
                height: ch,
                bitsPerComponent: 8,
                bytesPerRow: 0,
                space: cs,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ) {
                ctx.interpolationQuality = .high
                ctx.scaleBy(x: scale, y: scale)
                ctx.translateBy(x: -unionBox.minX, y: -unionBox.minY)
                for o in objs {
                    ctx.saveGState()
                    for cl in o.clips {
                        ctx.addPath(cl.path)
                        if cl.evenOdd {
                            ctx.clip(using: .evenOdd)
                        } else {
                            ctx.clip()
                        }
                    }
                    ctx.concatenate(o.ctm)
                    ctx.draw(o.image, in: CGRect(x: 0, y: 0, width: 1, height: 1))
                    ctx.restoreGState()
                }
                if let composed = ctx.makeImage() {
                    var imgToUse = composed
                    if let mitad = item.recorteMitad {
                        let w = composed.width
                        let h = composed.height
                        let cropBox = (mitad == "izq")
                            ? CGRect(x: 0, y: 0, width: Int(Double(w) * 0.52), height: h)
                            : CGRect(x: Int(Double(w) * 0.48), y: 0, width: w - Int(Double(w) * 0.48), height: h)
                        if let c = composed.cropping(to: cropBox) { imgToUse = c }
                    }
                    if let final = renderSobreBlanco(rgba: imgToUse, hasAlpha: true, ladoMayorMin: 800, ladoMayorMax: 1200) {
                        return (final, objs.count == 1 ? "xobject_recortado" : "xobject_compuesto", xRemovidos)
                    }
                }
            }
        }
    }

    // Fallback defensivo: renderizado de página y recorte del área fotoRect
    if let cgPage = page.pageRef {
        let box = page.bounds(for: .mediaBox)
        let crop = item.fotoRect.map { CGRect(x: $0.x, y: $0.y, width: $0.w, height: $0.h).intersection(box) }
            ?? CGRect(x: 0, y: 260, width: box.width, height: box.height - 260)
        let scale: CGFloat = max(2.0, 900.0 / max(crop.width, crop.height))
        let outW = max(1, Int(round(crop.width * scale)))
        let outH = max(1, Int(round(crop.height * scale)))
        let cs = CGColorSpaceCreateDeviceRGB()
        if let ctx = CGContext(
            data: nil,
            width: outW,
            height: outH,
            bitsPerComponent: 8,
            bytesPerRow: 0,
            space: cs,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
        ) {
            ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
            ctx.fill(CGRect(x: 0, y: 0, width: outW, height: outH))
            ctx.scaleBy(x: scale, y: scale)
            ctx.translateBy(x: -crop.minX, y: -crop.minY)
            ctx.drawPDFPage(cgPage)
            if let img = ctx.makeImage() {
                return (img, "render_recorte", xRemovidos)
            }
        }
    }

    return nil
}

// MARK: - Main

guard CommandLine.arguments.count >= 4 else {
    fputs("Uso: fotos <ruta_pdf> <fotos_plan.json> <dir_fotos> [dir_thumbs]\n", stderr)
    exit(1)
}

let pdfPath = CommandLine.arguments[1]
let planPath = CommandLine.arguments[2]
let fotosDir = CommandLine.arguments[3]
let thumbsDir: String? = CommandLine.arguments.count >= 5 ? CommandLine.arguments[4] : nil
let reportePath: String = CommandLine.arguments.count >= 6
    ? CommandLine.arguments[5]
    : URL(fileURLWithPath: fotosDir).deletingLastPathComponent().appendingPathComponent("fotos_reporte.json").path

let t0 = Date()
guard let doc = PDFDocument(url: URL(fileURLWithPath: pdfPath)) else {
    fputs("Error: no se pudo abrir el PDF en \(pdfPath)\n", stderr)
    exit(1)
}
let planData = try Data(contentsOf: URL(fileURLWithPath: planPath))
let plan = try JSONDecoder().decode([FotoPlanItem].self, from: planData)

try FileManager.default.createDirectory(atPath: fotosDir, withIntermediateDirectories: true)
if let td = thumbsDir {
    try FileManager.default.createDirectory(atPath: td, withIntermediateDirectories: true)
}

// Agrupar plan por página para decodificar cada página una sola vez
var porPagina: [Int: [FotoPlanItem]] = [:]
for item in plan {
    porPagina[item.pagina, default: []].append(item)
}

var okCount = 0
var failCount = 0
var conteoMetodo: [String: Int] = [:]
var limpiadas: [FotoLimpiadaInfo] = []
var pendientesTachado: [FotoPendienteInfo] = []
var totalXRemovidos = 0

for pagina in porPagina.keys.sorted() {
    autoreleasepool {
        guard let page = doc.page(at: pagina - 1),
              let cgPage = page.pageRef,
              let pDict = cgPage.dictionary else {
            failCount += porPagina[pagina]?.count ?? 0
            return
        }
        let items = porPagina[pagina] ?? []
        var needed = Set<Int>()
        for it in items {
            for xo in it.xobjects { needed.insert(xo.indice) }
        }

        var decodedMap: [Int: DecodedXObj] = [:]
        var res: CGPDFDictionaryRef?
        if CGPDFDictionaryGetDictionary(pDict, "Resources", &res), let res = res, !needed.isEmpty {
            let ctx = PageXObjCtx()
            ctx.neededIndices = needed
            ctx.resourcesStack = [res]
            let cs = CGPDFContentStreamCreateWithPage(cgPage)
            ctx.streamStack = [cs]
            scanPageXObjects(cs, ctx: ctx)
            CGPDFContentStreamRelease(cs)
            decodedMap = ctx.decoded
        }

        for it in items {
            if let res = componerProducto(item: it, decodedMap: decodedMap, page: page) {
                let fotoURL = URL(fileURLWithPath: fotosDir).appendingPathComponent("\(it.codigo).jpg")
                if guardarJPEG(res.image, en: fotoURL, calidad: 0.85) {
                    okCount += 1
                    conteoMetodo[res.metodo, default: 0] += 1
                    if res.xRemovidos > 0 {
                        totalXRemovidos += res.xRemovidos
                        limpiadas.append(FotoLimpiadaInfo(codigo: it.codigo, pagina: it.pagina, xobjectsRemovidos: res.xRemovidos))
                    }
                    if let scoreTachado = detectarTachadoIncrustado(res.image) {
                        pendientesTachado.append(FotoPendienteInfo(codigo: it.codigo, pagina: it.pagina, score: (scoreTachado * 1000).rounded() / 1000))
                    }
                    if let td = thumbsDir, let thumb = redimensionarJPEG(res.image, ladoMayor: 200) {
                        let thumbURL = URL(fileURLWithPath: td).appendingPathComponent("\(it.codigo).jpg")
                        _ = guardarJPEG(thumb, en: thumbURL, calidad: 0.65)
                    }
                } else {
                    failCount += 1
                    fputs("Error al guardar \(it.codigo).jpg\n", stderr)
                }
            } else {
                failCount += 1
                fputs("Error al generar foto para \(it.codigo) (p\(it.pagina))\n", stderr)
            }
        }
    }
}

let codigosDetectados = Set(limpiadas.map { $0.codigo }).union(pendientesTachado.map { $0.codigo })
let reporte = ReporteFotos(
    totalFotos: okCount,
    detectadasConTachado: codigosDetectados.count,
    limpiadasSinX: limpiadas.count,
    xobjectsRemovidosTotal: totalXRemovidos,
    pendientesConTachado: pendientesTachado.count,
    limpiadas: limpiadas.sorted { $0.codigo < $1.codigo },
    conTachadoPendiente: pendientesTachado.sorted { $0.codigo < $1.codigo }
)
let enc = JSONEncoder()
enc.outputFormatting = [.prettyPrinted, .sortedKeys]
try enc.encode(reporte).write(to: URL(fileURLWithPath: reportePath))

let elapsed = Date().timeIntervalSince(t0)
let resumenMetodos = conteoMetodo.sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }.joined(separator: ", ")
fputs(String(format: "Fotos generadas en %.2fs: ok=%d, fallos=%d (%@) | Tachados X: detectadas=%d, limpiadas=%d (%d XObjects), pendientes=%d\n",
             elapsed, okCount, failCount, resumenMetodos, codigosDetectados.count, limpiadas.count, totalXRemovidos, pendientesTachado.count), stderr)
