// Generated dependency closure for D; do not hand edit.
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
function petFace(x, y, s, p, asleep = false, normal = p.ink) {
    const eye = u => asleep ? pathD(`M${u - 1.8} -1q1.8 2.1 3.6 0`, 'none', normal, 1.08) : oval(u, 0, .97, 1.34, normal);
    return mov(x, y, eye(-4.8) + eye(4.8) + oval(-7.3, 2, 1.38, .83, p.acc[0], 0, .56) + oval(7.3, 2, 1.38, .83, p.acc[0], 0, .56) +
        pathD('M-1.9 1.45q1.9 2.8 3.8 0', 'none', normal, .86), ` scale(${s})`);
}
function bamboo(x, y, scale, p, idx = 0) {
    const c = p.acc[idx], f = p.read[idx];
    let t = rep(4, j => pathD(`M${j * 2} ${-j * 11}l1.6 -10.3l2.5 .3l-1.5 10.25Z`, c, 'none', 0, .76));
    t += pathD('M4 -17Q8 -23 19 -24M6 -32Q3 -38 -8 -38M7 -36Q11 -41 18 -41', 'none', f, .85);
    for (const [a, b, len, d] of [[14, -23, 13, 120], [17, -24, 10, 77], [10, -22, 15, 145], [8, -23, 10, 61], [-3, -37, 16, -121], [-6, -38, 12, -90], [1, -35, 15, -151], [11, -39, 11, 24], [15, -41, 12, 120], [16, -41, 15, 78]]) {
        t += leaf(a, b, len * .23, len, d, f, .83);
    }
    return mov(x, y, t, ` scale(${scale})`);
}
function orderFor(i) { return [i, ...[0, 1, 2].filter(k => i !== k)]; }
function focusTimeline(z, first = 0, kind = 'area') {
    if (!z.med)
        return '';
    const { p } = z;
    return line(177, 19, 177, 155, p.line, .7) + orderFor(first).map((i, j) => {
        const top = [27, 81, 124][j];
        return label(193, top, tags[i], 11, p.read[i], 630) + hourly(z, i, 193, top + 5, 162, [31, 19, 12][j], kind, 1);
    }).join('') + timeTicks(z, 193, 162, 157);
}
function lowerPair(z, hero) {
    const { p, r } = z;
    return orderFor(hero).slice(1).map((i, j) => {
        const y = 116 + 33 * j;
        return icon(i, 24, y - 5.55, 15, p.read[i]) + pairValue(z, i, 39, y, 119, 18.6) +
            lineProgress(p, i, r[i], 39, y + 5.8, 119, 2.25, true);
    }).join('');
}
function fluffy(z, x, y, r, animal, idx = 0) {
    const { p } = z, c = p.acc[idx], m = mix(c, p.bg, .38), white = mix(p.bg, p.ink, .04);
    let ears = '', snout = '';
    if (animal === 0) {
        ears = dot(-10, -10, 5.5, p.ink) + dot(10, -10, 5.5, p.ink);
        snout = oval(-6, 1, 3.83, 4.89, p.ink, 28) + oval(6, 1, 3.83, 4.89, p.ink, -28) + dot(-5, 0, 1.28, p.bg) + dot(5, 0, 1.28, p.bg) + oval(0, 4, 2, 1.32, p.ink);
    }
    else if (animal === 1) {
        ears = pathD('M-12 1L-14 -17L-2 -9L9 -10L15 -17L13 1Z', m);
        snout = pathD('M-14 -1Q-5 -1 0 6Q8 -3 14 -1Q14 11 0 11Q-10 11 -14 -1Z', white) +
            oval(0, 5, 2.1, 1.44, p.ink) + dot(-6, -1.6, 1.27, p.ink) + dot(6, -1.6, 1.27, p.ink);
    }
    else if (animal === 2) {
        ears = oval(-12, 1, 4.7, 10.7, p.read[idx], 19) + oval(12, 1, 4.7, 10.7, p.read[idx], -19);
        snout = oval(0, 4, 6.5, 5.2, white) + petFace(0, 0, 1.09, p) + oval(0, 2, 2.28, 1.61, p.ink) + oval(0, 7, 1.7, 2.8, p.acc[0]);
    }
    else {
        ears = dot(-10, -9, 5.7, m) + dot(10, -9, 5.7, m) + dot(-10, -9, 3, p.pale[idx]) + dot(10, -9, 3, p.pale[idx]);
        snout = oval(0, 5, 6, 4.8, p.pale[idx]) + petFace(0, 0, 1.16, p) + oval(0, 3, 2.09, 1.5, p.ink);
    }
    return mov(x, y, ears + oval(0, 0, 14, 11.9, animal === 0 ? white : m) + snout, ` scale(${r / 14})`);
}
function bambooPal(z) {
    const { p } = z;
    let scene = dot(48, 45, 30, p.pale[0]) + mov(26, 69, bamboo(0, 0, .97, p), ' rotate(-3)') + fluffy(p.dark ? { ...z, p: { ...p, ink: '#273138', bg: '#e1e4d6' } } : z, 51, 48, 18.2, 0);
    return scene + sign(121, 42, p, 13.6) + rep(3, i => dot(110 + i * 11, 56, 2.5, p.acc[i])) +
        legend(z, [101, 128, 155], 17, 141, { type: 'icons', size: 18 });
}
function animalPaw(x, y, s, c) {
    return mov(x, y, oval(0, 1.7, 3.65, 2.5, c) + oval(-3.56, -1.46, 1.16, 1.75, c, -24) + oval(3.56, -1.46, 1.16, 1.75, c, 24) +
        oval(-1.3, -3.1, 1.16, 1.75, c, -7) + oval(1.3, -3.1, 1.16, 1.75, c, 7), ` scale(${s})`);
}
function pupWalk(z) {
    const { p, r, v } = z;
    let s = fluffy(z, 138.5, 40, 18.4, 2) + sign(17, 24, p, 14.5, 'start');
    s += numeral(16, 54, v[0], shortSize(v[0], 26, 82), p.ink) + label(17, 70.9, '/ ' + z.goals[0] + ' 步', 11, p.muted, 500);
    s += rep(12, j => {
        const x = 21 + j * 12, y = 85 + (j % 2 ? 2.6 : -2.6);
        return spin(x, y, 68, animalPaw(x, y, .94, segmentFill(clamp((r[0] || 0) * 12 - j), p.acc[0], p.pale[0])));
    });
    return s + lowerPair(z, 0);
}
function friends(z) {
    const { p, r } = z;
    return sign(87, 23, p, 14.5) + rep(3, i => {
        const y = 52 + i * 43;
        return fluffy(z, 32, y - 2.8, 12.6, [1, 3, 2][i], i) + pairValue(z, i, 56, y + 1, 102, 18.5) +
            lineProgress(p, i, r[i], 56, y + 7.5, 102, 2.93, true);
    });
}
function penguin(z) {
    const { p, r } = z;
    const h = p.dark ? '#354961' : p.ink, white = p.dark ? p.ink : p.bg;
    let s = sign(87, 23, p, 14.7);
    return s + rep(3, i => {
        const x = 36.4 + 51.1 * i, t = r[i] || 0, y = 77 - 20 * t, c = p.acc[i];
        return box(x - 19, y, 38, 90 - y, 4, p.pale[i]) + box(x - 18, y, 36, 3, 1.5, c) +
            mov(x, y - 15.4, oval(-8, 2, 2.9, 7.1, h, 26) + oval(8, 2, 2.9, 7.1, h, -26) + oval(0, 0, 9, 14, h) +
                oval(-5, 13.2, 3.5, 1.54, c, -6) + oval(5, 13.2, 3.5, 1.54, c, 6) + oval(0, 2, 6.68, 9.62, white) +
                dot(-3.2, -3, 1, h) + dot(3.2, -3, 1, h) + pathD('M-2 -2H2L0 .5Z', c) + pathD('M-7 2Q0 4 7 2', 'none', c, 2.35) + line(3.5, 3, 5, 7, c, 2.25)) +
            label(x, 109, tags[i], 10.8, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 134, 44, 16.7);
    });
}
function distantBirds(z) {
    const { p, r } = z;
    let s = sign(17, 24, p, 14.7, 'start') + dot(138, 23, 10.6, p.pale[0]) + dot(138, 23, 7.2, p.acc[0]);
    const flying = (x, y, v, c) => mov(x, y, pathD('M-5.8 -1.5Q-2 -2.1 0 1Q3 -2.4 6 -1.5Q2 0 0 2.9Q-3 0 -5.8 -1.5', c), ` scale(${v})`);
    return s + rep(3, i => {
        const y = 49 + i * 43;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) +
            rep(10, j => flying(22 + j * 14.45, y + 11 + 2.58 * Math.sin(i + 5 * j), .89, segmentFill(clamp((r[i] || 0) * 10 - j), p.acc[i], p.pale[i])));
    });
}
function wakeFox(z) {
    const { p, r } = z;
    return sign(149, 25, p, 13.7, 'end') + fluffy(z, 39, 49, 18.5, 1) +
        icon(1, 76, 46.5, 14.3, p.read[1]) + numeral(158, 56, z.v[1], shortSize(z.v[1], 23.5, 65), p.ink, 'end') +
        label(158, 72, '/ ' + z.goals[1] + ' 小时', 11, p.muted, 500, 'end') +
        rep(8, j => spark(23 + j * 18.4, 86, 10.5, segmentFill(clamp((r[1] || 0) * 8 - j), p.acc[1], p.pale[1]))) + lowerPair(z, 1);
}
painters.D = (z, k) => [bambooPal, pupWalk, friends, penguin, distantBirds, wakeFox][k](z) + (k === 5 ? focusTimeline(z, 1, 'caps') : rightPlot(z, ['area', 'caps', 'blocks', 'line', 'dots'][k], true));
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
