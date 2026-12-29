// Generated dependency closure for C; do not hand edit.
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
function segmentFill(a, c, off) {
    return a <= 0 ? off : a >= 1 ? c : mix(off, c, .28 + .72 * a);
}
const kai = (x, y, v, size, c, align = 'start', wt = 500) => txt(x, y, v, size, c, wt, align, 'kai');
function printFold(z) {
    const { p, r } = z;
    let s = txt(16, 28, '@caption', 19, p.ink, 600, 'start', 'book', 'font-style="italic"') + line(16, 34, 158, 34, p.ink, 1.3) + line(16, 37, 158, 37, p.muted, .6);
    return s + rep(3, i => {
        const y = 58 + i * 40.5;
        return label(17, y, tags[i], 10.8, p.read[i], 660) + pairValue(z, i, 44, y, 114, 18.3) +
            rep(24, j => box(17 + j * 5.94, y + 7, 4.7, 3.42, .1, segmentFill(clamp(24 * (r[i] || 0) - j), p.ink, p.line)));
    });
}
function notebook(z) {
    const { p, v } = z;
    let s = rep(6, k => line(11, 31 + k * 21.6, 164, 31 + k * 21.6, p.muted, .65, .21)) +
        line(45, 0, 45, H, p.acc[0], .68, .46) + sign(56, 24, p, 15.2, 'start');
    return s + rep(3, i => {
        const y = 48 + i * 43.3;
        return kai(17, y, tags[i], 12, p.read[i], 'start', 600) + numeral(54, y, v[i], shortSize(v[i], 18.5, 72), p.ink, 'start', 600, 'book') +
            kai(156, y, units[i], 12, p.ink, 'end', 560) + label(54, y + 20, '目标 ' + z.goals[i] + ' ' + units[i], 10.4, p.muted, 500);
    });
}
function registry(z) {
    const { p, r } = z;
    const stamp = rep(3, i => dot(127 + 11 * i, 23, 3, p.acc[i]));
    return sign(17, 28, p, 15.1, 'start') + stamp + rep(3, i => {
        const y = 56 + i * 42.6;
        return txt(17, y, '0' + (i + 1), 15, p.muted, 500, 'start', 'mono') + line(41, y - 11, 41, y + 3, p.line, 1.3) +
            pairValue(z, i, 49, y + 1, 109, 18.6) + label(17, y + 15, tags[i], 10.2, p.read[i], 600) +
            rep(26, j => box(49 + j * 4.2, y + 10, 2.25, 6, .1, r[i] * 26 > j ? p.acc[i] : p.line));
    });
}
function courier(z) {
    const { p, r } = z;
    let s = rep(16, j => line(16 + j * 9, 9, 22 + j * 9, 1, p.acc[j % 2 ? 0 : 2], 4.5, .8)) +
        rep(16, j => line(16 + j * 9, H - 1, 22 + j * 9, H - 9, p.acc[j % 2 ? 0 : 2], 4.5, .8));
    s += sign(17, 35, p, 15.7, 'start') + spin(138, 30, -12, box(123, 17, 30, 24, 2, p.pale[2]) + pathD('M125 38L135 27L140 31L145 23L151 38Z', p.acc[2]) + dot(129, 24, 2.45, p.acc[0]));
    return s + rep(3, i => {
        const y = 70 + i * 36.4;
        return icon(i, 23, y - 5.7, 14, p.read[i]) + pairValue(z, i, 39, y, 118, 18.4) +
            rep(29, j => line(39 + j * 4.1, y + 6.7, 41 + j * 4.1, y + 6.7, (r[i] || 0) * 29 > j ? p.acc[i] : p.line, 1.66));
    });
}
function newspaper(z) {
    const { p, r, v } = z;
    let s = txt(87, 32, '@caption', 23.5, p.ink, 600, 'middle', 'book', 'letter-spacing="-.5"') + line(16, 39, 158, 39, p.ink, 1.35);
    s += label(17, 55, '步数', 11.4, p.read[0], 600) + label(157, 55, '目标 ' + z.goals[0] + ' 步', 10.1, p.muted, 530, 'end') +
        numeral(87, 89, v[0], shortSize(v[0], 34, 124), p.ink, 'middle', 600, 'classic') + line(16, 98, 158, 98, p.line, 1.5) + line(87, 104, 87, 155, p.line, .8);
    return s + rep(2, j => {
        const x = 49 + 76 * j;
        return label(x, 116, tags[j + 1], 10.2, p.read[j + 1], 600, 'middle') + tinyUnit(z, j + 1, x, 139, 56, 18.5);
    });
}
function paperTabs(z) {
    const { p, r, v } = z;
    return sign(87, 23, p, 14.5) + rep(3, i => {
        const y = 51 + i * 42;
        let shape = pathD(`M0 ${y - 17}H98L119 ${y}L98 ${y + 18}H0Z`, p.pale[i], 'none', 0, .55);
        return shape + box(13, y - 16, 2, 34, .85, p.acc[i]) + icon(i, 27, y, 14.3, p.read[i]) +
            numeral(42, y + 6, v[i], shortSize(v[i], 20, 61), p.ink) +
            label(157, y - 2, '/ ' + z.goals[i], 11.7, p.muted, 510, 'end') + label(157, y + 12, units[i], 10.8, p.muted, 500, 'end');
    });
}
painters.C = (z, k) => [printFold, notebook, registry, courier, newspaper, paperTabs][k](z) + rightPlot(z, ['blocks', 'line', 'dots', 'caps', 'area', 'sticks'][k], true);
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
