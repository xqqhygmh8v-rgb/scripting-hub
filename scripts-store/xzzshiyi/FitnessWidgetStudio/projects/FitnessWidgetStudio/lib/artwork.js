// Fitness Studio • vector geometry in the original 3× coordinate system.
// This module only constructs paths and label specifications. No DOM or image files.
const H = 524 / 3, W = 1116 / 3;
const painters = Object.create(null);
const tags = ['步数', '睡眠', '饮水'], units = ['步', '小时', '毫升'];
// Keep a label only if its branch actually contributed to the final layout.
// The delimiters are never sourced from a user. Custom captions are inserted
// by the native text layer after these markers are removed from the artwork.
// Each painter is synchronous. Markers preserve branch/discard/order semantics without
// serializing native labels into the SVG, then parsing the same labels back.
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
function emblem(style, cx, cy, p, ratio) {
    if (style === 0)
        return rep(3, i => loop(cx, cy, 22.7 - i * 6.85, 4.45, i, p, ratio));
    if (style === 3) {
        const petals = rep(5, i => `<ellipse cx="0" cy="-3.75" rx="1.72" ry="2.8" transform="rotate(${i * 72})" fill="${p.read[0]}"/>`);
        return rep(3, i => loop(cx, cy, 23 - i * 6.2, 3.75, i, p, ratio, 1.28)) +
            `<g transform="translate(${cx} ${cy}) rotate(1)" opacity=".88">${petals}${cir(0, 0, 1.45, p.bg)}</g>`;
    }
    if (style === 5) {
        return rep(3, i => {
            const a = 22.6 - i * 6.85, k = a * .53, v = ratio[i], w = 4.15, f = a - k;
            const d = `M0 ${-a}H${f}q${k} 0 ${k} ${k}V${f}q0 ${k} ${-k} ${k}H${-f}q${-k} 0 ${-k} ${-k}V${-f}q0 ${-k} ${k} ${-k}Z`;
            const path = (c, extra = '') => `<path d="${d}" transform="translate(${cx} ${cy})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
            const length = 4 * (2 * f + k * (1 + Math.asinh(1) / Math.SQRT2));
            return path(p.pale[i]) + (v ? path(p.acc[i], progressDash(v, length)) : '');
        });
    }
    return '';
}
function gauge(x, y, i, p, ratio) {
    const r = 17, sweep = pi * 1.55;
    let s = rep(20, k => {
        let z = k * sweep / 20 + pi + .225 * pi, f = Math.max(0, Math.min(1, (ratio[i] || 0) * 20 - k));
        return arc(x, y, r, z, sweep / 20 - .101, p.pale[i], 3.1, 'butt') + (f && k === 0 && f < .25 ? cir(...pt(x, y, r, z + .031), 1.14, p.acc[i]) : (f ? arc(x, y, r, z, Math.max(.024, f * (sweep / 20 - .101)), p.acc[i], 3.1, 'butt') : ''));
    });
    return s + icon(i, x, y, 16.7, p.read[i]);
}
function reading(i, x0, x1, cy, z, style, side = false) {
    const { p, v: vals } = z;
    const v = vals[i], str = v === null ? '—' : String(v), goal = String(z.goals[i]);
    let s = '', x = x0, size = (style === 1 ? 18.6 : style === 2 ? 18.1 : style === 4 ? 19.5 : 20.8);
    if (style === 0 || style === 4) {
        s += icon(i, x + 6.3, cy + .25, 14.3, p.read[i]);
        x += 19.3;
    }
    else if (style === 2) {
        s += txt(x, cy + 3.3, tags[i], 10, p.read[i], 600);
        x += 25;
    }
    else if (style === 3) {
        s += cir(x + 3, cy + .4, 2.55, p.acc[i]);
        x += 11.2;
    }
    else if (style === 5) {
        s += box(x, cy - 5.2, 3.05, 11.8, 1.52, p.acc[i]);
        x += 10.5;
    }
    const unitSize = style === 1 || style === 2 ? 10.45 : 11.2;
    const goalSize = style === 1 || style === 2 ? 12.35 : 13.1;
    const goalWidth = goalSize * (.575 * goal.length + .53);
    const unitWidth = unitSize * units[i].length;
    const right = x1 - unitWidth - 3.3, limit = right - goalWidth - x - 3.2;
    if (v === null)
        size *= .72;
    const color = v === null ? p.muted : (style === 3 ? p.read[i] : p.ink);
    const charWidth = str === '—' ? 1.0 : (.564 * str.length - (str.includes('.') ? .295 : 0));
    size = Math.min(size, limit / charWidth);
    let goalX = style === 4 ? right - goalWidth : Math.min(x + size * charWidth + 3.2, right - goalWidth);
    const baseline = cy + 6.5;
    s += txt(x, baseline, str, size, color, style === 2 ? 700 : 600, 'start', 'num', 'letter-spacing="-.47" data-v="now"');
    s += txt(goalX, baseline, '/ ' + goal, goalSize, p.muted, 500, 'start', 'num', 'letter-spacing="-.14" data-v="goal"');
    s += txt(goalX + goalWidth + 3.5, baseline - .35, units[i], unitSize, p.muted, 500, 'start', 'ui', 'data-v="unit"');
    return `<g data-reading="${i}">${s}</g>`;
}
function summary(style, z) {
    const { med, p, r: ratio } = z;
    const left = med ? 16 : 15.4, rw = med ? 145 : 144, cx = left + rw / 2;
    let s = '';
    if (style === 1) {
        s += signature(cx, 21, p, rw, false, 14.6);
        for (let i = 0; i < 3; i++) {
            let y = 55.7 + i * 43.0, x = left + 15.7;
            s += loop(x, y, 14.0, 3.05, i, p, ratio) + icon(i, x, y, 15, p.read[i]);
            s += reading(i, left + 39, left + rw + 1.5, y, z, style);
        }
    }
    else if (style === 2) {
        s += signature(cx, 19, p, rw, false, 13.6);
        s += rep(3, i => gauge(cx + (i - 1) * 49.4, 55.5, i, p, ratio));
        s += rep(3, i => reading(i, left, left + rw, 91 + i * 28.1, z, style));
    }
    else if (style === 4) {
        s += signature(cx, 21, p, rw, false, 14.6);
        s += rep(3, i => {
            const y = 47.5 + i * 43.6;
            const v = ratio[i];
            return reading(i, left, left + rw, y, z, style) + box(left, y + 14.1, rw, 3.55, 1.775, p.pale[i]) +
                (v ? box(left, y + 14.1, Math.max(3.55, rw * v), 3.55, 1.775, p.acc[i]) : '');
        });
    }
    else {
        const x = med ? left + 25.4 : left + 24.6, y = 40;
        s += emblem(style, x, y, p, ratio);
        s += med ? signature(166.8, H / 2, p, 121, true, 13.45) : signature(114.4, y, p, 91, false, 13.32);
        s += rep(3, i => reading(i, left, left + rw, 87.2 + i * 30.85, z, style));
    }
    return s;
}
function timeline(style, p, src) {
    const inline = style === 1 || style === 4;
    const x0 = inline ? 190 : 201.3, width = W - x0 - 16.7;
    const t = p.dark ? .28 : .23;
    let g = '';
    if (inline)
        g += line(175, 19.5, 175, H - 19.5, p.muted, .55, t * .75);
    const tick = () => rep(4, i => txt(x0 + width * i / 4, inline ? 159.8 : 156.5, i * 6 + '时', 9.55, p.muted, 500, 'start'));
    function grid(top, hh) {
        return rep(25, k => {
            let x = x0 + k / 24 * width;
            return line(x, top, x, top + hh, p.muted, k % 6 ? .35 : .58, k % 6 ? t * .43 : t);
        });
    }
    function marks(i, top, hh) {
        const c = p.acc[i], peak = Math.max(...src[i], i === 0 ? 360 : 1);
        const slot = width / src[i].length;
        const unit = slot * (style === 2 ? .72 : .68);
        return rep(src[i].length, k => {
            const x = x0 + (k + .5) * slot, amt = src[i][k], h = Math.max(unit, (amt / peak) * hh), bottom = top + hh;
            if (!amt)
                return cir(x, i === 2 ? top + hh / 2 : bottom - .8, .73, c, `opacity="${p.dark ? .29 : .23}"`);
            if (i === 2)
                return cir(x, top + hh / 2, Math.min(slot * .68, 2.42), c);
            if (i === 1 && (style === 1 || style === 4)) {
                if (src[i][k - 1])
                    return '';
                let j = k + 1;
                while (src[i][j])
                    j++;
                return box(x - unit / 2, top + hh * .19, (j - k) * slot - .4, hh * .62, hh * .26, c, .85);
            }
            return box(x - unit / 2, bottom - h, unit, h, style === 2 ? .4 : unit / 2, c, i === 1 ? .86 : 1);
        });
    }
    if (inline) {
        const ys = style === 1 ? [55.7, 98.7, 141.7] : [48.5, 92.1, 135.7];
        g += txt(x0, 24.5, '今日记录', 11, p.ink, 600) + txt(x0 + width, 24.5, '24 小时', 9.55, p.muted, 500, 'end');
        for (let i = 0; i < 3; i++) {
            const y = ys[i], hh = i === 2 ? 10.3 : i === 1 ? 16.5 : 21;
            g += grid(y - hh / 2, hh) + marks(i, y - hh / 2, hh);
        }
    }
    else {
        const y = [16.9, 65.9, 114.9];
        for (let i = 0; i < 3; i++) {
            const top = y[i] + 15.25, hh = i === 2 ? 9.5 : 23.7;
            g += txt(x0, y[i] + 9.1, tags[i], 11.3, p.ink, 600);
            g += grid(top, hh) + marks(i, top, hh);
        }
    }
    return g + tick();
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
const amountName = (i, v) => v === null ? '暂无记录' : String(v) + units[i];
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
function tickLine(p, r, i, x, y, width, count = 20, height = 7) {
    const cell = width / count;
    return rep(count, k => {
        const a = clamp((r || 0) * count - k), h = height * (k % 5 === 0 ? 1 : .72);
        return line(x + k * cell + cell / 2, y - h / 2, x + k * cell + cell / 2, y + h / 2, a ? mix(p.pale[i], p.acc[i], .43 + .57 * a) : p.pale[i], cell * .43, 1);
    });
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
// Main number left, goal right. Gaps use fixed edges rather than a space character.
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
function stepsHero(z, x, y, width = 142, sz = 34) {
    const { p, v } = z;
    const tail = ' / ' + z.goals[0] + ' 步', t = shortSize(v[0], sz, width - 53);
    return numeral(x, y, v[0], t, p.ink) + label(x + width, y - .5, tail, 11, p.muted, 500, 'end');
}
function tinyBadge(z, i, x, y, sz = 15) {
    const { p } = z;
    return icon(i, x, y, sz, p.read[i]);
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
function dialLabels(z, x, y, i, r = 10) {
    const { p } = z;
    return icon(i, x, y, r, p.read[i]);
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
function segments(z, i, x, y, r, n, w, alpha = 1.6 * pi, sep = .18) {
    const start = pi + (2 * pi - alpha) / 2, c = z.p.acc[i], unit = alpha / n, v = z.r[i] || 0;
    return rep(n, j => {
        let t = unit * (1 - sep), a = start + unit * j + .5 * unit * sep;
        return arc(x, y, r, a, t, z.p.pale[i], w, 'butt') + (v * n > j ? arc(x, y, r, a, t * clamp(v * n - j), c, w, 'butt') : '');
    });
}
// A – F · 初选
painters.base = (z, k) => summary(k, z) + (z.med ? timeline(k, z.p, z.series) : '');
// R · 轻环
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
// L · 直线
painters.L = (z, k) => {
    const { p, v, r } = z;
    const cx = 87.3;
    let g = signature(cx, 20, p, 145, false, 14.5);
    const mids = [];
    for (let i = 0; i < 3; i++) {
        const val = r[i] || 0, y = 48.4 + i * 43.2, x = 16, w = 142.5, c = p.acc[i], off = p.pale[i];
        if (k === 0) {
            g += icon(i, 22.5, y - .6, 14, p.read[i]) + pairValue(z, i, 36, y + 5, 122.5, 18.4, false, true);
            g += tickLine(p, val, i, x, y + 15.7, w, 32, 8.4);
            mids.push(y + .4);
        }
        else if (k === 1) {
            const yy = y + 6.8;
            g += box(16, yy - 15, 26.5, 29.5, 7, p.pane);
            const hp = 4.6;
            const track = box(16, yy - 15, hp, 29.5, 2.3, off), f = Math.max(.78, val * 29.5);
            g += track + (val ? clip(z, 'bookmark' + i, track, box(16, yy + 14.5 - f, hp, f, 0, c)) : '');
            g += icon(i, 31.8, yy, 15.8, p.read[i]);
            g += pairValue(z, i, 51.8, yy + 6.3, 106.6, 20, false, true);
            mids.push(yy);
        }
        else if (k === 2) {
            g += label(x, y + 4, tags[i], 10.8, p.read[i], 600);
            g += pairValue(z, i, 45, y + 4.5, 113.5, 18.2, false, false);
            g += rep(10, j => {
                const a = clamp(val * 10 - j), cell = (w + 2.5) / 10, xx = x + j * cell, len = cell - 2.5;
                return box(xx, y + 11, len, 5.2, 1.8, off) + (a ? box(xx, y + 11, Math.max(len * a, .6), 5.2, 1.8, c) : '');
            });
            mids.push(y + 4);
        }
        else if (k === 3) {
            const yy = y + 14;
            g += icon(i, x + 6, y - .9, 13.6, p.read[i]);
            g += pairValue(z, i, 35, y + 4.8, 123, 19, true, true);
            g += line(x, yy, x + w, yy, off, 2.1) + rep(3, j => line(x + (j + 1) * w / 4, yy - 2.2, x + (j + 1) * w / 4, yy + 2.2, p.muted, .65, .6));
            if (r[i] !== null)
                g += (val > 0 ? line(x, yy, x + w * val, yy, c, 2.1) : '') + halo(x + w * val, yy, 2.95, p.bg, c, 1.55);
            mids.push(y + 2);
        }
        else if (k === 4) {
            const top = y - 10.6;
            const base = box(x - 2, top, w + 4, 32, 7.5, p.pane);
            g += base + clip(z, 'band' + i, base, box(x - 2, top + 28.35, w + 4, 3.7, 0, off) + (val ? box(x - 2, top + 28.35, Math.max(5, (w + 4) * val), 3.7, 0, c) : ''));
            g += label(x + 5, y + 6.7, tags[i], 10.4, p.read[i], 600);
            g += pairValue(z, i, x + 34, y + 8, w - 39, 17.4);
            mids.push(y + 5);
        }
        else {
            g += icon(i, 22.6, y - .5, 13.6, p.read[i]);
            g += pairValue(z, i, 36, y + 4, 122.7, 18.7);
            g += rep(20, j => {
                const a = clamp(val * 20 - j), xx = x + 2.65 + j * (w - 5.3) / 19, yy = y + 14.2;
                return dot(xx, yy, 2.36, off) + (a ? dot(xx, yy, Math.max(.9, Math.sqrt(a) * 2.36), c) : '');
            });
            mids.push(y + .8);
        }
    }
    return g + rightPlot(z, ['sticks', 'area', 'blocks', 'line', 'caps', 'dots'][k], false, mids);
};
// T · 字排
function goalAndUnit(z, i, x, y, anchor = 'end', sz = 10.8) {
    return label(x, y, z.goals[i] + ' ' + units[i], sz, z.p.muted, 500, anchor);
}
function loud(z, i, x, y, size = 24, span = 86, align = 'start', accent = false, weight = 650, face = 'num') {
    const a = z.v[i], c = a === null ? z.p.muted : accent ? z.p.read[i] : z.p.ink;
    return numeral(x, y, a, shortSize(a, a === null ? size * .71 : size, span), c, align, weight, face);
}
painters.T = (z, k) => {
    const { p, v, r } = z;
    let s = '', x = 15.7, cx = 87.33;
    if (k === 0) {
        s += sign(cx, 24, p, 13.8);
        return s + rep(3, i => {
            const y = 61 + i * 44;
            return icon(i, 23, y - 8, 15.7, p.read[i]) + loud(z, i, 38.5, y, v[i] === null ? 24 : 26, 72, 'start', false, 640) +
                label(158, y - .3, '/ ' + z.goals[i] + units[i], 10.3, p.muted, 500, 'end') + (i < 2 ? line(x, y + 12, 159, y + 12, p.line, .65) : '');
        }) + rightPlot(z, 'caps', false, [53, 97, 141]);
    }
    if (k === 1) {
        s += sign(17.2, 29, p, 17, 'start') + rep(3, i => cir(137 + i * 8, 23, 2.2, p.acc[i]));
        s += line(16, 37, 158, 37, p.line, .75);
        return s + rep(3, i => {
            let y = 67 + 40 * i;
            return txt(x, y - 1, tags[i], 10.6, p.read[i], 500) +
                loud(z, i, 43, y, 24, i === 2 ? 58 : 64, 'start', false, 400, 'book') +
                txt(158, y - 1, '/ ' + z.goals[i] + ' ' + units[i], 10.6, p.muted, 400, 'end', 'ui');
        }) + rightPlot(z, 'area');
    }
    if (k === 2) {
        s += signature(cx, 20, p, 124, false, 14.1);
        return s + rep(3, i => {
            const y = 55 + 43 * i;
            return label(16, y - 1, tags[i], 11.2, p.ink, 600) + label(16, y + 11, units[i], 9.7, p.muted) +
                loud(z, i, 48, y + 8.5, 25.5, 67, 'start', true, 600) +
                line(117.5, y + 7.5, 122.5, y - 6, p.muted, .87, .8) + numeral(158.5, y + 6, z.goals[i], 12.9, p.muted, 'end', 480);
        }) + rightPlot(z, 'line', false, [55, 98, 141]);
    }
    if (k === 3) {
        s += sign(cx, 23, p, 14.2);
        return s + rep(3, i => {
            const y = 54.4 + 42 * i;
            return box(x, y - 13.6, 3.85, 27.2, 1.92, p.acc[i]) +
                label(26, y - 1, tags[i], 10.9, p.ink, 600) + label(26, y + 12, '目标 ' + z.goals[i] + units[i], 9.5, p.muted) +
                loud(z, i, 158.9, y + 9.5, 27.6, 70, 'end', false, 620, 'narrow');
        }) + rightPlot(z, 'blocks', false, [54.4, 96.4, 138.4]);
    }
    if (k === 4) {
        s += sign(cx, 23.8, p, 14.2);
        s += label(16, 44, '单位', 9.5, p.muted) + label(104, 44, '今日', 9.5, p.muted, 500, 'end') + label(158, 44, '目标', 9.5, p.muted, 500, 'end');
        s += line(16, 50, 158, 50, p.muted, .68);
        return s + rep(3, i => {
            const y = 71 + i * 35.4;
            return dot(x + 2.8, y, 2.5, p.acc[i]) + label(26, y + 3.5, units[i], 10.5, p.ink, 550) +
                loud(z, i, 104, y + 6, 19.8, 49, 'end', false, 600) + numeral(158, y + 4.7, z.goals[i], 13.5, p.muted, 'end', 500) +
                (i < 2 ? line(16, y + 17.8, 158, y + 17.8, p.line, .6) : '');
        }) + rightPlot(z, 'sticks');
    }
    s += sign(16, 26, p, 14.4, 'start') + icon(0, 149, 21, 16, p.read[0]);
    s += loud(z, 0, 14.7, 71, 40, 101, 'start', false, 600) + label(159, 70.7, '/ ' + z.goals[0] + ' 步', 10.9, p.muted, 500, 'end');
    s += lineProgress(p, 0, r[0], 16, 82, 143, 4.2, true) + line(86.5, 101, 86.5, 152, p.line, .8);
    s += rep(2, j => {
        let i = j + 1, x = j ? 96 : 16.2;
        return icon(i, x + 5.3, 105, 13, p.read[i]) + label(x + 16, 108.5, tags[i], 10.4, p.muted) +
            loud(z, i, x, 137, 23, 62, 'start', true, 580) + label(x, 152.4, '/ ' + z.goals[i] + ' ' + units[i], 9.65, p.muted);
    });
    return s + rightPlot(z, 'area');
};
// G · 分格
const edgeBox = (x, y, w, h, r, c, stroke, amount = .7) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}" stroke-width="${amount}"/>`;
function blockGoal(z, i, cx, y, size = 9.6) {
    return label(cx, y, '/ ' + z.goals[i] + units[i], size, z.p.muted, 500, 'middle');
}
function narrowStack(z, x, y, w, h, i) {
    const { p, v, r } = z;
    const full = box(x, y, w, h, w / 2, p.pale[i]), f = Math.max(.8, h * (r[i] || 0));
    return full + (r[i] ? clip(z, "column" + i, full, box(x, y + h - f, w, f, 0, p.acc[i])) : '');
}
painters.G = (z, k) => {
    const { p, v, r } = z, cx = 87.33;
    let s = '';
    if (k === 0) {
        s += signature(cx, 20.5, p, 134, false, 14);
        return s + rep(3, i => {
            const x = cx + (i - 1) * 50.5;
            let a = icon(i, x, 44.6, 16.4, p.read[i]);
            a += narrowStack(z, x - 6.5, 60, 13, 49, i);
            a += loud(z, i, x, 132, 16.7, 44, 'middle', false, 600) + blockGoal(z, i, x, 148, 9.4);
            if (i < 2)
                a += line(x + 25.25, 41, x + 25.25, 151, p.line, .65);
            return a;
        }) + rightPlot(z, 'blocks');
    }
    if (k === 1) {
        s += sign(cx, 23, p, 14.2);
        return s + rep(3, i => {
            const y = 53.5 + 42.2 * i;
            return box(12, y - 17.4, 150.6, 35, 12, mix(p.bg, p.acc[i], p.dark ? .11 : .085)) +
                icon(i, 29, y, 16, p.read[i]) + pairValue(z, i, 45.2, y + 6.6, 107.7, 19, true, true);
        }) + rightPlot(z, 'caps', false, [53.5, 95.7, 137.9]);
    }
    if (k === 2) {
        s += sign(cx, 22.5, p, 14);
        s += box(13, 33, 148.6, 53, 14.2, p.pane) + icon(0, 29, 59, 16, p.read[0]) +
            pairValue(z, 0, 44, 63, 108, 21.5) + lineProgress(p, 0, r[0], 25, 72, 124, 3.25, true);
        return s + rep(2, j => {
            const x = 13 + j * 77, i = j + 1;
            return box(x, 91, 71.4, 70, 14, p.pane) + icon(i, x + 16.2, 106, 13.4, p.read[i]) +
                label(x + 27.2, 109.8, tags[i], 10.5, p.muted) + loud(z, i, x + 10.5, 135, 20.7, 52, 'start', true) +
                label(x + 11, 148.5, '/ ' + z.goals[i] + units[i], 9.45, p.muted);
        }) + rightPlot(z, 'area');
    }
    if (k === 3) {
        s += sign(cx, 23, p, 14.4);
        s += box(13, 34, 71, 126, 14, p.pane) + icon(0, 48.5, 57, 23, p.read[0]);
        s += loud(z, 0, 48.5, 98.3, 22.6, 59, 'middle', false, 660) + blockGoal(z, 0, 48.5, 114, 10.7);
        s += tickLine(p, r[0], 0, 24, 136, 49, 11, 10);
        return s + rep(2, j => {
            const top = 34 + j * 65.5, i = j + 1, cx = 125;
            return box(89, top, 72.2, 60.3, 14, p.pane) + icon(i, cx, top + 13.5, 13.55, p.read[i]) +
                loud(z, i, cx, top + 36.9, 18.5, 54, 'middle', false, 600) + blockGoal(z, i, cx, top + 49.8, 9.3);
        }) + rightPlot(z, 'sticks');
    }
    if (k === 4) {
        s += txt(49, 44, '@top', 17, p.ink, 400, 'middle', 'book', 'font-style="italic"') +
            txt(49, 62.8, '@bottom', 17, p.ink, 400, 'middle', 'book', 'font-style="italic"') +
            spark(27.4, 25, 6.6, p.read[0]) + spark(68.2, 68.8, 8.45, p.read[1]);
        return s + rep(3, i => {
            let x = i === 1 ? 13.1 : 89.8, y = i === 0 ? 13.1 : 89.8;
            const cx = x + 35.8;
            return box(x, y, 71.6, 71.6, 16.2, mix(p.bg, p.acc[i], p.dark ? .11 : .082)) +
                icon(i, cx, y + 15.5, 14.3, p.read[i]) + loud(z, i, cx, y + 43, 20.2, 58, 'middle', true) +
                blockGoal(z, i, cx, y + 58.7, 9.65);
        }) + rightPlot(z, 'blocks');
    }
    s += sign(cx, 22.4, p, 14.25);
    const start = 36;
    s += edgeBox(14, start, 146.66, 123.1, 14.5, 'none', p.line, .84);
    s += clip(z, 'side', box(14, start, 146.66, 123.1, 14.5, '#fff'), box(104, start, 56.66, 123.1, 0, p.pane));
    return s + rep(3, i => {
        const y = start + 20.4 + 41.1 * i;
        return icon(i, 28, y, 15, p.read[i]) + loud(z, i, 41.5, y + 6.9, 19.3, 56.5, 'start', false) +
            label(132.4, y - 2.4, '目标', 8.7, p.muted, 500, 'middle') +
            label(132.4, y + 10.9, z.goals[i] + units[i], 9.2, p.muted, 550, 'middle') +
            (i === 2 ? '' : line(14.1, y + 20.64, 160.54, y + 20.64, p.line, .74));
    }) + rightPlot(z, 'line', false, [56, 97, 138]);
};
// P · 花园
function leaf(x, y, w, h, angle, c, s = 1) {
    const d = `M0 0 C${-.61 * w} ${-.27 * h} ${-.58 * w} ${-.7 * h} 0 ${-h} C${.62 * w} ${-.6 * h} ${.58 * w} ${-.27 * h} 0 0Z`;
    return mov(x, y, pathD(d, c, 'none', 0, s), ` rotate(${angle})`);
}
function daisy(x, y, r, n, c, mid, t = 0) {
    return rep(n, j => spin(x, y, t + 360 / n * j, oval(x, y - r * .58, r * .218, r * .43, c))) + dot(x, y, r * .25, mid);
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
// U · 原版微调
const svgInk = { line, box, dot, arc };
function faithfulPlot(z) {
    const { line, box, dot } = z.pen || svgInk;
    const { p, series } = z, x = 203.2, w = 152.6;
    if (!z.med)
        return '';
    let out = '';
    for (let i = 0; i < 3; i++) {
        const y = 28 + i * 48.8, top = y + 6.5, h = i === 2 ? 9 : 22.6, s = series[i], peak = Math.max(i === 0 ? 360 : i === 1 ? 30 : 1, ...s), c = p.acc[i];
        out += label(x, y, tags[i], 11.6, p.ink, 600);
        out += rep(25, k => line(x + w * k / 24, top, x + w * k / 24, top + h, p.muted, k % 6 ? .36 : .61, k % 6 ? .17 : .42));
        out += rep(s.length, j => {
            const X = x + (j + .5) * w / s.length, a = s[j], bot = top + h;
            if (!a)
                return i === 2 ? '' : dot(X, bot - .3, .86, c, .29);
            if (i === 2)
                return dot(X, top + h / 2, 2.5, c);
            const L = Math.max(2.35, h * a / peak);
            return box(X - 1.11, bot - L, 2.22, L, 1.04, c);
        });
    }
    return out + rep(4, i => label(x + i * w * .25, 155.6, i * 6 + '时', 10.9, p.muted, 600));
}
const tuneBase = [0, -1, 0, 0, 0];
const rimSize = [5.15, 2.92, 3.8, 3.15, 4.55, 5.1];
function closeRings(z, k) {
    const { line, dot, arc } = z.pen || svgInk;
    const { p, r } = z, x = 41, y = 41;
    const [weight, gap, , , opacity] = z.opt.tune || tuneBase;
    const pen = weight ? weight * .1 : rimSize[k];
    const cut = gap === -1 ? (k === 4 ? .46 * pi : 0) : gap * pi / 180;
    const begin = cut ? pi + cut * .5 : 0, extent = 2 * pi - cut;
    if (k === 5)
        return rep(3, i => {
            let h = 28 + i * 12.5, a = r[i] || 0, c = p.acc[i];
            return line(20, h, 62, h, opacity ? mix(p.bg, c, opacity / 100) : p.pale[i], pen) + (a ? line(20, h, 20 + 42 * a, h, c, pen * .8431372549) : '') +
                (a ? halo(20 + 42 * a, h, 2.88, c, p.bg, .87) : '');
        });
    return rep(3, i => {
        let rr = 21.9 - i * 6.69, sw = pen, a = r[i] || 0, c = p.acc[i];
        if (k === 3) {
            const n = [24, 18, 10][i];
            return rep(n, j => {
                const dt = extent / n, t = begin + j * dt + dt * .08, g = dt * .83;
                return arc(x, y, rr, t, g, mix(p.bg, c, opacity ? opacity / 100 : .244), sw, 'butt') + (a * n > j ? arc(x, y, rr, t, clamp(a * n - j) * g, c, sw, 'butt') : '');
            }) + (a > 0 && a < .015 ? dot(...pt(x, y, rr, begin), 1.05, c) : '');
        }
        let start = begin, span = extent;
        const track = opacity ? mix(p.bg, c, opacity / 100) : k === 0 ? mix(p.bg, c, p.dark ? .29 : .287) : mix(p.bg, c, p.dark ? .245 : .214);
        const ink = k === 2 ? mix(c, p.ink, .22) : c;
        // Invoke in paint order for both SVG strings and recorded Canvas paths.
        const base = arc(x, y, rr, start, span, track, sw);
        let prog = a ? arc(x, y, rr, start, span * a, ink, sw) : '';
        if (a > 0 && k === 1)
            prog += halo(...pt(x, y, rr, start + span * a), 2.48, ink, p.bg, .84);
        if (a > 0 && k === 2)
            prog += dot(...pt(x, y, rr, start + span * a), 2.72, p.bg) + dot(...pt(x, y, rr, start + span * a), 1.5, ink);
        return base + prog;
    });
}
function closeRow(z, k, i) {
    const { p, v } = z, x = 16, y = 95.2 + 28.25 * i;
    const v0 = shortVal(v[i]), goal = String(z.goals[i]), unit = units[i];
    const accent = p.read[i], mute = p.muted;
    const valWeight = k === 0 ? 600 : k === 3 ? 500 : 610;
    const textMode = z.opt.tune?.[2] || 0;
    let valColor = v[i] === null && k !== 0 ? mute : [accent, p.ink, p.ink, accent, p.ink, p.ink][k];
    let unitColor = k === 0 ? accent : k === 4 ? p.read[i] : mute;
    const unitSize = k === 0 ? 12.85 : 11.7, unitW = unitSize * unit.length;
    const full = k === 0 || k === 2, unitX = 154 - unitW, tail = goal.length * .58 + .51;
    const valW = v0 === '—' ? 1.04 : v0.length * .575 - (v0.includes('.') ? .26 : 0);
    const sz = full ? Math.min(k === 2 ? 19.5 : 20.8, (unitX - x - 7) / (tail + valW)) : Math.min(21, (unitX - x - 6 - tail * 13.25) / valW);
    const szG = full ? sz : 13.25;
    const gx = k === 4 ? unitX - szG * tail - 4 : x + Math.min(unitX - x - szG * tail - 4, sz * valW + (full ? .92 : 3.5));
    const ux = k === 4 ? unitX : Math.min(unitX, gx + tail * szG + 2.5);
    let slashC = k === 3 ? p.read[i] : k === 0 ? accent : mute;
    let goalC = k === 0 ? accent : mute;
    if (textMode) {
        goalC = unitColor = slashC = mute;
        valColor = v[i] === null ? mute : p.ink;
        if (textMode === 2 && v[i] !== null)
            valColor = accent;
        if (textMode === 3)
            valColor = goalC = unitColor = slashC = accent;
        if (textMode === 4)
            unitColor = accent;
        if (textMode === 5 && i === 0 && v[i] !== null)
            valColor = accent;
        if (textMode === 6)
            valColor = goalC = unitColor = slashC = p.ink;
    }
    return `<g data-close="${i}">` +
        txt(x, y, v0, sz, valColor, valWeight, 'start', 'num', 'letter-spacing="-.46"') +
        txt(gx, y, '/', szG, slashC, k === 0 ? 600 : 500, 'start', 'num') +
        txt(gx + szG * .433, y, goal, szG, goalC, k === 0 ? 600 : 500, 'start', 'num', 'letter-spacing="-.24"') +
        label(ux, y - .15, unit, unitSize, unitColor, k === 0 ? 600 : 500) + '</g>';
}
painters.U = (z, k) => closeRings(z, k) + (z.med ? signature(166.9, 87.3, z.p, 94, true, 13.5, z.pen?.line) : signature(115.4, 41, z.p, 78, false, 13.3, z.pen?.line)) +
    rep(3, i => closeRow(z, k, i)) + faithfulPlot(z);
// H · 时序
function clockMap(z, x, y, R) {
    const { p, series: a, v } = z, peak = Math.max(320, ...a[0]), dt = pi / 24;
    let s = dot(x, y, R * .68, p.pane) + rep(48, k => {
        const t = (k + .5) * dt, stroke = k % 12 === 0 ? p.muted : p.line;
        let L = R * (.64 + .36 * a[0][k] / peak);
        let ink = line(...pt(x, y, R * .61, t), ...pt(x, y, a[0][k] ? L : R * .645, t), a[0][k] ? p.acc[0] : p.line, R * .034);
        if (a[1][k])
            ink += arc(x, y, R * .501, k * dt, dt * a[1][k] / 30 + .00001, p.acc[1], R * .109, 'butt');
        if (k % 2 === 0 && a[2][k / 2])
            ink += dot(...pt(x, y, R * .331, (k + 1) * dt), R * .046, p.acc[2]);
        return ink + line(...pt(x, y, R * .985, k * dt), ...pt(x, y, R * (k % 12 === 0 ? 1.060 : 1.012), k * dt), stroke, R * .014);
    });
    return s + rep(4, k => label(...pt(x, y + 3.2, R * 1.18, k * pi / 2), k * 6, 9.4, p.muted, 600, 'middle')) +
        (v.every(x => x === null) ? label(x, y + 3, '—', 10, p.muted, 500, 'middle') : heart(x, y, 10, p.read[0]));
}
function stripCells(z, i, x, y, w, h, n = 24, shape = 0) {
    const { p, series } = z, step = w / n;
    const span = series[i].length / n;
    const vals = Array.from({ length: n }, (_, k) => series[i].slice(k * span, (k + 1) * span).reduce((a, b) => a + b, 0));
    const max = Math.max(1, ...vals, i === 0 ? 360 : i === 1 ? 1440 / n : 250);
    return rep(n, k => {
        const a = vals[k] / max;
        const fill = z.v[i] === null ? p.line : a > 0 ? mix(p.pale[i], p.acc[i], .43 + .57 * a) : p.pale[i];
        const L = step * (shape ? .77 : .81);
        if (i === 0 && a > 0 && a < .05)
            return box(x + k * step, y, L, h, 1, p.pale[i]) + dot(x + k * step + L / 2, y + h / 2, 1.2, p.acc[i]);
        return shape ? dot(x + (k + .5) * step, y + h * .5, L * .47, fill) : box(x + k * step, y, L, h, Math.min(1.35, L / 4), fill);
    });
}
function echo(z, i, x, y, w, h) {
    const { p, series } = z, dx = w / series[i].length, peak = Math.max(1, ...series[i], i === 0 ? 380 : i === 1 ? 30 : 250);
    return rep(series[i].length, j => {
        const q = series[i][j] / peak, len = q ? Math.max(h * .08, q * h / 2) : 0, X = x + dx * (j + .5);
        return q ? line(X, y - len, X, y + len, p.acc[i], dx * .59) : dot(X, y, dx * .265, p.muted, .32);
    });
}
function totalsChart(z, x, y, w, h) {
    const { p, series, v } = z;
    let out = rep(3, j => line(x, y + j * h / 2, x + w, y + j * h / 2, p.line, .76)) + rep(5, j => line(x + w * j / 4, y, x + w * j / 4, y + h, p.line, .65));
    for (let i = 0; i < 3; i++) {
        if (v[i] === null)
            continue;
        let tot = 0, pts = 'M' + x + ' ' + (y + h);
        for (let j = 0; j < series[i].length; j++) {
            tot += series[i][j];
            const t = clamp(tot / z.targets[i]);
            pts += ` H${fixed(x + (j + 1) * w / series[i].length)} V${fixed(y + h * (1 - t))}`;
        }
        out += pathD(pts, 'none', p.acc[i], 1.58, 1, i === 2 ? 'stroke-dasharray="3.3 1.85"' : '');
        out += halo(x + w, y + h * (1 - z.r[i]), 2.08, p.acc[i], p.bg, .6);
    }
    return out;
}
function matchGoals(z, ys = [56, 98, 140], style = 0) {
    let { p } = z;
    return sign(87.3, 24, p, 15) + rep(3, i => {
        let y = ys[i];
        return tinyBadge(z, i, 23, y - 5, 15) + pairValue(z, i, 39, y, 118, 20) +
            (style === 0 ? lineProgress(p, i, z.r[i], 17, y + 9, 140, 3.75, true) : style === 1 ? tickLine(p, z.r[i], i, 17, y + 10, 140, 24, 8) : '');
    });
}
painters.H = (z, k) => {
    const { p, v, r, med } = z;
    const smallTitle = sign(87.3, 23, p, 15), sep = line(176, 18, 176, 156, p.line, .7);
    if (k === 0)
        return med ? matchGoals(z) + sep + clockMap(z, 274, 87.5, 61.7) :
            clockMap(z, 49, 42.7, 29.4) + sign(125, 42, p, 13.6) + label(125, 60, '24 小时', 9.6, p.muted, 500, 'middle') +
                legend(z, [101, 128, 155], 17, 140, { type: 'icons', size: 17.7 });
    if (k === 1 || k === 2) {
        const wave = k === 2;
        return smallTitle + rep(3, i => {
            const y = 44 + 41.5 * i;
            let s = icon(i, 23, y - 4, 14, p.read[i]) + pairValue(z, i, 38, y, 119, 18.8);
            if (med)
                s += lineProgress(p, i, r[i], 17, y + 9, 140, 3.6, true);
            let x = med ? 193 : 17, w = med ? 162 : 140;
            return s + (wave ? echo(z, i, x, med ? y : y + 10, w, med ? 27 : 10) : stripCells(z, i, x, med ? y - 8 : y + 6, w, med ? 16 : 8, 24));
        }) + (med ? sep + label(194, 23, '时段分布', 10.7, p.ink, 600) + label(355, 23, '0 – 24 时', 10, p.muted, 500, 'end') : '') +
            timeTicks(z, med ? 194 : 17, med ? 161 : 140, 157, false);
    }
    if (k === 3) {
        let x = med ? 192 : 16, w = med ? 164 : 143, c = w / 4;
        let bits = rep(4, j => label(x + (j + .5) * c, med ? 26 : 39, ['凌晨', '早晨', '午后', '晚间'][j], med ? 10 : 9.2, p.muted, 500, 'middle'));
        bits += rep(3, i => rep(4, j => {
            const y = (med ? 35 : 45) + (med ? 39 : 12) * i, a = x + j * c;
            const count = z.series[i].length / 4;
            const peak = Math.max(...z.series[i], i === 0 ? 385 : i === 1 ? 30 : 250);
            return box(a + 1.8, y, c - 3.6, med ? 32 : 8, med ? 7 : 2, p.pale[i], .5) +
                rep(count, l => {
                    const v = z.series[i][j * count + l];
                    const dx = (c - 7) / count, len = v ? Math.max(1.8, Math.min(1, v / peak) * (med ? 22 : 5)) : 0;
                    return len ? box(a + 3.5 + dx * l, (med ? y + 27 : y + 6.5) - len, dx * .68, len, .65, p.acc[i]) : '';
                });
        }));
        return bits + (med ? matchGoals(z, [56, 95, 134], 1) + sep : smallTitle + legend(z, [103, 129, 155], 17, 141, { size: 17.6 }));
    }
    if (k === 4) {
        return med ? matchGoals(z) + sep + label(193, 24, '目标进度', 11, p.ink, 600) + label(355, 24, '100%', 9.8, p.muted, 500, 'end') + totalsChart(z, 193, 36, 160, 104) + timeTicks(z, 193, 160, 157) :
            smallTitle + totalsChart(z, 18, 33, 138, 41) + timeTicks(z, 18, 138, 85) + legend(z, [107, 131, 155], 17, 141, { type: 'icons', size: 17.1 });
    }
    const x = med ? 191 : 17, w = med ? 163 : 141;
    let city = hourly(z, 0, x, med ? 35 : 28, w, med ? 64 : 30, 'blocks', 0) + line(x, med ? 101 : 60, x + w, med ? 101 : 60, p.line, 1) +
        hourly(z, 1, x, med ? 106 : 61, w, med ? 17 : 12, 'caps', 0) + hourly(z, 2, x, med ? 126 : 72, w, med ? 14 : 9, 'caps', 0);
    if (med)
        return matchGoals(z) + sep + label(x, 24, '今日分布', 11, p.ink, 600) + label(x + w, 24, '24 小时', 10, p.muted, 500, 'end') + city + timeTicks(z, x, w, 157);
    return smallTitle + city + legend(z, [103, 129, 155], 17, 141, { type: 'icons', size: 17.8 });
};
// K · 风景
// Miniature landscapes, drawn entirely with paths and flat colour.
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
// S · 训练
function raceStripe(z, i, x, y, w, h, n = 18, slant = 3, stagger = false) {
    const { p, r } = z, dx = (w - slant) / n;
    return rep(n, j => {
        const a = clamp((r[i] || 0) * n - j), u = x + dx * j, b = dx * .74;
        const shape = (len, col) => pathD(`M${u} ${y + h}l${slant} ${-h}h${len}l-${slant} ${h}Z`, col);
        return shape(b, p.pale[i]) + (a ? shape(Math.max(.55, b * a), p.acc[i]) : '');
    });
}
function raceBoard(z) {
    const { p, v, r } = z;
    let s = sign(16, 24, p, 14.6, 'start');
    s += rep(3, i => pathD(`M${130 + 9 * i} 24l5 -10h5l-5 10Z`, p.acc[i]));
    for (let i = 0; i < 3; i++) {
        const y = 51 + i * 43.1;
        s += icon(i, 23, y - 5, 16, p.read[i]) + pairValue(z, i, 38, y, 120, 20.9) + raceStripe(z, i, 16, y + 6.2, 142, 8.2, 22, 3.4);
    }
    return s + rightPlot(z, 'blocks', false, [51, 94, 137]);
}
function speedHero(z) {
    const { p, v, r } = z;
    const hero = shortSize(v[0], 36.8, 95);
    let s = pathD('M-3 0H176V73L-4 92Z', p.pale[0]);
    s += sign(17, 21.3, { ...p, muted: deepen(p.muted, [p.pale[0]], 4.8, p.ink) }, 14, 'start') + icon(0, 148, 22, 16, p.read[0]);
    s += txt(14, 63, shortVal(v[0]), hero, p.ink, 700, 'start', 'num', 'letter-spacing="-1.3" italic') +
        label(158, 56, '/ ' + z.goals[0] + ' 步', 10.7, deepen(p.muted, [p.pale[0]], 4.8, p.ink), 600, 'end');
    s += mov(17, 80, raceStripe(z, 0, 0, -5, 141, 5.8, 24, 3), ' rotate(-5)');
    s += rep(2, i => {
        const y = 111 + 37 * i;
        return icon(i + 1, 23, y - 5, 15, p.read[i + 1]) + pairValue(z, i + 1, 38, y, 120, 20) + lineProgress(p, i + 1, r[i + 1], 17, y + 6, 141, 3, true);
    });
    return s + rightPlot(z, 'area', true);
}
function speedDial(z) {
    const { p, v, r } = z, cx = 87.3, y = 90;
    let s = sign(cx, 23, p, 14.7);
    const start = -pi * .494, span = pi * .988;
    s += rep(33, k => {
        const ang = start + k * span / 32, major = k % 4 === 0;
        let color = (r[0] > 0 && k <= r[0] * 32) ? p.acc[0] : (major ? mix(p.muted, p.end, .45) : p.pale[0]);
        return line(...pt(cx, y, major ? 46 : 51, ang), ...pt(cx, y, 57, ang), color, major ? 2.8 : 1.9);
    });
    if (r[0] !== null)
        s += mov(cx, y, spin(0, 0, (start + span * r[0]) * 180 / pi, pathD('M-3 -62L0 -58L3 -62Z', p.ink)));
    s += icon(0, cx, 57, 14, p.read[0]) + numeral(cx, 85, v[0], shortSize(v[0], 24.6, 80), p.ink, 'middle', 700) +
        label(cx, 100, '/ ' + z.goals[0] + ' 步', 10.5, p.muted, 500, 'middle');
    s += rep(2, j => icon(j + 1, 23, 121 + j * 28, 14, p.read[j + 1]) + pairValue(z, j + 1, 39, 126 + j * 28, 117, 17.5));
    return s + rightPlot(z, 'line', true);
}
function flags(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.3);
    s += rep(3, i => {
        let y = 48.7 + i * 43.4, a = Math.max(0, r[i] || 0);
        let stripe = box(16, y + 6, 142, 9, 4.5, p.pale[i]);
        const finish = rep(6, j => box(143 + j % 3 * 4, y + 6.5 + Math.floor(j / 3) * 4, 4, 4, .22, j % 2 ? mix(p.ink, p.bg, .19) : p.bg, .88));
        const meter = clip(z, 'flag' + i, stripe, (a ? box(16, y + 6, Math.max(.85, a * 142), 9, 0, p.acc[i]) : '') +
            rep(7, j => line(16 + 142 * (j + 1) / 8, y + 6, 16 + 142 * (j + 1) / 8, y + 9, p.bg, .9)) + (a >= 1 ? finish : ''));
        return label(17, y - .2, tags[i], 10.9, p.read[i], 700) + pairValue(z, i, 43, y, 115, 18) + stripe + meter;
    });
    return s + rightPlot(z, 'dots', true);
}
function sportsBadge(z) {
    const { p, v, r } = z;
    let s = sign(87.3, 23, p, 14.6);
    s += rep(3, i => {
        const x = 35.6 + 51.6 * i, quota = r[i] || 0, y = 58;
        const outline = fill => pathD(`M${x} 32L${x + 20} 39V62Q${x + 19} 77 ${x} 87Q${x - 19} 77 ${x - 20} 62V39Z`, fill);
        const window = outline(p.pale[i]);
        return window + (quota ? clip(z, 'win' + i, window, box(x - 21, 87 - Math.max(1.85, 55 * quota), 42, 55, 0, p.acc[i])) : '') +
            dot(x, y, 12.65, p.bg) + icon(i, x, y, 15.6, p.read[i]) +
            label(x, 105, tags[i], 10, p.read[i], 600, 'middle') +
            tinyUnit(z, i, x, 131, 45, 18) +
            (quota === 1 ? pathD(`M${x - 3} 153l2.3 2.3l4 -4`, 'none', p.acc[i], 1.5) : '');
    });
    return s + rightPlot(z, 'blocks', true);
}
function dashboard(z) {
    const { p, v, r } = z;
    const reverse = p.dark ? p.ink : p.bg, inverse = p.dark ? mix(p.bg, p.acc[0], .23) : p.ink;
    let s = box(0, 0, 175, 77, 0, inverse);
    s += txt(17, 20.4, '@caption', 14, reverse, 500, 'start', 'book', 'font-style="italic"') +
        icon(0, 147, 22, 17, reverse) + numeral(16, 57, v[0], shortSize(v[0], 32.5, 92), reverse, 'start', 700) + label(157, 56, '/ ' + z.goals[0] + ' 步', 11, reverse, 500, 'end');
    s += box(17, 65, 140, 3.1, 1.55, mix(inverse, reverse, .25)) + (r[0] ? box(17, 65, Math.max(r[0] * 140, 2), 3.1, 1.55, reverse) : '');
    s += line(87, 90, 87, 155, p.line, .8);
    s += rep(2, j => {
        const i = j + 1, x = 47 + j * 80;
        return icon(i, x, 99, 17, p.read[i]) + tinyUnit(z, i, x, 127, 61, 20.2) + raceStripe(z, i, x - 29, 149, 58, 5, 12, 1.6);
    });
    return s + rightPlot(z, 'caps', true);
}
painters.S = (z, k) => [raceBoard, speedHero, speedDial, flags, sportsBadge, dashboard][k](z);
// Q · 小伙伴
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
// N · 文房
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
// J · 节气
function treeSprig(z, autumn = false) {
    const { p } = z, c = autumn ? p.read[1] : p.read[0];
    function flower(x, y, s, tone, angle) {
        const core = mix(p.bg, c, .4);
        return mov(x, y, rep(5, j => spin(0, 0, j * 72, pathD('M0 0C-4.6 -1 -5 -8 -1.5 -8L0 -6.7L1.5 -8C5 -8 4.6 -1 0 0', tone) + line(0, -1, .45, -3, core, .55))) +
            dot(0, 0, 1.8, p.bg) + dot(0, 0, .93, c), ` rotate(${angle}) scale(${s})`);
    }
    let sprig = pathD('M-5 40Q9 33 12 29T28 24Q39 22 56 -2', 'none', c, 2.3) +
        pathD('M27 24Q31 11 24 5M32 22Q53 23 60 10M15 28Q13 17 9 14M43 12Q48 4 39 -1M23 25Q26 36 38 39', 'none', c, 1.18);
    let points = [[24, 9, 1], [36, 20, .88], [52, 17, .64], [42, 6, .59], [20, 26, 1.13], [11, 16, .81], [10, 34, .74], [37, 38, .77], [60, 9, .54], [45, 24, .6]];
    return sprig + points.map(([x, y, s], j) => {
        const t = mix(p.bg, p.acc[j % 4 === 0 ? 1 : 0], .37 + .56 * (j % 3) / 2);
        if (!autumn)
            return flower(x, y, s, t, j * 29);
        return mov(x, y, pathD('M0 7L-3 4L-10 4L-7 1L-10 -4L-4 -2L-4 -7L-2 -5L0 -11L2 -5L4 -7L4 -2L10 -4L7 1L10 4L3 4Z', t) + line(0, 0, 0, 9, c, .7), ` rotate(${j * 28}) scale(${s * .78})`);
    }).join('');
}
function rowBuds(z, y, i) {
    const { p, r } = z;
    return rep(12, j => {
        const a = clamp((r[i] || 0) * 12 - j), x = 21 + j * 12.05;
        const ellipse = oval(x, y, 4.06, 2.12, p.pale[i], -30);
        return ellipse + (a ? clip(z, 'petal' + i + 'u' + j, ellipse, box(x - 3.65, y - 4, 7.3 * a, 8, 0, p.acc[i])) : '');
    });
}
function spring(z) {
    const { p } = z;
    let s = treeSprig(z) + sign(113, 33, p, 15.9) + oval(56, 37, 3.1, 1.65, p.acc[0], 29, .69) + oval(71, 12, 2.68, 1.38, p.acc[0], -31, .52);
    return s + rep(3, i => {
        const y = 67 + 38.5 * i;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 37, y, 121, 18.3) + rowBuds(z, y + 9, i);
    });
}
function drizzle(z) {
    const { p, v, r } = z;
    let s = rep(22, j => {
        const x = 4 + j * 8.5, y = j * 37 % 32 - 3;
        return x < 95 && y >= 7 ? '' : line(x, y, x - 4, y + 10, p.acc[2], 1, .26);
    });
    let cloud = pathD('M-27 8C-36 6 -32 -9 -22 -6Q-18 -17 -10 -14Q4 -28 16 -10Q24 -10 25 -5C35 -3 34 10 25 11H-25Z', p.pale[2]) +
        pathD('M-26 8C-34 4 -27 -4 -17 -2Q-10 -14 0 -8Q16 -19 19 -2Q30 -4 30 7Z', p.bg, 'none', 0, .79);
    s += mov(121, 26, cloud) + sign(17, 32, p, 14.7, 'start');
    s += rep(3, i => {
        const x = 36 + 51.5 * i, y = 43, a = r[i] || 0;
        const shape = pathD(`M${x} ${y}c-3 8-17 21-17 29a17 17 0 0 0 34 0c0-8-14-21-17-29`, p.pale[i]);
        const fill = clip(z, 'rain' + i, shape, box(x - 18, y + 46 - 46 * a, 36, 46 * a, 0, p.acc[i]));
        const glyph = dot(x, 72, 10, p.bg) + icon(i, x, 72, 13, p.read[i]);
        return shape + fill + glyph + label(x, 107, tags[i], 10, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 132, 44, 17);
    });
    return s;
}
function lilyPad(x, y, s, p, a) {
    return mov(x, y, pathD('M0 0L13 2C9 12 -18 9 -16 -1C-14 -10 13 -11 15 -1Z', p.acc[1], 'none', 0, .73) + line(-6, -1, 1, -2, p.bg, .68, .59), ` rotate(${a}) scale(${s})`);
}
function koiFish(x, y, s, p, rot, i) {
    return mov(x, y, pathD('M-15 2Q-8 -4 -4 -9Q-1 -13 7 -11Q20 -8 10 -2Q2 2 -4 0L-11 1Q-14 11 -21 9Q-19 7 -19 5Q-24 2 -24 -1Q-17 -2 -15 2', p.acc[i]) +
        pathD('M-6 -3Q-6 -9 -2 -10L3 -1Q-3 0 -6 -3', p.bg, 'none', 0, .75) +
        pathD('M0 -1Q2 5 8 5L5 -2M-2 -8Q-4 -15 1 -16L3 -10', p.read[i], 'none', 0, .61) + dot(10, -7, 1, p.ink), ` rotate(${rot}) scale(${s})`);
}
function lily(z) {
    const { p, r } = z;
    let s = oval(87, 42, 71, 23, p.pale[2]) +
        lilyPad(47, 45, 1.27, p, 5) + lilyPad(70, 55, .76, p, 11) + lilyPad(132, 33, .91, p, -6) +
        koiFish(101, 39, .93, p, -5, 0) + koiFish(124, 55, .58, p, -161, 0);
    s += rep(7, j => leaf(48, 44, 7.5, 16 - j % 3 * 2, (j - 3) * 23, mix(p.bg, p.acc[0], .37 + j * .08), .9)) + dot(48, 43, 2.7, p.bg);
    s += signature(87.3, 80, p, 125, false, 13.9);
    return s + legend(z, [104, 129.6, 155.2], 17.3, 140, { type: 'icons', size: 17.4 });
}
function fall(z) {
    const { p, r, v } = z;
    let s = treeSprig(z, true) + sign(113, 30, p, 15.2, 'middle');
    s += icon(0, 24, 68, 16, p.read[0]) + numeral(41, 75, v[0], shortSize(v[0], 27, 71), p.ink) + label(158, 74, '/ ' + z.goals[0] + ' 步', 10.8, p.muted, 500, 'end');
    s += rep(14, j => {
        const x = 21 + j * 10.1, a = clamp(14 * (r[0] || 0) - j);
        return leaf(x - 2.1, 94, 5.9, 10.9, 27, segmentFill(a, p.acc[0], p.pale[0]));
    });
    return s + rep(2, i => {
        const y = 120 + i * 31;
        return icon(i + 1, 24, y - 5, 14.7, p.read[i + 1]) + pairValue(z, i + 1, 40, y, 118, 17.8) + lineProgress(p, i + 1, r[i + 1], 40, y + 5.25, 118, 2.1, true);
    });
}
function snowCrystal(x, y, R, p, i, progress) {
    let s = rep(6, j => {
        const val = clamp((progress || 0) * 6 - j);
        const c = segmentFill(val, p.acc[i], mix(p.muted, p.bg, .3));
        let twig = line(0, 0, 0, -17, c, 1.72);
        for (let d of [-1, 1]) {
            twig += line(0, -11, 4 * d, -15, c, 1.36) + line(0, -6, 5 * d, -10, c, 1.36);
        }
        return spin(0, 0, j * 60, twig);
    });
    return mov(x, y, s + dot(0, 0, 2.7, p.acc[i]) + dot(0, 0, 1.4, p.bg), ` scale(${R / 17})`);
}
function winter(z) {
    const { p, r } = z;
    let s = rep(26, k => dot((k * 43) % 172, (k * 69) % 173, k % 2 ? .76 : 1.57, p.acc[2], .11));
    s += sign(87.3, 24, p, 15.6);
    return s + rep(3, i => {
        let y = 51 + 43.7 * i;
        return snowCrystal(32.5, y, 14.9, p, i, r[i]) + pairValue(z, i, 56, y + 4, 103, 18.8) +
            lineProgress(p, i, r[i], 56, y + 10, 103, 2.28, true);
    });
}
function polar(z) {
    const { p, r } = z;
    let id = z.id + 'ribbon';
    let s = `<defs><linearGradient id="${id}" x1="0" x2="1" y1=".7" y2=".2">${p.acc.map((c, i) => `<stop stop-color="${c}" offset="${i / 2}"/>`).join('')}</linearGradient></defs>`;
    s += rep(28, j => {
        let y = 6 + .96 * j, a = 34 + Math.sin(j * .082) * 13;
        return pathD(`M-5 ${y}C26 ${y + 5} 35 ${a + 12} 74 ${a}S132 ${y - 24} 180 ${y + 4}`, 'none', 'url(#' + id + ')', 1.45, .06 + j * .013);
    });
    s += spark(28, 42, 9, p.acc[1]) + spark(48, 49, 6, p.acc[1]) + spark(146, 43, 9, p.acc[2]) + spark(117, 41, 6, p.acc[2]) +
        (p.hasCaption ? box(42.3, 6, 90, 26, 12, p.bg, .94) + sign(87.3, 24.4, p, 15.6) : '');
    return s + rep(3, i => {
        let y = 80 + 35 * i;
        return icon(i, 23, y - 5, 15.4, p.read[i]) + pairValue(z, i, 39, y, 118, 18.7) + sumi(z, i, 39, y + 6.3, 118);
    });
}
painters.J = (z, k) => [spring, drizzle, lily, fall, winter, polar][k](z) + rightPlot(z, ['area', 'dots', 'line', 'blocks', 'caps', 'area'][k], true);
// O · 器物
function cellPack(z) {
    const { p, r } = z;
    return sign(18, 25, p, 15, 'start') + rep(3, i => {
        const y = 52 + i * 43.8, t = r[i] || 0, x = 18;
        return label(16, y - 11, tags[i], 10.3, p.read[i], 600) +
            pathD(`M${x} ${y - 3}h26v13h-26Z`, 'none', p.muted, 1.15) + box(x + 27.5, y + .2, 2.15, 6, 1, p.muted) +
            rep(5, j => {
                const val = clamp(5 * t - j);
                return box(x + 2 + j * 4.51, y - 1, 3.83, 9, .72, p.pale[i]) + (val ? box(x + 2 + j * 4.51, y - 1, Math.max(.52, val * 3.83), 9, .55, p.acc[i]) : '');
            }) + pairValue(z, i, 55, y + 8, 104, 20.3);
    }) + rep(3, i => dot(128 + 10 * i, 20, 2.3, p.acc[i])) + rightPlot(z, 'blocks', true);
}
function glasses(z) {
    const { p, r } = z;
    let s = sign(87, 24, p, 15);
    for (let i = 0; i < 3; i++) {
        const x = 36.5 + i * 51, t = r[i] || 0;
        const contour = 'M-15 0L-12 46Q-12 51 -7 51H7Q12 51 12 46L15 0Z';
        let a = pathD(contour, p.pale[i], 'none', 0, .41);
        let y = 50 * (1 - t);
        if (t)
            a += clip(z, 'liquid' + i, pathD(contour, '#fff'), pathD(`M-17 ${y}q7 ${-Math.min(t * 125, 3)} 17 0t17 0V54H-17Z`, p.acc[i], 'none', 0, .9) + rep(5, j => dot((j * 8) % 17 - 8, y + 5 + (7 * j) % 29, 1 + .37 * (j % 2), p.bg, .53)));
        a += pathD(contour, 'none', p.read[i], 1.31) + line(-11, 4, -9, 32, p.bg, 1.35, .74) + line(-16, 0, 16, 0, p.read[i], 1.74);
        s += mov(x, 39, a) + icon(i, x, 106, 14.7, p.read[i]) + tinyUnit(z, i, x, 133, 45, 17.6);
    }
    return s + rightPlot(z, 'caps', true);
}
function pencils(z) {
    const { p, r } = z;
    return sign(87, 22, p, 14.4) + rep(3, i => {
        const y = 47.5 + 43.5 * i, t = r[i] || 0, a = 17, c = p.acc[i];
        const run = 131 * t;
        const pen = box(0, -3.5, 131, 7, 1.2, p.pale[i]) + pathD('M131 -3.5L141 0L131 3.5Z', p.pale[i]) +
            (t ? box(0, -3.5, run, 7, Math.min(run, .9), c) + line(.45, -1, run, -1, p.bg, .9, .39) +
                pathD(`M${run} -3.5l10 3.5l-10 3.5Z`, mix(p.bg, c, .38)) + pathD(`M${run + 6} -1.4l4 1.4l-4 1.4Z`, p.read[i]) : '') +
            (run > 10 ? box(5, -3.5, 3.1, 7, .3, p.bg, .7) : '');
        return icon(i, 22.5, y - 4.7, 14, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) + mov(a, y + 11, pen);
    }) + rightPlot(z, 'area', false, [49, 93, 135]);
}
function tickets(z) {
    const { p } = z;
    let s = sign(87, 23, p, 14.6);
    return s + rep(3, i => {
        const y = 47.9 + i * 44.5;
        const card = box(13.5, y - 15, 148, 37, 6.3, p.pale[i], .66);
        let body = card + rep(5, j => line(45, y - 11 + j * 6, 45, y - 8 + j * 6, p.muted, .65, .6)) + dot(45, y - 15, 3.3, p.bg) + dot(45, y + 22, 3.3, p.bg);
        return body + icon(i, 29, y + 2, 17, p.read[i]) + pairValue({ ...z, p: { ...p, muted: deepen(p.muted, [p.pale[i]], 4.85, p.ink) } }, i, 53, y + 5, 101, 16.8) +
            rep(34, j => {
                const val = clamp(34 * (z.r[i] || 0) - j), h = 3.4 + (j * 13) % 5 / 2;
                return box(53.5 + j * 2.92, y + 14.4 - h, 1 + (j % 3) * .48, h, .1, val ? p.read[i] : p.line);
            });
    }) + rightPlot(z, 'blocks', false, [51, 96, 141]);
}
function recordLabel(z) {
    const { p, r } = z;
    const reel = (x, y, i) => {
        let c = p.read[i], a = r[i] || 0;
        return dot(x, y, 13, p.bg) + arc(x, y, 10, 0, pi * 2, p.pale[i], 3.65) + arc(x, y, 10, 0, pi * 2 * a, c, 3.65) +
            rep(6, j => spin(x, y, 60 * j + 360 * a, box(x - 1, y - 6, 2, 3, .5, p.muted, .8))) + dot(x, y, 1.8, c);
    };
    let s = box(16, 15.5, 143, 65, 9, p.pane) + box(20, 20, 135, 43.5, 5.1, p.pale[0]);
    s += sign(87.5, 35.4, { ...p, muted: deepen(p.muted, [p.pale[0]], 4.85, p.ink) }, 13.6) + box(34, 40, 107, 21.7, 11, p.ink, .81);
    s += reel(51, 51, 1) + reel(124, 51, 2);
    s += line(72, 51, 103, 51, p.bg, 1.3, .74) + rep(5, i => line(76 + i * 6, 47.5, 76 + i * 6, 54.5, p.bg, .88));
    s += pathD('M43 80L49 68H126L132 80Z', p.line) + lineProgress(p, 0, r[0], 56, 72.5, 63, 3.7, true);
    return s + legend(z, [102.5, 129, 155], 17, 140.5, { type: 'icons', size: 17.6 }) + rightPlot(z, 'dots', true);
}
function books(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.6) + line(15, 93, 160, 93, p.muted, 1.15);
    for (let i = 0; i < 3; i++) {
        const x = 36.5 + i * 51.3, amt = r[i] || 0, c = p.acc[i];
        s += rep(5, j => {
            const h = 9.2, w = [39, 34, 31, 35, 30][j], y = 82.5 - j * 10.2, a = clamp(amt * 5 - j);
            const offset = (j * 7 + i * 13) % 5 - 2;
            const bar = box(-w / 2, 0, w, h, 2, c);
            return mov(x + offset, y, box(-w / 2, 0, w, h, 2, p.pale[i]) + (a ? clip(z, 'spine' + i + 'n' + j, bar, box(-w / 2, 0, Math.max(.56, a * w), h, 0, c)) : '') +
                line(4 - w / 2, 1, 4 - w / 2, 8, p.bg, .92) + line(w / 2 - 4, 1, w / 2 - 4, 8, p.bg, .92) +
                line(-5, 4.5, 5, 4.5, p.bg, 1.2));
        });
        s += icon(i, x, 108, 14, p.read[i]) + tinyUnit(z, i, x, 132, 45, 17.4);
    }
    return s + rightPlot(z, 'caps', true);
}
painters.O = (z, k) => [cellPack, glasses, pencils, tickets, recordLabel, books][k](z);
// V · 分时排版
function chartTicks(z, x, w, y, full = false) {
    const { p } = z;
    return rep(full ? 5 : 3, k => label(x + k * w / (full ? 4 : 2), y, k * (full ? 6 : 12) + '时', 9.1, p.muted, 520, k === 0 ? 'start' : k === (full ? 4 : 2) ? 'end' : 'middle'));
}
function vSummary(z, top = 31) {
    const { p, r, v, w, med } = z, cw = (w - 24) / 3;
    return rep(3, i => {
        const x = 12 + cw * (i + .5), width = med ? 83 : 42;
        return (med ? icon(i, x - 25, top - 4, 12.5, p.read[i]) : '') +
            label(x, top, tags[i], med ? 11.6 : 10, p.read[i], 600, 'middle') + tinyUnit(z, i, x, top + (med ? 27 : 22), width, med ? 22 : 16.6) +
            (i < 2 ? line(x + cw * .5, top - 7, x + cw * .5, top + 34, p.line, .7) : '');
    });
}
function vColumns(z) {
    const { p, r, v, w } = z;
    if (!z.med) {
        return signature(87, 19, p, 145, false, 14.5) + rep(3, i => {
            const y = 51 + i * 44.4;
            return icon(i, 22, y - 3, 15, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) +
                hourly(z, i, 17, y + 4.5, 140, 14.5, 'area', 0);
        });
    }
    return sign(20, 24, p, 15, 'start') + label(351, 24, '今日分布', 10.8, p.muted, 500, 'end') +
        rep(3, i => {
            const cx = 68 + i * 118;
            return (i ? line(cx - 59, 37, cx - 59, 153, p.line, .63) : '') + icon(i, cx - 17, 45, 15, p.read[i]) +
                label(cx - 5, 49, tags[i], 11, p.read[i], 600) + tinyUnit(z, i, cx, 76.4, 99, 23) +
                hourly(z, i, cx - 49, 101, 98, 35, 'area', 1) + chartTicks(z, cx - 49, 98, 153);
        });
}
function vTotals(z) {
    const { p, med, w } = z;
    let x = med ? 22 : 17, width = w - 2 * x;
    return sign(w / 2, 22, p, 14.7) + vSummary(z, med ? 43 : 44) + totalsChart(z, x, med ? 94 : 94, width, 46) + chartTicks(z, x, width, 156, true);
}
function vReverse(z) {
    const { p, med, w } = z;
    return sign(w - 18, 24, p, 14.1, 'end') + label(17, 23.5, '今日', 11.5, p.ink, 650) + rep(3, i => {
        const y = 49 + 43 * i, x = med ? 193 : 87.5;
        let left = hourly(z, i, 16, y - 10.6, x - 27, 22, 'caps', med ? 1 : 0);
        let col = med ? label(x, y + 5, tags[i], 11.5, p.read[i], 610) + pairValue(z, i, x + 31, y + 6, w - x - 49, 20) + lineProgress(p, i, z.r[i], x, y + 14, 161, 2.8, true) :
            icon(i, 95, y - 2, 12.7, p.read[i]) + numeral(158, y + 2, z.v[i], shortSize(z.v[i], 17, 52), p.ink, 'end') +
                label(158, y + 15, '/ ' + z.goals[i] + ' ' + units[i], 9.4, p.muted, 500, 'end');
        return left + col + line(x - 5, y - 12, x - 5, y + 13, p.line, .72);
    }) + (med ? chartTicks(z, 16, 166, 159, true) : '');
}
function vWave(z) {
    const { p, med, w, r } = z;
    let s = sign(18, 23, p, 14.4, 'start') + label(w - 17, 22.5, '24 时', 10.4, p.muted, 500, 'end');
    for (let i = 0; i < 3; i++) {
        const y = 44 + 40.6 * i;
        if (med) {
            s += icon(i, 25, y + 4, 15, p.read[i]) + label(41, y + 7, tags[i], 11, p.read[i], 600) +
                echo(z, i, 79, y + 4, 153, 24) + pairValue(z, i, 248, y + 10, 106, 18.7);
        }
        else {
            s += label(17, y - .7, tags[i], 10, p.read[i], 600) + pairValue(z, i, 43, y, 115, 17.5) + echo(z, i, 18, y + 10, 138, 11);
        }
    }
    return s + chartTicks(z, med ? 79 : 17, med ? 153 : 140, 157, true);
}
function vRuler(z) {
    const { p, v, r, med, w } = z;
    let s = sign(w / 2, 22, p, 14.4);
    return s + rep(3, i => {
        const y = 48 + i * 43, dx = med ? 199 : 14;
        const prefix = med ? label(17, y, tags[i], 11, p.read[i], 640) : icon(i, 23, y - 4.5, 14, p.read[i]);
        let t = prefix + pairValue(z, i, med ? 50 : 39, y, med ? 121 : 119, 18.7);
        t += stripCells(z, i, med ? 17 : 16, y + 6, med ? 338 : 142, med ? 10 : 7, 24, 0);
        if (med)
            t += lineProgress(p, i, r[i], dx, y - 6, 156, 3.5, true);
        return t;
    }) + chartTicks(z, 17, w - 34, 160, true);
}
function vHero(z) {
    const { p, med, w, v, r } = z;
    const part = (w - 28) / 2, xSplit = w / 2;
    let out = sign(w - 17, 24, p, 14.5, 'end') + icon(0, 23, 23, 16, p.read[0]) + label(38, 27, '步数', 11, p.ink, 600);
    if (med)
        out += pairValue(z, 0, 18, 66, 131, 29.5) + hourly(z, 0, 174, 34, 181, 38, 'area') + chartTicks(z, 174, 181, 85, true) + lineProgress(p, 0, r[0], 17, 76, 135, 3.25, true);
    else
        out += stepsHero(z, 16, 58, 142, 27.7) + hourly(z, 0, 17, 65, 141, 23, 'area');
    out += line(17, 94, w - 17, 94, p.line, .7) + line(w / 2, 101, w / 2, 156, p.line, .8);
    return out + rep(2, j => {
        const cx = 14 + part * (j + .5), i = j + 1;
        if (!med)
            return icon(i, cx, 109, 13.7, p.read[i]) + tinyUnit(z, i, cx, 133, 59, 18) + lineProgress(p, i, r[i], cx - 24, 153.6, 48, 2.5, true);
        const x0 = cx - part / 2 + 9;
        return icon(i, x0 + 6.5, 116, 14.8, p.read[i]) + pairValue(z, i, x0 + 22, 121, 129, 20) + hourly(z, i, x0, 132, part - 18, 20, 'caps', 1);
    });
}
painters.V = (z, k) => [vColumns, vTotals, vReverse, vWave, vRuler, vHero][k](z);
// Z · 看目标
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
// X · 像素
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
// M · 质感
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
// Y · 表盘
// Explicit lengths keep progress correct on SVG hosts that ignore pathLength.
function progressDash(ratio, length) {
    return ratio >= 1 ? '' : `stroke-dasharray="${length * ratio} ${length + 1}"`;
}
function dialPath(z, i, length, lineW, shape) {
    const { p, r } = z, done = r[i] || 0;
    return `<path fill="none" stroke="${p.pale[i]}" stroke-width="${lineW}" d="${shape}" stroke-linecap="round" stroke-linejoin="round"/>` +
        (done ? `<path d="${shape}" fill="none" stroke="${p.acc[i]}" stroke-linecap="round" stroke-width="${lineW}" stroke-linejoin="round" ${progressDash(done, length)}/>` : '');
}
function quietOrbit(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.9);
    for (let i = 0; i < 3; i++) {
        const R = 35 - 8.3 * i, a = (r[i] || 0) * pi * 2, xx = 87.3, yy = 68;
        s += halo(xx, yy, R, 'none', r[i] === 1 ? p.acc[i] : p.line, 1.22);
        s += rep(4, k => dot(...pt(xx, yy, R, k * pi / 2), 1.22, p.muted, .49));
        if (r[i] !== null)
            s += halo(...pt(xx, yy, R, a), 3.26, r[i] ? p.acc[i] : p.bg, r[i] ? p.bg : p.acc[i], .96);
        s += icon(i, 36.2 + i * 51.2, 116, 13.5, p.read[i]) + tinyUnit(z, i, 36.2 + i * 51.2, 137, 45, 16.8);
    }
    s += spark(87.3, 68, 16, p.read[1]) + spark(95, 62, 6, p.read[1]);
    return s + rightPlot(z, 'area', true);
}
function dottedEllipses(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.6);
    s += rep(3, i => {
        const rx = 56 - 13 * i, ry = 26 - 6.5 * i, n = 40 - i * 9;
        return rep(n, j => {
            const ang = 2 * pi * j / n, a = clamp((r[i] || 0) * n - j);
            return dot(87.3 + rx * Math.sin(ang), 59 - ry * Math.cos(ang), a ? 1.84 : 1.06, a ? mix(p.pale[i], p.acc[i], .71 + a * .29) : p.pale[i]);
        });
    });
    return s + legend(z, [106, 131, 155], 17, 141, { type: 'icons', size: 17.3 }) + rightPlot(z, 'dots', true);
}
function angular(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.6);
    return s + rep(3, i => {
        const x = 36.2 + i * 51, c = p.acc[i];
        const ring = `M${x} 35l18 10.4v21.2l-18 10.4l-18 -10.4V45.4Z`;
        return dialPath(z, i, 4 * Math.hypot(18, 10.4) + 42.4, 3.12, ring) + icon(i, x, 56, 17.8, p.read[i]) +
            label(x, 99, tags[i], 10.2, p.read[i], 600, 'middle') +
            tinyUnit(z, i, x, 128, 44, 17.8) + rep(4, j => dot(x - 9 + j * 6, 151.4, 1.27, segmentFill(clamp((r[i] || 0) * 4 - j), c, p.pale[i])));
    }) + rightPlot(z, 'blocks', true);
}
function quarterArc(z) {
    const { p, r } = z;
    let s = sign(121.5, 48, p, 14.1) + rep(3, i => radial(z, i, 16, 17, 63 - i * 10, 5.25, .5 * pi, .5 * pi, true));
    s += heart(36, 36, 12, p.read[0]);
    s += rep(3, i => {
        const y = 95.5 + i * 29.4;
        return dot(19.5, y - 5.1, 3.1, p.acc[i]) + label(30, y - .6, tags[i], 10.1, p.muted, 500) + pairValue(z, i, 56, y, 102, 18.1);
    });
    return s + rightPlot(z, 'line', true);
}
function loneGauge(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 15);
    return s + rep(3, i => {
        const x = 33, y = 51.8 + i * 44.4, t = r[i] || 0, from = -pi * .56, span = pi * 1.12, a = from + t * span;
        let meter = arc(x, y, 14.96, from, span, p.pale[i], 2.8) + (t ? arc(x, y, 14.96, from, t * span, p.acc[i], 2.8) : '');
        if (r[i] !== null)
            meter += line(x, y, ...pt(x, y, 11, a), p.read[i], 1.25);
        meter += dot(x, y, 2.25, p.read[i]);
        return meter + label(x, y + 14, tags[i], 9.75, p.read[i], 600, 'middle') + pairValue(z, i, 58, y + 5.8, 100.6, 19.8);
    }) + rightPlot(z, 'caps', false, [52, 96, 141]);
}
function haloPetals(z) {
    const { p, r } = z;
    const x = 87, y = 63.5;
    let s = sign(87.3, 22, p, 14.8);
    s += rep(3, i => {
        const shape = 'M0 -31C-9 -31 -14 -22 -10 -13Q-7 -6 0 -2Q9 -8 11 -15C14 -24 9 -31 0 -31Z';
        // Arc length of the four fixed Bezier segments above, in design points.
        return mov(x, y, dialPath(z, i, 80.60791, 3.8, shape) + spin(0, -18, -i * 120, icon(i, 0, -18, 11.6, p.read[i])), ` rotate(${i * 120})`);
    });
    return s + legend(z, [107, 131, 155], 17, 141, { size: 17.7 }) + rightPlot(z, 'area', true);
}
painters.Y = (z, k) => [quietOrbit, dottedEllipses, angular, quarterArc, loneGauge, haloPetals][k](z);
// I · 单项优先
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
// W · 潮汐
function flowing(z, i, x, y, w, h, t = 0, cap = true) {
    const { p, r } = z, progress = r[i] || 0, swing = Math.min(h * .058, progress * h * .25, (1 - progress) * h * .25);
    if (!progress)
        return '';
    const level = y + h * (1 - progress), c = p.acc[i];
    return rep(2, k => {
        let d = 'M' + x + ' ' + (y + h) + 'V' + level;
        for (let j = 0; j <= 22; j++) {
            const value = level + swing * Math.sin(t + 3 * k + .48 * j);
            d += ` L${fixed(x + w * j / 22)} ${fixed(value)}`;
        }
        return pathD(d + `L${x + w} ${y + h}Z`, c, 'none', 0, k === 0 ? .48 : .87);
    });
}
function waveGlobes(z) {
    const { p, r } = z;
    return sign(87.3, 23, p, 14.8) + rep(3, i => {
        const x = 36.4 + 51 * i, y = 59;
        const b = dot(x, y, 20, p.pale[i]);
        return b + clip(z, 'bowl' + i, b, flowing(z, i, x - 20, y - 20, 40, 40, i)) +
            label(x, 100, tags[i], 10.5, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 125, 44.6, 17.3) +
            label(x, 153, statusWord(z, i), 9.9, p.read[i], 600, 'middle');
    });
}
function waveRail(z) {
    const { p, r } = z;
    return sign(87.2, 23, p, 14.7) + rep(3, i => {
        let x = 17, y = 48.3 + 43.5 * i, a = r[i] || 0;
        const dx = 35.3;
        const path = `M${x} ${y + 12}` + rep(4, k => `q${dx * .25} -6 ${dx * .5} 0t${dx * .5} 0`);
        return icon(i, 23, y - 5, 14.9, p.read[i]) + pairValue(z, i, 39, y, 119, 18.4) +
            pathD(path, 'none', p.pale[i], 2.85) + (a ? clip(z, 'break' + i, box(15, y + 6, 2 + 141.2 * a, 14, 0, '#fff'), pathD(path, 'none', p.acc[i], 2.45)) : '');
    });
}
function arcFlags(z) {
    const { p, r } = z;
    let s = sign(87.3, 23, p, 14.5);
    s += rep(3, i => {
        let x = 36 + i * 51.5, y = 85, c = p.acc[i], t = r[i] || 0, flagHeight = 46 * t;
        return line(x - 12, y, x - 12, 37, p.muted, 1.16) + dot(x - 12, 37, 1.83, p.muted) +
            line(x - 17, y, x + 17, y, p.line, 1.2) +
            rep(3, k => line(x - 16, y - 12 * (1 + k), x - 13, y - 12 * (1 + k), p.muted, .71)) +
            (r[i] === null ? label(x + 3, 67, '—', 12, p.muted, 500, 'middle') : mov(x - 10.5, y - 15 - flagHeight * .7, pathD('M0 0Q6 -4 14 -1T28 1L24 7L28 13Q20 17 13 13T0 13Z', c) + line(2, 2, 2, 11, p.bg, .94, .69))) +
            icon(i, x, 105, 14.6, p.read[i]) + tinyUnit(z, i, x, 132, 45, 17.5);
    });
    return s;
}
function waveDay(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.9);
    const c = p.acc;
    s += rep(3, i => {
        let x = 36 + 51.4 * i, t = r[i] || 0;
        const pane = box(x - 19, 35, 38, 48, 9, p.pale[i]);
        const ht = 78 - t * 34;
        let sun = (r[i] !== null ? dot(x, ht, 6.2, p.acc[i]) +
            rep(8, k => line(...pt(x, ht, 8.2, pi * k / 4), ...pt(x, ht, 9.8, pi * k / 4), c[i], .78)) : '');
        return pane + clip(z, 'sunset' + i, pane, sun + pathD(`M${x - 21} 74q8 -6 19 0t24 1V85h-43Z`, mix(p.bg, c[i], .57))) + icon(i, x, 104, 14.4, p.read[i]) + tinyUnit(z, i, x, 132, 45, 18);
    });
    return s;
}
function sailHeight(z) {
    const { p, r } = z;
    let s = sign(87, 23, p, 14.9);
    return s + rep(3, i => {
        const x = 36.4 + 51 * i, y = 87, c = p.acc[i], progress = r[i] || 0;
        const edge = pathD(`M${x - 19} ${y - 8}H${x + 20}l-6 7H${x - 12}Z`, p.read[i]);
        const sail = pathD(`M${x - 4} ${y - 11}V${y - 52}Q${x + 11} ${y - 39} ${x + 17} ${y - 11}Z`, p.pale[i]);
        const flap = pathD(`M${x - 7} ${y - 11}L${x - 17} ${y - 11}L${x - 7} ${y - 35}Z`, p.pale[i]);
        const sea = pathD(`M${x - 19} 91q4 -3 9 0t9 0t9 0t9 0`, 'none', p.muted, .82);
        return sail + flap + edge + sea + clip(z, 'sail' + i, sail + flap, box(x - 20, y - 11 - 41 * progress, 40, 41 * progress, 0, c)) +
            label(x, 111, tags[i], 10.6, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 133, 44, 16.8);
    });
}
function dune(z) {
    const { p, r } = z;
    let s = box(0, 0, 175, 75, 0, p.pane);
    s += rep(3, i => {
        const a = r[i] || 0, y = 39 + 12 * i, c = p.acc[i];
        let d = `M-1 ${y}Q42 ${y + [16, 9, 13][i]} 88 ${y}T176 ${y}V83H-1Z`;
        return pathD(d, p.pale[i]) + clip(z, 'dune' + i, box(0, 0, 174.65 * a, 83, 0, '#fff'), pathD(d, c, 'none', 0, .86));
    });
    s += box(0, 77, 175, 6, 0, p.bg) + sign(87.33, 22, p, 14.6);
    return s + legend(z, [102, 128.6, 155], 17, 140, { type: 'icons', size: 17.8 });
}
painters.W = (z, k) => [waveGlobes, waveRail, arcFlags, waveDay, sailHeight, dune][k](z) + rightPlot(z, ['area', 'line', 'blocks', 'caps', 'area', 'line'][k], true);
// A · 易读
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
// B · 几何
function pieSector(cx, cy, R, t, c, a0 = 0) {
    if (t === 1)
        return dot(cx, cy, R, c);
    if (!t)
        return '';
    const a = pt(cx, cy, R, a0), b = pt(cx, cy, R, a0 + t * 2 * pi);
    return pathD(`M${cx} ${cy}L${a.join(' ')}A${R} ${R} 0 ${t > .5 ? 1 : 0} 1 ${b.join(' ')}Z`, c);
}
function colorDiscs(z) {
    const { p, r } = z;
    const start = sign(87, 23, p, 15.2);
    return start + rep(3, i => {
        const x = 36 + i * 51.4;
        return dot(x, 59, 19.5, p.pale[i]) + pieSector(x, 59, 19.5, r[i] || 0, p.acc[i]) +
            icon(i, x, 101, 15, p.read[i]) + tinyUnit(z, i, x, 127, 45, 17.5) +
            label(x, 154, statusWord(z, i), 10.3, p.read[i], 600, 'middle');
    });
}
function archways(z) {
    const { p, r } = z;
    return rep(3, i => {
        const x = 17 + i * 48.6, y = 25 + i * 6.5, h = 64 - i * 6.5, w = 43.3, t = r[i] || 0;
        const arch = pathD(`M${x} 89v-${h - 21.6}a21.65 21.65 0 0 1 43.3 0V89Z`, p.pale[i]);
        return arch + clip(z, 'arch' + i, arch, box(x, 89 - h * t, w, h * t, 0, p.acc[i])) +
            dot(x + 21.6, 70, 11.5, p.bg) + icon(i, x + 21.6, 70, 15, p.read[i]) + tinyUnit(z, i, x + 21.5, 116, 43, 17.6);
    }) + sign(87.4, 154, p, 14.5);
}
function post(z) {
    const { p, r } = z;
    return sign(17, 23, p, 15, 'start') + rep(3, i => {
        const y = 53 + i * 43.1, c = p.acc[i], t = r[i] || 0;
        let shape = i === 0 ? dot(32, y - 3, 15, p.pale[i]) : i === 1 ? box(17, y - 18, 30, 30, 1.85, p.pale[i]) : pathD(`M32 ${y - 20}l17 30H15Z`, p.pale[i]);
        return shape + clip(z, 'flat' + i, shape, box(14, y + (i === 2 ? 10 : 12) - 30 * t, 36, t * 30, 0, c)) +
            pairValue(z, i, 57, y + 2, 101, 18.5) + label(58, y + 15, tags[i], 9.9, p.muted, 550) +
            label(158, y + 15, statusWord(z, i), 9.7, p.read[i], 570, 'end');
    });
}
function tiled(z) {
    const { p, r } = z;
    let s = sign(16, 23, p, 14.3, 'start');
    return s + rep(3, i => {
        const y = 49 + i * 43.3;
        let badge = rep(4, j => {
            let x = 18 + j % 2 * 15.8, k = y - 12 + Math.floor(j / 2) * 15.8, amt = clamp((r[i] || 0) * 4 - j);
            let mask = spin(x + 7, k + 7, 90 * [0, 1, 3, 2][j], pathD(`M${x} ${k + 14}v-14a14 14 0 0 1 14 14Z`, p.pale[i]));
            return mask + clip(z, 'corner' + i + 'x' + j, box(x, k, 14 * amt, 14, 0, '#fff'), mask.replace(p.pale[i], p.acc[i]));
        });
        return badge + pairValue(z, i, 56.5, y + 6, 102, 18.1);
    });
}
function hillside(z) {
    const { p, r } = z;
    return sign(87, 23, p, 14.4) + rep(3, i => {
        const x = 15 + i * 49.3, t = r[i] || 0, y = 80, c = p.acc[i];
        const tri = pathD(`M${x} ${y}l22 -43l22 43Z`, p.pale[i]);
        return tri + clip(z, 'hill' + i, tri, box(x, y - 43 * t, 44, 43 * t, 0, c)) +
            rep(3, j => line(x + (j + 1) * 5.5, y - (j + 1) * 10.75, x + 44 - (j + 1) * 5.5, y - (j + 1) * 10.75, p.bg, 1.38)) +
            label(x + 22, 101, tags[i], 10.4, p.read[i], 590, 'middle') + tinyUnit(z, i, x + 22, 128, 44, 17.5) +
            label(x + 22, 154, statusWord(z, i), 10, p.muted, 570, 'middle');
    });
}
function columnsArt(z) {
    const { p, r } = z;
    let s = rep(3, i => {
        const x = 17 + i * 25, t = r[i] || 0, c = p.acc[i], h = 49;
        return box(x, 21, 19, h, 2, p.pale[i]) +
            (t ? box(x, 21 + h * (1 - t), 19, h * t, 1.3, c) : '') +
            rep(4, k => line(x, 21 + h * (k + 1) / 5, x + 19, 21 + h * (k + 1) / 5, p.bg, 1));
    });
    s += txt(121, 41, '@top', 19.2, p.ink, 600, 'middle', 'book', 'font-style="italic"') +
        txt(121, 61, '@bottom', 19.2, p.ink, 500, 'middle', 'book', 'font-style="italic"');
    return s + legend(z, [95, 124, 153], 17, 141, { type: 'icons', size: 18.2 });
}
painters.B = (z, k) => [colorDiscs, archways, post, tiled, hillside, columnsArt][k](z) + rightPlot(z, ['area', 'line', 'caps', 'dots', 'blocks', 'sticks'][k], true);
// C · 纸品
function printFold(z) {
    const { p, r } = z;
    let s = txt(16, 28, '@caption', 19, p.ink, 600, 'start', 'book', 'font-style="italic"') + line(16, 34, 158, 34, p.ink, 1.3) + line(16, 37, 158, 37, p.muted, .6);
    return s + rep(3, i => {
        const y = 58 + i * 40.5;
        return label(17, y, tags[i], 10.8, p.read[i], 660) + pairValue(z, i, 44, y, 114, 18.3) +
            rep(24, j => box(17 + j * 5.94, y + 7, 4.7, 3.42, .1, segmentFill(clamp(24 * (r[i] || 0) - j), p.ink, p.line)));
    });
}
function notebook(z) {
    const { p, v } = z;
    let s = rep(6, k => line(11, 31 + k * 21.6, 164, 31 + k * 21.6, p.muted, .65, .21)) +
        line(45, 0, 45, H, p.acc[0], .68, .46) + sign(56, 24, p, 15.2, 'start');
    return s + rep(3, i => {
        const y = 48 + i * 43.3;
        return kai(17, y, tags[i], 12, p.read[i], 'start', 600) + numeral(54, y, v[i], shortSize(v[i], 18.5, 72), p.ink, 'start', 600, 'book') +
            kai(156, y, units[i], 12, p.ink, 'end', 560) + label(54, y + 20, '目标 ' + z.goals[i] + ' ' + units[i], 10.4, p.muted, 500);
    });
}
function registry(z) {
    const { p, r } = z;
    const stamp = rep(3, i => dot(127 + 11 * i, 23, 3, p.acc[i]));
    return sign(17, 28, p, 15.1, 'start') + stamp + rep(3, i => {
        const y = 56 + i * 42.6;
        return txt(17, y, '0' + (i + 1), 15, p.muted, 500, 'start', 'mono') + line(41, y - 11, 41, y + 3, p.line, 1.3) +
            pairValue(z, i, 49, y + 1, 109, 18.6) + label(17, y + 15, tags[i], 10.2, p.read[i], 600) +
            rep(26, j => box(49 + j * 4.2, y + 10, 2.25, 6, .1, r[i] * 26 > j ? p.acc[i] : p.line));
    });
}
function courier(z) {
    const { p, r } = z;
    let s = rep(16, j => line(16 + j * 9, 9, 22 + j * 9, 1, p.acc[j % 2 ? 0 : 2], 4.5, .8)) +
        rep(16, j => line(16 + j * 9, H - 1, 22 + j * 9, H - 9, p.acc[j % 2 ? 0 : 2], 4.5, .8));
    s += sign(17, 35, p, 15.7, 'start') + spin(138, 30, -12, box(123, 17, 30, 24, 2, p.pale[2]) + pathD('M125 38L135 27L140 31L145 23L151 38Z', p.acc[2]) + dot(129, 24, 2.45, p.acc[0]));
    return s + rep(3, i => {
        const y = 70 + i * 36.4;
        return icon(i, 23, y - 5.7, 14, p.read[i]) + pairValue(z, i, 39, y, 118, 18.4) +
            rep(29, j => line(39 + j * 4.1, y + 6.7, 41 + j * 4.1, y + 6.7, (r[i] || 0) * 29 > j ? p.acc[i] : p.line, 1.66));
    });
}
function newspaper(z) {
    const { p, r, v } = z;
    let s = txt(87, 32, '@caption', 23.5, p.ink, 600, 'middle', 'book', 'letter-spacing="-.5"') + line(16, 39, 158, 39, p.ink, 1.35);
    s += label(17, 55, '步数', 11.4, p.read[0], 600) + label(157, 55, '目标 ' + z.goals[0] + ' 步', 10.1, p.muted, 530, 'end') +
        numeral(87, 89, v[0], shortSize(v[0], 34, 124), p.ink, 'middle', 600, 'classic') + line(16, 98, 158, 98, p.line, 1.5) + line(87, 104, 87, 155, p.line, .8);
    return s + rep(2, j => {
        const x = 49 + 76 * j;
        return label(x, 116, tags[j + 1], 10.2, p.read[j + 1], 600, 'middle') + tinyUnit(z, j + 1, x, 139, 56, 18.5);
    });
}
function paperTabs(z) {
    const { p, r, v } = z;
    return sign(87, 23, p, 14.5) + rep(3, i => {
        const y = 51 + i * 42;
        let shape = pathD(`M0 ${y - 17}H98L119 ${y}L98 ${y + 18}H0Z`, p.pale[i], 'none', 0, .55);
        return shape + box(13, y - 16, 2, 34, .85, p.acc[i]) + icon(i, 27, y, 14.3, p.read[i]) +
            numeral(42, y + 6, v[i], shortSize(v[i], 20, 61), p.ink) +
            label(157, y - 2, '/ ' + z.goals[i], 11.7, p.muted, 510, 'end') + label(157, y + 12, units[i], 10.8, p.muted, 500, 'end');
    });
}
painters.C = (z, k) => [printFold, notebook, registry, courier, newspaper, paperTabs][k](z) + rightPlot(z, ['blocks', 'line', 'dots', 'caps', 'area', 'sticks'][k], true);
// D · 动物日记
function fluffy(z, x, y, r, animal, idx = 0) {
    const { p } = z, c = p.acc[idx], m = mix(c, p.bg, .38), white = mix(p.bg, p.ink, .04);
    let ears = '', snout = '';
    if (animal === 0) {
        ears = dot(-10, -10, 5.5, p.ink) + dot(10, -10, 5.5, p.ink);
        snout = oval(-6, 1, 3.83, 4.89, p.ink, 28) + oval(6, 1, 3.83, 4.89, p.ink, -28) + dot(-5, 0, 1.28, p.bg) + dot(5, 0, 1.28, p.bg) + oval(0, 4, 2, 1.32, p.ink);
    }
    else if (animal === 1) {
        ears = pathD('M-12 1L-14 -17L-2 -9L9 -10L15 -17L13 1Z', m);
        snout = pathD('M-14 -1Q-5 -1 0 6Q8 -3 14 -1Q14 11 0 11Q-10 11 -14 -1Z', white) +
            oval(0, 5, 2.1, 1.44, p.ink) + dot(-6, -1.6, 1.27, p.ink) + dot(6, -1.6, 1.27, p.ink);
    }
    else if (animal === 2) {
        ears = oval(-12, 1, 4.7, 10.7, p.read[idx], 19) + oval(12, 1, 4.7, 10.7, p.read[idx], -19);
        snout = oval(0, 4, 6.5, 5.2, white) + petFace(0, 0, 1.09, p) + oval(0, 2, 2.28, 1.61, p.ink) + oval(0, 7, 1.7, 2.8, p.acc[0]);
    }
    else {
        ears = dot(-10, -9, 5.7, m) + dot(10, -9, 5.7, m) + dot(-10, -9, 3, p.pale[idx]) + dot(10, -9, 3, p.pale[idx]);
        snout = oval(0, 5, 6, 4.8, p.pale[idx]) + petFace(0, 0, 1.16, p) + oval(0, 3, 2.09, 1.5, p.ink);
    }
    return mov(x, y, ears + oval(0, 0, 14, 11.9, animal === 0 ? white : m) + snout, ` scale(${r / 14})`);
}
function bambooPal(z) {
    const { p } = z;
    let scene = dot(48, 45, 30, p.pale[0]) + mov(26, 69, bamboo(0, 0, .97, p), ' rotate(-3)') + fluffy(p.dark ? { ...z, p: { ...p, ink: '#273138', bg: '#e1e4d6' } } : z, 51, 48, 18.2, 0);
    return scene + sign(121, 42, p, 13.6) + rep(3, i => dot(110 + i * 11, 56, 2.5, p.acc[i])) +
        legend(z, [101, 128, 155], 17, 141, { type: 'icons', size: 18 });
}
function animalPaw(x, y, s, c) {
    return mov(x, y, oval(0, 1.7, 3.65, 2.5, c) + oval(-3.56, -1.46, 1.16, 1.75, c, -24) + oval(3.56, -1.46, 1.16, 1.75, c, 24) +
        oval(-1.3, -3.1, 1.16, 1.75, c, -7) + oval(1.3, -3.1, 1.16, 1.75, c, 7), ` scale(${s})`);
}
function pupWalk(z) {
    const { p, r, v } = z;
    let s = fluffy(z, 138.5, 40, 18.4, 2) + sign(17, 24, p, 14.5, 'start');
    s += numeral(16, 54, v[0], shortSize(v[0], 26, 82), p.ink) + label(17, 70.9, '/ ' + z.goals[0] + ' 步', 11, p.muted, 500);
    s += rep(12, j => {
        const x = 21 + j * 12, y = 85 + (j % 2 ? 2.6 : -2.6);
        return spin(x, y, 68, animalPaw(x, y, .94, segmentFill(clamp((r[0] || 0) * 12 - j), p.acc[0], p.pale[0])));
    });
    return s + lowerPair(z, 0);
}
function friends(z) {
    const { p, r } = z;
    return sign(87, 23, p, 14.5) + rep(3, i => {
        const y = 52 + i * 43;
        return fluffy(z, 32, y - 2.8, 12.6, [1, 3, 2][i], i) + pairValue(z, i, 56, y + 1, 102, 18.5) +
            lineProgress(p, i, r[i], 56, y + 7.5, 102, 2.93, true);
    });
}
function penguin(z) {
    const { p, r } = z;
    const h = p.dark ? '#354961' : p.ink, white = p.dark ? p.ink : p.bg;
    let s = sign(87, 23, p, 14.7);
    return s + rep(3, i => {
        const x = 36.4 + 51.1 * i, t = r[i] || 0, y = 77 - 20 * t, c = p.acc[i];
        return box(x - 19, y, 38, 90 - y, 4, p.pale[i]) + box(x - 18, y, 36, 3, 1.5, c) +
            mov(x, y - 15.4, oval(-8, 2, 2.9, 7.1, h, 26) + oval(8, 2, 2.9, 7.1, h, -26) + oval(0, 0, 9, 14, h) +
                oval(-5, 13.2, 3.5, 1.54, c, -6) + oval(5, 13.2, 3.5, 1.54, c, 6) + oval(0, 2, 6.68, 9.62, white) +
                dot(-3.2, -3, 1, h) + dot(3.2, -3, 1, h) + pathD('M-2 -2H2L0 .5Z', c) + pathD('M-7 2Q0 4 7 2', 'none', c, 2.35) + line(3.5, 3, 5, 7, c, 2.25)) +
            label(x, 109, tags[i], 10.8, p.read[i], 600, 'middle') + tinyUnit(z, i, x, 134, 44, 16.7);
    });
}
function distantBirds(z) {
    const { p, r } = z;
    let s = sign(17, 24, p, 14.7, 'start') + dot(138, 23, 10.6, p.pale[0]) + dot(138, 23, 7.2, p.acc[0]);
    const flying = (x, y, v, c) => mov(x, y, pathD('M-5.8 -1.5Q-2 -2.1 0 1Q3 -2.4 6 -1.5Q2 0 0 2.9Q-3 0 -5.8 -1.5', c), ` scale(${v})`);
    return s + rep(3, i => {
        const y = 49 + i * 43;
        return icon(i, 23, y - 5, 14, p.read[i]) + pairValue(z, i, 38, y, 120, 18.7) +
            rep(10, j => flying(22 + j * 14.45, y + 11 + 2.58 * Math.sin(i + 5 * j), .89, segmentFill(clamp((r[i] || 0) * 10 - j), p.acc[i], p.pale[i])));
    });
}
function wakeFox(z) {
    const { p, r } = z;
    return sign(149, 25, p, 13.7, 'end') + fluffy(z, 39, 49, 18.5, 1) +
        icon(1, 76, 46.5, 14.3, p.read[1]) + numeral(158, 56, z.v[1], shortSize(z.v[1], 23.5, 65), p.ink, 'end') +
        label(158, 72, '/ ' + z.goals[1] + ' 小时', 11, p.muted, 500, 'end') +
        rep(8, j => spark(23 + j * 18.4, 86, 10.5, segmentFill(clamp((r[1] || 0) * 8 - j), p.acc[1], p.pale[1]))) + lowerPair(z, 1);
}
painters.D = (z, k) => [bambooPal, pupWalk, friends, penguin, distantBirds, wakeFox][k](z) + (k === 5 ? focusTimeline(z, 1, 'caps') : rightPlot(z, ['area', 'caps', 'blocks', 'line', 'dots'][k], true));
// E · 左上角
function sealMark(z, k) {
    const { p, r } = z;
    const track = (i, d, width, length) => dialPath(z, i, length, width, d);
    if (k === 0)
        return rep(3, i => {
            const y = 33 + i * 12.4;
            return track(i, `M20 ${y}L41 ${y - 11}L62 ${y}`, 5.3, 2 * Math.hypot(21, 11));
        });
    if (k === 1)
        return rep(3, i => {
            const x = 26 + 15 * i;
            return icon(i, x, 58, 12, p.read[i]) + track(i, `M${x - 4} 45l8 -23`, 7.55, Math.hypot(8, 23));
        });
    if (k === 2)
        return rep(3, i => rep(3, j => {
            const x = 18 + 16 * j, y = 18 + 16 * i, t = clamp((r[i] || 0) * 3 - j), mask = box(x, y, 13.8, 13.8, 3.7, p.pale[i]);
            return mask + (t ? clip(z, 'stamp' + i + j, mask, box(x, y, Math.max(.83, t * 13.8), 13.8, 0, p.acc[i])) : '');
        }));
    if (k === 3)
        return rep(3, i => {
            const x = 20 + 14.4 * i;
            return track(i, `M${x + 6} 19q-10 11 0 22t0 22`, 5.5, Math.hypot(20, 22) + 24.2 * Math.asinh(10 / 11));
        });
    if (k === 4)
        return rep(3, i => {
            const x = 20 + i * 7, y = 54 + i * 5, R = 20.5 - 7 * i;
            return track(i, `M${x} ${y}V40a${R} ${R} 0 0 1 ${R * 2} 0v${14 + 5 * (2 - i)}`, 3.3, 38 + pi * R);
        });
    return rep(3, i => {
        const angle = (i - 1) * 49, t = r[i] || 0;
        const mark = pathD('M0 0C-11 -14 -8 -24 0 -33C8 -24 11 -14 0 0', p.pale[i]);
        const bounds = clip(z, 'pod' + i, mark, box(-10, -33 * t, 20, t * 33, 0, p.acc[i]));
        return mov(41, 54, mark + bounds + line(0, 0, 0, -17, p.bg, .77), ` rotate(${angle})`);
    }) + line(41, 57, 41, 64, p.muted, 1.12);
}
painters.E = (z, k) => sealMark(z, k) + (z.med ? signature(166.9, 87.3, z.p, 94, true, 13.5) : signature(115.4, 41, z.p, 78, false, 13.3)) +
    rep(3, i => closeRow(z, 1, i)) + faithfulPlot(z);
