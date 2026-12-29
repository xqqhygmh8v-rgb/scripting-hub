// Generated dependency closure for V; do not hand edit.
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
function stepsHero(z, x, y, width = 142, sz = 34) {
    const { p, v } = z;
    const tail = ' / ' + z.goals[0] + ' 步', t = shortSize(v[0], sz, width - 53);
    return numeral(x, y, v[0], t, p.ink) + label(x + width, y - .5, tail, 11, p.muted, 500, 'end');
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
function stripCells(z, i, x, y, w, h, n = 24, shape = 0) {
    const { p, series } = z, step = w / n;
    const span = series[i].length / n;
    const vals = Array.from({ length: n }, (_, k) => series[i].slice(k * span, (k + 1) * span).reduce((a, b) => a + b, 0));
    const max = Math.max(1, ...vals, i === 0 ? 360 : i === 1 ? 1440 / n : 250);
    return rep(n, k => {
        const a = vals[k] / max;
        const fill = z.v[i] === null ? p.line : a > 0 ? mix(p.pale[i], p.acc[i], .43 + .57 * a) : p.pale[i];
        const L = step * (shape ? .77 : .81);
        if (i === 0 && a > 0 && a < .05)
            return box(x + k * step, y, L, h, 1, p.pale[i]) + dot(x + k * step + L / 2, y + h / 2, 1.2, p.acc[i]);
        return shape ? dot(x + (k + .5) * step, y + h * .5, L * .47, fill) : box(x + k * step, y, L, h, Math.min(1.35, L / 4), fill);
    });
}
function echo(z, i, x, y, w, h) {
    const { p, series } = z, dx = w / series[i].length, peak = Math.max(1, ...series[i], i === 0 ? 380 : i === 1 ? 30 : 250);
    return rep(series[i].length, j => {
        const q = series[i][j] / peak, len = q ? Math.max(h * .08, q * h / 2) : 0, X = x + dx * (j + .5);
        return q ? line(X, y - len, X, y + len, p.acc[i], dx * .59) : dot(X, y, dx * .265, p.muted, .32);
    });
}
function totalsChart(z, x, y, w, h) {
    const { p, series, v } = z;
    let out = rep(3, j => line(x, y + j * h / 2, x + w, y + j * h / 2, p.line, .76)) + rep(5, j => line(x + w * j / 4, y, x + w * j / 4, y + h, p.line, .65));
    for (let i = 0; i < 3; i++) {
        if (v[i] === null)
            continue;
        let tot = 0, pts = 'M' + x + ' ' + (y + h);
        for (let j = 0; j < series[i].length; j++) {
            tot += series[i][j];
            const t = clamp(tot / z.targets[i]);
            pts += ` H${fixed(x + (j + 1) * w / series[i].length)} V${fixed(y + h * (1 - t))}`;
        }
        out += pathD(pts, 'none', p.acc[i], 1.58, 1, i === 2 ? 'stroke-dasharray="3.3 1.85"' : '');
        out += halo(x + w, y + h * (1 - z.r[i]), 2.08, p.acc[i], p.bg, .6);
    }
    return out;
}
function chartTicks(z, x, w, y, full = false) {
    const { p } = z;
    return rep(full ? 5 : 3, k => label(x + k * w / (full ? 4 : 2), y, k * (full ? 6 : 12) + '时', 9.1, p.muted, 520, k === 0 ? 'start' : k === (full ? 4 : 2) ? 'end' : 'middle'));
}
function vSummary(z, top = 31) {
    const { p, r, v, w, med } = z, cw = (w - 24) / 3;
    return rep(3, i => {
        const x = 12 + cw * (i + .5), width = med ? 83 : 42;
        return (med ? icon(i, x - 25, top - 4, 12.5, p.read[i]) : '') +
            label(x, top, tags[i], med ? 11.6 : 10, p.read[i], 600, 'middle') + tinyUnit(z, i, x, top + (med ? 27 : 22), width, med ? 22 : 16.6) +
            (i < 2 ? line(x + cw * .5, top - 7, x + cw * .5, top + 34, p.line, .7) : '');
    });
}
function vColumns(z) {
    const { p, r, v, w } = z;
    if (!z.med) {
        return signature(87, 19, p, 145, false, 14.5) + rep(3, i => {
            const y = 51 + i * 44.4;
            return icon(i, 22, y - 3, 15, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) +
                hourly(z, i, 17, y + 4.5, 140, 14.5, 'area', 0);
        });
    }
    return sign(20, 24, p, 15, 'start') + label(351, 24, '今日分布', 10.8, p.muted, 500, 'end') +
        rep(3, i => {
            const cx = 68 + i * 118;
            return (i ? line(cx - 59, 37, cx - 59, 153, p.line, .63) : '') + icon(i, cx - 17, 45, 15, p.read[i]) +
                label(cx - 5, 49, tags[i], 11, p.read[i], 600) + tinyUnit(z, i, cx, 76.4, 99, 23) +
                hourly(z, i, cx - 49, 101, 98, 35, 'area', 1) + chartTicks(z, cx - 49, 98, 153);
        });
}
function vTotals(z) {
    const { p, med, w } = z;
    let x = med ? 22 : 17, width = w - 2 * x;
    return sign(w / 2, 22, p, 14.7) + vSummary(z, med ? 43 : 44) + totalsChart(z, x, med ? 94 : 94, width, 46) + chartTicks(z, x, width, 156, true);
}
function vReverse(z) {
    const { p, med, w } = z;
    return sign(w - 18, 24, p, 14.1, 'end') + label(17, 23.5, '今日', 11.5, p.ink, 650) + rep(3, i => {
        const y = 49 + 43 * i, x = med ? 193 : 87.5;
        let left = hourly(z, i, 16, y - 10.6, x - 27, 22, 'caps', med ? 1 : 0);
        let col = med ? label(x, y + 5, tags[i], 11.5, p.read[i], 610) + pairValue(z, i, x + 31, y + 6, w - x - 49, 20) + lineProgress(p, i, z.r[i], x, y + 14, 161, 2.8, true) :
            icon(i, 95, y - 2, 12.7, p.read[i]) + numeral(158, y + 2, z.v[i], shortSize(z.v[i], 17, 52), p.ink, 'end') +
                label(158, y + 15, '/ ' + z.goals[i] + ' ' + units[i], 9.4, p.muted, 500, 'end');
        return left + col + line(x - 5, y - 12, x - 5, y + 13, p.line, .72);
    }) + (med ? chartTicks(z, 16, 166, 159, true) : '');
}
function vWave(z) {
    const { p, med, w, r } = z;
    let s = sign(18, 23, p, 14.4, 'start') + label(w - 17, 22.5, '24 时', 10.4, p.muted, 500, 'end');
    for (let i = 0; i < 3; i++) {
        const y = 44 + 40.6 * i;
        if (med) {
            s += icon(i, 25, y + 4, 15, p.read[i]) + label(41, y + 7, tags[i], 11, p.read[i], 600) +
                echo(z, i, 79, y + 4, 153, 24) + pairValue(z, i, 248, y + 10, 106, 18.7);
        }
        else {
            s += label(17, y - .7, tags[i], 10, p.read[i], 600) + pairValue(z, i, 43, y, 115, 17.5) + echo(z, i, 18, y + 10, 138, 11);
        }
    }
    return s + chartTicks(z, med ? 79 : 17, med ? 153 : 140, 157, true);
}
function vRuler(z) {
    const { p, v, r, med, w } = z;
    let s = sign(w / 2, 22, p, 14.4);
    return s + rep(3, i => {
        const y = 48 + i * 43, dx = med ? 199 : 14;
        const prefix = med ? label(17, y, tags[i], 11, p.read[i], 640) : icon(i, 23, y - 4.5, 14, p.read[i]);
        let t = prefix + pairValue(z, i, med ? 50 : 39, y, med ? 121 : 119, 18.7);
        t += stripCells(z, i, med ? 17 : 16, y + 6, med ? 338 : 142, med ? 10 : 7, 24, 0);
        if (med)
            t += lineProgress(p, i, r[i], dx, y - 6, 156, 3.5, true);
        return t;
    }) + chartTicks(z, 17, w - 34, 160, true);
}
function vHero(z) {
    const { p, med, w, v, r } = z;
    const part = (w - 28) / 2, xSplit = w / 2;
    let out = sign(w - 17, 24, p, 14.5, 'end') + icon(0, 23, 23, 16, p.read[0]) + label(38, 27, '步数', 11, p.ink, 600);
    if (med)
        out += pairValue(z, 0, 18, 66, 131, 29.5) + hourly(z, 0, 174, 34, 181, 38, 'area') + chartTicks(z, 174, 181, 85, true) + lineProgress(p, 0, r[0], 17, 76, 135, 3.25, true);
    else
        out += stepsHero(z, 16, 58, 142, 27.7) + hourly(z, 0, 17, 65, 141, 23, 'area');
    out += line(17, 94, w - 17, 94, p.line, .7) + line(w / 2, 101, w / 2, 156, p.line, .8);
    return out + rep(2, j => {
        const cx = 14 + part * (j + .5), i = j + 1;
        if (!med)
            return icon(i, cx, 109, 13.7, p.read[i]) + tinyUnit(z, i, cx, 133, 59, 18) + lineProgress(p, i, r[i], cx - 24, 153.6, 48, 2.5, true);
        const x0 = cx - part / 2 + 9;
        return icon(i, x0 + 6.5, 116, 14.8, p.read[i]) + pairValue(z, i, x0 + 22, 121, 129, 20) + hourly(z, i, x0, 132, part - 18, 20, 'caps', 1);
    });
}
painters.V = (z, k) => [vColumns, vTotals, vReverse, vWave, vRuler, vHero][k](z);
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
