import Foundation
import PDFKit
import CoreGraphics

// MARK: - Modelos de salida

struct RectPDF: Codable {
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct XObjectRef: Codable {
    let indice: Int
    let nombre: String
    let anchoPx: Int
    let altoPx: Int
    let rect: RectPDF
    let tieneMascara: Bool
    let ctm: [Double] // [a, b, c, d, tx, ty]
}

struct ProductoExtraido: Codable {
    let pagina: Int
    let posicion: Int
    let categoria: String
    let subcategoria: String
    let nombreCrudo: String
    let presentacionCruda: String
    let precioTexto: String
    let precio: Int?
    let descripcion: String
    let fotoRect: RectPDF?
    let xobjects: [XObjectRef]
    let recorteMitad: String? // "izq" o "der" cuando 2 productos comparten 1 foto lado a lado (ej. p415)
    let etiquetasFoto: [String]
    let flags: [String]
}

struct ResumenSeccion: Codable {
    let categoria: String
    let subcategoria: String
    let paginasProducto: Int
    let productosExtraidos: Int
    let preciosEnTexto: Int
}

struct SalidaExtraccion: Codable {
    let pdf: String
    let totalPaginas: Int
    let paginasSeccionOMenu: Int
    let paginasProducto: Int
    let totalProductos: Int
    let secciones: [ResumenSeccion]
    let productos: [ProductoExtraido]
}

// MARK: - Utilidades de texto y precio (portadas de src/utils/formato.js)

func limpiarTexto(_ v: String) -> String {
    let parts = v.components(separatedBy: .whitespacesAndNewlines).filter { !$0.isEmpty }
    return parts.joined(separator: " ")
}

func normalizarTexto(_ v: String) -> String {
    limpiarTexto(v)
        .lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: Locale(identifier: "es_CO"))
}

/// Port exacto de parsearPrecio() de src/utils/formato.js
func parsearPrecio(_ v: String) -> Int? {
    let texto = limpiarTexto(v)
    if texto.isEmpty { return nil }

    // Quitar "COP" como palabra independiente
    let sinMoneda: String
    if let reCop = try? NSRegularExpression(pattern: "(?<![\\p{L}])cop(?![\\p{L}])", options: [.caseInsensitive]) {
        sinMoneda = reCop.stringByReplacingMatches(in: texto, range: NSRange(texto.startIndex..., in: texto), withTemplate: "")
    } else {
        sinMoneda = texto
    }

    // Rechazar letras o signo menos
    if let reInvalid = try? NSRegularExpression(pattern: "[-−\\p{L}]", options: []) {
        if reInvalid.firstMatch(in: sinMoneda, range: NSRange(sinMoneda.startIndex..., in: sinMoneda)) != nil {
            return nil
        }
    }

    let sinSimbolo = sinMoneda.replacingOccurrences(of: "$", with: "").trimmingCharacters(in: .whitespaces)
    let sinDecimales: String
    if let reDec = try? NSRegularExpression(pattern: "[.,]\\d{1,2}$", options: []) {
        sinDecimales = reDec.stringByReplacingMatches(in: sinSimbolo, range: NSRange(sinSimbolo.startIndex..., in: sinSimbolo), withTemplate: "")
    } else {
        sinDecimales = sinSimbolo
    }

    let digitos = sinDecimales.filter { $0.isNumber }
    if digitos.isEmpty { return nil }
    guard let numero = Int(digitos), numero > 0 else { return nil }
    return numero
}

func normalizarPrecioCrudoPDF(_ s: String) -> (valor: Int?, ruidoso: Bool) {
    let t = limpiarTexto(s)
    // Detectar formatos ruidosos del PDF: "30. 000", "4. 000", "8..000"
    if let reSpaceDot = try? NSRegularExpression(pattern: "^\\$?\\s*\\d{1,3}\\s*[.,]+\\s*\\d{3}$"),
       reSpaceDot.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) != nil {
        let limpio = t.replacingOccurrences(of: " ", with: "").replacingOccurrences(of: "..", with: ".")
        let ruidoso = (limpio != t)
        return (parsearPrecio(limpio), ruidoso)
    }
    return (parsearPrecio(t), false)
}

func esLineaPrecio(_ s: String) -> Bool {
    let t = limpiarTexto(s)
    let pat = "^\\$?\\s*\\d{1,3}\\s*[.,]+\\s*\\d{2,3}$"
    guard let re = try? NSRegularExpression(pattern: pat) else { return false }
    return re.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) != nil
}

func esLineaPlaceholderPrecio(_ s: String) -> Bool {
    let n = normalizarTexto(s)
    return n == "xxx" || n == "zxx" || n == "averigua" || n == "r precio" || n == "averiguar precio"
}

func esLineaPrecioCompuesto(_ s: String) -> Bool {
    // Ejemplos: "400ML-38.000", "100ML-16.000", "Mini-19.000"
    let t = limpiarTexto(s)
    let pat = "^[A-Za-z0-9]+\\s*-\\s*\\d{1,3}\\.\\d{3}$"
    guard let re = try? NSRegularExpression(pattern: pat) else { return false }
    return re.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) != nil
}

