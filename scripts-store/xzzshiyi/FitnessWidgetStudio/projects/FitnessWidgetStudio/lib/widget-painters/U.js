// Generated dependency closure for U; do not hand edit.
const H = 524 / 3, W = 1116 / 3;
const painters = Object.create(null);
const tags = ['步数', '睡眠', '饮水'], units = ['步', '小时', '毫升'];
let labelPool;
const txt = (x, y, v, size, fill, weight = 500, align = 'start', family = 'ui', more = '', rotation = 0, maxWidth = 0) => {
    const id = labelPool.length;
    labelPool.push({ x, y, text: String(v), size, fill, weight, align, family,
    tracking: Number(/letter-spacing="([^"]+)"/.exec(more)?.[1] || 0), italic: more.includes('italic'), rotation, maxWidth });
    return '\x01' + id + '\x02';
};
function signature(cx, cy, p, avail, vertical = false, size = 13.1, stroke = line) {
    if (!p.hasCaption)
        return '';
    const tw = size * 4.56, len = Math.min(15, (avail - tw) / 2 - 5);
    let s = txt(cx, cy + (vertical ? 0 : size * .30), '@caption', size, p.muted, 400, 'middle', 'book', 'italic', vertical ? -90 : 0, tw);
    if (len >= 3)
        for (const a of [-1, 1]) {
            const d = a * (tw / 2 + 4), e = d + a * len;
            s += vertical ? stroke(cx, cy + d, cx, cy + e, p.muted, .76, .64) : stroke(cx + d, cy, cx + e, cy, p.muted, .76, .64);
        }
    return s;
}
const rep = (n, f) => {
    let out = '';
    // Match Array.from's conversion of finite fractional/negative lengths.
    for (let i = 0, end = Math.floor(n); i < end; ++i) {
        const fragment = f(i);
        if (fragment != null) out += fragment;
    }
    return out;
};
const mix = (a, b, t) => '#' + [1, 3, 5].map(k => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const line = (x, y, X, Y, c, w = 1, o = 1) => `<path d="M${x} ${y}L${X} ${Y}" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round" fill="none"/>`;
const cir = (x, y, r, c, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
const box = (x, y, w, h, r, c, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity="${o}"/>`;
const pt = (x, y, r, ang) => [x + Math.sin(ang) * r, y - Math.cos(ang) * r];
const pi = Math.PI;
function arc(x, y, r, start, len, c, w, cap = 'round') {
    if (len >= pi * 2 - .00001)
        return cir(x, y, r, 'none', `stroke="${c}" stroke-width="${w}"`);
    if (len <= 0)
        return '';
    const a = pt(x, y, r, start), b = pt(x, y, r, start + len);
    return `<path d="M${a.join(' ')}A${r} ${r} 0 ${len > pi ? 1 : 0} 1 ${b.join(' ')}" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" fill="none"/>`;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const shortVal = v => v === null ? '—' : String(v);
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const svgInk = { line, box, dot, arc };
function faithfulPlot(z) {
    const { line, box, dot } = z.pen || svgInk;
    const { p, series } = z, x = 203.2, w = 152.6;
    if (!z.med)
        return '';
    let out = '';
    for (let i = 0; i < 3; i++) {
        const y = 28 + i * 48.8, top = y + 6.5, h = i === 2 ? 9 : 22.6, s = series[i], peak = Math.max(i === 0 ? 360 : i === 1 ? 30 : 1, ...s), c = p.acc[i];
        out += label(x, y, tags[i], 11.6, p.ink, 600);
        out += rep(25, k => line(x + w * k / 24, top, x + w * k / 24, top + h, p.muted, k % 6 ? .36 : .61, k % 6 ? .17 : .42));
        out += rep(s.length, j => {
            const X = x + (j + .5) * w / s.length, a = s[j], bot = top + h;
            if (!a)
                return i === 2 ? '' : dot(X, bot - .3, .86, c, .29);
            if (i === 2)
                return dot(X, top + h / 2, 2.5, c);
            const L = Math.max(2.35, h * a / peak);
            return box(X - 1.11, bot - L, 2.22, L, 1.04, c);
        });
    }
    return out + rep(4, i => label(x + i * w * .25, 155.6, i * 6 + '时', 10.9, p.muted, 600));
}
const tuneBase = [0, -1, 0, 0, 0];
const rimSize = [5.15, 2.92, 3.8, 3.15, 4.55, 5.1];
function closeRings(z, k) {
    const { line, dot, arc } = z.pen || svgInk;
    const { p, r } = z, x = 41, y = 41;
    const [weight, gap, , , opacity] = z.opt.tune || tuneBase;
    const pen = weight ? weight * .1 : rimSize[k];
    const cut = gap === -1 ? (k === 4 ? .46 * pi : 0) : gap * pi / 180;
    const begin = cut ? pi + cut * .5 : 0, extent = 2 * pi - cut;
    if (k === 5)
        return rep(3, i => {
            let h = 28 + i * 12.5, a = r[i] || 0, c = p.acc[i];
            return line(20, h, 62, h, opacity ? mix(p.bg, c, opacity / 100) : p.pale[i], pen) + (a ? line(20, h, 20 + 42 * a, h, c, pen * .8431372549) : '') +
                (a ? halo(20 + 42 * a, h, 2.88, c, p.bg, .87) : '');
        });
    return rep(3, i => {
        let rr = 21.9 - i * 6.69, sw = pen, a = r[i] || 0, c = p.acc[i];
        if (k === 3) {
            const n = [24, 18, 10][i];
            return rep(n, j => {
                const dt = extent / n, t = begin + j * dt + dt * .08, g = dt * .83;
                return arc(x, y, rr, t, g, mix(p.bg, c, opacity ? opacity / 100 : .244), sw, 'butt') + (a * n > j ? arc(x, y, rr, t, clamp(a * n - j) * g, c, sw, 'butt') : '');
            }) + (a > 0 && a < .015 ? dot(...pt(x, y, rr, begin), 1.05, c) : '');
        }
        let start = begin, span = extent;
        const track = opacity ? mix(p.bg, c, opacity / 100) : k === 0 ? mix(p.bg, c, p.dark ? .29 : .287) : mix(p.bg, c, p.dark ? .245 : .214);
        const ink = k === 2 ? mix(c, p.ink, .22) : c;
        // Invoke in paint order for both SVG strings and recorded Canvas paths.
        const base = arc(x, y, rr, start, span, track, sw);
        let prog = a ? arc(x, y, rr, start, span * a, ink, sw) : '';
        if (a > 0 && k === 1)
            prog += halo(...pt(x, y, rr, start + span * a), 2.48, ink, p.bg, .84);
        if (a > 0 && k === 2)
            prog += dot(...pt(x, y, rr, start + span * a), 2.72, p.bg) + dot(...pt(x, y, rr, start + span * a), 1.5, ink);
        return base + prog;
    });
}
function closeRow(z, k, i) {
    const { p, v } = z, x = 16, y = 95.2 + 28.25 * i;
    const v0 = shortVal(v[i]), goal = String(z.goals[i]), unit = units[i];
    const accent = p.read[i], mute = p.muted;
    const valWeight = k === 0 ? 600 : k === 3 ? 500 : 610;
    const textMode = z.opt.tune?.[2] || 0;
    let valColor = v[i] === null && k !== 0 ? mute : [accent, p.ink, p.ink, accent, p.ink, p.ink][k];
    let unitColor = k === 0 ? accent : k === 4 ? p.read[i] : mute;
    const unitSize = k === 0 ? 12.85 : 11.7, unitW = unitSize * unit.length;
    const full = k === 0 || k === 2, unitX = 154 - unitW, tail = goal.length * .58 + .51;
    const valW = v0 === '—' ? 1.04 : v0.length * .575 - (v0.includes('.') ? .26 : 0);
    const sz = full ? Math.min(k === 2 ? 19.5 : 20.8, (unitX - x - 7) / (tail + valW)) : Math.min(21, (unitX - x - 6 - tail * 13.25) / valW);
    const szG = full ? sz : 13.25;
    const gx = k === 4 ? unitX - szG * tail - 4 : x + Math.min(unitX - x - szG * tail - 4, sz * valW + (full ? .92 : 3.5));
    const ux = k === 4 ? unitX : Math.min(unitX, gx + tail * szG + 2.5);
    let slashC = k === 3 ? p.read[i] : k === 0 ? accent : mute;
    let goalC = k === 0 ? accent : mute;
    if (textMode) {
        goalC = unitColor = slashC = mute;
        valColor = v[i] === null ? mute : p.ink;
        if (textMode === 2 && v[i] !== null)
            valColor = accent;
        if (textMode === 3)
            valColor = goalC = unitColor = slashC = accent;
        if (textMode === 4)
            unitColor = accent;
        if (textMode === 5 && i === 0 && v[i] !== null)
            valColor = accent;
        if (textMode === 6)
            valColor = goalC = unitColor = slashC = p.ink;
    }
    return `<g data-close="${i}">` +
        txt(x, y, v0, sz, valColor, valWeight, 'start', 'num', 'letter-spacing="-.46"') +
        txt(gx, y, '/', szG, slashC, k === 0 ? 600 : 500, 'start', 'num') +
        txt(gx + szG * .433, y, goal, szG, goalC, k === 0 ? 600 : 500, 'start', 'num', 'letter-spacing="-.24"') +
        label(ux, y - .15, unit, unitSize, unitColor, k === 0 ? 600 : 500) + '</g>';
}
painters.U = (z, k) => closeRings(z, k) + (z.med ? signature(166.9, 87.3, z.p, 94, true, 13.5, z.pen?.line) : signature(115.4, 41, z.p, 78, false, 13.3, z.pen?.line)) +
    rep(3, i => closeRow(z, k, i)) + faithfulPlot(z);
export function paint(request) {
    const { family, index, medium, palette, values, ratios, series, hasCaption, clear } = request;
    const p = { ...palette, hasCaption };
    const z = { id: 'fw', med: medium, w: medium ? W : H, p, v: values, r: ratios, goals: request.goals, targets: request.targets, series, opt: {}, clear, pen: request.pen };
    const prior = labelPool;
    const pool = [];
    labelPool = pool;
    try {
        const raw = painters[family](z, index);
        const labels = [];
        const shapes = raw.replace(/\x01(\d+)\x02/g, (_, id) => { labels.push(pool[+id]); return ''; });
        return { shapes, labels };
    } finally {
        // Restore if an inner paint re-entered synchronously; do not retain this scene.
        labelPool = prior;
    }
}
