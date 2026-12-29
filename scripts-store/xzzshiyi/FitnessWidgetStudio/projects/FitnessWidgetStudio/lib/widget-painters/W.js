// Generated dependency closure for W; do not hand edit.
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
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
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
function flowing(z, i, x, y, w, h, t = 0, cap = true) {
    const { p, r } = z, progress = r[i] || 0, swing = Math.min(h * .058, progress * h * .25, (1 - progress) * h * .25);
    if (!progress)
        return '';
    const level = y + h * (1 - progress), c = p.acc[i];
    return rep(2, k => {
        let d = 'M' + x + ' ' + (y + h) + 'V' + level;
        for (let j = 0; j <= 22; j++) {
            const value = level + swing * Math.sin(t + 3 * k + .48 * j);
            d += ` L${fixed(x + w * j / 22)} ${fixed(value)}`;
        }
        return pathD(d + `L${x + w} ${y + h}Z`, c, 'none', 0, k === 0 ? .48 : .87);
    });
}
function waveGlobes(z) {
    const { p, r } = z;
    return sign(87.3, 23, p, 14.8) + rep(3, i => {
        const x = 36.4 + 51 * i, y = 59;
        const b = dot(x, y, 20, p.pale[i]);
        return b + clip(z, 'bowl' + i, b, flowing(z, i, x - 20, y - 20, 40, 40, i)) +
            label(x, 100, tags[i], 10.5, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 125, 44.6, 17.3) +
            label(x, 153, statusWord(z, i), 9.9, p.read[i], 600, 'middle');
    });
}
function waveRail(z) {
    const { p, r } = z;
    return sign(87.2, 23, p, 14.7) + rep(3, i => {
        let x = 17, y = 48.3 + 43.5 * i, a = r[i] || 0;
        const dx = 35.3;
        const path = `M${x} ${y + 12}` + rep(4, k => `q${dx * .25} -6 ${dx * .5} 0t${dx * .5} 0`);
        return icon(i, 23, y - 5, 14.9, p.read[i]) + pairValue(z, i, 39, y, 119, 18.4) +
            pathD(path, 'none', p.pale[i], 2.85) + (a ? clip(z, 'break' + i, box(15, y + 6, 2 + 141.2 * a, 14, 0, '#fff'), pathD(path, 'none', p.acc[i], 2.45)) : '');
    });
}
function arcFlags(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.5);
    s += rep(3, i => {
        let x = 36 + i * 51.5, y = 85, c = p.acc[i], t = r[i] || 0, flagHeight = 46 * t;
        return line(x - 12, y, x - 12, 37, p.muted, 1.16) + dot(x - 12, 37, 1.83, p.muted) +
            line(x - 17, y, x + 17, y, p.line, 1.2) +
            rep(3, k => line(x - 16, y - 12 * (1 + k), x - 13, y - 12 * (1 + k), p.muted, .71)) +
            (r[i] === null ? label(x + 3, 67, '—', 12, p.muted, 500, 'middle') : mov(x - 10.5, y - 15 - flagHeight * .7, pathD('M0 0Q6 -4 14 -1T28 1L24 7L28 13Q20 17 13 13T0 13Z', c) + line(2, 2, 2, 11, p.bg, .94, .69))) +
            icon(i, x, 105, 14.6, p.read[i]) + tinyUnit(z, i, x, 132, 45, 17.5);
    });
    return s;
}
function waveDay(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.9);
    const c = p.acc;
    s += rep(3, i => {
        let x = 36 + 51.4 * i, t = r[i] || 0;
        const pane = box(x - 19, 35, 38, 48, 9, p.pale[i]);
        const ht = 78 - t * 34;
        let sun = (r[i] !== null ? dot(x, ht, 6.2, p.acc[i]) +
            rep(8, k => line(...pt(x, ht, 8.2, pi * k / 4), ...pt(x, ht, 9.8, pi * k / 4), c[i], .78)) : '');
        return pane + clip(z, 'sunset' + i, pane, sun + pathD(`M${x - 21} 74q8 -6 19 0t24 1V85h-43Z`, mix(p.bg, c[i], .57))) + icon(i, x, 104, 14.4, p.read[i]) + tinyUnit(z, i, x, 132, 45, 18);
    });
    return s;
}
function sailHeight(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.9);
    return s + rep(3, i => {
        const x = 36.4 + 51 * i, y = 87, c = p.acc[i], progress = r[i] || 0;
        const edge = pathD(`M${x - 19} ${y - 8}H${x + 20}l-6 7H${x - 12}Z`, p.read[i]);
        const sail = pathD(`M${x - 4} ${y - 11}V${y - 52}Q${x + 11} ${y - 39} ${x + 17} ${y - 11}Z`, p.pale[i]);
        const flap = pathD(`M${x - 7} ${y - 11}L${x - 17} ${y - 11}L${x - 7} ${y - 35}Z`, p.pale[i]);
        const sea = pathD(`M${x - 19} 91q4 -3 9 0t9 0t9 0t9 0`, 'none', p.muted, .82);
        return sail + flap + edge + sea + clip(z, 'sail' + i, sail + flap, box(x - 20, y - 11 - 41 * progress, 40, 41 * progress, 0, c)) +
            label(x, 111, tags[i], 10.6, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 133, 44, 16.8);
    });
}
function dune(z) {
    const { p, r } = z;
    let s = box(0, 0, 175, 75, 0, p.pane);
    s += rep(3, i => {
        const a = r[i] || 0, y = 39 + 12 * i, c = p.acc[i];
        let d = `M-1 ${y}Q42 ${y + [16, 9, 13][i]} 88 ${y}T176 ${y}V83H-1Z`;
        return pathD(d, p.pale[i]) + clip(z, 'dune' + i, box(0, 0, 174.65 * a, 83, 0, '#fff'), pathD(d, c, 'none', 0, .86));
    });
    s += box(0, 77, 175, 6, 0, p.bg) + sign(87.33, 22, p, 14.6);
    return s + legend(z, [102, 128.6, 155], 17, 140, { type: 'icons', size: 17.8 });
}
painters.W = (z, k) => [waveGlobes, waveRail, arcFlags, waveDay, sailHeight, dune][k](z) + rightPlot(z, ['area', 'line', 'blocks', 'caps', 'area', 'line'][k], true);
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
