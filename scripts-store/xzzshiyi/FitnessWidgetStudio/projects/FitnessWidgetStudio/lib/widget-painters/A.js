// Generated dependency closure for A; do not hand edit.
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
function chartTicks(z, x, w, y, full = false) {
    const { p } = z;
    return rep(full ? 5 : 3, k => label(x + k * w / (full ? 4 : 2), y, k * (full ? 6 : 12) + '时', 9.1, p.muted, 520, k === 0 ? 'start' : k === (full ? 4 : 2) ? 'end' : 'middle'));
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
function bareReport(z, k) {
    const { p, r, v } = z;
    if (!z.med)
        return '';
    const x = 193, w = 161;
    let s = line(176, 19, 176, 155, p.line, .7);
    for (let i = 0; i < 3; i++) {
        const y = 28 + 45 * i;
        s += label(x, y, tags[i], 11.15, p.ink, 640);
        if (v[i] === null)
            s += label(x + w, y, '暂无记录', 10.55, p.muted, 500, 'end') + line(x, y + 12, x + w, y + 12, p.line, .74);
        else
            s += hourly(z, i, x, y + 5, w, i === 0 ? 22 : i === 1 ? 17 : 12, k ? 'caps' : 'area', 1);
    }
    return s + chartTicks(z, x, w, 155, true);
}
function speech(z) {
    const { p, v } = z;
    return sign(87, 24, p, 15.7) + rep(3, i => {
        const y = 58 + i * 44.2, t = v[i] === null ? '未记录' : amountName(i, v[i]);
        const h = v[i] === null ? 14.6 : shortSize(t, 19.8, 93 - units[i].length * 4);
        return label(16, y - .5, v[i] === null ? tags[i] : ['走了', '睡了', '喝了'][i], 13, p.muted, 580) +
            label(156, y, t, h, p.ink, 630, 'end') +
            label(156, y + 13.8, '目标 ' + z.goals[i] + ' ' + units[i], 10.1, p.muted, 530, 'end') +
            (i < 2 ? line(16, y + 20, 158, y + 20, p.line, .68) : '');
    });
}
function blackType(z) {
    const { p, v } = z;
    return sign(17, 23, p, 14.6, 'start') + rep(3, i => {
        const y = 61 + i * 43.7;
        const size = shortSize(v[i], 28.8, 82);
        return numeral(16, y, v[i], size, p.ink, 'start', 700) +
            label(157, y - 10, tags[i], 11, p.ink, 625, 'end') +
            label(157, y + 4, '/ ' + z.goals[i] + units[i], 10.9, p.muted, 530, 'end') +
            (i === 2 ? '' : line(16, y + 13, 157, y + 13, p.line, .63));
    });
}
function simpleCheck(z) {
    const { p, v, r } = z;
    return sign(89, 22, p, 14.9) + rep(3, i => {
        const y = 54 + i * 43.5;
        let x = 17;
        let status = r[i] === 1 ? box(x, y - 12, 14, 14, 3, p.ink) + pathD(`M${x + 3} ${y - 5}l3 3l5 -6`, 'none', p.bg, 1.55) :
            pathD(`M${x} ${y - 12}h14v14h-14Z`, 'none', p.muted, 1.21);
        if (v[i] === null)
            status += line(x + 4, y - 5, x + 10, y - 5, p.muted, 1.4);
        return status + pairValue(z, i, 41, y, 117, 20.3) +
            label(41, y + 14.2, tags[i], 10.3, p.ink, 600) +
            label(157, y + 14.2, v[i] === null ? '无记录' : r[i] === 1 ? '已完成' : statusWord(z, i), 10.3, p.muted, 550, 'end');
    });
}
function emptySafe(z) {
    const { p, v, r } = z;
    return sign(87, 24, p, 14.9) + rep(3, i => {
        const y = 55 + i * 43.6;
        let value = v[i] === null ? label(158, y, '未记录', 14.5, p.muted, 530, 'end') : label(158, y, amountName(i, v[i]), 16.8, p.ink, 650, 'end');
        let rule = label(158, y + 15.1, '目标 ' + z.goals[i] + units[i], 10.2, p.muted, 500, 'end');
        return box(16, y - 12.5, 4.3, 28.5, 2.1, r[i] === null ? p.line : p.ink) +
            label(27, y, tags[i], 12, p.ink, 640) + value + rule +
            (v[i] === null ? '' : label(27, y + 15.1, statusWord(z, i), 10.4, p.read[i], 550));
    });
}
function tactile(z) {
    const { p, v, r } = z;
    return sign(87.3, 23, p, 14.5) + rep(3, i => {
        const y = 50 + i * 43.4, c = p.ink, q = r[i] || 0;
        const rule = rep(14, j => {
            let x = 21 + j * 10.2, amt = clamp(q * 14 - j);
            const k = amt === 0 ? p.pale[i] : mix(p.muted, c, amt);
            if (i === 0)
                return box(x - 3.5, y + 7.6, 7, 6.6, 1.1, k);
            if (i === 1)
                return dot(x, y + 10.9, 3.4, k);
            return pathD(`M${x} ${y + 7}l4 4l-4 4l-4 -4Z`, k);
        });
        return label(17, y, tags[i], 11, p.ink, 600) + pairValue(z, i, 45, y, 113, 18.9) + rule;
    });
}
function leftUnit(z) {
    const { p, v, r } = z;
    return sign(87, 24, p, 15.3) + rep(3, i => {
        const y = 55.7 + i * 44;
        return icon(i, 23, y - 5.6, 15, p.ink) + label(37, y - 7.8, tags[i], 11, p.ink, 600) +
            label(37, y + 8.1, '目标 ' + z.goals[i] + units[i], 9.8, p.muted, 500) + numeral(158, y + 2, v[i], shortSize(v[i], 24.6, 60), p.ink, 'end', 665) +
            (i === 2 ? '' : line(16, y + 16, 158, y + 16, p.line, .75));
    });
}
painters.A = (z, k) => [speech, blackType, simpleCheck, emptySafe, tactile, leftUnit][k](z) + bareReport(z, k % 2);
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
