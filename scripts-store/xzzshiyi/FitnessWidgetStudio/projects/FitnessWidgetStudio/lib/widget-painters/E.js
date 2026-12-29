// Generated dependency closure for E; do not hand edit.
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
const line = (x, y, X, Y, c, w = 1, o = 1) => `<path d="M${x} ${y}L${X} ${Y}" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round" fill="none"/>`;
const cir = (x, y, r, c, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
const box = (x, y, w, h, r, c, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity="${o}"/>`;
const paths = [
    '<circle cx="14.6" cy="3.2" r="2.05" fill="currentColor" stroke="none"/><path d="m5.2 12 1.4-3.5 5.1-2.1 3.2 4.6 3.7 1.05M11.7 6.4 10 13l4.4 3.2 1.5 5.1M10 13l-1.8 4.9L4.1 21"/>',
    '<path d="M19.9 15.6A9.1 9.1 0 0 1 8.25 3.85 9 9 0 1 0 19.9 15.6Z"/><path d="M16.2 3.7v5.5m-2.75-2.75h5.5" stroke-width="1.65"/>',
    '<path d="M12 2.2C9.6 6 5.3 10.3 5.3 14.4a6.7 6.7 0 0 0 13.4 0C18.7 10.3 14.4 6 12 2.2Z"/><path d="M8.6 14.6a3.8 3.8 0 0 0 2.1 3.2" stroke-width="1.6"/>'
];
function icon(i, x, y, s, c) {
    return `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2">${paths[i].replaceAll('currentColor', c)}</g>`;
}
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
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
function clip(n, id, shape, contents) { const k = n.id + id; return `<defs><clipPath id="${k}">${shape}</clipPath></defs><g clip-path="url(#${k})">${contents}</g>`; }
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
function progressDash(ratio, length) {
    return ratio >= 1 ? '' : `stroke-dasharray="${length * ratio} ${length + 1}"`;
}
function dialPath(z, i, length, lineW, shape) {
    const { p, r } = z, done = r[i] || 0;
    return `<path fill="none" stroke="${p.pale[i]}" stroke-width="${lineW}" d="${shape}" stroke-linecap="round" stroke-linejoin="round"/>` +
        (done ? `<path d="${shape}" fill="none" stroke="${p.acc[i]}" stroke-linecap="round" stroke-width="${lineW}" stroke-linejoin="round" ${progressDash(done, length)}/>` : '');
}
function sealMark(z, k) {
    const { p, r } = z;
    const track = (i, d, width, length) => dialPath(z, i, length, width, d);
    if (k === 0)
        return rep(3, i => {
            const y = 33 + i * 12.4;
            return track(i, `M20 ${y}L41 ${y - 11}L62 ${y}`, 5.3, 2 * Math.hypot(21, 11));
        });
    if (k === 1)
        return rep(3, i => {
            const x = 26 + 15 * i;
            return icon(i, x, 58, 12, p.read[i]) + track(i, `M${x - 4} 45l8 -23`, 7.55, Math.hypot(8, 23));
        });
    if (k === 2)
        return rep(3, i => rep(3, j => {
            const x = 18 + 16 * j, y = 18 + 16 * i, t = clamp((r[i] || 0) * 3 - j), mask = box(x, y, 13.8, 13.8, 3.7, p.pale[i]);
            return mask + (t ? clip(z, 'stamp' + i + j, mask, box(x, y, Math.max(.83, t * 13.8), 13.8, 0, p.acc[i])) : '');
        }));
    if (k === 3)
        return rep(3, i => {
            const x = 20 + 14.4 * i;
            return track(i, `M${x + 6} 19q-10 11 0 22t0 22`, 5.5, Math.hypot(20, 22) + 24.2 * Math.asinh(10 / 11));
        });
    if (k === 4)
        return rep(3, i => {
            const x = 20 + i * 7, y = 54 + i * 5, R = 20.5 - 7 * i;
            return track(i, `M${x} ${y}V40a${R} ${R} 0 0 1 ${R * 2} 0v${14 + 5 * (2 - i)}`, 3.3, 38 + pi * R);
        });
    return rep(3, i => {
        const angle = (i - 1) * 49, t = r[i] || 0;
        const mark = pathD('M0 0C-11 -14 -8 -24 0 -33C8 -24 11 -14 0 0', p.pale[i]);
        const bounds = clip(z, 'pod' + i, mark, box(-10, -33 * t, 20, t * 33, 0, p.acc[i]));
        return mov(41, 54, mark + bounds + line(0, 0, 0, -17, p.bg, .77), ` rotate(${angle})`);
    }) + line(41, 57, 41, 64, p.muted, 1.12);
}
painters.E = (z, k) => sealMark(z, k) + (z.med ? signature(166.9, 87.3, z.p, 94, true, 13.5) : signature(115.4, 41, z.p, 78, false, 13.3)) +
    rep(3, i => closeRow(z, 1, i)) + faithfulPlot(z);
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
