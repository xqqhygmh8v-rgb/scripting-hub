// Generated dependency closure for base; do not hand edit.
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
painters.base = (z, k) => summary(k, z) + (z.med ? timeline(k, z.p, z.series) : '');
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