func extraerPresentacionYLimpiarNombre(_ nombre: String) -> (nombreLimpio: String, presentacion: String) {
    let texto = limpiarTexto(nombre)
    // Buscar presentación tipo "260 Ml", "100Ml", "35 Gramos", "3.5 g", "50 ml", "6 x 30 ml"
    let patMulti = "\\(\\s*(\\d+\\s*[xX]\\s*\\d+(?:[.,]\\d+)?\\s*(?:ml|gr|gramos|g|oz|kg|l))\\s*\\)"
    if let reM = try? NSRegularExpression(pattern: patMulti, options: [.caseInsensitive]),
       let m = reM.firstMatch(in: texto, range: NSRange(texto.startIndex..., in: texto)),
       let r1 = Range(m.range(at: 1), in: texto) {
        return (texto, limpiarTexto(String(texto[r1])))
    }

    let patSingle = "(?i)(?<![\\p{L}\\d])(\\d+(?:[.,]\\d+)?\\s*(?:ml|gr|gramos|g|oz|kg|l))(?![\\p{L}\\d])"
    if let re = try? NSRegularExpression(pattern: patSingle, options: []),
       let m = re.firstMatch(in: texto, range: NSRange(texto.startIndex..., in: texto)),
       let rFull = Range(m.range, in: texto),
       let r1 = Range(m.range(at: 1), in: texto) {
        let pres = limpiarTexto(String(texto[r1]))
        // Quitar del nombre solo si no está dentro de paréntesis abiertos (ej. "( x 35 ml).")
        let before = String(texto[..<rFull.lowerBound])
        let after = String(texto[rFull.upperBound...])
        if before.contains("(") && !before.contains(")") {
            return (texto, pres)
        }
        let combinado = limpiarTexto(before + " " + after)
        return (combinado.isEmpty ? texto : combinado, pres)
    }
    return (texto, "")
}

// MARK: - Fragmentación de líneas por huecos horizontales (characterBounds)

struct FragTexto {
    let text: String
    let x: Double
    let y: Double
    let w: Double
    let h: Double
    var cx: Double { x + w / 2.0 }
    var cy: Double { y + h / 2.0 }
    var maxX: Double { x + w }
    var maxY: Double { y + h }
}

func extraerFragmentos(de page: PDFPage) -> [FragTexto] {
    let bounds = page.bounds(for: .mediaBox)
    guard let fullSel = page.selection(for: bounds) else { return [] }
    let pageStr = (page.string ?? "") as NSString
    var frags: [FragTexto] = []

    for lineSel in fullSel.selectionsByLine() {
        let rawLine = lineSel.string ?? ""
        let trimmed = limpiarTexto(rawLine)
        if trimmed.isEmpty { continue }
        let lineBounds = lineSel.bounds(for: page)
        let lineH = Double(lineBounds.height)

        // Solo revisar huecos horizontales si la línea es ancha (> 240 pt) y tiene múltiples palabras
        if lineBounds.width <= 240 || !trimmed.contains(" ") {
            frags.append(FragTexto(
                text: trimmed,
                x: Double(lineBounds.minX),
                y: Double(lineBounds.minY),
                w: Double(lineBounds.width),
                h: lineH
            ))
            continue
        }

        // Recolectar palabras con su NSRange real en page.string y su rectángulo vía page.selection(for:)
        struct WordItem {
            let word: String
            let rect: CGRect
        }
        var words: [WordItem] = []
        let rangesCount = lineSel.numberOfTextRanges(on: page)
        for rIdx in 0..<rangesCount {
            let rng = lineSel.range(at: rIdx, on: page)
            guard rng.location != NSNotFound, rng.length > 0, rng.location + rng.length <= pageStr.length else { continue }
            let sub = pageStr.substring(with: rng) as NSString
            var pos = 0
            while pos < sub.length {
                // Saltar espacios
                while pos < sub.length {
                    let c = sub.substring(with: NSRange(location: pos, length: 1))
                    if c.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { pos += 1 } else { break }
                }
                if pos >= sub.length { break }
                let start = pos
                while pos < sub.length {
                    let c = sub.substring(with: NSRange(location: pos, length: 1))
                    if !c.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { pos += 1 } else { break }
                }
                let wRange = NSRange(location: rng.location + start, length: pos - start)
                let wText = pageStr.substring(with: wRange)
                if let wSel = page.selection(for: wRange) {
                    let wb = wSel.bounds(for: page)
                    if !wb.isEmpty {
                        words.append(WordItem(word: wText, rect: wb))
                    }
                }
            }
        }

        if words.isEmpty {
            frags.append(FragTexto(
                text: trimmed,
                x: Double(lineBounds.minX),
                y: Double(lineBounds.minY),
                w: Double(lineBounds.width),
                h: lineH
            ))
            continue
        }

        // Ordenar palabras por X y partir cuando haya un hueco horizontal > 90 pt entre columnas
        words.sort { $0.rect.minX < $1.rect.minX }
        var curWords: [String] = []
        var curRect = CGRect.null
        let gapThreshold: CGFloat = 90.0

        func flush() {
            if !curWords.isEmpty && !curRect.isNull {
                frags.append(FragTexto(
                    text: curWords.joined(separator: " "),
                    x: Double(curRect.minX),
                    y: Double(curRect.minY),
                    w: Double(curRect.width),
                    h: Double(curRect.height)
                ))
            }
            curWords = []
            curRect = .null
        }

        for w in words {
            if !curRect.isNull && (w.rect.minX - curRect.maxX) > gapThreshold {
                flush()
            }
            curWords.append(w.word)
            curRect = curRect.isNull ? w.rect : curRect.union(w.rect)
        }
        flush()
    }

    return frags
}

// MARK: - Escaneo de XObjects (imágenes incrustadas) con CoreGraphics

class XObjScannerCtx {
    var ctmStack: [CGAffineTransform] = [.identity]
    var resourcesStack: [CGPDFDictionaryRef] = []
    var streamStack: [CGPDFContentStreamRef] = []
    var xobjects: [XObjectRef] = []
    var currentCTM: CGAffineTransform {
        get { ctmStack.last ?? .identity }
        set { ctmStack[ctmStack.count - 1] = newValue }
    }
}

