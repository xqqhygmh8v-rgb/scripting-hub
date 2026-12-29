// Generated dependency closure for T; do not hand edit.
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
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function lineProgress(p, i, r, x, y, w, h = 3.4, tint = false) {
    const off = tint ? p.pale[i] : p.line;
    return box(x, y, w, h, h / 2, off) + (r ? box(x, y, Math.max(r * w, h), h, h / 2, p.acc[i]) : '');
}
function shortSize(v, cap, max) {
    const chars = String(v ?? '—');
    let w = chars === '—' ? 1 : chars.length * .588 - (chars.includes('.') ? .29 : 0);
    return Math.min(cap, max / w);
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
function loud(z, i, x, y, size = 24, span = 86, align = 'start', accent = false, weight = 650, face = 'num') {
    const a = z.v[i], c = a === null ? z.p.muted : accent ? z.p.read[i] : z.p.ink;
    return numeral(x, y, a, shortSize(a, a === null ? size * .71 : size, span), c, align, weight, face);
}
painters.T = (z, k) => {
    const { p, v, r } = z;
    let s = '', x = 15.7, cx = 87.33;
    if (k === 0) {
        s += sign(cx, 24, p, 13.8);
        return s + rep(3, i => {
            const y = 61 + i * 44;
            return icon(i, 23, y - 8, 15.7, p.read[i]) + loud(z, i, 38.5, y, v[i] === null ? 24 : 26, 72, 'start', false, 640) +
                label(158, y - .3, '/ ' + z.goals[i] + units[i], 10.3, p.muted, 500, 'end') + (i < 2 ? line(x, y + 12, 159, y + 12, p.line, .65) : '');
        }) + rightPlot(z, 'caps', false, [53, 97, 141]);
    }
    if (k === 1) {
        s += sign(17.2, 29, p, 17, 'start') + rep(3, i => cir(137 + i * 8, 23, 2.2, p.acc[i]));
        s += line(16, 37, 158, 37, p.line, .75);
        return s + rep(3, i => {
            let y = 67 + 40 * i;
            return txt(x, y - 1, tags[i], 10.6, p.read[i], 500) +
                loud(z, i, 43, y, 24, i === 2 ? 58 : 64, 'start', false, 400, 'book') +
                txt(158, y - 1, '/ ' + z.goals[i] + ' ' + units[i], 10.6, p.muted, 400, 'end', 'ui');
        }) + rightPlot(z, 'area');
    }
    if (k === 2) {
        s += signature(cx, 20, p, 124, false, 14.1);
        return s + rep(3, i => {
            const y = 55 + 43 * i;
            return label(16, y - 1, tags[i], 11.2, p.ink, 600) + label(16, y + 11, units[i], 9.7, p.muted) +
                loud(z, i, 48, y + 8.5, 25.5, 67, 'start', true, 600) +
                line(117.5, y + 7.5, 122.5, y - 6, p.muted, .87, .8) + numeral(158.5, y + 6, z.goals[i], 12.9, p.muted, 'end', 480);
        }) + rightPlot(z, 'line', false, [55, 98, 141]);
    }
    if (k === 3) {
        s += sign(cx, 23, p, 14.2);
        return s + rep(3, i => {
            const y = 54.4 + 42 * i;
            return box(x, y - 13.6, 3.85, 27.2, 1.92, p.acc[i]) +
                label(26, y - 1, tags[i], 10.9, p.ink, 600) + label(26, y + 12, '目标 ' + z.goals[i] + units[i], 9.5, p.muted) +
                loud(z, i, 158.9, y + 9.5, 27.6, 70, 'end', false, 620, 'narrow');
        }) + rightPlot(z, 'blocks', false, [54.4, 96.4, 138.4]);
    }
    if (k === 4) {
        s += sign(cx, 23.8, p, 14.2);
        s += label(16, 44, '单位', 9.5, p.muted) + label(104, 44, '今日', 9.5, p.muted, 500, 'end') + label(158, 44, '目标', 9.5, p.muted, 500, 'end');
        s += line(16, 50, 158, 50, p.muted, .68);
        return s + rep(3, i => {
            const y = 71 + i * 35.4;
            return dot(x + 2.8, y, 2.5, p.acc[i]) + label(26, y + 3.5, units[i], 10.5, p.ink, 550) +
                loud(z, i, 104, y + 6, 19.8, 49, 'end', false, 600) + numeral(158, y + 4.7, z.goals[i], 13.5, p.muted, 'end', 500) +
                (i < 2 ? line(16, y + 17.8, 158, y + 17.8, p.line, .6) : '');
        }) + rightPlot(z, 'sticks');
    }
    s += sign(16, 26, p, 14.4, 'start') + icon(0, 149, 21, 16, p.read[0]);
    s += loud(z, 0, 14.7, 71, 40, 101, 'start', false, 600) + label(159, 70.7, '/ ' + z.goals[0] + ' 步', 10.9, p.muted, 500, 'end');
    s += lineProgress(p, 0, r[0], 16, 82, 143, 4.2, true) + line(86.5, 101, 86.5, 152, p.line, .8);
    s += rep(2, j => {
        let i = j + 1, x = j ? 96 : 16.2;
        return icon(i, x + 5.3, 105, 13, p.read[i]) + label(x + 16, 108.5, tags[i], 10.4, p.muted) +
            loud(z, i, x, 137, 23, 62, 'start', true, 580) + label(x, 152.4, '/ ' + z.goals[i] + ' ' + units[i], 9.65, p.muted);
    });
    return s + rightPlot(z, 'area');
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
