// Generated dependency closure for P; do not hand edit.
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
function blossomMeter(z, i, x, y, n = 10, sz = 18.4) {
    const { p, r } = z;
    return rep(n, k => {
        const a = clamp((r[i] || 0) * n - k);
        const tint = segmentFill(a, p.acc[i], p.pale[i]);
        return spin(x, y, 360 * k / n, oval(x, y - .737 * sz, .211 * sz, .316 * sz, tint));
    }) + icon(i, x, y, sz * .77, p.read[i]);
}
function mountainLeaf(z, i, x, y, r) {
    const { p } = z;
    const d = `M0 ${r} C${-r * .8} ${r * .5} ${-r * 1.12} ${-r * .24} ${r * .53} ${-r} C${r * .78} ${-r * .53} ${r * 1.45} 0 0 ${r} Z`;
    const contour = pathD(d, p.pale[i]);
    let fill = 0;
    if (z.r[i])
        fill = clip(z, 'sprout' + i, contour, box(-r, r - 2 * r * z.r[i], 2 * r, 2 * r, 0, p.acc[i]));
    const veins = pathD(`M0 ${r * .94}Q0 ${-r * .1} ${r * .45} ${-r * .85} M${r * .035} ${r * .47} L${-.32 * r} ${-.06 * r} M${r * .11} ${.14 * r} L${r * .62} ${-.25 * r}`, 'none', p.bg, 1.03, .83);
    return mov(x, y, contour + (fill || '') + veins);
}
painters.P = (z, k) => {
    const { p, r } = z, cx = 87.33;
    let s = '';
    if (k === 0) {
        s += sign(cx, 23.9, p, 14.5);
        s += rep(3, i => blossomMeter(z, i, cx + (i - 1) * 51, 54.8, 10, 19.7));
        return s + legend(z, [98.8, 126, 153.3], 16, 142, { type: 'labels', size: 17.75 }) + rightPlot(z, 'dots');
    }
    if (k === 1) {
        s += sign(cx, 23, p, 14.5);
        s += rep(3, i => {
            const y = 51 + i * 43.1, yy = y + 12;
            return icon(i, 22, y - 4, 14, p.read[i]) + pairValue(z, i, 36, y + 1.6, 122, 18.1) +
                pathD(`M16 ${yy + 1.5}Q100 ${yy + 1} 156 ${yy - 1.7}`, 'none', mix(p.acc[i], p.bg, .45), .83) +
                rep(20, j => {
                    let x = 19 + 6.77 * j, dy = yy + 1.42 - 2.9 * (j / 20) ** 1.5, amt = clamp((r[i] || 0) * 20 - j);
                    return leaf(x, dy, 4.6, 10, j % 2 ? 124 : 55, segmentFill(amt, p.acc[i], p.pale[i]));
                });
        });
        return s + rightPlot(z, 'caps', false, [49.7, 92.6, 135.7]);
    }
    if (k === 2) {
        s += signature(cx, 21, p, 130, false, 14);
        for (let i = 0; i < 3; i++) {
            const x = cx + (i - 1) * 48.4, y = 67;
            s += rep(12, j => {
                let a = clamp((r[i] || 0) * 12 - j);
                let t = (-.354 + .708 * j / 11) * pi;
                return line(...pt(x, y, 4, t), ...pt(x, y, 22.2 + 1.7 * Math.cos((j - 5.5) * .66), t), segmentFill(a, p.acc[i], p.pale[i]), j === 0 || j === 11 ? 1.45 : 1.99);
            });
            s += dot(x, y, 2.34, p.read[i]) + line(x, y + 2, x, y + 6, p.read[i], .9);
        }
        return s + legend(z, [96, 124.4, 152.8], 16, 142, { type: 'icons', size: 18.3 }) + rightPlot(z, 'sticks');
    }
    if (k === 3) {
        s += signature(cx, 20.35, p, 144, false, 14.45);
        return s + rep(3, i => {
            const yy = 54.7 + i * 42.4;
            return mountainLeaf(z, i, 29, yy, 16.8) + pairValue(z, i, 52, yy + 6.8, 106.4, 18.5, false, true);
        }) + rightPlot(z, 'area', false, [54.7, 97.1, 139.5]);
    }
    if (k === 4) {
        let fruit = '';
        for (let i = 0; i < 3; i++) {
            const x = 27 + i * 18.2, h = [33, 37, 30][i];
            const branch = pathD(`M0 6 Q.5 ${-h * .32} 0 ${-h - 3}`, 'none', p.muted, .7, .72);
            const berries = rep(10, j => {
                let y = -j * h / 10, xx = j % 2 === 0 ? -5.2 : 5.4, a = clamp((r[i] || 0) * 10 - j);
                return line(0, y + .5, xx, y - 2, p.muted, .6, .68) + dot(xx, y - 2, 3.2, segmentFill(a, p.acc[i], p.pale[i]));
            });
            fruit += mov(x, 64.4, branch + berries + leaf(0, -h + 1, 4.7, 8.4, 24, p.read[i]), ` rotate(${(i - 1) * 8})`);
        }
        s += fruit + sign(82.5, 49, p, 14.2, 'start');
        return s + legend(z, [96.6, 125.3, 154], 16, 142, { type: 'icons', size: 19.4, ink: true, tight: true }) + rightPlot(z, 'dots');
    }
    s += signature(cx, 20, p, 132, false, 14.5);
    return s + rep(3, i => {
        const x = 33.2, y = 54.8 + 42.3 * i;
        return rep(24, j => {
            const theta = pi * j / 12, a = clamp((r[i] || 0) * 24 - j), tip = pt(x, y, j % 2 === 0 ? 17 : 15.5, theta);
            const color = segmentFill(a, p.acc[i], p.pale[i]);
            return line(...pt(x, y, 10.5, theta), ...tip, color, .85) + dot(...tip, 1.14, color);
        }) + icon(i, x, y, 13.8, p.read[i]) + pairValue(z, i, 57.5, y + 6.5, 101, 18.9, false, true);
    }) + rightPlot(z, 'line', false, [54.8, 97.1, 139.4]);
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