func scanXObjects(_ stream: CGPDFContentStreamRef, ctx: XObjScannerCtx) {
    let table = CGPDFOperatorTableCreate()!
    CGPDFOperatorTableSetCallback(table, "q") { _, info in
        let c = Unmanaged<XObjScannerCtx>.fromOpaque(info!).takeUnretainedValue()
        c.ctmStack.append(c.currentCTM)
    }
    CGPDFOperatorTableSetCallback(table, "Q") { _, info in
        let c = Unmanaged<XObjScannerCtx>.fromOpaque(info!).takeUnretainedValue()
        if c.ctmStack.count > 1 { c.ctmStack.removeLast() }
    }
    CGPDFOperatorTableSetCallback(table, "cm") { scanner, info in
        let c = Unmanaged<XObjScannerCtx>.fromOpaque(info!).takeUnretainedValue()
        var f: CGPDFReal = 0, e: CGPDFReal = 0, d: CGPDFReal = 0, cc: CGPDFReal = 0, b: CGPDFReal = 0, a: CGPDFReal = 0
        guard CGPDFScannerPopNumber(scanner, &f), CGPDFScannerPopNumber(scanner, &e),
              CGPDFScannerPopNumber(scanner, &d), CGPDFScannerPopNumber(scanner, &cc),
              CGPDFScannerPopNumber(scanner, &b), CGPDFScannerPopNumber(scanner, &a) else { return }
        c.currentCTM = CGAffineTransform(a: a, b: b, c: cc, d: d, tx: e, ty: f).concatenating(c.currentCTM)
    }
    CGPDFOperatorTableSetCallback(table, "Do") { scanner, info in
        let c = Unmanaged<XObjScannerCtx>.fromOpaque(info!).takeUnretainedValue()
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
            var wPx: CGPDFInteger = 0
            var hPx: CGPDFInteger = 0
            CGPDFDictionaryGetInteger(dict, "Width", &wPx)
            CGPDFDictionaryGetInteger(dict, "Height", &hPx)
            var smask: CGPDFObjectRef?
            let hasMask = CGPDFDictionaryGetObject(dict, "SMask", &smask) || CGPDFDictionaryGetObject(dict, "Mask", &smask)
            let t = c.currentCTM
            let p0 = CGPoint(x: 0, y: 0).applying(t)
            let p1 = CGPoint(x: 1, y: 0).applying(t)
            let p2 = CGPoint(x: 0, y: 1).applying(t)
            let p3 = CGPoint(x: 1, y: 1).applying(t)
            let minX = min(p0.x, p1.x, p2.x, p3.x)
            let maxX = max(p0.x, p1.x, p2.x, p3.x)
            let minY = min(p0.y, p1.y, p2.y, p3.y)
            let maxY = max(p0.y, p1.y, p2.y, p3.y)
            let idx = c.xobjects.count
            c.xobjects.append(XObjectRef(
                indice: idx,
                nombre: name,
                anchoPx: Int(wPx),
                altoPx: Int(hPx),
                rect: RectPDF(x: Double(minX), y: Double(minY), w: Double(maxX - minX), h: Double(maxY - minY)),
                tieneMascara: hasMask,
                ctm: [Double(t.a), Double(t.b), Double(t.c), Double(t.d), Double(t.tx), Double(t.ty)]
            ))
        } else if subtype == "Form" {
            c.ctmStack.append(c.currentCTM)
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
                scanXObjects(fcs, ctx: c)
                c.streamStack.removeLast()
                CGPDFContentStreamRelease(fcs)
            }
            if pushed { c.resourcesStack.removeLast() }
            c.ctmStack.removeLast()
        }
    }
    let scanner = CGPDFScannerCreate(stream, table, Unmanaged.passUnretained(ctx).toOpaque())
    CGPDFScannerScan(scanner)
    CGPDFScannerRelease(scanner)
    CGPDFOperatorTableRelease(table)
}

func extraerXObjects(de page: PDFPage) -> [XObjectRef] {
    guard let cgPage = page.pageRef, let pDict = cgPage.dictionary else { return [] }
    var res: CGPDFDictionaryRef?
    guard CGPDFDictionaryGetDictionary(pDict, "Resources", &res), let res = res else { return [] }
    let ctx = XObjScannerCtx()
    ctx.resourcesStack.append(res)
    let cs = CGPDFContentStreamCreateWithPage(cgPage)
    ctx.streamStack.append(cs)
    scanXObjects(cs, ctx: ctx)
    CGPDFContentStreamRelease(cs)
    return ctx.xobjects
}

// MARK: - Mapa de taxonomía (docs/PRD.md §15)

struct SeccionDef {
    let categoria: String
    let subcategoria: String // vacío si es solo divisor de categoría
}

