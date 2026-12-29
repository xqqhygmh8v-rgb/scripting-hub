// Generated dependency closure for O; do not hand edit.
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
const lum = hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16) / 255)
    .map(s => s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4)
    .reduce((a, s, i) => a + s * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
const minContrast = (fg, ...bg) => Math.min(...bg.map(b => contrast(fg, b)));
function deepen(fg, back, target, towards) {
    if (minContrast(fg, ...back) >= target)
        return fg;
    let lo = 0, hi = 1;
    for (let i = 0; i < 10; i++) {
        let v = (lo + hi) / 2;
        if (minContrast(mix(fg, towards, v), ...back) < target)
            lo = v;
        else
            hi = v;
    }
    return mix(fg, towards, hi);
}
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const spin = (x, y, t, s) => `<g transform="rotate(${t} ${x} ${y})">${s}</g>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function lineProgress(p, i, r, x, y, w, h = 3.4, tint = false) {
    const off = tint ? p.pale[i] : p.line;
    return box(x, y, w, h, h / 2, off) + (r ? box(x, y, Math.max(r * w, h), h, h / 2, p.acc[i]) : '');
}
function clip(n, id, shape, contents) { const k = n.id + id; return `<defs><clipPath id="${k}">${shape}</clipPath></defs><g clip-path="url(#${k})">${contents}</g>`; }
function shortSize(v, cap, max) {
    const chars = String(v ?? '—');
    let w = chars === '—' ? 1 : chars.length * .588 - (chars.includes('.') ? .29 : 0);
    return Math.min(cap, max / w);
}
function pairValue(z, i, x, y, w = 104, h = 19, accent = false, fit = false, face = 'num') {
    const { p, v } = z, goal = z.goals[i], c = v[i] === null ? p.muted : accent ? p.read[i] : p.ink;
    const goalFont = w < 101 ? 10 : 10.9;
    const tail = goalFont * (String(goal).length * .61 + .63 + units[i].length + .14);
    const sz = shortSize(v[i], v[i] === null ? h * .78 : h, w - tail - 4);
    const string = '/ ' + goal + ' ' + units[i];
    let end = x + w;
    if (fit) {
        const val = shortVal(v[i]);
        end = Math.min(end, x + (val === '—' ? 1 : val.length * .57 - (val.includes('.') ? .286 : 0)) * sz + tail + 6);
    }
    return `<g data-pair="${i}">${numeral(x, y, v[i], sz, c, 'start', 600, face)}${label(end, y - .25, string, goalFont, p.muted, 500, 'end')}</g>`;
}
function tinyUnit(z, i, x, y, width = 44, sz = 15) {
    const { p, v } = z;
    return numeral(x, y, v[i], shortSize(v[i], sz, width), p.ink, 'middle') + label(x, y + 14, '/ ' + z.goals[i] + units[i], 9.1, p.muted, 500, 'middle');
}
function legend(z, rows = [92, 121, 150], x = 16, w = 142, opts = {}) {
    const { p } = z;
    return rep(3, i => {
        const y = rows[i];
        const dotOnly = opts.type === 'dot', narrow = opts.type === 'icons';
        const dx = dotOnly ? 11 : narrow ? 19 : 27;
        const start = dotOnly ? cir(x + 2.8, y - 5.5, 2.42, p.acc[i]) : narrow ? icon(i, x + 6.5, y - 5, 14, p.read[i]) : label(x, y - 1.25, tags[i], 10.5, p.read[i], 600);
        return start + pairValue(z, i, x + dx, y, w - dx, opts.size || 18.6, opts.ink, opts.tight, opts.face);
    });
}
function hourly(z, i, x, y, w, h, kind = 'sticks', guides = 1) {
    const { p, series } = z, v = series[i], unit = w / v.length, c = p.acc[i], back = p.line;
    let buf = '', peak = Math.max(i === 0 ? 360 : 1, ...v), mm = kind === 'dots' || kind === 'caps';
    if (guides)
        buf += rep(5, k => line(x + w * k / 4, y, x + w * k / 4, y + h, back, .58, .83));
    const baseline = y + h - 1;
    if (z.v[i] === null) {
        buf += rep(22, k => dot(x + (k + .5) * w / 22, y + h / 2, .67, p.muted, .34));
        return buf;
    }
    if (i === 2) {
        buf += line(x, y + h / 2, x + w, y + h / 2, back, .7, .82);
        return buf + rep(v.length, k => {
            const cx = x + (k + .5) * unit;
            if (!v[k])
                return '';
            if (kind === 'blocks')
                return box(cx - unit * .42, y + h * .24, unit * .84, h * .52, 1, c);
            return halo(cx, y + h / 2, Math.min(unit * .8, 2.65), c, p.bg, .5);
        });
    }
    if (i === 1 && kind !== 'sticks') {
        buf += box(x, y + h * .27, w, h * .46, h * .22, p.pale[i], .56);
        return buf + rep(48, k => {
            if (v[k] === 0 || v[k - 1])
                return '';
            let j = k + 1;
            while (v[j])
                j++;
            const wide = Math.max(unit * .6, (j - 1 - k + v[j - 1] / 30) * unit);
            return box(x + k * unit, y + h * .23, wide, h * .54, Math.min(wide / 2, h * .24), c, .94);
        });
    }
    if (i === 0 && (kind === 'line' || kind === 'area') && z.v[0] < 80) {
        return buf + line(x, baseline, x + w, baseline, back, .72) + rep(48, j => v[j] ? dot(x + (j + .5) * unit, baseline - 1, 1.28, c) : '');
    }
    if (i === 0 && (kind === 'line' || kind === 'area')) {
        let d = 'M' + x + ' ' + baseline;
        v.forEach((el, k) => { d += ' L' + fixed(x + (k + .5) * unit) + ' ' + fixed(baseline - (h - 2) * el / peak); });
        d += 'L' + (x + w) + ' ' + baseline;
        const peakN = Math.max(...v);
        return buf + (kind === 'area' ? pathD(d + 'Z', c, 'none', 0, .135) : '') + pathD(d, 'none', c, 1.37, .96) +
            (peakN > 0 ? halo(x + (v.indexOf(peakN) + .5) * unit, baseline - (h - 2) * peakN / peak, 1.94, c, p.bg, .6) : '');
    }
    return buf + rep(48, k => {
        let val = v[k], cx = x + (k + .5) * unit;
        if (!val)
            return dot(cx, baseline, .61, p.muted, .28);
        const length = Math.max(1.6, (h - 1) * val / peak);
        if (kind === 'dots')
            return rep(Math.max(1, Math.round(length / 3.5)), j => dot(cx, baseline - j * 3.22, 1.05, c));
        if (kind === 'blocks')
            return box(cx - .38 * unit, y + h - length, .76 * unit, length, .39, c);
        return box(cx - .319 * unit, y + h - length, .638 * unit, length, .32 * unit, c);
    });
}
function timeTicks(z, x, w, y, hourSuffix = true) {
    return rep(4, i => label(x + i * w / 4, y, (hourSuffix ? String(i * 6) + '时' : String(i * 6).padStart(2, '0') + ':00'), 9.2, z.p.muted, 500));
}
function rightPlot(z, kind = 'line', labels = true, mids = [50, 92, 134], x = 194) {
    if (!z.med)
        return '';
    const { p } = z, w = W - x - 16;
    let y = labels ? [29, 76, 122] : mids, buf = line(177, 18, 177, 156, p.line, .62);
    if (!labels)
        buf += label(x, 23.5, '今日记录', 10.4, p.ink, 600) + label(x + w, 23.5, '24 小时', 9.5, p.muted, 500, 'end');
    for (let i = 0; i < 3; i++) {
        const h = [22, 18, 13][i];
        let top = y[i] - h / 2;
        if (labels) {
            buf += label(x, y[i] - 3.5, tags[i], 10.8, p.ink, 600);
            top = y[i] + 3.5;
        }
        buf += hourly(z, i, x, top, w, h, kind, 1);
    }
    return buf + timeTicks(z, x, w, 157);
}
function cellPack(z) {
    const { p, r } = z;
    return sign(18, 25, p, 15, 'start') + rep(3, i => {
        const y = 52 + i * 43.8, t = r[i] || 0, x = 18;
        return label(16, y - 11, tags[i], 10.3, p.read[i], 600) +
            pathD(`M${x} ${y - 3}h26v13h-26Z`, 'none', p.muted, 1.15) + box(x + 27.5, y + .2, 2.15, 6, 1, p.muted) +
            rep(5, j => {
                const val = clamp(5 * t - j);
                return box(x + 2 + j * 4.51, y - 1, 3.83, 9, .72, p.pale[i]) + (val ? box(x + 2 + j * 4.51, y - 1, Math.max(.52, val * 3.83), 9, .55, p.acc[i]) : '');
            }) + pairValue(z, i, 55, y + 8, 104, 20.3);
    }) + rep(3, i => dot(128 + 10 * i, 20, 2.3, p.acc[i])) + rightPlot(z, 'blocks', true);
}
function glasses(z) {
    const { p, r } = z;
    let s = sign(87, 24, p, 15);
    for (let i = 0; i < 3; i++) {
        const x = 36.5 + i * 51, t = r[i] || 0;
        const contour = 'M-15 0L-12 46Q-12 51 -7 51H7Q12 51 12 46L15 0Z';
        let a = pathD(contour, p.pale[i], 'none', 0, .41);
        let y = 50 * (1 - t);
        if (t)
            a += clip(z, 'liquid' + i, pathD(contour, '#fff'), pathD(`M-17 ${y}q7 ${-Math.min(t * 125, 3)} 17 0t17 0V54H-17Z`, p.acc[i], 'none', 0, .9) + rep(5, j => dot((j * 8) % 17 - 8, y + 5 + (7 * j) % 29, 1 + .37 * (j % 2), p.bg, .53)));
        a += pathD(contour, 'none', p.read[i], 1.31) + line(-11, 4, -9, 32, p.bg, 1.35, .74) + line(-16, 0, 16, 0, p.read[i], 1.74);
        s += mov(x, 39, a) + icon(i, x, 106, 14.7, p.read[i]) + tinyUnit(z, i, x, 133, 45, 17.6);
    }
    return s + rightPlot(z, 'caps', true);
}
function pencils(z) {
    const { p, r } = z;
    return sign(87, 22, p, 14.4) + rep(3, i => {
        const y = 47.5 + 43.5 * i, t = r[i] || 0, a = 17, c = p.acc[i];
        const run = 131 * t;
        const pen = box(0, -3.5, 131, 7, 1.2, p.pale[i]) + pathD('M131 -3.5L141 0L131 3.5Z', p.pale[i]) +
            (t ? box(0, -3.5, run, 7, Math.min(run, .9), c) + line(.45, -1, run, -1, p.bg, .9, .39) +
                pathD(`M${run} -3.5l10 3.5l-10 3.5Z`, mix(p.bg, c, .38)) + pathD(`M${run + 6} -1.4l4 1.4l-4 1.4Z`, p.read[i]) : '') +
            (run > 10 ? box(5, -3.5, 3.1, 7, .3, p.bg, .7) : '');
        return icon(i, 22.5, y - 4.7, 14, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) + mov(a, y + 11, pen);
    }) + rightPlot(z, 'area', false, [49, 93, 135]);
}
function tickets(z) {
    const { p } = z;
    let s = sign(87, 23, p, 14.6);
    return s + rep(3, i => {
        const y = 47.9 + i * 44.5;
        const card = box(13.5, y - 15, 148, 37, 6.3, p.pale[i], .66);
        let body = card + rep(5, j => line(45, y - 11 + j * 6, 45, y - 8 + j * 6, p.muted, .65, .6)) + dot(45, y - 15, 3.3, p.bg) + dot(45, y + 22, 3.3, p.bg);
        return body + icon(i, 29, y + 2, 17, p.read[i]) + pairValue({ ...z, p: { ...p, muted: deepen(p.muted, [p.pale[i]], 4.85, p.ink) } }, i, 53, y + 5, 101, 16.8) +
            rep(34, j => {
                const val = clamp(34 * (z.r[i] || 0) - j), h = 3.4 + (j * 13) % 5 / 2;
                return box(53.5 + j * 2.92, y + 14.4 - h, 1 + (j % 3) * .48, h, .1, val ? p.read[i] : p.line);
            });
    }) + rightPlot(z, 'blocks', false, [51, 96, 141]);
}
function recordLabel(z) {
    const { p, r } = z;
    const reel = (x, y, i) => {
        let c = p.read[i], a = r[i] || 0;
        return dot(x, y, 13, p.bg) + arc(x, y, 10, 0, pi * 2, p.pale[i], 3.65) + arc(x, y, 10, 0, pi * 2 * a, c, 3.65) +
            rep(6, j => spin(x, y, 60 * j + 360 * a, box(x - 1, y - 6, 2, 3, .5, p.muted, .8))) + dot(x, y, 1.8, c);
    };
    let s = box(16, 15.5, 143, 65, 9, p.pane) + box(20, 20, 135, 43.5, 5.1, p.pale[0]);
    s += sign(87.5, 35.4, { ...p, muted: deepen(p.muted, [p.pale[0]], 4.85, p.ink) }, 13.6) + box(34, 40, 107, 21.7, 11, p.ink, .81);
    s += reel(51, 51, 1) + reel(124, 51, 2);
    s += line(72, 51, 103, 51, p.bg, 1.3, .74) + rep(5, i => line(76 + i * 6, 47.5, 76 + i * 6, 54.5, p.bg, .88));
    s += pathD('M43 80L49 68H126L132 80Z', p.line) + lineProgress(p, 0, r[0], 56, 72.5, 63, 3.7, true);
    return s + legend(z, [102.5, 129, 155], 17, 140.5, { type: 'icons', size: 17.6 }) + rightPlot(z, 'dots', true);
}
function books(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.6) + line(15, 93, 160, 93, p.muted, 1.15);
    for (let i = 0; i < 3; i++) {
        const x = 36.5 + i * 51.3, amt = r[i] || 0, c = p.acc[i];
        s += rep(5, j => {
            const h = 9.2, w = [39, 34, 31, 35, 30][j], y = 82.5 - j * 10.2, a = clamp(amt * 5 - j);
            const offset = (j * 7 + i * 13) % 5 - 2;
            const bar = box(-w / 2, 0, w, h, 2, c);
            return mov(x + offset, y, box(-w / 2, 0, w, h, 2, p.pale[i]) + (a ? clip(z, 'spine' + i + 'n' + j, bar, box(-w / 2, 0, Math.max(.56, a * w), h, 0, c)) : '') +
                line(4 - w / 2, 1, 4 - w / 2, 8, p.bg, .92) + line(w / 2 - 4, 1, w / 2 - 4, 8, p.bg, .92) +
                line(-5, 4.5, 5, 4.5, p.bg, 1.2));
        });
        s += icon(i, x, 108, 14, p.read[i]) + tinyUnit(z, i, x, 132, 45, 17.4);
    }
    return s + rightPlot(z, 'caps', true);
}
painters.O = (z, k) => [cellPack, glasses, pencils, tickets, recordLabel, books][k](z);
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
