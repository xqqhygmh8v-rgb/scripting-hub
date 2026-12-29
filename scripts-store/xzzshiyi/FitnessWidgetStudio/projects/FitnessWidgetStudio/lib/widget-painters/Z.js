// Generated dependency closure for Z; do not hand edit.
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
function clearMark(z, i, x, y) {
    const { p, r } = z, c = p.read[i];
    return mov(x, y, r[i] === 1 ? dot(0, 0, 6.1, c) + pathD('M-3.1 -.4L-1.2 2L3 -2.4', 'none', p.bg, 1.44) :
        r[i] === null ? icon(i, 0, 0, 12.2, p.muted) : halo(0, 0, 5, p.pane, p.muted, .82) +
            (r[i] ? arc(0, 0, 5, 0, 2 * pi * r[i], c, 2.18) : ''));
}
function percentStack(z) {
    const { p, r } = z;
    return sign(18, 24, p, 14.8, 'start') + label(157, 24, '进度', 10.6, p.muted, 500, 'end') +
        rep(3, i => {
            const y = 53 + i * 43;
            return icon(i, 23, y - 5, 15, p.read[i]) + pairValue(z, i, 38, y, 120, 19) + lineProgress(p, i, r[i], 17, y + 9, 101, 3.9, true) +
                label(158, y + 14.6, statusWord(z, i), 10.1, p.read[i], 600, 'end');
        }) + rightPlot(z, 'caps', true);
}
function percentTable(z) {
    const { p, r } = z, x = z.med ? 187 : 0, w = z.med ? 164 : 142;
    let s = sign(87.3, 23, p, 14.8);
    s += rep(3, i => {
        const y = 55 + i * 43.3, text = statusWord(z, i);
        return label(17, y - 8, tags[i], 10.7, p.read[i], 600) +
            label(158, y - 8, text, 11.5, p.muted, 600, 'end') +
            pairValue(z, i, 17, y + 14, 141, 18.8) +
            (i === 2 ? '' : line(17, y + 20.8, 157, y + 20.8, p.line, .73));
    });
    return s + rightPlot(z, 'area', false, [54, 97.3, 140.6], 194);
}
function dayCount(z) {
    const { p, r, v } = z;
    const ok = r.filter(n => n === 1).length, missing = v.filter(n => n === null).length;
    let s = sign(17, 25, p, 14.2, 'start') + label(158, 24, '今日目标', 10.8, p.muted, 500, 'end');
    s += rep(3, i => {
        const x = 19 + i * 25;
        return box(x, 38, 21.5, 28, 7, r[i] === 1 ? p.read[i] : p.pale[i]) + icon(i, x + 10.75, 52, 15, r[i] === 1 ? p.bg : p.read[i]);
    });
    s += numeral(99, 59, missing === 3 ? null : ok, 24, p.ink) + label(157, 58, '/ 3 项', 12, p.muted, 500, 'end');
    s += line(16, 76, 158, 76, p.line, .77);
    return s + rep(3, i => clearMark(z, i, 23, 91.6 + i * 28.4) + pairValue(z, i, 38, 97 + i * 28.4, 120, 17.7)) +
        rightPlot(z, 'blocks', true);
}
function balanceText(z) {
    const { p, v, r, med, w } = z;
    let s = sign(16, 22.5, p, 14.5, 'start') + label(157, 22, '距目标', 10.2, p.muted, 530, 'end');
    s += rep(3, i => {
        const y = 46.5 + i * 43.5;
        return icon(i, 23, y - 3.7, 14.5, p.read[i]) + pairValue(z, i, 38, y, 119, 18.1) +
            lineProgress(p, i, r[i], 17, y + 9.4, 52, 2.95, true) + label(157, y + 14.5, statusWord(z, i, 'left'), 10.3, p.read[i], 550, 'end');
    });
    return s + rightPlot(z, 'dots', true);
}
function pixelSteps(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.6);
    s += rep(3, i => {
        const x = 36 + 51.5 * i;
        return rep(25, j => {
            const k = (4 - Math.floor(j / 5)) * 5 + j % 5, a = clamp((r[i] || 0) * 25 - k);
            const xx = x - 17.3 + 7.42 * (j % 5), yy = 38 + 7.42 * Math.floor(j / 5);
            return box(xx, yy, 5.15, 5.15, 1.42, p.pale[i]) + (a ? box(xx, yy, Math.max(.68, a * 5.15), 5.15, 1.3, p.acc[i]) : '');
        }) + label(x, 91, statusWord(z, i), 11.2, p.read[i], 610, 'middle') +
            icon(i, x, 109, 14, p.read[i]) + tinyUnit(z, i, x, 134, 45, 16.1);
    });
    return s + rightPlot(z, 'blocks', true);
}
function statusTags(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.8);
    s += rep(3, i => {
        const y = 55 + i * 44, x = 17, amt = r[i];
        const done = amt === 1, none = amt === null;
        const status = none ? '未记' : done ? '达标' : statusWord(z, i);
        const fill = done ? p.read[i] : none ? p.pane : p.pale[i];
        return box(x, y - 17, 40, 25, 7, fill) +
            label(x + 20, y - .6, status, 10.1, done ? p.bg : p.ink, 600, 'middle') + pairValue(z, i, 64, y + 1.5, 94, 17.9) +
            lineProgress(p, i, amt, x, y + 14.2, 141, 2.1, true);
    });
    return s + rightPlot(z, 'line', true);
}
painters.Z = (z, k) => [percentStack, percentTable, dayCount, balanceText, pixelSteps, statusTags][k](z);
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