let mapaSecciones: [String: SeccionDef] = [
    "tonicos faciales": SeccionDef(categoria: "Skincare", subcategoria: "Tónicos"),
    "sueros faciales": SeccionDef(categoria: "Skincare", subcategoria: "Sueros"),
    "crema facial": SeccionDef(categoria: "Skincare", subcategoria: "Crema facial"),
    "contorno de ojos": SeccionDef(categoria: "Skincare", subcategoria: "Contorno de ojos"),
    "protector solar": SeccionDef(categoria: "Skincare", subcategoria: "Protector solar"),
    "jabon facial": SeccionDef(categoria: "Skincare", subcategoria: "Jabón facial"),
    "desmaquillante": SeccionDef(categoria: "Skincare", subcategoria: "Desmaquillante"),
    "mascarillas": SeccionDef(categoria: "Skincare", subcategoria: "Mascarillas"),
    "primer facial": SeccionDef(categoria: "Primer y fijadores", subcategoria: "Primer facial"),
    "fijadores": SeccionDef(categoria: "Primer y fijadores", subcategoria: "Fijadores"),
    "rostro": SeccionDef(categoria: "Rostro", subcategoria: ""),
    "base": SeccionDef(categoria: "Rostro", subcategoria: "Base"),
    "polvos compactos y sueltos": SeccionDef(categoria: "Rostro", subcategoria: "Polvos compactos y sueltos"),
    "correctores": SeccionDef(categoria: "Rostro", subcategoria: "Correctores"),
    "rubor": SeccionDef(categoria: "Rostro", subcategoria: "Rubor"),
    "iluminadores": SeccionDef(categoria: "Rostro", subcategoria: "Iluminadores"),
    "contorno": SeccionDef(categoria: "Rostro", subcategoria: "Contorno"),
    "labios": SeccionDef(categoria: "Labios", subcategoria: ""),
    "hidratante de labios": SeccionDef(categoria: "Labios", subcategoria: "Hidratante de labios"),
    "lip oils y brillos": SeccionDef(categoria: "Labios", subcategoria: "Lip oils y brillos"),
    "tinta de labios": SeccionDef(categoria: "Labios", subcategoria: "Tinta de labios"),
    "labiales": SeccionDef(categoria: "Labios", subcategoria: "Labiales"),
    "lapiz de labios": SeccionDef(categoria: "Labios", subcategoria: "Lápiz de labios"),
    "ojos": SeccionDef(categoria: "Ojos", subcategoria: "Sombras y pigmentos"),
    "encrespador": SeccionDef(categoria: "Ojos", subcategoria: "Encrespador"),
    "lapiz de ojos": SeccionDef(categoria: "Ojos", subcategoria: "Lápiz de ojos"),
    "delineador": SeccionDef(categoria: "Ojos", subcategoria: "Delineador"),
    "pestañina": SeccionDef(categoria: "Ojos", subcategoria: "Pestañina"),
    "pestanina": SeccionDef(categoria: "Ojos", subcategoria: "Pestañina"),
    "pestañas": SeccionDef(categoria: "Ojos", subcategoria: "Pestañas"),
    "pestanas": SeccionDef(categoria: "Ojos", subcategoria: "Pestañas"),
    "cejas": SeccionDef(categoria: "Ojos", subcategoria: "Cejas"),
    "brochas": SeccionDef(categoria: "Brochas", subcategoria: ""),
    "borlas y blender": SeccionDef(categoria: "Brochas", subcategoria: "Borlas y blender"),
    "brochas y aplicadores": SeccionDef(categoria: "Brochas", subcategoria: "Brochas y aplicadores"),
    "corporal": SeccionDef(categoria: "Corporal", subcategoria: ""),
    "cuidado corporal": SeccionDef(categoria: "Corporal", subcategoria: "Cuidado corporal"),
    "mantequilla y crema": SeccionDef(categoria: "Corporal", subcategoria: "Mantequilla y crema"),
    "splash y perfumes": SeccionDef(categoria: "Corporal", subcategoria: "Splash y perfumes"),
    "capilar": SeccionDef(categoria: "Capilar", subcategoria: ""),
    "accesorios de cabello": SeccionDef(categoria: "Capilar", subcategoria: "Accesorios de cabello"),
    "cepillo capilar": SeccionDef(categoria: "Capilar", subcategoria: "Cepillo capilar"),
    "electricos": SeccionDef(categoria: "Capilar", subcategoria: "Eléctricos"),
    "perfume capilar": SeccionDef(categoria: "Capilar", subcategoria: "Perfume capilar"),
    "tonicos y aceites": SeccionDef(categoria: "Capilar", subcategoria: "Tónicos y aceites"),
    "shampoo": SeccionDef(categoria: "Capilar", subcategoria: "Shampoo"),
    "acondicionador y mascarilla": SeccionDef(categoria: "Capilar", subcategoria: "Acondicionador y mascarilla"),
    "accesorios": SeccionDef(categoria: "Accesorios", subcategoria: ""),
    "espejos y ventiladores": SeccionDef(categoria: "Accesorios", subcategoria: "Espejos y ventiladores"),
    "cosmetiqueras": SeccionDef(categoria: "Accesorios", subcategoria: "Cosmetiqueras"),
    "bolsos": SeccionDef(categoria: "Accesorios", subcategoria: "Bolsos"),
]

func unionRect(_ rects: [RectPDF]) -> RectPDF? {
    guard let first = rects.first else { return nil }
    var minX = first.x
    var minY = first.y
    var maxX = first.x + first.w
    var maxY = first.y + first.h
    for r in rects.dropFirst() {
        minX = min(minX, r.x)
        minY = min(minY, r.y)
        maxX = max(maxX, r.x + r.w)
        maxY = max(maxY, r.y + r.h)
    }
    return RectPDF(x: minX, y: minY, w: maxX - minX, h: maxY - minY)
}

func asignarXObjectsAColumnas(centrosX: [Double], xobjects: [XObjectRef]) -> [[XObjectRef]] {
    var grupos = [[XObjectRef]](repeating: [], count: centrosX.count)
    guard !centrosX.isEmpty else { return grupos }
    if centrosX.count == 1 {
        grupos[0] = xobjects
        return grupos
    }
    for xo in xobjects {
        let xoCx = xo.rect.x + xo.rect.w / 2.0
        var bestIdx = 0
        var bestDist = Double.infinity
        for (i, cx) in centrosX.enumerated() {
            let d = abs(xoCx - cx)
            if d < bestDist {
                bestDist = d
                bestIdx = i
            }
        }
        grupos[bestIdx].append(xo)
    }
    // Si alguna columna quedó sin XObject pero existe un XObject compartido que solapa o es el más cercano (ej. p129)
    for i in 0..<centrosX.count {
        if grupos[i].isEmpty && !xobjects.isEmpty {
            let cx = centrosX[i]
            if let masCercano = xobjects.min(by: {
                abs(($0.rect.x + $0.rect.w / 2.0) - cx) < abs(($1.rect.x + $1.rect.w / 2.0) - cx)
            }) {
                grupos[i].append(masCercano)
            }
        }
    }
    return grupos
}

