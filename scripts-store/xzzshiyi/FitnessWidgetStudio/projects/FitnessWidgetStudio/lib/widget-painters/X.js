// Generated dependency closure for X; do not hand edit.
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
const dot = (x, y, r, c, o = 1) => cir(x, y, r, c, `opacity="${o}"`);
const halo = (x, y, r, c, b, w) => cir(x, y, r, c, `stroke="${b}" stroke-width="${w}"`);
const sign = (x, y, p, size = 14, anchor = 'middle') => txt(x, y, '@caption', size, p.muted, 400, anchor, 'book', 'font-style="italic"');
const label = (x, y, v, size, c, wt = 500, align = 'start') => txt(x, y, v, size, c, wt, align);
const numeral = (x, y, v, size, c, align = 'start', wt = 600, face = 'num') => txt(x, y, shortVal(v), size, c, wt, align, face, 'letter-spacing="-.32"');
function spark(x, y, s, c, o = 1) {
    return mov(x, y, pathD('M0 -5 Q.7 -.7 4.5 0Q.7 .6 0 5Q-.7 .6 -4.5 0Q-.7 -.7 0 -5', c, 'none', 0, o), ` scale(${s / 10})`);
}
function clip(n, id, shape, contents) { const k = n.id + id; return `<defs><clipPath id="${k}">${shape}</clipPath></defs><g clip-path="url(#${k})">${contents}</g>`; }
function shortSize(v, cap, max) {
    const chars = String(v ?? '—');
    let w = chars === '—' ? 1 : chars.length * .588 - (chars.includes('.') ? .29 : 0);
    return Math.min(cap, max / w);
}
function tinyUnit(z, i, x, y, width = 44, sz = 15) {
    const { p, v } = z;
    return numeral(x, y, v[i], shortSize(v[i], sz, width), p.ink, 'middle') + label(x, y + 14, '/ ' + z.goals[i] + units[i], 9.1, p.muted, 500, 'middle');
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
function segmentFill(a, c, off) {
    return a <= 0 ? off : a >= 1 ? c : mix(off, c, .28 + .72 * a);
}
function sprite(arr, x, y, scale, hues) {
    const width = arr[0].length, height = arr.length;
    let data = {};
    arr.forEach((row, j) => {
        for (let i = 0; i < row.length;) {
            let k = i + 1;
            while (row[k] === row[i])
                k++;
            const color = hues[row[i]];
            if (color)
                data[color] = (data[color] || '') + `M${i} ${j}h${k - i}v1h-${k - i}Z`;
            i = k;
        }
    });
    return mov(x, y, Object.entries(data).map(([c, d]) => pathD(d, c, 'none', 0, 1, 'shape-rendering="crispEdges"')).join(''), ` scale(${scale}) translate(${-width / 2} ${-height / 2})`);
}
const lifePixels = ['.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'];
const boltPixels = ['....aa.', '...aaa.', '..aaa..', '.aaa...', 'aaaaaaa', '...aaa.', '..aaa..', '.aaa...', '.aa....'];
const lunarPixels = ['...aaaa..', '..aaa....', '.aaa...b.', 'aaa...bbb', 'aaa....b.', 'aaa......', '.aaa....a', '..aaaaaa.', '...aaaa..'];
const aquaPixels = ['...a...', '..aaa..', '..aaa..', '.aaaaa.', '.aaaaa.', 'aaaaaaa', 'abaaaaa', 'aabaaaa', '.aaaaa.', '..aaa..'];
const cratePixels = ['...aa...', '..aaaa..', '..abba..', '.abbbba.', '.abccba.', '.abccba.', '.abbbba.', '.abbbba.', 'aabbbbaa', 'aaabbaaa', 'aa....aa', '..c..c..', '...cc...', '...c....'];
const greenPixels = ['aa....aa', 'aba..aba', '.abaaba.', '..aaaa..', '...aa...', '..aaaa..', '.abbbba.', '.abbbba.', '..abba..', '..aaaa..'];
const pixIcon = (i, x, y, sz, c, b) => sprite([boltPixels, lunarPixels, aquaPixels][i], x, y, sz, { a: c, b });
const padValue = (z, i, x, y, w = 125) => {
    const { p, v } = z;
    const title = shortVal(v[i]), size = Math.min(18.3, (w - 52) / Math.max(.94, title.length * .61));
    return txt(x, y, title, size, p.ink, 600, 'start', 'mono') +
        label(x + w, y - .7, '/ ' + z.goals[i] + ' ' + units[i], 10.2, p.muted, 500, 'end');
};
function pixelHeart(z) {
    const { p, v, r } = z;
    let s = sign(18, 22.7, p, 14.7, 'start') + sprite(lifePixels, 146, 18, 1.73, { a: p.acc[0] });
    return s + rep(3, i => {
        const y = 46.2 + 43 * i, t = r[i] || 0;
        return pixIcon(i, 23, y - 5, 1.57, p.read[i], p.bg) + padValue(z, i, 39, y, 118) +
            rep(10, j => {
                let x = 22.4 + j * 14.26, f = clamp(t * 10 - j);
                const base = sprite(lifePixels, x, y + 12, 1.55, { a: p.pale[i] });
                return base + (f ? clip(z, 'life' + i + 'x' + j, box(x - 5.5, y + 6, Math.max(.6, 11 * f), 12, 0, '#fff'), sprite(lifePixels, x, y + 12, 1.55, { a: p.acc[i] })) : '');
            });
    });
}
function pixelRocket(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.7);
    return s + rep(3, i => {
        const x = 36 + i * 51.5, c = p.acc[i], t = r[i] || 0, y = 83 - t * 41;
        return box(x - 18, 31, 36, 67, 7, p.pane) + rep(7, l => {
            const yy = 37 + l * 9;
            return line(x - 17, yy, x - 14, yy, p.muted, .65, .65) + line(x + 14, yy, x + 17, yy, p.muted, .65, .65);
        }) + rep(3, j => spark(x + (-1) ** j * 10, 45 + j * 19, 3.9, p.acc[i])) +
            (r[i] !== null ? sprite(cratePixels, x, y, 1.57, { a: p.read[i], b: mix(p.bg, c, .34), c }) : label(x, 68, '—', 12, p.muted, 500, 'middle')) +
            (t > .05 ? rep(Math.floor(t * 5), j => dot(x + (-1) ** j * (j % 2 ? 2 : 1), y + 13 + j * 6, 1.35 - j * .15, c, .76 - j * .09)) : '') +
            label(x, 113, tags[i], 10, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 135, 46, 17.4);
    });
}
function lcdDigit(x, y, text, color, scale) {
    const shapes = ['abcefg', 'cf', 'acdeg', 'acdfg', 'bcdf', 'abdfg', 'abdefg', 'acf', 'abcdefg', 'abcdfg'];
    const lines = [[1.3, 0, 6.6, 1.4], [0, 1, 1.42, 6.8], [7.6, 1, 1.42, 6.8], [1.3, 7.8, 6.6, 1.4], [0, 9.2, 1.42, 6.8], [7.6, 9.2, 1.42, 6.8], [1.3, 15.6, 6.6, 1.4]];
    let t = '', xx = 0;
    for (const a of String(text)) {
        if (a === '.') {
            t += box(xx, 14.7, 2.35, 2.35, .2, color);
            xx += 4.6;
            continue;
        }
        const brand = a === '—' ? 'd' : shapes[Number(a)];
        t += rep(7, k => { const [u, v, w, h] = lines[k]; return brand.includes('abcdefg'[k]) ? box(xx + u, v, w, h, .28, color) : ''; });
        xx += 11.8;
    }
    const fit = Math.min(scale, 58 / Math.max(1, xx - 2.8));
    return mov(x, y + (scale - fit) * 17, t, ` scale(${fit})`);
}
function lcd(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.8);
    return s + rep(3, i => {
        const y = 35 + 43 * i, c = p.read[i], ink = deepen(p.muted, [p.pane], 4.85, p.ink);
        return box(14, y - 3, 147, 37, 6, p.pane) + pixIcon(i, 25, y + 10, 1.6, c, p.bg) + lcdDigit(39, y + 1, shortVal(v[i]), p.ink, 1.03) +
            label(154, y + 16.7, '/ ' + z.goals[i] + ' ' + units[i], 10.3, ink, 560, 'end') +
            rep(30, j => box(19 + j * 4.58, y + 24, 3.45, 4.3, .1, segmentFill(clamp((r[i] || 0) * 30 - j), p.acc[i], p.pale[i])));
    });
}
function runnerPix(z) {
    const { p, r, v } = z, run = r[0] || 0;
    let x = 22 + 129 * run;
    const sneaker = ['.....aaaa....', '....aaaaaa...', '....abbaba...', '....abbbba...', '.....aaaa....', '...cccccc.aa.', '..accccccaa..', '.aa.acccc....', '....aaaaa....', '...aaa.aaa...', 'aa.aa...aa...', 'aaaa....aa...', '........aaaa.'];
    let s = sign(17, 25, p, 14.8, 'start') + sprite(lifePixels, 146, 20, 1.76, { a: p.read[0] });
    s += stepsHero(z, 17, 60, 140, 28.1) + rep(18, j => {
        let a = clamp(run * 18 - j);
        return box(16 + j * 8, 94, 7.45, 6.25, .54, segmentFill(a, p.acc[0], p.pale[0]));
    });
    s += sprite(sneaker, x, 82, 1.55, { a: p.ink, b: p.bg, c: p.acc[0] });
    s += rep(4, k => { const q = 29 + 39 * k; return Math.abs(q - x) > 16 ? spark(q, 77 + k % 2 * 6, 6, p.acc[1]) : ''; });
    return s + rep(2, i => {
        const y = 124 + i * 29;
        return pixIcon(i + 1, 23, y - 5, 1.55, p.read[i + 1], p.bg) + padValue(z, i + 1, 39, y, 118);
    });
}
function pocketGarden(z) {
    const { p, r } = z;
    return sign(87.3, 24, p, 14.9) + rep(3, i => {
        const x = 36 + i * 51.5, t = r[i] || 0, c = p.acc[i];
        let tree = rep(6, j => {
            const y = 69 - 4.4 * j, a = clamp(t * 6 - j);
            return box(x - 1.7, y, 3.4, 4.65, 0, segmentFill(a, c, p.pale[i])) +
                (a ? sprite(['aaa', 'baa', 'aab'], x + (j % 2 === 0 ? -5 : 5), y - .6, 1.8, { a: c, b: p.bg }) : '');
        });
        tree += sprite(greenPixels, x, 63.3 - 27 * t, 1.82, { a: t ? c : p.pale[i], b: p.bg });
        tree += sprite(['aaaaaaaaaaaa', 'abbbbbbbbbba', '.abbbbbbbba.', '.abbbbbbbba.', '..abbbbbba..', '..abbbbbba..', '..aaaaaaaa..'], x, 80.4, 2.57, { a: p.read[i], b: p.pale[i] });
        return tree + pixIcon(i, x, 108, 1.52, p.read[i], p.bg) + tinyUnit(z, i, x, 133, 44, 16.8);
    });
}
function cityBlocks(z) {
    const { p, v, series } = z;
    let s = sign(17, 23, p, 14.5, 'start') + label(157, 22.3, '24 时', 10, p.muted, 600, 'end');
    const peaks = Array.from({ length: 24 }, (_, j) => series[0][2 * j] + series[0][2 * j + 1]);
    const max = Math.max(...peaks, 350);
    s += rep(24, j => {
        const t = peaks[j], x = 16 + j * 6;
        return rep(10, k => box(x, 72 - k * 4.15, 5.08, 3.43, .37, segmentFill(clamp(t / max * 10 - k), p.acc[0], p.pale[0])));
    });
    s += hourly(z, 1, 16, 79, 143, 8, 'caps', 0) + hourly(z, 2, 16, 89, 143, 6, 'caps', 0);
    return s + rep(3, i => pixIcon(i, 23, 106.5 + i * 21.4, 1.41, p.read[i], p.bg) + padValue(z, i, 39, 112 + i * 21.4, 119));
}
painters.X = (z, k) => [pixelHeart, pixelRocket, lcd, runnerPix, pocketGarden, cityBlocks][k](z) + rightPlot(z, ['dots', 'blocks', 'blocks', 'area', 'caps', 'dots'][k], true);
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
