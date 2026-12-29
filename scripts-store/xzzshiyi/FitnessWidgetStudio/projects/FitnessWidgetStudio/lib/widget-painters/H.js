// Generated dependency closure for H; do not hand edit.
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
function tinyBadge(z, i, x, y, sz = 15) {
    const { p } = z;
    return icon(i, x, y, sz, p.read[i]);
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
function clockMap(z, x, y, R) {
    const { p, series: a, v } = z, peak = Math.max(320, ...a[0]), dt = pi / 24;
    let s = dot(x, y, R * .68, p.pane) + rep(48, k => {
        const t = (k + .5) * dt, stroke = k % 12 === 0 ? p.muted : p.line;
        let L = R * (.64 + .36 * a[0][k] / peak);
        let ink = line(...pt(x, y, R * .61, t), ...pt(x, y, a[0][k] ? L : R * .645, t), a[0][k] ? p.acc[0] : p.line, R * .034);
        if (a[1][k])
            ink += arc(x, y, R * .501, k * dt, dt * a[1][k] / 30 + .00001, p.acc[1], R * .109, 'butt');
        if (k % 2 === 0 && a[2][k / 2])
            ink += dot(...pt(x, y, R * .331, (k + 1) * dt), R * .046, p.acc[2]);
        return ink + line(...pt(x, y, R * .985, k * dt), ...pt(x, y, R * (k % 12 === 0 ? 1.060 : 1.012), k * dt), stroke, R * .014);
    });
    return s + rep(4, k => label(...pt(x, y + 3.2, R * 1.18, k * pi / 2), k * 6, 9.4, p.muted, 600, 'middle')) +
        (v.every(x => x === null) ? label(x, y + 3, '—', 10, p.muted, 500, 'middle') : heart(x, y, 10, p.read[0]));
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
function matchGoals(z, ys = [56, 98, 140], style = 0) {
    let { p } = z;
    return sign(87.3, 24, p, 15) + rep(3, i => {
        let y = ys[i];
        return tinyBadge(z, i, 23, y - 5, 15) + pairValue(z, i, 39, y, 118, 20) +
            (style === 0 ? lineProgress(p, i, z.r[i], 17, y + 9, 140, 3.75, true) : style === 1 ? tickLine(p, z.r[i], i, 17, y + 10, 140, 24, 8) : '');
    });
}
painters.H = (z, k) => {
    const { p, v, r, med } = z;
    const smallTitle = sign(87.3, 23, p, 15), sep = line(176, 18, 176, 156, p.line, .7);
    if (k === 0)
        return med ? matchGoals(z) + sep + clockMap(z, 274, 87.5, 61.7) :
            clockMap(z, 49, 42.7, 29.4) + sign(125, 42, p, 13.6) + label(125, 60, '24 小时', 9.6, p.muted, 500, 'middle') +
                legend(z, [101, 128, 155], 17, 140, { type: 'icons', size: 17.7 });
    if (k === 1 || k === 2) {
        const wave = k === 2;
        return smallTitle + rep(3, i => {
            const y = 44 + 41.5 * i;
            let s = icon(i, 23, y - 4, 14, p.read[i]) + pairValue(z, i, 38, y, 119, 18.8);
            if (med)
                s += lineProgress(p, i, r[i], 17, y + 9, 140, 3.6, true);
            let x = med ? 193 : 17, w = med ? 162 : 140;
            return s + (wave ? echo(z, i, x, med ? y : y + 10, w, med ? 27 : 10) : stripCells(z, i, x, med ? y - 8 : y + 6, w, med ? 16 : 8, 24));
        }) + (med ? sep + label(194, 23, '时段分布', 10.7, p.ink, 600) + label(355, 23, '0 – 24 时', 10, p.muted, 500, 'end') : '') +
            timeTicks(z, med ? 194 : 17, med ? 161 : 140, 157, false);
    }
    if (k === 3) {
        let x = med ? 192 : 16, w = med ? 164 : 143, c = w / 4;
        let bits = rep(4, j => label(x + (j + .5) * c, med ? 26 : 39, ['凌晨', '早晨', '午后', '晚间'][j], med ? 10 : 9.2, p.muted, 500, 'middle'));
        bits += rep(3, i => rep(4, j => {
            const y = (med ? 35 : 45) + (med ? 39 : 12) * i, a = x + j * c;
            const count = z.series[i].length / 4;
            const peak = Math.max(...z.series[i], i === 0 ? 385 : i === 1 ? 30 : 250);
            return box(a + 1.8, y, c - 3.6, med ? 32 : 8, med ? 7 : 2, p.pale[i], .5) +
                rep(count, l => {
                    const v = z.series[i][j * count + l];
                    const dx = (c - 7) / count, len = v ? Math.max(1.8, Math.min(1, v / peak) * (med ? 22 : 5)) : 0;
                    return len ? box(a + 3.5 + dx * l, (med ? y + 27 : y + 6.5) - len, dx * .68, len, .65, p.acc[i]) : '';
                });
        }));
        return bits + (med ? matchGoals(z, [56, 95, 134], 1) + sep : smallTitle + legend(z, [103, 129, 155], 17, 141, { size: 17.6 }));
    }
    if (k === 4) {
        return med ? matchGoals(z) + sep + label(193, 24, '目标进度', 11, p.ink, 600) + label(355, 24, '100%', 9.8, p.muted, 500, 'end') + totalsChart(z, 193, 36, 160, 104) + timeTicks(z, 193, 160, 157) :
            smallTitle + totalsChart(z, 18, 33, 138, 41) + timeTicks(z, 18, 138, 85) + legend(z, [107, 131, 155], 17, 141, { type: 'icons', size: 17.1 });
    }
    const x = med ? 191 : 17, w = med ? 163 : 141;
    let city = hourly(z, 0, x, med ? 35 : 28, w, med ? 64 : 30, 'blocks', 0) + line(x, med ? 101 : 60, x + w, med ? 101 : 60, p.line, 1) +
        hourly(z, 1, x, med ? 106 : 61, w, med ? 17 : 12, 'caps', 0) + hourly(z, 2, x, med ? 126 : 72, w, med ? 14 : 9, 'caps', 0);
    if (med)
        return matchGoals(z) + sep + label(x, 24, '今日分布', 11, p.ink, 600) + label(x + w, 24, '24 小时', 10, p.muted, 500, 'end') + city + timeTicks(z, x, w, 157);
    return smallTitle + city + legend(z, [103, 129, 155], 17, 141, { type: 'icons', size: 17.8 });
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
