// Generated dependency closure for B; do not hand edit.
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
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const spin = (x, y, t, s) => `<g transform="rotate(${t} ${x} ${y})">${s}</g>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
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
function statusWord(z, i, kind = 'pct') {
    const x = z.v[i];
    if (x === null)
        return kind === 'pct' ? '—' : '未记录';
    const a = z.r[i];
    if (kind === 'pct') {
        if (a >= 1)
            return '100%';
        if (!a)
            return '0%';
        if (a < .001)
            return '＜0.1%';
        if (a < .01)
            return (Math.floor(a * 1000 + 1e-8) / 10).toFixed(1) + '%';
        return Math.floor(a * 100 + 1e-8) + '%';
    }
    if (a >= 1)
        return '已达标';
    if (kind === 'left')
        return '差 ' + fixed(z.targets[i] * (1 - a) / (i === 1 ? 60 : 1)) + ' ' + units[i];
    return a === 0 ? '为零' : a < .25 ? '起步' : a < .5 ? '过两成' : a < .75 ? '已过半' : '近目标';
}
function pieSector(cx, cy, R, t, c, a0 = 0) {
    if (t === 1)
        return dot(cx, cy, R, c);
    if (!t)
        return '';
    const a = pt(cx, cy, R, a0), b = pt(cx, cy, R, a0 + t * 2 * pi);
    return pathD(`M${cx} ${cy}L${a.join(' ')}A${R} ${R} 0 ${t > .5 ? 1 : 0} 1 ${b.join(' ')}Z`, c);
}
function colorDiscs(z) {
    const { p, r } = z;
    const start = sign(87, 23, p, 15.2);
    return start + rep(3, i => {
        const x = 36 + i * 51.4;
        return dot(x, 59, 19.5, p.pale[i]) + pieSector(x, 59, 19.5, r[i] || 0, p.acc[i]) +
            icon(i, x, 101, 15, p.read[i]) + tinyUnit(z, i, x, 127, 45, 17.5) +
            label(x, 154, statusWord(z, i), 10.3, p.read[i], 600, 'middle');
    });
}
function archways(z) {
    const { p, r } = z;
    return rep(3, i => {
        const x = 17 + i * 48.6, y = 25 + i * 6.5, h = 64 - i * 6.5, w = 43.3, t = r[i] || 0;
        const arch = pathD(`M${x} 89v-${h - 21.6}a21.65 21.65 0 0 1 43.3 0V89Z`, p.pale[i]);
        return arch + clip(z, 'arch' + i, arch, box(x, 89 - h * t, w, h * t, 0, p.acc[i])) +
            dot(x + 21.6, 70, 11.5, p.bg) + icon(i, x + 21.6, 70, 15, p.read[i]) + tinyUnit(z, i, x + 21.5, 116, 43, 17.6);
    }) + sign(87.4, 154, p, 14.5);
}
function post(z) {
    const { p, r } = z;
    return sign(17, 23, p, 15, 'start') + rep(3, i => {
        const y = 53 + i * 43.1, c = p.acc[i], t = r[i] || 0;
        let shape = i === 0 ? dot(32, y - 3, 15, p.pale[i]) : i === 1 ? box(17, y - 18, 30, 30, 1.85, p.pale[i]) : pathD(`M32 ${y - 20}l17 30H15Z`, p.pale[i]);
        return shape + clip(z, 'flat' + i, shape, box(14, y + (i === 2 ? 10 : 12) - 30 * t, 36, t * 30, 0, c)) +
            pairValue(z, i, 57, y + 2, 101, 18.5) + label(58, y + 15, tags[i], 9.9, p.muted, 550) +
            label(158, y + 15, statusWord(z, i), 9.7, p.read[i], 570, 'end');
    });
}
function tiled(z) {
    const { p, r } = z;
    let s = sign(16, 23, p, 14.3, 'start');
    return s + rep(3, i => {
        const y = 49 + i * 43.3;
        let badge = rep(4, j => {
            let x = 18 + j % 2 * 15.8, k = y - 12 + Math.floor(j / 2) * 15.8, amt = clamp((r[i] || 0) * 4 - j);
            let mask = spin(x + 7, k + 7, 90 * [0, 1, 3, 2][j], pathD(`M${x} ${k + 14}v-14a14 14 0 0 1 14 14Z`, p.pale[i]));
            return mask + clip(z, 'corner' + i + 'x' + j, box(x, k, 14 * amt, 14, 0, '#fff'), mask.replace(p.pale[i], p.acc[i]));
        });
        return badge + pairValue(z, i, 56.5, y + 6, 102, 18.1);
    });
}
function hillside(z) {
    const { p, r } = z;
    return sign(87, 23, p, 14.4) + rep(3, i => {
        const x = 15 + i * 49.3, t = r[i] || 0, y = 80, c = p.acc[i];
        const tri = pathD(`M${x} ${y}l22 -43l22 43Z`, p.pale[i]);
        return tri + clip(z, 'hill' + i, tri, box(x, y - 43 * t, 44, 43 * t, 0, c)) +
            rep(3, j => line(x + (j + 1) * 5.5, y - (j + 1) * 10.75, x + 44 - (j + 1) * 5.5, y - (j + 1) * 10.75, p.bg, 1.38)) +
            label(x + 22, 101, tags[i], 10.4, p.read[i], 590, 'middle') + tinyUnit(z, i, x + 22, 128, 44, 17.5) +
            label(x + 22, 154, statusWord(z, i), 10, p.muted, 570, 'middle');
    });
}
function columnsArt(z) {
    const { p, r } = z;
    let s = rep(3, i => {
        const x = 17 + i * 25, t = r[i] || 0, c = p.acc[i], h = 49;
        return box(x, 21, 19, h, 2, p.pale[i]) +
            (t ? box(x, 21 + h * (1 - t), 19, h * t, 1.3, c) : '') +
            rep(4, k => line(x, 21 + h * (k + 1) / 5, x + 19, 21 + h * (k + 1) / 5, p.bg, 1));
    });
    s += txt(121, 41, '@top', 19.2, p.ink, 600, 'middle', 'book', 'font-style="italic"') +
        txt(121, 61, '@bottom', 19.2, p.ink, 500, 'middle', 'book', 'font-style="italic"');
    return s + legend(z, [95, 124, 153], 17, 141, { type: 'icons', size: 18.2 });
}
painters.B = (z, k) => [colorDiscs, archways, post, tiled, hillside, columnsArt][k](z) + rightPlot(z, ['area', 'line', 'caps', 'dots', 'blocks', 'sticks'][k], true);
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