// MARK: - Procesamiento de páginas especiales y estándar

func unirLineasNombre(_ frags: [FragTexto]) -> String {
    var out = ""
    for f in frags {
        let t = limpiarTexto(f.text)
        if t.isEmpty { continue }
        if out.isEmpty {
            out = t
        } else if out.hasSuffix("-") {
            out += t
        } else {
            out += " " + t
        }
    }
    return limpiarTexto(out)
}

func esReferenciaBolso(_ s: String) -> Bool {
    let n = normalizarTexto(s)
    guard let re = try? NSRegularExpression(pattern: "^referencia\\s+\\d+$") else { return false }
    return re.firstMatch(in: n, range: NSRange(n.startIndex..., in: n)) != nil
}

func procesarPagina(
    pageNum: Int,
    frags: [FragTexto],
    xobjects: [XObjectRef],
    categoria: String,
    subcategoria: String,
    subcatSinSeparador: Bool
) -> [ProductoExtraido] {
    var baseFlags: [String] = []
    if subcatSinSeparador { baseFlags.append("subcategoria_sin_separador") }
    if subcategoria == "Bolsos" { baseFlags.append("bolsos") }

    // 1. Caso especial: Sección Bolsos (Referencias sin precio individual + banner "solo 50.000!")
    if subcategoria == "Bolsos" {
        let refFrags = frags.filter { esReferenciaBolso($0.text) }
            .sorted { $0.cx < $1.cx }
        let centros = refFrags.map { $0.cx }
        let asignados = asignarXObjectsAColumnas(centrosX: centros, xobjects: xobjects)
        return refFrags.enumerated().map { idx, rf in
            let xos = asignados[idx]
            return ProductoExtraido(
                pagina: pageNum,
                posicion: idx + 1,
                categoria: categoria,
                subcategoria: subcategoria,
                nombreCrudo: limpiarTexto(rf.text),
                presentacionCruda: "",
                precioTexto: "50.000",
                precio: 50000,
                descripcion: "",
                fotoRect: unionRect(xos.map { $0.rect }),
                xobjects: xos,
                recorteMitad: nil,
                etiquetasFoto: [],
                flags: baseFlags
            )
        }
    }

    // 2. Detectar si es página de descripción larga / diseño no columnar
    let fragsAltosGrandes = frags.filter { $0.y > 300 && $0.h >= 38 }
    let fragsPrecioTodos = frags.filter { esLineaPrecio($0.text) || esLineaPlaceholderPrecio($0.text) || esLineaPrecioCompuesto($0.text) }

    // 2a. Página con 1 producto y descripción larga (p13 Esencia dual Lula, p30 Crema facial en barra Lula, p413 Lattafa Yara, p414 Lattafa Khamrah)
    // o 1 producto con título en zona media-alta (p28 Hidratante facial con perlas Lula)
    let preciosExactos = frags.filter { esLineaPrecio($0.text) }
    if !fragsAltosGrandes.isEmpty && preciosExactos.count == 1 && fragsPrecioTodos.count == 1 {
        let precioFrag = preciosExactos[0]
        let (precioVal, _) = normalizarPrecioCrudoPDF(precioFrag.text)
        let resto = frags.filter { $0.text != precioFrag.text || abs($0.y - precioFrag.y) > 1 }
        // Determinar líneas de título vs descripción
        let maxH = resto.map { $0.h }.max() ?? 60.0
        var tituloFrags: [FragTexto] = []
        var descFrags: [FragTexto] = []

        if frags.count <= 6 {
            // Caso p28: solo título + precio + 4 fotos
            tituloFrags = resto.sorted { $0.y > $1.y }
        } else if precioFrag.x < 450 && resto.contains(where: { $0.y < 260 && $0.x < 450 }) {
            // Caso p413 / p414: título justo encima del precio (x < 450, y < 260), nota "Individual: ..." arriba y descripciones a la derecha
            tituloFrags = resto.filter { $0.x < 450 && $0.y < 260 }.sorted { $0.y > $1.y }
            let notaIzq = resto.filter { $0.x < 450 && $0.y >= 260 }.sorted { $0.y > $1.y }
            let der = resto.filter { $0.x >= 450 }.sorted {
                if abs($0.y - $1.y) > 15 { return $0.y > $1.y }
                return $0.x < $1.x
            }
            descFrags = notaIzq + der
        } else {
            // Caso p13 (título h=87 arriba en el centro) y p30 (título h=61 arriba izquierda, desc h=54.5 debajo)
            tituloFrags = resto.filter { $0.h >= maxH - 3.0 }.sorted { $0.y > $1.y }
            descFrags = resto.filter { $0.h < maxH - 3.0 }.sorted {
                // Ordenar por columna (izquierda primero, luego derecha), arriba a abajo y en la misma fila izq->der
                let colA = $0.cx < 720 ? 0 : 1
                let colB = $1.cx < 720 ? 0 : 1
                if colA != colB { return colA < colB }
                if abs($0.y - $1.y) > 12 { return $0.y > $1.y }
                return $0.x < $1.x
            }
        }

        let nombreBruto = unirLineasNombre(tituloFrags)
        let (nombreLimpio, pres) = extraerPresentacionYLimpiarNombre(nombreBruto)
        let desc = limpiarTexto(descFrags.map { $0.text }.joined(separator: " "))
        var flags = baseFlags
        if !desc.isEmpty { flags.append("pagina_descripcion") }

        return [ProductoExtraido(
            pagina: pageNum,
            posicion: 1,
            categoria: categoria,
            subcategoria: subcategoria,
            nombreCrudo: nombreLimpio,
            presentacionCruda: pres,
            precioTexto: limpiarTexto(precioFrag.text),
            precio: precioVal,
            descripcion: desc,
            fotoRect: unionRect(xobjects.map { $0.rect }),
            xobjects: xobjects,
            recorteMitad: nil,
            etiquetasFoto: [],
            flags: flags
        )]
    }

    // 2b. Página de 2 productos con texto alto/descripciones (p412 Good girl + Club de Nuit, p415 Bade'e Al Oud x2)
    if !fragsAltosGrandes.isEmpty && preciosExactos.count == 2 && frags.filter({ $0.y > 400 && $0.h >= 50 }).count >= 2 {
        let preciosOrd = preciosExactos.sorted { $0.cx < $1.cx }
        let splitX = (preciosOrd[0].cx + preciosOrd[1].cx) / 2.0
        let col0 = frags.filter { $0.cx < splitX }.sorted { $0.y > $1.y }
        let col1 = frags.filter { $0.cx >= splitX }.sorted { $0.y > $1.y }
        let cols = [col0, col1]
        let fotoCompartida = (xobjects.count == 1)
        var out: [ProductoExtraido] = []

        for (idx, col) in cols.enumerated() {
            let pFrag = preciosOrd[idx]
            let (pVal, _) = normalizarPrecioCrudoPDF(pFrag.text)
            let otros = col.filter { $0.text != pFrag.text || abs($0.y - pFrag.y) > 1 }.sorted { $0.y > $1.y }

            // Detectar si hay un salto vertical (> 65 pt) separando título de descripción (como en p415)
            var tituloLines: [FragTexto] = []
            var descLines: [FragTexto] = []
            var enDesc = false
            for (k, f) in otros.enumerated() {
                if k > 0 && !enDesc {
                    let gap = otros[k - 1].y - f.y
                    if gap > 65.0 { enDesc = true }
                }
                if enDesc { descLines.append(f) } else { tituloLines.append(f) }
            }

            let nombreBruto = unirLineasNombre(tituloLines)
            let (nombreLimpio, pres) = extraerPresentacionYLimpiarNombre(nombreBruto)
            let desc = limpiarTexto(descLines.map { $0.text }.joined(separator: " "))

            let xos: [XObjectRef]
            let mitad: String?
            if fotoCompartida {
                xos = xobjects
                mitad = (idx == 0) ? "izq" : "der"
            } else {
                // Para p412: imágenes a la izquierda de splitX (o x < 800) pertenecen a col 0, resto a col 1
                xos = xobjects.filter { xo in
                    let xoCx = xo.rect.x + xo.rect.w / 2.0
                    return (idx == 0) ? (xoCx < 800) : (xoCx >= 800)
                }
                mitad = nil
            }

            var flags = baseFlags
            if !desc.isEmpty { flags.append("pagina_descripcion") }
            if fotoCompartida { flags.append("foto_compartida") }

            out.append(ProductoExtraido(
                pagina: pageNum,
                posicion: idx + 1,
                categoria: categoria,
                subcategoria: subcategoria,
                nombreCrudo: nombreLimpio,
                presentacionCruda: pres,
                precioTexto: limpiarTexto(pFrag.text),
                precio: pVal,
                descripcion: desc,
                fotoRect: unionRect(xos.map { $0.rect }),
                xobjects: xos,
                recorteMitad: mitad,
                etiquetasFoto: [],
                flags: flags
            ))
        }
        return out
    }

    // 3. Layout estándar columnar (1, 2, 3 o 4 productos con foto arriba y texto abajo)
    // Separar texto de zona inferior (producto) de anotaciones superpuestas sobre fotos (y > 295)
    var zonaInferior: [FragTexto] = []
    var notasSobreFoto: [FragTexto] = [] // ej. p222 "NO INCLUYE LIP OIL / SOLO ES EL CHARM"
    var etiquetasSobreFoto: [FragTexto] = []

    for f in frags {
        if f.y <= 295 {
            zonaInferior.append(f)
        } else if f.h >= 55 && f.y <= 400 && normalizarTexto(f.text).contains("no incluye") || normalizarTexto(f.text).contains("solo es") {
            notasSobreFoto.append(f)
        } else {
            etiquetasSobreFoto.append(f)
        }
    }

    // Detectar anclas de columna (precios, placeholders xxx/zxx/averiguar precio, o precios compuestos)
    let anclasBrutas = zonaInferior.filter {
        esLineaPrecio($0.text) || esLineaPlaceholderPrecio($0.text) || esLineaPrecioCompuesto($0.text)
    }.sorted { $0.cx < $1.cx }

    // Fusionar anclas que estén en la misma columna (|cx1 - cx2| < 160, ej. "averigua"+"r precio", "400ML-38.000"+"100ML-16.000", "40.000"+"Mini-19.000")
    var clustersAncla: [[FragTexto]] = []
    for a in anclasBrutas {
        if let last = clustersAncla.last {
            let avgCx = last.map { $0.cx }.reduce(0, +) / Double(last.count)
            if abs(a.cx - avgCx) < 160.0 {
                clustersAncla[clustersAncla.count - 1].append(a)
                continue
            }
        }
        clustersAncla.append([a])
    }

    // Si por alguna razón no hubo anclas (fallback defensivo), agrupar toda la zona inferior por X
    if clustersAncla.isEmpty && !zonaInferior.isEmpty {
        let ord = zonaInferior.sorted { $0.cx < $1.cx }
        var gruposX: [[FragTexto]] = []
        for f in ord {
            if let last = gruposX.last {
                let avgCx = last.map { $0.cx }.reduce(0, +) / Double(last.count)
                if abs(f.cx - avgCx) < 200.0 {
                    gruposX[gruposX.count - 1].append(f)
                    continue
                }
            }
            gruposX.append([f])
        }
        clustersAncla = gruposX
    }

    let centrosX = clustersAncla.map { grp in
        grp.map { $0.cx }.reduce(0, +) / Double(grp.count)
    }

    var fragsPorCol = [[FragTexto]](repeating: [], count: centrosX.count)
    for f in zonaInferior {
        var bestIdx = 0
        var bestDist = Double.infinity
        for (i, cx) in centrosX.enumerated() {
            let d = abs(f.cx - cx)
            if d < bestDist {
                bestDist = d
                bestIdx = i
            }
        }
        fragsPorCol[bestIdx].append(f)
    }

    // Asignar notas sobre foto y etiquetas sobre foto a la columna más cercana
    var notasPorCol = [[FragTexto]](repeating: [], count: centrosX.count)
    for nf in notasSobreFoto {
        if let bestIdx = centrosX.indices.min(by: { abs(centrosX[$0] - nf.cx) < abs(centrosX[$1] - nf.cx) }) {
            notasPorCol[bestIdx].append(nf)
        }
    }
    var etiqPorCol = [[String]](repeating: [], count: centrosX.count)
    for ef in etiquetasSobreFoto {
        if let bestIdx = centrosX.indices.min(by: { abs(centrosX[$0] - ef.cx) < abs(centrosX[$1] - ef.cx) }) {
            etiqPorCol[bestIdx].append(limpiarTexto(ef.text))
        }
    }

    let xobjPorCol = asignarXObjectsAColumnas(centrosX: centrosX, xobjects: xobjects)
    var resultado: [ProductoExtraido] = []

    for i in 0..<centrosX.count {
        let col = fragsPorCol[i].sorted { $0.y > $1.y }
        var nombreFrags: [FragTexto] = []
        var preciosCol: [FragTexto] = []
        var placeholdersCol: [FragTexto] = []
        var compuestosCol: [FragTexto] = []

        for f in col {
            if esLineaPrecio(f.text) {
                preciosCol.append(f)
            } else if esLineaPlaceholderPrecio(f.text) {
                placeholdersCol.append(f)
            } else if esLineaPrecioCompuesto(f.text) {
                compuestosCol.append(f)
            } else {
                nombreFrags.append(f)
            }
        }

        // Unir líneas de nombre (de arriba a abajo; si hay 2 en la misma Y, izquierda a derecha)
        nombreFrags.sort {
            if abs($0.y - $1.y) > 12 { return $0.y > $1.y }
            return $0.x < $1.x
        }
        let nombreBruto = unirLineasNombre(nombreFrags)
        var (nombreLimpio, pres) = extraerPresentacionYLimpiarNombre(nombreBruto)

        var precioTexto = ""
        var precioVal: Int? = nil
        var descPartes: [String] = []
        var flags = baseFlags

        if let p0 = preciosCol.first {
            precioTexto = limpiarTexto(p0.text)
            let (val, ruidoso) = normalizarPrecioCrudoPDF(precioTexto)
            precioVal = val
            if ruidoso { flags.append("precio_formato_ruidoso") }
            if !compuestosCol.isEmpty {
                // Ej. p133: 40.000 + Mini-19.000
                let extras = compuestosCol.map { limpiarTexto($0.text) }.joined(separator: " · ")
                descPartes.append("Otras versiones: \(extras)")
                flags.append("multi_precio")
            }
        } else if !compuestosCol.isEmpty {
            // Ej. p57: 400ML-38.000 y 100ML-16.000
            let primero = limpiarTexto(compuestosCol[0].text)
            let partes = primero.components(separatedBy: "-")
            if partes.count == 2 {
                if pres.isEmpty { pres = limpiarTexto(partes[0]) }
                precioTexto = limpiarTexto(partes[1])
                precioVal = normalizarPrecioCrudoPDF(precioTexto).valor
            }
            descPartes.append("Presentaciones: " + compuestosCol.map { limpiarTexto($0.text) }.joined(separator: " · "))
            flags.append("multi_precio")
        } else if !placeholdersCol.isEmpty {
            precioTexto = limpiarTexto(placeholdersCol.map { $0.text }.joined(separator: " "))
            precioVal = nil
            flags.append("sin_precio_original")
        } else {
            flags.append("sin_precio_original")
        }

        if !notasPorCol[i].isEmpty {
            let nota = limpiarTexto(notasPorCol[i].sorted { $0.y > $1.y }.map { $0.text }.joined(separator: " "))
            descPartes.append(nota)
        }

        let xos = xobjPorCol[i]
        resultado.append(ProductoExtraido(
            pagina: pageNum,
            posicion: i + 1,
            categoria: categoria,
            subcategoria: subcategoria,
            nombreCrudo: nombreLimpio,
            presentacionCruda: pres,
            precioTexto: precioTexto,
            precio: precioVal,
            descripcion: descPartes.joined(separator: " | "),
            fotoRect: unionRect(xos.map { $0.rect }),
            xobjects: xos,
            recorteMitad: nil,
            etiquetasFoto: etiqPorCol[i],
            flags: flags
        ))
    }

    return resultado
}