// F · 空值友好
function currentStatus(z, i, x, y, w, sz) {
    if (z.v[i] !== null)
        return pairValue(z, i, x, y, w, sz);
    return label(x, y - .8, '未记录', 12.6, z.p.muted, 500) + label(x + w, y - .8, '/ ' + z.goals[i] + units[i], 10.2, z.p.muted, 500, 'end');
}
function sparseTrail(z, k) {
    const { p, r, v } = z;
    if (k === 0) {
        const x = 17;
        let s = sign(17, 24, p, 15.8, 'start') + heart(149, 18.6, 10.5, p.read[0]);
        return s + rep(3, i => {
            const y = 54 + i * 43;
            let mark = icon(i, 23, y - 5, 14, p.read[i]) + currentStatus(z, i, 38, y, 119, 20);
            if (r[i] === null)
                return mark;
            const end = 18 + 137 * r[i];
            return mark + line(18, y + 11, 155, y + 11, p.line, 1.6) + line(x + 1, y + 11, end, y + 11, p.acc[i], 1.6) + halo(end, y + 11, 2.66, p.bg, p.read[i], 1.46);
        });
    }
    if (k === 1) {
        let s = signature(87, 20, p, 142, false, 14.5);
        return s + rep(3, i => {
            const y = 54.4 + i * 43.6;
            let tab = box(17, y - 15.5, 26, 26, 9, p.pane);
            if (r[i] !== null)
                tab += arc(30, y - 2.5, 15.5, -pi * .8, pi * 1.6 * r[i], p.acc[i], 2.48);
            return tab + icon(i, 30, y - 2.5, 15, p.read[i]) + currentStatus(z, i, 52, y + 3.5, 106, 18.5);
        });
    }
    if (k === 2) {
        const count = r.filter(x => x !== null).length;
        let s = sign(17, 26, p, 15.2, 'start') + label(157, 24, '已记 ' + count + ' 项', 10.1, p.muted, 500, 'end');
        return s + rep(3, i => {
            const y = 54.7 + i * 43.4;
            const state = v[i] === null ? '暂无' + tags[i] + '记录' : tags[i];
            if (v[i] === null)
                return label(17, y + 3.6, state, 11, p.muted, 520) + label(157, y + 3.6, '目标 ' + z.goals[i] + units[i], 10, p.muted, 500, 'end');
            return icon(i, 24, y, 16, p.read[i]) + currentStatus(z, i, 41, y + 4.2, 116, 19.4) + lineProgress(p, i, r[i], 17, y + 11, 140, 3.1, true);
        });
    }
    if (k === 3) {
        const val = v[0], size = shortSize(val, 30, 87);
        let s = sign(17, 26, p, 15.7, 'start') + rep(3, i => {
            const x = 123 + i * 12, c = p.acc[i];
            return r[i] === null ? halo(x, 21, 2.5, 'none', p.muted, .89) : dot(x, 21, 3.4, c);
        });
        s += numeral(16, 62, val, size, p.ink) + label(158, 61, '/ ' + z.goals[0] + ' 步', 11, p.muted, 510, 'end');
        s += lineProgress(p, 0, r[0], 17, 72, 141, 4, true);
        return s + rep(2, j => {
            const x = 49 + 76 * j, i = j + 1;
            let out = icon(i, x, 95, 16, p.read[i]);
            if (r[i] === null)
                out += label(x, 122, '未记录', 12.8, p.muted, 500, 'middle') + label(x, 139, '/ ' + z.goals[i] + units[i], 9.6, p.muted, 500, 'middle');
            else
                out += tinyUnit(z, i, x, 122, 61, 20.4) + lineProgress(p, i, r[i], x - 26, 149, 52, 3.2, true);
            return out;
        });
    }
    if (k === 4) {
        let s = sign(115.4, 44, p, 14.5);
        s += rep(3, i => {
            const y = 27 + i * 14.2;
            return icon(i, 22, y, 11.9, p.read[i]) + (r[i] === null ? line(34, y, 46, y, p.line, 1.62) : lineProgress(p, i, r[i], 34, y - 1.58, 32, 3.16, true));
        });
        return s + rep(3, i => currentStatus(z, i, 17, 95 + i * 28.8, 141, 21.4));
    }
    let s = sign(17, 24, p, 15.1, 'start');
    s += rep(3, i => {
        const x = 36 + i * 51, t = r[i], y = 56;
        return (t === null ? icon(i, x, y, 16, p.muted) :
            dot(x, y, 17, p.pale[i]) + icon(i, x, y, 16, p.read[i])) +
            label(x, 92, tags[i], 11.2, p.ink, 620, 'middle') +
            (t === null ? label(x, 118, '未记', 12.1, p.muted, 500, 'middle') + label(x, 135, '/ ' + z.goals[i] + units[i], 9.5, p.muted, 500, 'middle') :
                tinyUnit(z, i, x, 118, 44, 17.5) + lineProgress(p, i, t, x - 19, 147, 38, 4.1, true));
    });
    return s;
}
painters.F = (z, k) => sparseTrail(z, k) + bareReport(z, k % 2);
/** @param {import("./vector").PaintRequest} request */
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
