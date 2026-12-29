// Generated dependency closure for S; do not hand edit.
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
function raceStripe(z, i, x, y, w, h, n = 18, slant = 3, stagger = false) {
    const { p, r } = z, dx = (w - slant) / n;
    return rep(n, j => {
        const a = clamp((r[i] || 0) * n - j), u = x + dx * j, b = dx * .74;
        const shape = (len, col) => pathD(`M${u} ${y + h}l${slant} ${-h}h${len}l-${slant} ${h}Z`, col);
        return shape(b, p.pale[i]) + (a ? shape(Math.max(.55, b * a), p.acc[i]) : '');
    });
}
function raceBoard(z) {
    const { p, v, r } = z;
    let s = sign(16, 24, p, 14.6, 'start');
    s += rep(3, i => pathD(`M${130 + 9 * i} 24l5 -10h5l-5 10Z`, p.acc[i]));
    for (let i = 0; i < 3; i++) {
        const y = 51 + i * 43.1;
        s += icon(i, 23, y - 5, 16, p.read[i]) + pairValue(z, i, 38, y, 120, 20.9) + raceStripe(z, i, 16, y + 6.2, 142, 8.2, 22, 3.4);
    }
    return s + rightPlot(z, 'blocks', false, [51, 94, 137]);
}
function speedHero(z) {
    const { p, v, r } = z;
    const hero = shortSize(v[0], 36.8, 95);
    let s = pathD('M-3 0H176V73L-4 92Z', p.pale[0]);
    s += sign(17, 21.3, { ...p, muted: deepen(p.muted, [p.pale[0]], 4.8, p.ink) }, 14, 'start') + icon(0, 148, 22, 16, p.read[0]);
    s += txt(14, 63, shortVal(v[0]), hero, p.ink, 700, 'start', 'num', 'letter-spacing="-1.3" italic') +
        label(158, 56, '/ ' + z.goals[0] + ' 步', 10.7, deepen(p.muted, [p.pale[0]], 4.8, p.ink), 600, 'end');
    s += mov(17, 80, raceStripe(z, 0, 0, -5, 141, 5.8, 24, 3), ' rotate(-5)');
    s += rep(2, i => {
        const y = 111 + 37 * i;
        return icon(i + 1, 23, y - 5, 15, p.read[i + 1]) + pairValue(z, i + 1, 38, y, 120, 20) + lineProgress(p, i + 1, r[i + 1], 17, y + 6, 141, 3, true);
    });
    return s + rightPlot(z, 'area', true);
}
function speedDial(z) {
    const { p, v, r } = z, cx = 87.3, y = 90;
    let s = sign(cx, 23, p, 14.7);
    const start = -pi * .494, span = pi * .988;
    s += rep(33, k => {
        const ang = start + k * span / 32, major = k % 4 === 0;
        let color = (r[0] > 0 && k <= r[0] * 32) ? p.acc[0] : (major ? mix(p.muted, p.end, .45) : p.pale[0]);
        return line(...pt(cx, y, major ? 46 : 51, ang), ...pt(cx, y, 57, ang), color, major ? 2.8 : 1.9);
    });
    if (r[0] !== null)
        s += mov(cx, y, spin(0, 0, (start + span * r[0]) * 180 / pi, pathD('M-3 -62L0 -58L3 -62Z', p.ink)));
    s += icon(0, cx, 57, 14, p.read[0]) + numeral(cx, 85, v[0], shortSize(v[0], 24.6, 80), p.ink, 'middle', 700) +
        label(cx, 100, '/ ' + z.goals[0] + ' 步', 10.5, p.muted, 500, 'middle');
    s += rep(2, j => icon(j + 1, 23, 121 + j * 28, 14, p.read[j + 1]) + pairValue(z, j + 1, 39, 126 + j * 28, 117, 17.5));
    return s + rightPlot(z, 'line', true);
}
function flags(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.3);
    s += rep(3, i => {
        let y = 48.7 + i * 43.4, a = Math.max(0, r[i] || 0);
        let stripe = box(16, y + 6, 142, 9, 4.5, p.pale[i]);
        const finish = rep(6, j => box(143 + j % 3 * 4, y + 6.5 + Math.floor(j / 3) * 4, 4, 4, .22, j % 2 ? mix(p.ink, p.bg, .19) : p.bg, .88));
        const meter = clip(z, 'flag' + i, stripe, (a ? box(16, y + 6, Math.max(.85, a * 142), 9, 0, p.acc[i]) : '') +
            rep(7, j => line(16 + 142 * (j + 1) / 8, y + 6, 16 + 142 * (j + 1) / 8, y + 9, p.bg, .9)) + (a >= 1 ? finish : ''));
        return label(17, y - .2, tags[i], 10.9, p.read[i], 700) + pairValue(z, i, 43, y, 115, 18) + stripe + meter;
    });
    return s + rightPlot(z, 'dots', true);
}
function sportsBadge(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.6);
    s += rep(3, i => {
        const x = 35.6 + 51.6 * i, quota = r[i] || 0, y = 58;
        const outline = fill => pathD(`M${x} 32L${x + 20} 39V62Q${x + 19} 77 ${x} 87Q${x - 19} 77 ${x - 20} 62V39Z`, fill);
        const window = outline(p.pale[i]);
        return window + (quota ? clip(z, 'win' + i, window, box(x - 21, 87 - Math.max(1.85, 55 * quota), 42, 55, 0, p.acc[i])) : '') +
            dot(x, y, 12.65, p.bg) + icon(i, x, y, 15.6, p.read[i]) +
            label(x, 105, tags[i], 10, p.read[i], 600, 'middle') +
            tinyUnit(z, i, x, 131, 45, 18) +
            (quota === 1 ? pathD(`M${x - 3} 153l2.3 2.3l4 -4`, 'none', p.acc[i], 1.5) : '');
    });
    return s + rightPlot(z, 'blocks', true);
}
function dashboard(z) {
    const { p, v, r } = z;
    const reverse = p.dark ? p.ink : p.bg, inverse = p.dark ? mix(p.bg, p.acc[0], .23) : p.ink;
    let s = box(0, 0, 175, 77, 0, inverse);
    s += txt(17, 20.4, '@caption', 14, reverse, 500, 'start', 'book', 'font-style="italic"') +
        icon(0, 147, 22, 17, reverse) + numeral(16, 57, v[0], shortSize(v[0], 32.5, 92), reverse, 'start', 700) + label(157, 56, '/ ' + z.goals[0] + ' 步', 11, reverse, 500, 'end');
    s += box(17, 65, 140, 3.1, 1.55, mix(inverse, reverse, .25)) + (r[0] ? box(17, 65, Math.max(r[0] * 140, 2), 3.1, 1.55, reverse) : '');
    s += line(87, 90, 87, 155, p.line, .8);
    s += rep(2, j => {
        const i = j + 1, x = 47 + j * 80;
        return icon(i, x, 99, 17, p.read[i]) + tinyUnit(z, i, x, 127, 61, 20.2) + raceStripe(z, i, x - 29, 149, 58, 5, 12, 1.6);
    });
    return s + rightPlot(z, 'caps', true);
}
painters.S = (z, k) => [raceBoard, speedHero, speedDial, flags, sportsBadge, dashboard][k](z);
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