// MARK: - Main

guard CommandLine.arguments.count >= 3 else {
    fputs("Uso: extraer <ruta_pdf> <salida_json>\n", stderr)
    exit(1)
}

let pdfPath = CommandLine.arguments[1]
let outPath = CommandLine.arguments[2]
let t0 = Date()

guard let doc = PDFDocument(url: URL(fileURLWithPath: pdfPath)) else {
    fputs("Error: no se pudo abrir el PDF en \(pdfPath)\n", stderr)
    exit(1)
}

var categoriaActual = ""
var subcategoriaActual = ""
var paginasSeccionOMenu = 0
var paginasProducto = 0
var productos: [ProductoExtraido] = []

// Seguimiento por subcategoría en el orden exacto del PDF
var ordenSecciones: [(String, String)] = []
var secPaginas: [String: Int] = [:]
var secProductos: [String: Int] = [:]
var secPreciosTexto: [String: Int] = [:]

func claveSec(_ c: String, _ s: String) -> String { "\(c)||\(s)" }
func registrarSeccion(_ c: String, _ s: String) {
    let k = claveSec(c, s)
    if secPaginas[k] == nil {
        ordenSecciones.append((c, s))
        secPaginas[k] = 0
        secProductos[k] = 0
        secPreciosTexto[k] = 0
    }
}

