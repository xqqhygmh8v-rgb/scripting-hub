// Generated dependency closure for J; do not hand edit.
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
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const spin = (x, y, t, s) => `<g transform="rotate(${t} ${x} ${y})">${s}</g>`;
const oval = (x, y, w, h, c, t = 0, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${t} ${x} ${y})" fill="${c}" opacity="${o}"/>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function spark(x, y, s, c, o = 1) {
    return mov(x, y, pathD('M0 -5 Q.7 -.7 4.5 0Q.7 .6 0 5Q-.7 .6 -4.5 0Q-.7 -.7 0 -5', c, 'none', 0, o), ` scale(${s / 10})`);
}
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
function leaf(x, y, w, h, angle, c, s = 1) {
    const d = `M0 0 C${-.61 * w} ${-.27 * h} ${-.58 * w} ${-.7 * h} 0 ${-h} C${.62 * w} ${-.6 * h} ${.58 * w} ${-.27 * h} 0 0Z`;
    return mov(x, y, pathD(d, c, 'none', 0, s), ` rotate(${angle})`);
}
function segmentFill(a, c, off) {
    return a <= 0 ? off : a >= 1 ? c : mix(off, c, .28 + .72 * a);
}
function sumi(z, i, x, y, w) {
    const { p, r } = z, c = p.acc[i], a = r[i] || 0;
    let base = pathD(`M0 0q${.2 * w} -2 ${.42 * w} -.75T${w} -.3L${w} 1.8Q${.75 * w} .6 ${.5 * w} 1.4T0 2.1Z`, p.pale[i]);
    if (!a)
        return mov(x, y, base);
    const l = w * a;
    if (l < 3)
        return mov(x, y, base + dot(1, 0, 1.6, c));
    const paint = pathD(`M0 -.4L1 -1.8Q${l * .43} -.4 ${l} -1.68L${l * .975} .27L${l} .61Q${l * .39} .23 2 1.9Z`, c) +
        pathD(`M1 2.9Q${l * .53} .8 ${l * .93} 1.6M${l * .58} -1.8L${l * .79} -2.3`, 'none', c, .64, .69) +
        line(l * .87, 1.35, l, 1.14, c, .32, .6) + line(l * .94, 1.85, l * .98, 1.72, c, .48) + dot(3, 0, 2.55, c, .34);
    return mov(x, y, base + paint);
}
function treeSprig(z, autumn = false) {
    const { p } = z, c = autumn ? p.read[1] : p.read[0];
    function flower(x, y, s, tone, angle) {
        const core = mix(p.bg, c, .4);
        return mov(x, y, rep(5, j => spin(0, 0, j * 72, pathD('M0 0C-4.6 -1 -5 -8 -1.5 -8L0 -6.7L1.5 -8C5 -8 4.6 -1 0 0', tone) + line(0, -1, .45, -3, core, .55))) +
            dot(0, 0, 1.8, p.bg) + dot(0, 0, .93, c), ` rotate(${angle}) scale(${s})`);
    }
    let sprig = pathD('M-5 40Q9 33 12 29T28 24Q39 22 56 -2', 'none', c, 2.3) +
        pathD('M27 24Q31 11 24 5M32 22Q53 23 60 10M15 28Q13 17 9 14M43 12Q48 4 39 -1M23 25Q26 36 38 39', 'none', c, 1.18);
    let points = [[24, 9, 1], [36, 20, .88], [52, 17, .64], [42, 6, .59], [20, 26, 1.13], [11, 16, .81], [10, 34, .74], [37, 38, .77], [60, 9, .54], [45, 24, .6]];
    return sprig + points.map(([x, y, s], j) => {
        const t = mix(p.bg, p.acc[j % 4 === 0 ? 1 : 0], .37 + .56 * (j % 3) / 2);
        if (!autumn)
            return flower(x, y, s, t, j * 29);
        return mov(x, y, pathD('M0 7L-3 4L-10 4L-7 1L-10 -4L-4 -2L-4 -7L-2 -5L0 -11L2 -5L4 -7L4 -2L10 -4L7 1L10 4L3 4Z', t) + line(0, 0, 0, 9, c, .7), ` rotate(${j * 28}) scale(${s * .78})`);
    }).join('');
}
function rowBuds(z, y, i) {
    const { p, r } = z;
    return rep(12, j => {
        const a = clamp((r[i] || 0) * 12 - j), x = 21 + j * 12.05;
        const ellipse = oval(x, y, 4.06, 2.12, p.pale[i], -30);
        return ellipse + (a ? clip(z, 'petal' + i + 'u' + j, ellipse, box(x - 3.65, y - 4, 7.3 * a, 8, 0, p.acc[i])) : '');
    });
}
function spring(z) {
    const { p } = z;
    let s = treeSprig(z) + sign(113, 33, p, 15.9) + oval(56, 37, 3.1, 1.65, p.acc[0], 29, .69) + oval(71, 12, 2.68, 1.38, p.acc[0], -31, .52);
    return s + rep(3, i => {
        const y = 67 + 38.5 * i;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 37, y, 121, 18.3) + rowBuds(z, y + 9, i);
    });
}
function drizzle(z) {
    const { p, v, r } = z;
    let s = rep(22, j => {
        const x = 4 + j * 8.5, y = j * 37 % 32 - 3;
        return x < 95 && y >= 7 ? '' : line(x, y, x - 4, y + 10, p.acc[2], 1, .26);
    });
    let cloud = pathD('M-27 8C-36 6 -32 -9 -22 -6Q-18 -17 -10 -14Q4 -28 16 -10Q24 -10 25 -5C35 -3 34 10 25 11H-25Z', p.pale[2]) +
        pathD('M-26 8C-34 4 -27 -4 -17 -2Q-10 -14 0 -8Q16 -19 19 -2Q30 -4 30 7Z', p.bg, 'none', 0, .79);
    s += mov(121, 26, cloud) + sign(17, 32, p, 14.7, 'start');
    s += rep(3, i => {
        const x = 36 + 51.5 * i, y = 43, a = r[i] || 0;
        const shape = pathD(`M${x} ${y}c-3 8-17 21-17 29a17 17 0 0 0 34 0c0-8-14-21-17-29`, p.pale[i]);
        const fill = clip(z, 'rain' + i, shape, box(x - 18, y + 46 - 46 * a, 36, 46 * a, 0, p.acc[i]));
        const glyph = dot(x, 72, 10, p.bg) + icon(i, x, 72, 13, p.read[i]);
        return shape + fill + glyph + label(x, 107, tags[i], 10, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 132, 44, 17);
    });
    return s;
}
function lilyPad(x, y, s, p, a) {
    return mov(x, y, pathD('M0 0L13 2C9 12 -18 9 -16 -1C-14 -10 13 -11 15 -1Z', p.acc[1], 'none', 0, .73) + line(-6, -1, 1, -2, p.bg, .68, .59), ` rotate(${a}) scale(${s})`);
}
function koiFish(x, y, s, p, rot, i) {
    return mov(x, y, pathD('M-15 2Q-8 -4 -4 -9Q-1 -13 7 -11Q20 -8 10 -2Q2 2 -4 0L-11 1Q-14 11 -21 9Q-19 7 -19 5Q-24 2 -24 -1Q-17 -2 -15 2', p.acc[i]) +
        pathD('M-6 -3Q-6 -9 -2 -10L3 -1Q-3 0 -6 -3', p.bg, 'none', 0, .75) +
        pathD('M0 -1Q2 5 8 5L5 -2M-2 -8Q-4 -15 1 -16L3 -10', p.read[i], 'none', 0, .61) + dot(10, -7, 1, p.ink), ` rotate(${rot}) scale(${s})`);
}
function lily(z) {
    const { p, r } = z;
    let s = oval(87, 42, 71, 23, p.pale[2]) +
        lilyPad(47, 45, 1.27, p, 5) + lilyPad(70, 55, .76, p, 11) + lilyPad(132, 33, .91, p, -6) +
        koiFish(101, 39, .93, p, -5, 0) + koiFish(124, 55, .58, p, -161, 0);
    s += rep(7, j => leaf(48, 44, 7.5, 16 - j % 3 * 2, (j - 3) * 23, mix(p.bg, p.acc[0], .37 + j * .08), .9)) + dot(48, 43, 2.7, p.bg);
    s += signature(87.3, 80, p, 125, false, 13.9);
    return s + legend(z, [104, 129.6, 155.2], 17.3, 140, { type: 'icons', size: 17.4 });
}
function fall(z) {
    const { p, r, v } = z;
    let s = treeSprig(z, true) + sign(113, 30, p, 15.2, 'middle');
    s += icon(0, 24, 68, 16, p.read[0]) + numeral(41, 75, v[0], shortSize(v[0], 27, 71), p.ink) + label(158, 74, '/ ' + z.goals[0] + ' 步', 10.8, p.muted, 500, 'end');
    s += rep(14, j => {
        const x = 21 + j * 10.1, a = clamp(14 * (r[0] || 0) - j);
        return leaf(x - 2.1, 94, 5.9, 10.9, 27, segmentFill(a, p.acc[0], p.pale[0]));
    });
    return s + rep(2, i => {
        const y = 120 + i * 31;
        return icon(i + 1, 24, y - 5, 14.7, p.read[i + 1]) + pairValue(z, i + 1, 40, y, 118, 17.8) + lineProgress(p, i + 1, r[i + 1], 40, y + 5.25, 118, 2.1, true);
    });
}
function snowCrystal(x, y, R, p, i, progress) {
    let s = rep(6, j => {
        const val = clamp((progress || 0) * 6 - j);
        const c = segmentFill(val, p.acc[i], mix(p.muted, p.bg, .3));
        let twig = line(0, 0, 0, -17, c, 1.72);
        for (let d of [-1, 1]) {
            twig += line(0, -11, 4 * d, -15, c, 1.36) + line(0, -6, 5 * d, -10, c, 1.36);
        }
        return spin(0, 0, j * 60, twig);
    });
    return mov(x, y, s + dot(0, 0, 2.7, p.acc[i]) + dot(0, 0, 1.4, p.bg), ` scale(${R / 17})`);
}
function winter(z) {
    const { p, r } = z;
    let s = rep(26, k => dot((k * 43) % 172, (k * 69) % 173, k % 2 ? .76 : 1.57, p.acc[2], .11));
    s += sign(87.3, 24, p, 15.6);
    return s + rep(3, i => {
        let y = 51 + 43.7 * i;
        return snowCrystal(32.5, y, 14.9, p, i, r[i]) + pairValue(z, i, 56, y + 4, 103, 18.8) +
            lineProgress(p, i, r[i], 56, y + 10, 103, 2.28, true);
    });
}
function polar(z) {
    const { p, r } = z;
    let id = z.id + 'ribbon';
    let s = `<defs><linearGradient id="${id}" x1="0" x2="1" y1=".7" y2=".2">${p.acc.map((c, i) => `<stop stop-color="${c}" offset="${i / 2}"/>`).join('')}</linearGradient></defs>`;
    s += rep(28, j => {
        let y = 6 + .96 * j, a = 34 + Math.sin(j * .082) * 13;
        return pathD(`M-5 ${y}C26 ${y + 5} 35 ${a + 12} 74 ${a}S132 ${y - 24} 180 ${y + 4}`, 'none', 'url(#' + id + ')', 1.45, .06 + j * .013);
    });
    s += spark(28, 42, 9, p.acc[1]) + spark(48, 49, 6, p.acc[1]) + spark(146, 43, 9, p.acc[2]) + spark(117, 41, 6, p.acc[2]) +
        (p.hasCaption ? box(42.3, 6, 90, 26, 12, p.bg, .94) + sign(87.3, 24.4, p, 15.6) : '');
    return s + rep(3, i => {
        let y = 80 + 35 * i;
        return icon(i, 23, y - 5, 15.4, p.read[i]) + pairValue(z, i, 39, y, 118, 18.7) + sumi(z, i, 39, y + 6.3, 118);
    });
}
painters.J = (z, k) => [spring, drizzle, lily, fall, winter, polar][k](z) + rightPlot(z, ['area', 'dots', 'line', 'blocks', 'caps', 'area'][k], true);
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
