// Generated literal dynamic imports: only the requested family.
import type { Painter } from "../vectorScene"
export async function loadPainter(family:string):Promise<Painter> {
  switch(family) {
    case "base": return (await import("./base")).paint
    case "R": return (await import("./R")).paint
    case "L": return (await import("./L")).paint
    case "T": return (await import("./T")).paint
    case "G": return (await import("./G")).paint
    case "P": return (await import("./P")).paint
    case "U": return (await import("./U")).paint
    case "H": return (await import("./H")).paint
    case "K": return (await import("./K")).paint
    case "S": return (await import("./S")).paint
    case "Q": return (await import("./Q")).paint
    case "N": return (await import("./N")).paint
    case "J": return (await import("./J")).paint
    case "O": return (await import("./O")).paint
    case "V": return (await import("./V")).paint
    case "Z": return (await import("./Z")).paint
    case "X": return (await import("./X")).paint
    case "M": return (await import("./M")).paint
    case "Y": return (await import("./Y")).paint
    case "I": return (await import("./I")).paint
    case "W": return (await import("./W")).paint
    case "A": return (await import("./A")).paint
    case "B": return (await import("./B")).paint
    case "C": return (await import("./C")).paint
    case "D": return (await import("./D")).paint
    case "E": return (await import("./E")).paint
    case "F": return (await import("./F")).paint
    default: throw new Error("Unsupported style family")
  }
}