let totalPaginas = doc.pageCount

for idx in 0..<totalPaginas {
    autoreleasepool {
        guard let page = doc.page(at: idx) else { return }
        let pageNum = idx + 1

        // Página 1: portada compartida, se omite por completo
        if pageNum == 1 {
            paginasSeccionOMenu += 1
            return
        }

        let frags = extraerFragmentos(de: page)
        let textoCompletoNorm = normalizarTexto(frags.map { $0.text }.joined(separator: " "))

        // Páginas de menú ("DA CLICK SOBRE EL BANER...")
        if textoCompletoNorm.contains("da click sobre el baner") {
            paginasSeccionOMenu += 1
            return
        }

        // Páginas separadoras de categoría o subcategoría
        let maxH = frags.map { $0.h }.max() ?? 0
        let tienePrecio = frags.contains { esLineaPrecio($0.text) || esLineaPlaceholderPrecio($0.text) }
        if !tienePrecio && maxH >= 120 {
            let tituloSinVolver = normalizarTexto(
                frags
                    .filter { !normalizarTexto($0.text).contains("volver al inicio") }
                    .sorted { $0.y > $1.y }
                    .map { $0.text }
                    .joined(separator: " ")
            )
            if let def = mapaSecciones[tituloSinVolver] {
                categoriaActual = def.categoria
                subcategoriaActual = def.subcategoria
                if !subcategoriaActual.isEmpty {
                    registrarSeccion(categoriaActual, subcategoriaActual)
                }
            } else {
                fputs("Aviso: separador no reconocido en p\(pageNum): '\(tituloSinVolver)'\n", stderr)
            }
            paginasSeccionOMenu += 1
            return
        }

        // Página de producto
        paginasProducto += 1
        var subcatUsada = subcategoriaActual
        var sinSeparador = false
        if subcatUsada.isEmpty && categoriaActual == "Accesorios" {
            // p458–p459 aparecen entre menú de Accesorios (p457) y "ESPEJOS Y VENTILADORES" (p460)
            subcatUsada = "Espejos y ventiladores"
            sinSeparador = true
        }
        registrarSeccion(categoriaActual, subcatUsada)
        let k = claveSec(categoriaActual, subcatUsada)
        secPaginas[k, default: 0] += 1

        // Conteo independiente de precios/placeholders/referencias en la página para validación cruzada
        let preciosContados: Int
        if subcatUsada == "Bolsos" {
            preciosContados = frags.filter { esReferenciaBolso($0.text) }.count
        } else {
            // Contar clusters de precio/placeholder/compuesto
            let anc = frags.filter {
                $0.y <= 600 && (esLineaPrecio($0.text) || esLineaPlaceholderPrecio($0.text) || esLineaPrecioCompuesto($0.text))
            }.sorted { $0.cx < $1.cx }
            var cnt = 0
            var lastCx = -999.0
            for a in anc {
                if abs(a.cx - lastCx) >= 160.0 {
                    cnt += 1
                    lastCx = a.cx
                }
            }
            preciosContados = cnt
        }
        secPreciosTexto[k, default: 0] += preciosContados

        let xobjects = extraerXObjects(de: page)
        let extraidos = procesarPagina(
            pageNum: pageNum,
            frags: frags,
            xobjects: xobjects,
            categoria: categoriaActual,
            subcategoria: subcatUsada,
            subcatSinSeparador: sinSeparador
        )

        productos.append(contentsOf: extraidos)
        secProductos[k, default: 0] += extraidos.count
    }
}

