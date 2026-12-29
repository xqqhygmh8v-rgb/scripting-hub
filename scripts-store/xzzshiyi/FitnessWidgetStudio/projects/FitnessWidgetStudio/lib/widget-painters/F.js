// Generated dependency closure for F; do not hand edit.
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
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function heart(x, y, s, c) {
    return mov(x, y, pathD('M0 5C-1.5 3.7-6 .3-6-2.35A3.17 3.17 0 0 1 0-3.6 A3.17 3.17 0 0 1 6-2.35C6 .3 1.5 3.7 0 5Z', c), ` scale(${s / 12})`);
}
function lineProgress(p, i, r, x, y, w, h = 3.4, tint = false) {
    const off = tint ? p.pale[i] : p.line;
    return box(x, y, w, h, h / 2, off) + (r ? box(x, y, Math.max(r * w, h), h, h / 2, p.acc[i]) : '');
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
function tinyUnit(z, i, x, y, width = 44, sz = 15) {
    const { p, v } = z;
    return numeral(x, y, v[i], shortSize(v[i], sz, width), p.ink, 'middle') + label(x, y + 14, '/ ' + z.goals[i] + units[i], 9.1, p.muted, 500, 'middle');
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
function chartTicks(z, x, w, y, full = false) {
    const { p } = z;
    return rep(full ? 5 : 3, k => label(x + k * w / (full ? 4 : 2), y, k * (full ? 6 : 12) + '时', 9.1, p.muted, 520, k === 0 ? 'start' : k === (full ? 4 : 2) ? 'end' : 'middle'));
}
function bareReport(z, k) {
    const { p, r, v } = z;
    if (!z.med)
        return '';
    const x = 193, w = 161;
    let s = line(176, 19, 176, 155, p.line, .7);
    for (let i = 0; i < 3; i++) {
        const y = 28 + 45 * i;
        s += label(x, y, tags[i], 11.15, p.ink, 640);
        if (v[i] === null)
            s += label(x + w, y, '暂无记录', 10.55, p.muted, 500, 'end') + line(x, y + 12, x + w, y + 12, p.line, .74);
        else
            s += hourly(z, i, x, y + 5, w, i === 0 ? 22 : i === 1 ? 17 : 12, k ? 'caps' : 'area', 1);
    }
    return s + chartTicks(z, x, w, 155, true);
}
function currentStatus(z, i, x, y, w, sz) {
    if (z.v[i] !== null)
        return pairValue(z, i, x, y, w, sz);
    return label(x, y - .8, '未记录', 12.6, z.p.muted, 500) + label(x + w, y - .8, '/ ' + z.goals[i] + units[i], 10.2, z.p.muted, 500, 'end');
}
function sparseTrail(z, k) {
    const { p, r, v } = z;
    if (k === 0) {
        const x = 17;
        let s = sign(17, 24, p, 15.8, 'start') + heart(149, 18.6, 10.5, p.read[0]);
        return s + rep(3, i => {
            const y = 54 + i * 43;
            let mark = icon(i, 23, y - 5, 14, p.read[i]) + currentStatus(z, i, 38, y, 119, 20);
            if (r[i] === null)
                return mark;
            const end = 18 + 137 * r[i];
            return mark + line(18, y + 11, 155, y + 11, p.line, 1.6) + line(x + 1, y + 11, end, y + 11, p.acc[i], 1.6) + halo(end, y + 11, 2.66, p.bg, p.read[i], 1.46);
        });
    }
    if (k === 1) {
        let s = signature(87, 20, p, 142, false, 14.5);
        return s + rep(3, i => {
            const y = 54.4 + i * 43.6;
            let tab = box(17, y - 15.5, 26, 26, 9, p.pane);
            if (r[i] !== null)
                tab += arc(30, y - 2.5, 15.5, -pi * .8, pi * 1.6 * r[i], p.acc[i], 2.48);
            return tab + icon(i, 30, y - 2.5, 15, p.read[i]) + currentStatus(z, i, 52, y + 3.5, 106, 18.5);
        });
    }
    if (k === 2) {
        const count = r.filter(x => x !== null).length;
        let s = sign(17, 26, p, 15.2, 'start') + label(157, 24, '已记 ' + count + ' 项', 10.1, p.muted, 500, 'end');
        return s + rep(3, i => {
            const y = 54.7 + i * 43.4;
            const state = v[i] === null ? '暂无' + tags[i] + '记录' : tags[i];
            if (v[i] === null)
                return label(17, y + 3.6, state, 11, p.muted, 520) + label(157, y + 3.6, '目标 ' + z.goals[i] + units[i], 10, p.muted, 500, 'end');
            return icon(i, 24, y, 16, p.read[i]) + currentStatus(z, i, 41, y + 4.2, 116, 19.4) + lineProgress(p, i, r[i], 17, y + 11, 140, 3.1, true);
        });
    }
    if (k === 3) {
        const val = v[0], size = shortSize(val, 30, 87);
        let s = sign(17, 26, p, 15.7, 'start') + rep(3, i => {
            const x = 123 + i * 12, c = p.acc[i];
            return r[i] === null ? halo(x, 21, 2.5, 'none', p.muted, .89) : dot(x, 21, 3.4, c);
        });
        s += numeral(16, 62, val, size, p.ink) + label(158, 61, '/ ' + z.goals[0] + ' 步', 11, p.muted, 510, 'end');
        s += lineProgress(p, 0, r[0], 17, 72, 141, 4, true);
        return s + rep(2, j => {
            const x = 49 + 76 * j, i = j + 1;
            let out = icon(i, x, 95, 16, p.read[i]);
            if (r[i] === null)
                out += label(x, 122, '未记录', 12.8, p.muted, 500, 'middle') + label(x, 139, '/ ' + z.goals[i] + units[i], 9.6, p.muted, 500, 'middle');
            else
                out += tinyUnit(z, i, x, 122, 61, 20.4) + lineProgress(p, i, r[i], x - 26, 149, 52, 3.2, true);
            return out;
        });
    }
    if (k === 4) {
        let s = sign(115.4, 44, p, 14.5);
        s += rep(3, i => {
            const y = 27 + i * 14.2;
            return icon(i, 22, y, 11.9, p.read[i]) + (r[i] === null ? line(34, y, 46, y, p.line, 1.62) : lineProgress(p, i, r[i], 34, y - 1.58, 32, 3.16, true));
        });
        return s + rep(3, i => currentStatus(z, i, 17, 95 + i * 28.8, 141, 21.4));
    }
    let s = sign(17, 24, p, 15.1, 'start');
    s += rep(3, i => {
        const x = 36 + i * 51, t = r[i], y = 56;
        return (t === null ? icon(i, x, y, 16, p.muted) :
            dot(x, y, 17, p.pale[i]) + icon(i, x, y, 16, p.read[i])) +
            label(x, 92, tags[i], 11.2, p.ink, 620, 'middle') +
            (t === null ? label(x, 118, '未记', 12.1, p.muted, 500, 'middle') + label(x, 135, '/ ' + z.goals[i] + units[i], 9.5, p.muted, 500, 'middle') :
                tinyUnit(z, i, x, 118, 44, 17.5) + lineProgress(p, i, t, x - 19, 147, 38, 4.1, true));
    });
    return s;
}
painters.F = (z, k) => sparseTrail(z, k) + bareReport(z, k % 2);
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
