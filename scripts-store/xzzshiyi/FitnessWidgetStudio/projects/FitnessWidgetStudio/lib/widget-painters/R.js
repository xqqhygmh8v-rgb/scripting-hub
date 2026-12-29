// Generated dependency closure for R; do not hand edit.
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
function loop(x, y, r, w, i, p, ratio, cut = 0) {
    let t = cut ? (pi + cut / 2) : 0, span = 2 * pi - cut, v = ratio[i];
    let s = arc(x, y, r, t, span, p.pale[i], w);
    if (v !== null && v > 0) {
        if (v * span * r < w * .45) {
            const a = pt(x, y, r, t);
            s += cir(a[0], a[1], w * .49, p.acc[i]);
        }
        else
            s += arc(x, y, r, t, span * v, p.acc[i], w);
    }
    return s;
}
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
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
function facing(x, y, s, i, p, r) {
    const a = (r[i] || 0) * 2 * pi;
    return loop(x, y, s, 1.85, i, p, r) + (a > 0 ? halo(...pt(x, y, s, a), 2, p.acc[i], p.bg, .67) : '');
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
function radial(z, i, x, y, r, w, from, sweep, tip = true, cap = 'round') {
    const v = z.r[i], { p } = z, c = p.acc[i];
    return arc(x, y, r, from, sweep, p.pale[i], w, cap) + (v ? arc(x, y, r, from, sweep * v, c, w, cap) +
        (tip ? halo(...pt(x, y, r, from + sweep * v), w * .72, c, p.bg, .73) : '') : '');
}
painters.R = (z, k) => {
    const { p, r, med, v } = z;
    let s = '', cx = 87.33;
    if (k === 0) {
        s += sign(cx, 24, p, 14.7);
        for (let i = 0; i < 3; i++)
            s += facing(cx, 70, 34 - i * 8.1, i, p, r);
        s += heart(cx, 70, 14, p.read[0]);
        return s + rep(3, i => {
            let x = cx + (i - 1) * 51;
            return icon(i, x, 117, 12.8, p.read[i]) + tinyUnit(z, i, x, 140.5, 44.5, 16.3);
        }) + rightPlot(z, 'area');
    }
    if (k === 1) {
        s += sign(cx, 23, p, 14.6);
        for (let i = 0; i < 3; i++)
            s += radial(z, i, cx, 78, 49 - i * 9, 5.8, -pi / 2, pi, true);
        s += arc(cx, 78, 13, -pi / 2, pi, p.read[0], 1.25) + line(cx - 18, 78, cx + 18, 78, p.read[0], 1.25);
        s += rep(7, i => line(...pt(cx, 78, 16, (-.42 + i * .14) * pi), ...pt(cx, 78, 20, (-.42 + i * .14) * pi), p.read[0], 1.0));
        return s + legend(z, [103, 129, 154], 16, 142, { type: 'icons', size: 17.5 }) + rightPlot(z, 'sticks');
    }
    if (k === 2) {
        s += signature(cx, 20, p, 132, false, 14.5);
        for (let i = 0; i < 3; i++) {
            const x = 34, y = 56 + i * 42.7;
            s += radial(z, i, x, y, 14, 2.7, pi * .72, pi * 1.56, false);
            s += rep(11, j => line(...pt(x, y, 17, pi * (.72 + .156 * j)), ...pt(x, y, j % 5 === 0 ? 19 : 18, pi * (.72 + .156 * j)), p.muted, .68, j % 5 === 0 ? .92 : .56));
            s += icon(i, x, y, 14.1, p.read[i]) + pairValue(z, i, 58, y + 5.7, 101, 18.3, false, true);
            if (r[i])
                s += halo(...pt(x, y, 14, pi * (.72 + 1.56 * r[i])), 2, p.acc[i], p.bg, .67);
        }
        return s + rightPlot(z, 'caps', false, [56, 98.7, 141.4]);
    }
    if (k === 3) {
        s += sign(83, 49, p, 14.8, 'start');
        const pos = [[43, 27.5], [28, 55], [58, 55]];
        for (let i = 0; i < 3; i++) {
            const [x, y] = pos[i];
            s += loop(x, y, 12.95, 3.2, i, p, r) + icon(i, x, y, 13.4, p.read[i]);
        }
        return s + legend(z, [95, 124, 153], 16.2, 142, { type: 'labels', size: 19.25, ink: false }) + rightPlot(z, 'blocks');
    }
    if (k === 4) {
        s += sign(85, 50, p, 14, 'start');
        for (let i = 0; i < 3; i++)
            s += radial(z, i, 45, 45, 25.6, 6.2, i * 2 * pi / 3 + .19, 2 * pi / 3 - .38, false);
        s += arc(45, 45, 16, 0, 2 * pi, p.line, .7) + spark(45, 45, 20, p.read[1]) + spark(55, 37, 5, p.read[2]);
        return s + legend(z, [99, 126, 153], 16, 142, { type: 'icons', size: 19.3, ink: true, tight: true }) + rightPlot(z, 'line');
    }
    s += signature(cx, 19, p, 144, false, 14.2);
    for (let i = 0; i < 3; i++) {
        const x = 33, y = 54 + 43 * i, R = 15, tail = 119;
        const d = `M${x} ${y + R}A${R} ${R} 0 0 1 ${x} ${y - R}H${x + tail}`;
        s += pathD(d, 'none', p.pale[i], 3.6);
        if (r[i])
            s += pathD(d, 'none', p.acc[i], 3.6, 1, progressDash(r[i], pi * R + tail));
        s += icon(i, x, y + .5, 14, p.read[i]) + pairValue(z, i, 50, y + 7.2, 107, 18.4, false, true);
    }
    return s + rightPlot(z, 'dots', false, [54, 97, 140]);
};
function progressDash(ratio, length) {
    return ratio >= 1 ? '' : `stroke-dasharray="${length * ratio} ${length + 1}"`;
}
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
