// Generated dependency closure for M; do not hand edit.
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
function arc(x, y, r, start, len, c, w, cap = 'round') {
    if (len >= pi * 2 - .00001)
        return cir(x, y, r, 'none', `stroke="${c}" stroke-width="${w}"`);
    if (len <= 0)
        return '';
    const a = pt(x, y, r, start), b = pt(x, y, r, start + len);
    return `<path d="M${a.join(' ')}A${r} ${r} 0 ${len > pi ? 1 : 0} 1 ${b.join(' ')}" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" fill="none"/>`;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lum = hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16) / 255)
    .map(s => s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4)
    .reduce((a, s, i) => a + s * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
const minContrast = (fg, ...bg) => Math.min(...bg.map(b => contrast(fg, b)));
function deepen(fg, back, target, towards) {
    if (minContrast(fg, ...back) >= target)
        return fg;
    let lo = 0, hi = 1;
    for (let i = 0; i < 10; i++) {
        let v = (lo + hi) / 2;
        if (minContrast(mix(fg, towards, v), ...back) < target)
            lo = v;
        else
            hi = v;
    }
    return mix(fg, towards, hi);
}
const shortVal = v => v === null ? '—' : String(v);
const fixed = x => Math.round(x * 100) / 100;
const pathD = (d, fill, stroke = 'none', sw = 0, o = 1, extra = '') => `<path d="${d}" stroke-linecap="round" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${o}" ${extra}/>`;
const mov = (x, y, stuff, extr = '') => `<g transform="translate(${x} ${y})${extr}">${stuff}</g>`;
const oval = (x, y, w, h, c, t = 0, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${t} ${x} ${y})" fill="${c}" opacity="${o}"/>`;
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function heart(x, y, s, c) {
    return mov(x, y, pathD('M0 5C-1.5 3.7-6 .3-6-2.35A3.17 3.17 0 0 1 0-3.6 A3.17 3.17 0 0 1 6-2.35C6 .3 1.5 3.7 0 5Z', c), ` scale(${s / 12})`);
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
function shadeSet(z) {
    const { p, id } = z;
    const swatch = (name, stops, style = 'l') => {
        const elem = style === 'r' ? 'radialGradient' : 'linearGradient';
        const axis = style === 'r' ? 'cx=".27" cy=".19" r=".87"' : style === 'x' ? 'x1="0" x2="1" y1="0" y2=".7"' : 'x1="0" x2="0" y1="0" y2="1"';
        return `<${elem} id="${id}${name}" ${axis}>${stops.map(([x, c, o]) => `<stop offset="${x}" stop-color="${c}" stop-opacity="${o == null ? 1 : o}"/>`).join('')}</${elem}>`;
    };
    const white = '#ffffff', black = '#02070f', t = p.dark;
    let s = swatch('groove', [[0, mix(p.end, black, t ? .41 : .18)], [.23, mix(p.end, black, t ? .28 : .073)], [1, mix(p.bg, white, t ? .015 : .43)]]);
    s += swatch('lift', [[.02, mix(p.bg, white, t ? .135 : .92)], [.54, p.bg], [1, mix(p.end, black, t ? .16 : .08)]], 'x');
    s += swatch('whiteball', [[0, mix(p.bg, white, t ? .52 : .96)], [.44, mix(p.bg, white, t ? .27 : .92)], [.79, mix(p.end, black, t ? .15 : .13)], [1, mix(p.end, black, t ? .3 : .25)]], 'r');
    s += swatch('mist', [[0, white, t ? .09 : .83], [1, white, t ? .02 : .23]], 'x');
    s += swatch('glint', [[0, white, .52], [.68, white, .09], [1, white, 0]]);
    s += swatch('foil', [[0, p.pale[2]], [.35, p.bg], [.7, p.pale[1]], [1, p.pale[0]]], 'x');
    s += rep(3, i => {
        let c = p.acc[i];
        return swatch('bead' + i, [[0, mix(c, white, .76)], [.25, mix(c, white, .24)], [.68, c], [1, mix(c, black, t ? .24 : .34)]], 'r') +
            swatch('pipe' + i, [[0, mix(c, white, .5)], [.27, mix(c, white, .16)], [.66, c], [1, mix(c, black, .19)]]) +
            swatch('tape' + i, [[0, mix(c, white, .26)], [.53, c], [1, mix(c, black, .13)]], 'x');
    });
    return '<defs>' + s + '</defs>';
}
const metal = (z, key) => 'url(#' + z.id + key + ')';
function jewel(z, x, y, r, i, light = false) {
    const { p } = z;
    return oval(x + .78, y + r * .55, r * .97, r * .67, '#071923', 0, p.dark ? .33 : .13) + dot(x, y, r, metal(z, light ? 'whiteball' : 'bead' + i)) +
        oval(x - r * .24, y - r * .44, r * .3, r * .125, '#ffffff', -26, .62);
}
function coin(z, x, y, r, i) {
    const { p } = z;
    return dot(x + .5, y + 1.2, r, '#101926', p.dark ? .26 : .1) + dot(x, y, r, metal(z, 'lift')) +
        arc(x, y, r - .54, -.54 * pi, .86 * pi, '#fff', .59) + icon(i, x, y, r * 1.22, p.read[i]);
}
function inlay(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 15.2);
    return s + rep(3, i => {
        const q = r[i] || 0, y = 51.4 + 43.2 * i, h = 8.2;
        return coin(z, 26, y, 11.2, i) + pairValue(z, i, 45, y - .1, 113, 18.1) +
            box(44, y + 6.2, 115, h, h / 2, metal(z, 'groove')) +
            (q ? box(45, y + 7.2, Math.max(.94, 113 * q), h - 2, (h - 2) * .5, metal(z, 'pipe' + i)) : '');
    });
}
function thread(z) {
    const { p, r } = z;
    return sign(87, 23, p, 14.7) + rep(3, i => {
        let y = 47.4 + 43 * i, t = r[i] || 0;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 38, y, 120, 18.1) + line(23, y + 12, 151, y + 12, p.line, 1.5) +
            rep(8, k => {
                let x = 23 + 18.25 * k, a = clamp(t * 8 - k);
                let air = dot(x, y + 12, 5.74, metal(z, 'groove')) + dot(x, y + 12, 4.2, p.pale[i]);
                return a === 1 ? jewel(z, x, y + 12, 5.51, i) : air + (a ? clip(z, 'partial' + i + 'b' + k, box(x - 5.56, y + 6, 11.2 * a, 12, 0, '#fff'), jewel(z, x, y + 12, 5.55, i)) : '');
            });
    });
}
function slider(z) {
    const { p, r } = z;
    return sign(18, 23, p, 14.7, 'start') + rep(3, i => jewel(z, 125 + 12 * i, 18.3, 3.9, i)) + rep(3, i => {
        const y = 47.5 + 43 * i, q = r[i] || 0, t = 21 + 132 * q;
        return label(16, y - .5, tags[i], 10.6, p.read[i], 600) + pairValue(z, i, 43, y, 115, 18.1) +
            box(15.5, y + 8, 143, 7.8, 4, metal(z, 'groove')) +
            (q ? box(17, y + 9, 4 + 132 * q, 5.75, 3, metal(z, 'pipe' + i)) : '') +
            (r[i] === null ? '' : jewel(z, t, y + 11.7, 6.2, i, true) + dot(t, y + 11.7, 1.35, p.acc[i]));
    });
}
function folded(z) {
    const { p, r } = z;
    return sign(87, 22, p, 14.7) + rep(3, i => {
        const y = 48.2 + i * 43.2, xx = 17, q = r[i] || 0, w = 139 * q;
        return icon(i, 23, y - 4.7, 14.1, p.read[i]) + pairValue(z, i, 38, y, 120, 18.2) +
            box(xx, y + 6.5, 140, 9.5, 2, p.pale[i]) +
            (q ? box(xx, y + 6.5, Math.max(.96, w), 9.5, 1.12, metal(z, 'tape' + i)) : '') +
            (w > 9 ? pathD(`M${xx + w - 7} ${y + 16}l7 -9.5l3 5l-5 7Z`, mix(p.acc[i], '#14151d', .4)) +
                pathD(`M${xx + w - 7} ${y + 16}l7 -9.5l3 5Z`, mix(p.acc[i], '#ffffff', .29)) : '');
    });
}
function glass(z) {
    const { p, r, w } = z;
    let s = z.clear ? '' : box(0, 0, 174.65, H, 0, metal(z, 'foil'), .77);
    s += sign(87.3, 24, { ...p, muted: deepen(p.muted, p.pale, 4.85, p.ink) }, 14.7) + rep(3, i => {
        const x = 13.4 + i * 50.7, cx = x + 23.1, q = r[i] || 0;
        let plaque = box(x, 36, 46.1, 121, 15, metal(z, 'mist'));
        plaque += box(x + .5, 36.6, 45, 119.7, 14.8, p.bg, p.dark ? .58 : .63) +
            line(x + 15, 36.5, x + 30, 36.5, '#fff', .69, p.dark ? .3 : .92);
        plaque += box(cx - 5.5, 51, 11, 46, 5.5, metal(z, 'groove')) + (q ? box(cx - 4.5, 96 - 44 * q, 9, Math.max(44 * q, .85), 4.5, metal(z, 'tape' + i)) : '');
        return plaque + icon(i, cx, 110, 13, p.read[i]) + tinyUnit(z, i, cx, 133, 42, 15.7);
    });
    return s;
}
function haloGlass(z) {
    const { p, r } = z, x = 87.3, y = 66;
    let s = sign(87.3, 22, p, 14.3);
    const radii = [32, 23, 14];
    s += rep(3, i => {
        let R = radii[i], t = r[i] || 0;
        return halo(x, y, R, 'none', metal(z, 'groove'), 7.35) +
            (t ? arc(x, y, R, 0, 2 * pi * t, metal(z, 'tape' + i), 5.05) + arc(x, y, R - 1.14, 0, 2 * pi * t, mix(p.acc[i], '#ffffff', .37), .85) + jewel(z, ...pt(x, y, R, 2 * pi * t), 3.02, i) : '');
    });
    s += heart(x, y, 11, p.read[0]);
    return s + rep(3, i => icon(i, 36 + i * 51.5, 114, 12.5, p.read[i]) + tinyUnit(z, i, 36 + i * 51.5, 136, 44, 16.2));
}
painters.M = (z, k) => shadeSet(z) + [inlay, thread, slider, folded, glass, haloGlass][k](z) + rightPlot(z, ['area', 'caps', 'line', 'blocks', 'dots', 'area'][k], true);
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
