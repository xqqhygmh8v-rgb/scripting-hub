// 主题文件是数据。只接收本地几何图形和内部渐变，不加载链接、字体、样式或事件。
const shapes = new Set("svg g defs linearGradient radialGradient stop rect path circle ellipse line polyline polygon".split(" "))
const numbers = new Set("offset stop-opacity stroke-dashoffset stroke-dasharray stroke-width stroke-opacity fill-opacity stroke-miterlimit opacity x y x1 y1 x2 y2 cx cy fx fy r rx ry width height viewBox".split(" "))
function allowed(k:string,v:string) {
  if(numbers.has(k))return /^[-+0-9eE.% ,]+$/.test(v) && v.length<512
  if(k==="xmlns")return v==="http://www.w3.org/2000/svg"
  if(k==="id")return /^[a-zA-Z][a-zA-Z0-9_-]{0,99}$/.test(v)
  if(k==="d"||k==="points")return /^[-aAcChHlLmMqQsStTvVzZeE+0-9.,\s]*$/.test(v)
  if(k==="fill"||k==="stroke"||k==="stop-color")return /^(?:none|transparent|currentColor|black|white|#[A-Fa-f0-9]{3,8}|url\(#[a-zA-Z][a-zA-Z0-9_-]{0,99}\))$/.test(v)
  if(k==="transform"||k==="gradientTransform")return v.length<512&&/^(?:(?:translate|rotate|scale|matrix|skewX|skewY)\([-0-9,.+eE ]+\)[, ]*)+$/.test(v)
  if(k==="gradientUnits")return /^(userSpaceOnUse|objectBoundingBox)$/.test(v)
  if(k==="preserveAspectRatio")return /^(none|xMidYMid meet)$/.test(v)
  if(k==="fill-rule"||k==="clip-rule")return /^(evenodd|nonzero)$/.test(v)
  return (k==="stroke-linejoin"||k==="stroke-linecap")&&/^(round|square|butt|bevel|miter)$/.test(v)
}
export function safeVector(s:unknown):s is string {
  if(typeof s!=="string"||s.length>102400||/[&\\\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))return false
  const stack:string[]=[]
  const tags=/\s*<(\/?)([a-zA-Z]+)([^<>]*?)(\/?)>/gy
  const attr=/\s+([a-zA-Z0-9-]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/gy
  let pos=0,count=0
  while(pos<s.length){
    const m=tags.exec(s)
    if(!m)return !stack.length&&s.slice(pos).trim()===""
    if(++count>2200||!shapes.has(m[2]))return false
    pos=tags.lastIndex
    const body=m[3].trimEnd()
    if(m[1]){if(m[4]||body||stack.pop()!==m[2])return false;continue}
    attr.lastIndex=0
    const seen=new Set<string>()
    while(attr.lastIndex<body.length){
      const a=attr.exec(body)
      if(!a||seen.has(a[1])||!allowed(a[1],a[2]??a[3]))return false
      seen.add(a[1])
    }
    if(!m[4]&&stack.push(m[2])>20)return false
  }
  return !stack.length
}