let seccionesResumen = ordenSecciones.map { (cat, sub) -> ResumenSeccion in
    let k = claveSec(cat, sub)
    return ResumenSeccion(
        categoria: cat,
        subcategoria: sub,
        paginasProducto: secPaginas[k, default: 0],
        productosExtraidos: secProductos[k, default: 0],
        preciosEnTexto: secPreciosTexto[k, default: 0]
    )
}

let salida = SalidaExtraccion(
    pdf: pdfPath,
    totalPaginas: totalPaginas,
    paginasSeccionOMenu: paginasSeccionOMenu,
    paginasProducto: paginasProducto,
    totalProductos: productos.count,
    secciones: seccionesResumen,
    productos: productos
)

let outURL = URL(fileURLWithPath: outPath)
try FileManager.default.createDirectory(at: outURL.deletingLastPathComponent(), withIntermediateDirectories: true)
let encoder = JSONEncoder()
encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
let jsonData = try encoder.encode(salida)
try jsonData.write(to: outURL)

let elapsed = Date().timeIntervalSince(t0)
fputs(String(format: "Extracción completada en %.2fs: %d páginas (%d sección/menú, %d producto) → %d productos en %d subcategorías.\n",
             elapsed, totalPaginas, paginasSeccionOMenu, paginasProducto, productos.count, seccionesResumen.count), stderr)
