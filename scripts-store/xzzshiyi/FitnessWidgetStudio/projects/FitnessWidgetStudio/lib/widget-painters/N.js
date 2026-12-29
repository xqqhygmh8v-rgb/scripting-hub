// Generated dependency closure for N; do not hand edit.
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
function leaf(x, y, w, h, angle, c, s = 1) {
    const d = `M0 0 C${-.61 * w} ${-.27 * h} ${-.58 * w} ${-.7 * h} 0 ${-h} C${.62 * w} ${-.6 * h} ${.58 * w} ${-.27 * h} 0 0Z`;
    return mov(x, y, pathD(d, c, 'none', 0, s), ` rotate(${angle})`);
}
function segmentFill(a, c, off) {
    return a <= 0 ? off : a >= 1 ? c : mix(off, c, .28 + .72 * a);
}
const song = (x, y, v, size, c, align = 'start', wt = 500) => txt(x, y, v, size, c, wt, align, 'song');
const kai = (x, y, v, size, c, align = 'start', wt = 500) => txt(x, y, v, size, c, wt, align, 'kai');
function stamp(x, y, c, back, r = 8) {
    return mov(x, y, box(-8, -8, 16, 16, 2, c) + box(-5.6, -5.7, 11.2, 11.4, 1, back) + box(-4.4, -4.5, 8.8, 9, 1, c) +
        line(-2.8, -2.9, 2.8, -2.9, back, .91) + line(-2.8, .06, 1.7, .06, back, .86) + line(-2.8, 2.9, 2.8, 2.9, back, .9) + line(-2.9, -2.7, -2.9, 2.7, back, .95), ` rotate(-4) scale(${r / 8})`);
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
function bamboo(x, y, scale, p, idx = 0) {
    const c = p.acc[idx], f = p.read[idx];
    let t = rep(4, j => pathD(`M${j * 2} ${-j * 11}l1.6 -10.3l2.5 .3l-1.5 10.25Z`, c, 'none', 0, .76));
    t += pathD('M4 -17Q8 -23 19 -24M6 -32Q3 -38 -8 -38M7 -36Q11 -41 18 -41', 'none', f, .85);
    for (const [a, b, len, d] of [[14, -23, 13, 120], [17, -24, 10, 77], [10, -22, 15, 145], [8, -23, 10, 61], [-3, -37, 16, -121], [-6, -38, 12, -90], [1, -35, 15, -151], [11, -39, 11, 24], [15, -41, 12, 120], [16, -41, 15, 78]]) {
        t += leaf(a, b, len * .23, len, d, f, .83);
    }
    return mov(x, y, t, ` scale(${scale})`);
}
function inkTitle(z) {
    return sign(18, 26, z.p, 16.7, 'start') + stamp(146, 20, z.p.read[0], z.p.bg, 7.1);
}
function inkRows(z, levels, x = 17, w = 141, sz = 19, mark = 0) {
    const { p, v } = z;
    return rep(3, i => {
        const y = levels[i], n = shortSize(v[i], sz, w - (i === 2 ? 96 : 86));
        let art = kai(x, y - .5, tags[i], 12.1, p.read[i], 'start', 600) +
            txt(x + 29, y, shortVal(v[i]), n, p.ink, 600, 'start', 'book') +
            song(x + w, y - .68, '/ ' + z.goals[i] + ' ' + units[i], 11.2, p.muted, 'end', 600);
        if (mark === 1)
            art += sumi(z, i, x, y + 9, w);
        return art;
    });
}
function inkWindow(z) {
    const { p } = z;
    let scene = dot(0, 0, 27, p.pale[2]) + dot(9, -11, 6, p.acc[0], .86) +
        pathD('M-28 -6Q-16 -11 -7 -1T15 3L28 -6V28H-29Z', p.acc[2], 'none', 0, .38) +
        pathD('M-30 6Q-16 12 -3 9T31 0V28H-31Z', p.acc[2], 'none', 0, .68) +
        pathD('M-29 10Q-11 5 2 15T31 12V30H-31Z', p.read[1], 'none', 0, .81) +
        bamboo(-19, 23, .84, p, 1);
    return mov(44, 43, clip(z, 'moonWindow', dot(0, 0, 26, '#fff'), scene) + halo(0, 0, 26, 'none', p.muted, .8) + halo(0, 0, 23.4, 'none', p.bg, .6));
}
function boundPage(z) {
    const { p } = z;
    let s = line(29, 0, 29, H, p.line, 1.35) + line(26, 0, 26, H, p.line, .6);
    s += rep(5, i => {
        const y = 28 + 29 * i;
        return dot(17, y, 2, p.muted) + line(0, y, 16.9, y, p.muted, 1.15) + (i === 4 ? '' : line(17, y, 17, y + 29, p.muted, 1.15));
    });
    s += sign(41, 29, p, 16.4, 'start') + stamp(148, 22, p.read[0], p.bg, 6.7);
    s += rep(3, i => {
        const y = 58 + i * 42;
        return icon(i, 46, y - 5, 14, p.read[i]) + pairValue(z, i, 60.5, y, 98, 18.6) + sumi(z, i, 39, y + 8.7, 119);
    });
    return s;
}
function bambooMeter(z) {
    const { p, v, r } = z;
    let s = sign(18, 25, p, 15.7, 'start') + bamboo(133, 32, .49, p, 0);
    s += rep(3, i => {
        const x = 37 + 50.5 * i, c = p.acc[i], amt = r[i] || 0;
        let stem = rep(5, j => {
            const y = 90 - j * 10.9, a = clamp(amt * 5 - j);
            const node = box(x - 3, y - 8.6, 6, 9.3, 1.5, p.pale[i]);
            return node + (a ? clip(z, 'b' + i + j, node, box(x - 3, y + .7 - 9.3 * a, 6, 9.3 * a, 0, c)) : '') +
                line(x - 3.6, y + .26, x + 3.6, y + .26, a ? c : p.pale[i], 1.2);
        });
        let branch = rep(3, j => {
            let y = 82 - 16 * j, dir = (j + i) % 2 ? 1 : -1, col = amt > j * .33 ? c : p.pale[i];
            return pathD(`M${x} ${y}q${7 * dir} -10 ${14 * dir} -8`, 'none', col, .88) +
                leaf(x + 10 * dir, y - 8, 2.8, 12, dir * 114, col) + leaf(x + 5 * dir, y - 6, 2.4, 10, dir * 51, col);
        });
        return stem + branch + kai(x, 109, tags[i], 11.9, p.read[i], 'middle', 600) + tinyUnit(z, i, x, 133, 44, 16.9);
    });
    return s;
}
function fanFold(z) {
    const { p, r } = z, x = 87.3, y = 85;
    let s = rep(3, i => {
        let start = -1.18 + .79 * i, all = .78, c = p.acc[i], t = r[i] || 0;
        return rep(8, j => {
            const d = all / 8, a = start + j * d, b = a + d - .005;
            const wing = (end, fill) => pathD('M' + pt(x, y, 11, a).join(' ') + 'L' + pt(x, y, 61, a).join(' ') + 'L' + pt(x, y, 61, end).join(' ') + 'L' + pt(x, y, 11, end).join(' ') + 'Z', fill);
            const v = clamp(8 * t - j);
            return wing(b, j % 2 ? p.pale[i] : mix(p.bg, p.pale[i], .62)) + (v ? wing(a + (b - a) * v, j % 2 ? c : mix(c, p.bg, .29)) : '') +
                line(...pt(x, y, 2, a), ...pt(x, y, 44, a), p.bg, .52, .78);
        });
    });
    s += dot(x, y - 4, 5.6, p.bg) + dot(x, y - 4, 2.2, p.muted) + stamp(27, 27, p.read[0], p.bg, 6);
    return s + sign(87.3, 17, p, 12.9) + inkRows(z, [104, 130, 155], 17, 141, 16.8);
}
painters.N = (z, k) => {
    const { p, r, v } = z;
    let s = '';
    if (k === 0)
        s = inkTitle(z) + inkRows(z, [54, 97, 140], 17, 141, 18.5, 1);
    if (k === 1)
        s = bambooMeter(z);
    if (k === 2)
        s = inkWindow(z) + sign(117.5, 43, p, 14.4) + stamp(119, 58, p.read[0], p.bg, 5.1) + inkRows(z, [96, 124, 152]);
    if (k === 3)
        s = boundPage(z);
    if (k === 4)
        s = fanFold(z);
    if (k === 5) {
        s = rep(15, i => line(13, 15 + i * 10.4, 161, 15 + i * 10.4, p.line, .45, .7)) + rep(15, i => line(14 + i * 10.4, 14, 14 + i * 10.4, 161, p.line, .45, .7));
        s += inkTitle(z) + rep(3, i => {
            const x = 36.3 + i * 51;
            return kai(x, 60, tags[i][0], 14, p.read[i], 'middle', 600) + kai(x, 77, tags[i][1], 14, p.read[i], 'middle', 600) +
                sumi(z, i, x - 14, 89, 28) + tinyUnit(z, i, x, 116, 45, 16.5) +
                rep(5, j => dot(x - 12 + j * 6, 146, 1.52, segmentFill(clamp((r[i] || 0) * 5 - j), p.acc[i], p.pale[i])));
        });
    }
    return s + rightPlot(z, ['area', 'caps', 'line', 'dots', 'blocks', 'sticks'][k], true);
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
