/*! Kreisfiguren mit gemeinsamen Beschriftungs-, Farb- und SVG-Optionen. */
(function (root) {
    'use strict';
    const Base = root.MTGRendererBase || (typeof require === 'function' ? require('./renderer-base.js') : null);
    if (!Base) throw new Error('renderer-base.js muss vor circle-renderer.js geladen werden.');

    const typen = { kreis: 'Kreis', kreisring: 'Kreisring', sektor: 'Kreissektor', bogen: 'Kreisbogen' };
    const masse = ['r', 'R', 'b', 'alpha', 'bogenlaenge', 'sehne'];

    function zeichne(k, svg) {
        const { breite, hoehe, rand } = k.o.ansicht;
        const mitte = [breite / 2, hoehe / 2];
        const radius = Math.max(1, Math.min(breite, hoehe) / 2 - Math.max(rand, 3 * k.FS));
        const punkt = (r, grad) => {
            const winkel = grad * Math.PI / 180;
            return [mitte[0] + r * Math.sin(winkel), mitte[1] - r * Math.cos(winkel)];
        };
        const kreis = (r, stil) => svg.svgCircle(k, ...mitte, r, 'mtg-r-flaeche', stil);
        const bogen = (r, start, ende) => {
            const zum = (von, bis) => `A${r} ${r} 0 ${bis - von > 180 ? 1 : 0} 1 ${punkt(r, bis).join(' ')}`;
            const mitteGrad = (start + ende) / 2;
            return ende - start >= 360 ? zum(start, mitteGrad) + zum(mitteGrad, ende) : zum(start, ende);
        };
        const path = (d, stil) => `<path d="${d}" style="${stil}"/>`;
        const linie = (a, b, key) => svg.svgLinie(k, a, b,
            `stroke:${k.spec(key).linie || 'var(--mtg-r-linie)'};stroke-width:${k.SW}`);
        const label = (key, r, grad) => k.label(key, ...punkt(r, grad), 0);
        const fuellung = svg.flaechenStil(k).replace('fill:none', 'fill:var(--mtg-r-flaeche)');
        let bild;
        if (k.typ === 'kreis') {
            bild = kreis(radius, fuellung);
            if (k.o.zeige.seiten) bild += linie(mitte, punkt(radius, 65), 'r') + label('r', radius * .55, 81);
        } else if (k.typ === 'kreisring') {
            const innen = radius * k.m.r / k.m.R;
            const ring = r => `M${punkt(r, 0).join(' ')}${bogen(r, 0, 360)}Z`;
            bild = path(ring(radius) + ring(innen), fuellung + ';fill-rule:evenodd');
            if (k.o.zeige.seiten) {
                bild += linie(mitte, punkt(radius, 60), 'R') + label('R', radius * .7, 74);
                bild += linie(mitte, punkt(innen, 140), 'r') + label('r', innen * .65 + k.FS, 156);
                bild += linie(punkt(innen, -75), punkt(radius, -75), 'b') + label('b', (innen + radius) / 2, -95);
            }
        } else {
            const ende = k.m.alpha / 2;
            const start = -ende;
            const a = punkt(radius, start), b = punkt(radius, ende);
            const arc = bogen(radius, start, ende);
            bild = k.typ === 'sektor'
                ? path(`M${mitte.join(' ')}L${a.join(' ')}${arc}Z`, fuellung)
                : kreis(radius, 'fill:none;' + svg.hilfsLinienStil(k))
                    + path(`M${a.join(' ')}${arc}`, `fill:none;stroke:${k.spec('bogenlaenge').linie || 'currentColor'};stroke-width:${k.SW * 1.5}`);
            if (k.o.zeige.seiten) {
                if (k.typ === 'bogen') {
                    bild += svg.svgLinie(k, mitte, a) + svg.svgLinie(k, mitte, b) + linie(a, b, 'sehne');
                    bild += k.label('sehne', mitte[0], a[1] + k.FS, 0);
                }
                bild += label('r', radius * .7 + k.FS, ende + 22) + label('bogenlaenge', radius + k.FS, 0);
            }
            if (k.o.zeige.winkel) {
                const r = radius * .25;
                bild += path(`M${punkt(r, start).join(' ')}${bogen(r, start, ende)}`,
                    `fill:none;stroke:${k.spec('alpha').linie || 'currentColor'};stroke-width:${k.SW}`);
                const position = k.o.winkelbeschriftung.alpha;
                bild += label('alpha', position.abstand ?? r + k.FS,
                    position.abstand === null && position.position === .5 ? 180 : start + 2 * ende * position.position);
            }
        }
        return bild + svg.svgCircle(k, ...mitte, 2, 'mtg-r-mittelpunkt', 'fill:currentColor;stroke:none');
    }

    const renderer = Base.erzeugeRenderer({
        figur: 'kreisfigur', name: 'Kreisfigur', typen, masse, winkel: ['alpha'],
        pflichtmasse: typ => ({ kreis: ['r'], kreisring: ['r', 'R'], sektor: ['r', 'alpha'], bogen: ['r', 'alpha'] })[typ],
        zeichne
    });
    Base.registriereRenderer(root, typeof module !== 'undefined' ? module : null, 'MTGCircleRenderer', renderer);
})(globalThis);
