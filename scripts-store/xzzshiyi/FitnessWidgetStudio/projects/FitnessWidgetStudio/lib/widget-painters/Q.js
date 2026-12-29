// Generated dependency closure for Q; do not hand edit.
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
function heart(x, y, s, c) {
    return mov(x, y, pathD('M0 5C-1.5 3.7-6 .3-6-2.35A3.17 3.17 0 0 1 0-3.6 A3.17 3.17 0 0 1 6-2.35C6 .3 1.5 3.7 0 5Z', c), ` scale(${s / 12})`);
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
function petFace(x, y, s, p, asleep = false, normal = p.ink) {
    const eye = u => asleep ? pathD(`M${u - 1.8} -1q1.8 2.1 3.6 0`, 'none', normal, 1.08) : oval(u, 0, .97, 1.34, normal);
    return mov(x, y, eye(-4.8) + eye(4.8) + oval(-7.3, 2, 1.38, .83, p.acc[0], 0, .56) + oval(7.3, 2, 1.38, .83, p.acc[0], 0, .56) +
        pathD('M-1.9 1.45q1.9 2.8 3.8 0', 'none', normal, .86), ` scale(${s})`);
}
function lazyCat(z) {
    const { p, v, r } = z, f = mix(p.pale[0], p.acc[0], .46), b = p.ink, h = p.bg;
    const complete = r[0] === 1;
    let cat = pathD('M-16 3Q-19 17 -32 10Q-39 6 -34 0', 'none', f, 6) +
        pathD('M-24 11Q-34 -7 -16 -12Q-1 -17 12 -5L24 0Q32 9 22 11Z', f) +
        pathD('M-15 -10L-11 -5M-9 -11L-5 -7', 'none', p.read[0], 2.5, .56) +
        pathD('M0 -6L2 -18L10 -12Q17 -13 21 -11L28 -17L30 -3Q34 11 15 11Q-6 12 0 -6', f) +
        pathD('M3.2 -10L3.85 -14L7 -11ZM23 -10L26.5 -13L27 -8Z', p.read[0]) +
        oval(15, 3, 12, 8, mix(p.bg, p.pale[0], .51)) + petFace(15, 1.4, 1.25, p, !complete) +
        oval(-4, 10.7, 6, 3.9, p.pale[0], -10) + oval(28, 10.5, 5.4, 3.6, p.pale[0], -7) +
        brushWhiskers(p, 2, 0) + spin(15, 0, 180, brushWhiskers(p, 2, 0));
    let s = sign(18, 29, p, 14.2, 'start') + mov(129, 30, cat, ' scale(.9)') +
        (complete ? heart(101, 11, 7, p.read[0]) : spark(101, 13, 7, p.acc[1])) +
        line(17, 40, 157, 40, p.line, 1.1);
    return s + rep(3, i => {
        const y = 66 + i * 39;
        return icon(i, 24, y - 5, 15, p.read[i]) + pairValue(z, i, 38, y, 119, 18.6) + lineProgress(p, i, r[i], 17, y + 7, 140, 3.4, true);
    }) + rightPlot(z, 'caps', false, [56, 95, 135]);
}
function brushWhiskers(p, x, y) {
    return mov(x, y, line(-5, -1, 0, 0, p.muted, .67) + line(-5, 2.8, 0, 1.5, p.muted, .67));
}
function birdie(z) {
    const { p, v, r } = z;
    const little = (i, x, y) => {
        const c = p.acc[i], hi = p.bg;
        return mov(x, y, pathD('M-9 -5L-4 -4Q-4 -10 1 -10Q6 -10 6 -5Q7 0 1 0Q-5 1 -9 -5', c) +
            pathD('M5 -6L9 -5L5 -4Z', p.read[(i + 1) % 3]) + dot(2.5, -6.6, .82, hi) + oval(-2, -3.6, 3, 1.55, hi, 24, .76) +
            line(-.5, -.5, -1, 1.4, c, .7) + line(2, -.5, 2.5, 1.5, c, .7) + (r[i] === 1 ? spark(-7, -10, 4, c) : ''));
    };
    let s = sign(87.3, 23, p, 15);
    return s + rep(3, i => {
        const y = 46 + i * 44, cy = y + 20;
        return label(16, y - .3, tags[i], 10.6, p.read[i], 600) + pairValue(z, i, 43, y, 115, 17.8) +
            line(16, cy, 158, cy, p.line, 1.35) +
            rep(6, k => dot(17 + 28 * k, cy, 1.41, p.muted, .47)) +
            (r[i] === null ? '' : little(i, 21 + 132 * r[i], cy - 1.4));
    }) + rightPlot(z, 'dots', false, [46, 92, 136]);
}
function weatherFriends(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 15);
    for (let i = 0; i < 3; i++) {
        const x = 35.5 + 51.7 * i, act = r[i] !== null && r[i] !== 0, c = mix(p.pale[i], p.acc[i], act ? .46 : .04);
        let body = i === 0 ? rep(12, l => line(...pt(0, 0, 17, l * pi / 6), ...pt(0, 0, 20, l * pi / 6), p.acc[i], 1.45)) + dot(0, 0, 14, c) :
            i === 1 ? pathD('M9 -14A18 18 0 1 0 14 11Q-7 8 9 -14', c) + spark(11, -7, 7, p.acc[i]) + spark(15, 0, 4.5, p.acc[i]) :
                pathD('M0 -20C-2 -12 -15 -5 -15 5A15 15 0 0 0 15 5C15 -5 2 -12 0 -20', c);
        s += mov(x, 59, body + petFace(i === 1 ? -5 : 0, i === 1 ? 5 : i === 0 ? 0 : 6, i === 1 ? .87 : 1.19, p, i === 1 || !act));
        s += label(x, 100, tags[i], 10.7, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 125, 45, 17.6) + lineProgress(p, i, r[i], x - 19, 149, 38, 3.1, true);
    }
    return s + rightPlot(z, 'area', true);
}
function village(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.9);
    for (let i = 0; i < 3; i++) {
        const x = 36 + 51.5 * i, top = [44, 39, 48][i], roof = top - 11;
        s += box(x - 15.75, top, 31.5, 91 - top, 2, p.pale[i]) + box(x + 7, roof + 2, 4.9, 10, 1, p.acc[i]) +
            pathD(`M${x - 18.5} ${top + 1}l18.5 -11l18.5 11Z`, p.acc[i]) +
            box(x - 3.2, 81, 6.4, 10, 2, p.acc[i]);
        for (let j = 0; j < 9; j++) {
            const xx = x - 11 + 8.2 * (j % 3), hh = (75 - top) / 3, yy = top + 6.5 + (2 - Math.floor(j / 3)) * hh;
            let a = clamp((r[i] || 0) * 9 - j);
            s += box(xx, yy, 5.1, hh * .68, .75, p.bg) + (a ? box(xx, yy, Math.max(.5, 5.1 * a), hh * .68, .75, p.acc[i]) : '');
        }
        s += icon(i, x, 106, 14, p.read[i]) + tinyUnit(z, i, x, 134, 45, 17.3);
    }
    return s + line(15, 91, 160, 91, p.line, .82) + rightPlot(z, 'blocks', true);
}
function hop(z) {
    const { p, r, v } = z;
    const pet = mov(0, 0, oval(-5, -9, 3.6, 8.5, p.pale[0], -12) + oval(5, -9, 3.6, 8.5, p.pale[0], 18) + oval(-5, -10, 1.35, 4.1, p.acc[0], -12) + oval(5, -10, 1.35, 4.1, p.acc[0], 18) + oval(0, 0, 12, 9, p.pale[0]) + petFace(0, -.7, .96, p, r[0] === null));
    let s = sign(17, 24, p, 14.5, 'start') + icon(0, 148, 20, 14, p.read[0]);
    const count = 10, now = Math.min(9, Math.floor(count * (r[0] || 0)));
    const stairs = rep(count, j => {
        const a = clamp((r[0] || 0) * count - j), h = 5 + j * 2.75, y = 98 - h;
        return box(17 + j * 14.3, y, 12.55, h, 2, p.pale[0]) + (a ? box(17 + j * 14.3, y, Math.max(a * 12.55, .7), h, 1.5, p.acc[0]) : '');
    });
    s += numeral(16, 53, v[0], shortSize(v[0], 26.8, 82), p.ink) + label(100, 46, '/ ' + z.goals[0] + ' 步', 10.2, p.muted, 500, 'start');
    s += stairs + mov(23.3 + 14.3 * now, 86 - now * 2.75, pet, ' scale(.72)');
    return s + rep(2, i => {
        const y = 123 + i * 30;
        return icon(i + 1, 23, y - 5, 14.5, p.read[i + 1]) + pairValue(z, i + 1, 39, y, 119, 17.8);
    }) + rightPlot(z, 'line', true);
}
function whale(z) {
    const { p, v, r } = z, c = p.acc[2], a = r[2] || 0;
    let s = sign(87, 23, p, 14.7);
    const pond = box(15.5, 34, 143.5, 66, 16, p.pale[2]);
    const y = 100 - 66 * a;
    s += pond + clip(z, 'sea', pond, a === 0 ? '' : pathD(`M13 ${y}q9 -3 18 0t18 0t18 0t18 0t18 0t18 0t18 0t22 0V102H13Z`, mix(p.pale[2], c, .255)));
    const fish = pathD('M-17 0Q-16 -15 0 -12Q10 -11 13 -3Q17 -4 17 -9Q22 -9 23 -6Q25 -10 29 -9Q29 -3 22 0Q18 11 -1 12Q-17 12 -17 0', p.read[2]) +
        pathD('M-16 4Q-6 8 12 5Q10 12 -1 12Q-13 12 -16 4', p.bg) + dot(-9, 0, 1.25, p.bg) +
        oval(4, 4, 4.9, 2.45, c, 32) + brushWhale(p);
    s += mov(41, 66, fish, ' scale(.91)') + label(86, 51.5, '饮水', 10.2, p.ink, 600) +
        numeral(85, 75, v[2], shortSize(v[2], 21, 63), p.ink) + label(86, 90, '/ ' + z.goals[2] + ' 毫升', 10, p.ink, 500);
    return s + rep(2, i => {
        const y = 124 + i * 29;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 39, y, 118, 17.5);
    }) + rightPlot(z, 'area', true);
}
function brushWhale(p) { return pathD('M-2 -15Q-3 -23 -10 -22M0 -16Q1 -22 6 -21', 'none', p.read[2], 1.7) + dot(-12, -19, 1.1, p.read[2]) + dot(7, -18, 1.3, p.read[2]); }
painters.Q = (z, k) => [lazyCat, birdie, weatherFriends, village, hop, whale][k](z);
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
