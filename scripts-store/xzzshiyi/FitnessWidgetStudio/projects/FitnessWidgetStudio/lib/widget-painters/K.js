// Generated dependency closure for K; do not hand edit.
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
function scenery(z, k, span = 174.67, ht = 70) {
    const { p } = z, night = p.dark, c = p.acc, b = p.bg;
    const tint = (i, v) => mix(b, c[i], v);
    const sky = mix(b, c[k === 2 ? 1 : 2], night ? .155 : .265), rim = p.ink;
    const land = (d, fill, o = 1) => pathD(d + ' L181 76 H-6 Z', fill, 'none', 0, o);
    const brush = (d, fill, w = 1, opacity = 1) => pathD(d, 'none', fill, w, opacity);
    const group = (x, y, s, all) => mov(x, y, all, ` scale(${s})`);
    function sun(x, y, r, i = 0, moon = false) {
        const a = tint(i, night ? .98 : .88);
        return dot(x, y, r * 1.37, tint(i, .26), .44) + dot(x, y, r * 1.16, tint(i, .4), .55) + dot(x, y, r, a) +
            (moon ? dot(x + r * .38, y - r * .31, r * .97, sky) : '');
    }
    const bird = (x, y, s, f = p.ink) => group(x, y, s, brush('M-4 -1.6 Q-1 -2 0 0 Q1.4 -2.4 4 -2.2', f, .78, .84));
    const cloud = (x, y, s, o = .58) => group(x, y, s, pathD('M-19 0Q-17 -3.2-11 -3.4C-12 -8-5 -9-3 -6C-2 -14 12 -12 11 -5C16 -6 19 -2 20 0Z', b, 'none', 0, o));
    const fir = (x, y, h, fill) => group(x, y, h / 24, pathD('M0 -24L-3.1 -16.3L-1.6 -16.9L-4.7 -10.1L-2.6 -10.9L-6 -3.8L-1 -4.4L-.8 0H.8L1.1 -4.4L5.9 -3.2L2.6 -11L4.6 -10L1.9 -17L3.4 -16.2Z', fill));
    let art = box(-6, -1, 188, 80, 0, sky);
    if (night)
        art += rep(14, i => dot(17 + (i * 37) % 147, 6 + (i * 19 + i * i * 5) % 28, i % 4 ? .52 : .81, p.ink, .72) +
            (i % 6 ? '' : spark(17 + (i * 37) % 147, 6 + (i * 19 + i * i * 5) % 28, 4, p.ink)));
    else
        art += cloud(28, 22, .62) + cloud(137, 18, .87) + cloud(164, 27, .52);
    if (k === 0) {
        art += sun(118, 25.5, 13, 0) + land('M-6 47L9 43L33 35L46 38L76 25L91 35L116 41L134 30L152 36L181 27', tint(1, .32)) +
            land('M-6 33L20 25L29 28L39 24L61 37L73 39L87 47L120 51L155 35L181 40', tint(2, .53)) +
            pathD('M24 30L39 24L56 35L42 30L40 32L36 28L30 31Z', b, 'none', 0, .82) +
            land('M-6 44Q28 32 59 47T111 48L138 39L153 40L181 32', tint(2, .67)) +
            pathD('M-5 47Q54 50 112 47T182 46V68H-5Z', tint(2, .28)) +
            rep(8, j => line(97 + Math.sin(j * 14) * 9, 49 + 1.48 * j, 128 - Math.cos(j * 5) * 10, 49 + 1.48 * j, b, .84, .74)) +
            land('M-6 42Q17 49 29 51T87 61Q144 60 181 47', tint(2, .84)) +
            rep(10, l => fir(l * 5.4, 53 + l * .85, 9 + 9 * Math.cos(l * 16) ** 2, tint(2, .84))) +
            rep(7, l => fir(181 - l * 5, 51 + l * 1.4, 10 + 13 * Math.sin(l * 7) ** 2, tint(2, .84))) +
            bird(72, 17, .74) + bird(81, 14, .52) + bird(85, 20, .78);
    }
    if (k === 1) {
        art += sun(47, 29, 11, 0) + bird(67, 17, .94) + bird(77, 14, .64) + bird(81, 19, .51) + cloud(39, 30, .54, .75) +
            land('M-6 38Q8 33 29 38T58 40L83 43Q119 32 133 37T181 32', tint(1, .49)) +
            land('M-6 40H181', tint(2, .58)) +
            rep(22, j => line((j * 51) % 169, 42 + j % 12, 10 + (j * 51) % 169, 42 + j % 12, b, .76, j % 3 ? .45 : .82)) +
            mov(107, 48, pathD('M-15 0H17L11 4H-10Z', mix(rim, c[1], .36)) + line(0, -28, 0, 0, rim, .8) +
                pathD('M1 -26 Q12 -14 14 -2 L1 -3Z', b) + pathD('M-1.5 -21 Q-10 -9 -13 -2 L-1.5 -3Z', tint(0, .87)) + pathD('M0 -28L-6 -26L0 -24Z', c[0])) +
            land('M-6 53Q20 45 47 54T109 55Q150 49 181 50', tint(2, .79)) +
            brush('M2 57Q22 51 48 57T110 58T176 54', b, .75, .8) +
            land('M-6 58Q41 65 87 59T181 55', tint(2, .98));
    }
    if (k === 2) {
        art += sun(45, 27, 13, 0) + rep(2, j => rep(18, i => {
            const h = 8 + (i * 17 + 9 * j) % 23, x = i * 11 - 4 * j, y = 55 + 5 * j - h;
            return box(x, y, 10, h + 4, 0, tint(1, .25 + j * .22)) + rep(6, k => box(x + 2 + k % 2 * 3.7, y + 2 + 3 * Math.floor(k / 2), 2, 1.6, .1, (i + k) % 3 ? b : c[0], .7));
        })) +
            land('M-6 53H181', tint(1, .69)) +
            brush('M0 11Q60 28 116 17Q150 14 183 14', p.muted, .82) +
            line(24, 16, 24, 60, p.muted, 1.7) + line(16, 18, 33, 18, p.muted, 1.5) + line(152, 13.5, 152, 63, p.muted, 1.6) +
            brush('M92 31L87 26L96 19L105 26L100 31', rim, 1.3) + line(92, 19, 100, 19, rim, 1.4) +
            mov(56, 31, box(-1, -1, 76, 25, 5, rim) + box(0, 0, 74, 23, 4, c[0]) + box(0, 2, 74, 14, 1, b) +
                rep(8, j => box(2 + j * 9, 3.5, 7, 10, 1.1, j % 3 === 0 ? c[1] : tint(2, .74))) +
                line(1, 19, 72, 19, b, 1.1) + rep(4, j => dot(8 + [0, 9, 49, 58][j], 24, 2.55, rim))) +
            line(0, 58, 180, 58, rim, 1.3) + rep(9, j => brush(`M${3 + j * 21} 66l3 -8l5 6l5 -3l5 6`, tint(2, .9), 5));
    }
    if (k === 3) {
        art += sun(90, 22, 10, 1, night) +
            land('M-6 30Q28 18 53 38T111 39T181 18', tint(0, .26)) +
            rep(27, l => fir(l * 7, 53 + 7 * Math.sin(l * .48), 5 + 17 * Math.cos(l * .42) ** 2, tint(0, .34))) +
            land('M-6 41Q32 59 77 46T181 35', tint(0, .44)) +
            rep(25, l => fir(l * 7.8, 66 - 14 * Math.sin(l * .43), 12 + (l * 7) % 13, tint(0, .60))) +
            land('M-6 53Q44 39 79 55T181 45', tint(0, .69)) +
            rep(7, l => fir(5 + l * 10, 69, 50 - l * 5 + 7 * Math.cos(l * 1.2), tint(0, .96))) +
            rep(8, l => fir(188 - l * 9, 69, 56 - l * 5 - 9 * Math.sin(l * 2), tint(0, .96))) +
            bird(57, 19, .59) + bird(50, 15, .5) + bird(67, 14, .71);
    }
    if (k === 4) {
        art += sun(131, 21, 11, 1, true) + spark(94, 18, 7, c[1]) + spark(111, 11, 4, c[1]) +
            land('M-6 41Q27 36 53 43T104 35Q140 24 181 46', tint(0, .29)) +
            land('M-6 33Q21 24 62 40T149 51L181 41', tint(0, .48)) +
            land('M-6 60Q42 38 96 49T181 40', tint(0, .68)) +
            land('M-6 42Q28 49 61 57T144 52T181 51', tint(0, .9)) +
            pathD('M22 53L38 30L57 55Z', b) + pathD('M38 30L46 55H62L51 34Z', tint(1, .8)) +
            pathD('M29 54L37 40L41 55Z', tint(1, .91)) + line(29, 53, 66, 56, rim, .8) +
            dot(78, 53, 6.8, c[0], .36) + pathD('M73 55Q71 51 77 46Q76 50 80 48Q84 51 80 55Z', c[0]) + line(73, 56, 82, 54, rim, 1.3) + line(74, 54, 81, 56, rim, 1.3);
    }
    if (k === 5) {
        const balloon = (x, y, s, i) => group(x, y, s, pathD('M-3 12C-22 -6 -6 -16 0 -15C10 -15 19 -5 3 12Z', tint(i, .93)) +
            pathD('M-1 12C-9 -4 -6 -13 0 -15C6 -12 8 -2 1 12Z', b, 'none', 0, .91) +
            brush('M-3 12L-1.7 15H1.7L3 12', p.muted, .66) + box(-2.5, 15, 5, 3.7, .6, tint(1, .89)));
        art += balloon(65, 25, 1.01, 0) + balloon(108, 26, .56, 1) + cloud(27, 35, .86) + cloud(138, 39, .61) +
            land('M-6 42Q23 33 59 43T113 44Q143 35 181 42', tint(0, .45)) +
            land('M-6 49Q56 55 85 48T181 41', tint(2, .75)) +
            land('M-6 43Q45 39 78 54T181 49', tint(2, .95)) +
            rep(10, l => brush(`M${l * 4} 47Q${l * 9} 53 ${l * 12 - 5} 68`, b, 1, .6)) +
            pathD('M139 49V43L145 39L152 43V48Z', b) + pathD('M137 43L145 37L154 43Z', c[0]) + box(144, 45, 3, 4, .4, c[1]);
    }
    const title = `<linearGradient id="${z.id}haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0.82" stop-color="${b}" stop-opacity="0"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    art += '<defs>' + title + '</defs>' + box(-6, 0, 188, 70.1, 0, 'url(#' + z.id + 'haze)');
    return clip(z, 'picture', box(0, 0, z.med ? 176.7 : span, ht * 68.5 / 73, 0, '#fff'), mov(0, 0, art, ` scale(${span / 174.66667} ${ht / 73})`));
}
function landscapeSummary(z, k) {
    const { p, r } = z;
    const image = scenery(z, k, 174.67, 68);
    return image + (p.hasCaption ? box(44.25, 55.3, 86.2, 21.7, 11, p.bg, .96) + sign(87.35, 70.2, p, 14.3) : '') +
        rep(3, i => {
            const y = 95 + 28.3 * i;
            return icon(i, 23, y - 5.6, 14.9, p.read[i]) + pairValue(z, i, 38, y, 119, 17.7) + lineProgress(p, i, r[i], 38, y + 5, 119, 2.05, true);
        });
}
painters.K = (z, k) => landscapeSummary(z, k) + rightPlot(z, ['area', 'line', 'blocks', 'dots', 'caps', 'area'][k], true);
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
