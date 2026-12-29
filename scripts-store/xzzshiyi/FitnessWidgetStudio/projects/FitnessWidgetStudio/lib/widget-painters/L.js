// Generated dependency closure for L; do not hand edit.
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
const paths = [
    '<circle cx="14.6" cy="3.2" r="2.05" fill="currentColor" stroke="none"/><path d="m5.2 12 1.4-3.5 5.1-2.1 3.2 4.6 3.7 1.05M11.7 6.4 10 13l4.4 3.2 1.5 5.1M10 13l-1.8 4.9L4.1 21"/>',
    '<path d="M19.9 15.6A9.1 9.1 0 0 1 8.25 3.85 9 9 0 1 0 19.9 15.6Z"/><path d="M16.2 3.7v5.5m-2.75-2.75h5.5" stroke-width="1.65"/>',
    '<path d="M12 2.2C9.6 6 5.3 10.3 5.3 14.4a6.7 6.7 0 0 0 13.4 0C18.7 10.3 14.4 6 12 2.2Z"/><path d="M8.6 14.6a3.8 3.8 0 0 0 2.1 3.2" stroke-width="1.6"/>'
];
function icon(i, x, y, s, c) {
    return `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2">${paths[i].replaceAll('currentColor', c)}</g>`;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function clip(n, id, shape, contents) { const k = n.id + id; return `<defs><clipPath id="${k}">${shape}</clipPath></defs><g clip-path="url(#${k})">${contents}</g>`; }
function tickLine(p, r, i, x, y, width, count = 20, height = 7) {
    const cell = width / count;
    return rep(count, k => {
        const a = clamp((r || 0) * count - k), h = height * (k % 5 === 0 ? 1 : .72);
        return line(x + k * cell + cell / 2, y - h / 2, x + k * cell + cell / 2, y + h / 2, a ? mix(p.pale[i], p.acc[i], .43 + .57 * a) : p.pale[i], cell * .43, 1);
    });
}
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
painters.L = (z, k) => {
    const { p, v, r } = z;
    const cx = 87.3;
    let g = signature(cx, 20, p, 145, false, 14.5);
    const mids = [];
    for (let i = 0; i < 3; i++) {
        const val = r[i] || 0, y = 48.4 + i * 43.2, x = 16, w = 142.5, c = p.acc[i], off = p.pale[i];
        if (k === 0) {
            g += icon(i, 22.5, y - .6, 14, p.read[i]) + pairValue(z, i, 36, y + 5, 122.5, 18.4, false, true);
            g += tickLine(p, val, i, x, y + 15.7, w, 32, 8.4);
            mids.push(y + .4);
        }
        else if (k === 1) {
            const yy = y + 6.8;
            g += box(16, yy - 15, 26.5, 29.5, 7, p.pane);
            const hp = 4.6;
            const track = box(16, yy - 15, hp, 29.5, 2.3, off), f = Math.max(.78, val * 29.5);
            g += track + (val ? clip(z, 'bookmark' + i, track, box(16, yy + 14.5 - f, hp, f, 0, c)) : '');
            g += icon(i, 31.8, yy, 15.8, p.read[i]);
            g += pairValue(z, i, 51.8, yy + 6.3, 106.6, 20, false, true);
            mids.push(yy);
        }
        else if (k === 2) {
            g += label(x, y + 4, tags[i], 10.8, p.read[i], 600);
            g += pairValue(z, i, 45, y + 4.5, 113.5, 18.2, false, false);
            g += rep(10, j => {
                const a = clamp(val * 10 - j), cell = (w + 2.5) / 10, xx = x + j * cell, len = cell - 2.5;
                return box(xx, y + 11, len, 5.2, 1.8, off) + (a ? box(xx, y + 11, Math.max(len * a, .6), 5.2, 1.8, c) : '');
            });
            mids.push(y + 4);
        }
        else if (k === 3) {
            const yy = y + 14;
            g += icon(i, x + 6, y - .9, 13.6, p.read[i]);
            g += pairValue(z, i, 35, y + 4.8, 123, 19, true, true);
            g += line(x, yy, x + w, yy, off, 2.1) + rep(3, j => line(x + (j + 1) * w / 4, yy - 2.2, x + (j + 1) * w / 4, yy + 2.2, p.muted, .65, .6));
            if (r[i] !== null)
                g += (val > 0 ? line(x, yy, x + w * val, yy, c, 2.1) : '') + halo(x + w * val, yy, 2.95, p.bg, c, 1.55);
            mids.push(y + 2);
        }
        else if (k === 4) {
            const top = y - 10.6;
            const base = box(x - 2, top, w + 4, 32, 7.5, p.pane);
            g += base + clip(z, 'band' + i, base, box(x - 2, top + 28.35, w + 4, 3.7, 0, off) + (val ? box(x - 2, top + 28.35, Math.max(5, (w + 4) * val), 3.7, 0, c) : ''));
            g += label(x + 5, y + 6.7, tags[i], 10.4, p.read[i], 600);
            g += pairValue(z, i, x + 34, y + 8, w - 39, 17.4);
            mids.push(y + 5);
        }
        else {
            g += icon(i, 22.6, y - .5, 13.6, p.read[i]);
            g += pairValue(z, i, 36, y + 4, 122.7, 18.7);
            g += rep(20, j => {
                const a = clamp(val * 20 - j), xx = x + 2.65 + j * (w - 5.3) / 19, yy = y + 14.2;
                return dot(xx, yy, 2.36, off) + (a ? dot(xx, yy, Math.max(.9, Math.sqrt(a) * 2.36), c) : '');
            });
            mids.push(y + .8);
        }
    }
    return g + rightPlot(z, ['sticks', 'area', 'blocks', 'line', 'caps', 'dots'][k], false, mids);
};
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
