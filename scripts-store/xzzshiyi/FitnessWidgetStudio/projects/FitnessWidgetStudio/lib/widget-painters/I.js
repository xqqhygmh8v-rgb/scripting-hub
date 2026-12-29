// Generated dependency closure for I; do not hand edit.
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
const amountName = (i, v) => v === null ? '暂无记录' : String(v) + units[i];
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const spin = (x, y, t, s) => `<g transform="rotate(${t} ${x} ${y})">${s}</g>`;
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
function stepsHero(z, x, y, width = 142, sz = 34) {
    const { p, v } = z;
    const tail = ' / ' + z.goals[0] + ' 步', t = shortSize(v[0], sz, width - 53);
    return numeral(x, y, v[0], t, p.ink) + label(x + width, y - .5, tail, 11, p.muted, 500, 'end');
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
function sole(x, y, s, c, other = false) {
    const p = pathD('M-2.3 1Q-4 -2 -2.6 -4Q0 -6 2.4 -5Q3.5 -4 2.9 -1L1.7 1Z', c) + box(-2, 2.1, 3.8, 2.9, 1.1, c);
    return mov(x, y, p, ` scale(${other ? -s : s} ${s}) rotate(13)`);
}
function walker(z) {
    const { p, v, r } = z;
    let s = icon(0, 23, 23, 16, p.read[0]) + label(38, 26, '步数', 11, p.read[0], 610) + sign(157, 26, p, 14.2, 'end');
    s += stepsHero(z, 16, 65, 142, 36.2);
    s += rep(16, j => {
        const t = clamp((r[0] || 0) * 16 - j), x = 21.4 + 8.78 * j, y = 85 + (j % 2 ? 4.5 : -4.5);
        return spin(x, y, 88, sole(x, y, .84, t ? mix(p.pale[0], p.acc[0], .35 + .65 * t) : p.pale[0], j % 2));
    });
    return s + lowerPair(z, 0) + focusTimeline(z, 0);
}
function sleepMoon(z) {
    const { p, r, v } = z, x = 43, y = 59;
    let s = sign(86.7, 22, p, 15);
    s += dot(x, y, 26.5, p.pale[1]) + pathD('M51 37A22 22 0 1 0 65 65Q39 70 51 37', p.acc[1]);
    s += spark(59, 47, 8.7, p.read[1]) + spark(53, 55, 5, p.read[1]) + spark(67, 40, 4.1, p.read[1]);
    s += label(83, 43, '睡眠', 10.9, p.read[1], 600) + numeral(82, 69, v[1], shortSize(v[1], 24, 74), p.ink) +
        label(83, 85, '/ ' + z.goals[1] + ' 小时', 11.2, p.muted, 500);
    return s + lowerPair(z, 1) + focusTimeline(z, 1, 'caps');
}
function jug(z) {
    const { p, r, v } = z, c = p.acc[2], h = 49 * (r[2] || 0);
    let s = sign(157, 23, p, 14.3, 'end');
    const shape = 'M31 25H50L52 34Q58 37 58 44V79Q58 83 54 83H27Q23 83 23 79V44Q23 37 29 34Z';
    s += pathD(shape, p.pale[2]) + clip(z, 'bottle', pathD(shape, '#fff'), box(21, 83 - h, 41, h, 0, c)) +
        box(30, 17.7, 21, 8, 2, p.read[2]) + rep(4, j => line(23, 46 + 8.7 * j, 29, 46 + 8.7 * j, p.bg, 1.65)) +
        line(52, 46, 52, 72, p.bg, 2.16, .74);
    s += label(75, 40.5, '饮水', 11, p.read[2], 600) + numeral(74, 69, v[2], shortSize(v[2], 25.7, 84), p.ink) +
        label(75, 85, '/ ' + z.goals[2] + ' 毫升', 10.5, p.muted, 500);
    return s + lowerPair(z, 2) + focusTimeline(z, 2, 'dots');
}
function adaptive(z) {
    const { p, v, r } = z;
    const valid = [0, 1, 2].filter(i => r[i] !== null);
    const unfinished = valid.filter(i => r[i] < 1);
    const focus = unfinished.length ? unfinished.sort((a, b) => r[b] - r[a])[0] : (valid[0] ?? 0);
    let x = focus;
    let s = label(17, 23, '今日', 11.9, p.muted, 600) + sign(157, 23, p, 14.4, 'end');
    s += box(13, 33, 148, 58, 12, p.pane) + label(22, 51, tags[x], 10.8, p.read[x], 600) + label(151, 51, statusWord(z, x), 10.8, p.read[x], 600, 'end');
    s += pairValue(z, x, 22, 77, 129, 24.2) + lineProgress(p, x, r[x], 22, 82.6, 129, 2.95, true);
    return s + lowerPair(z, x) + focusTimeline(z, x, x === 0 ? 'area' : 'caps');
}
function conventional(z) {
    const { p, v, r } = z;
    let s = sign(17, 24, p, 14.7, 'start');
    s += rep(3, i => icon(i, 118 + 16 * i, 20, 12, p.read[i]));
    return s + rep(3, i => {
        const cy = 51.4 + i * 43.3;
        const mark = label(17, cy, tags[i], 11.5, p.ink, 630);
        const act = label(158, cy, amountName(i, v[i]), v[i] === null ? 12.5 : 16.8, v[i] === null ? p.muted : p.ink, 600, 'end');
        const goal = label(17, cy + 14.7, '目标 ' + z.goals[i] + units[i], 9.95, p.muted, 500);
        return mark + act + goal + lineProgress(p, i, r[i], 91, cy + 10.3, 67, 3.08, true);
    }) + rightPlot(z, 'sticks', true);
}
function sleepClock(z) {
    const { p, v, r } = z;
    const mins = Math.round(v[1] * 60), vS = v[1] === null ? '—' : Math.floor(mins / 60) + '时' + String(mins % 60).padStart(2, '0') + '分';
    let s = sign(87, 23, p, 15.1) + icon(1, 24, 44, 14.7, p.read[1]) + label(39, 48, '睡眠', 11, p.read[1], 600) + label(157, 48, '目标 ' + z.goals[1] + ' 小时', 10.3, p.muted, 500, 'end');
    s += label(87, 78, vS, 23.6, p.ink, 610, 'middle');
    s += rep(8, j => {
        const val = clamp((r[1] || 0) * 8 - j), x = 17 + j * 17.8;
        return box(x, 86, 15.7, 5.5, 1.8, p.pale[1]) + (val ? box(x, 86, val * 15.7, 5.5, 1.8, p.acc[1]) : '');
    });
    return s + lowerPair(z, 1) + focusTimeline(z, 1, 'line');
}
painters.I = (z, k) => [walker, sleepMoon, jug, adaptive, conventional, sleepClock][k](z);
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
