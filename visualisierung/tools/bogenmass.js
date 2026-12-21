(() => {
    const canvas = document.querySelector('#circle');
    const ink = canvas.getContext('2d');
    const canvasFont = getComputedStyle(canvas).fontFamily;
    const slider = document.querySelector('#angle');
    const degrees = document.querySelector('#degrees');
    const radians = document.querySelector('#radians');
    const arcLength = document.querySelector('#arc-length');
    const presets = document.querySelectorAll('[data-angle]');
    const degreeFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
    const radianFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 });
    const fullTurn = 2 * Math.PI;
    const degreesPerRadian = 180 / Math.PI;
    const width = 360;
    const height = 320;
    const center = { x: 180, y: 160 };
    const radius = 130;
    const blue = '#145ab0';
    let angle = Number(slider.value);
    let dragPointer = null;

    function pointOnCircle(radianAngle, distance = radius) {
        return {
            x: center.x + distance * Math.cos(radianAngle),
            y: center.y - distance * Math.sin(radianAngle)
        };
    }

    function line(from, to) {
        ink.beginPath();
        ink.moveTo(from.x, from.y);
        ink.lineTo(to.x, to.y);
        ink.stroke();
    }

    function drawCircle() {
        const bounds = canvas.getBoundingClientRect();
        const pixelWidth = Math.round(bounds.width * window.devicePixelRatio);
        const pixelHeight = Math.round(bounds.height * window.devicePixelRatio);
        if (!pixelWidth || !pixelHeight) return;
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
        ink.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        ink.clearRect(0, 0, width, height);

        const radianAngle = angle / degreesPerRadian;
        const end = pointOnCircle(radianAngle);

        ink.strokeStyle = '#dce4ec';
        ink.lineWidth = 1;
        line({ x: 28, y: center.y }, { x: 332, y: center.y });
        line({ x: center.x, y: 10 }, { x: center.x, y: 310 });

        if (angle > 0) {
            ink.beginPath();
            ink.moveTo(center.x, center.y);
            ink.arc(center.x, center.y, radius, 0, -radianAngle, true);
            ink.closePath();
            ink.fillStyle = '#e3effe';
            ink.fill();
        }

        ink.beginPath();
        ink.arc(center.x, center.y, radius, 0, fullTurn);
        ink.lineWidth = 2;
        ink.strokeStyle = '#9bacc0';
        ink.stroke();

        ink.strokeStyle = '#263950';
        line(center, pointOnCircle(0));

        if (angle > 0) {
            ink.strokeStyle = blue;
            line(center, end);
            ink.beginPath();
            ink.arc(center.x, center.y, radius, 0, -radianAngle, true);
            ink.lineWidth = 5;
            ink.stroke();

            if (angle >= 20 && angle <= 340) {
                const label = pointOnCircle(radianAngle / 2, 60);
                ink.fillStyle = blue;
                ink.font = '700 22px ' + canvasFont;
                ink.textAlign = 'center';
                ink.textBaseline = 'middle';
                ink.fillText('α', label.x, label.y);
            }
        }

        ink.fillStyle = '#263950';
        ink.font = '700 15px ' + canvasFont;
        ink.textAlign = 'left';
        ink.textBaseline = 'middle';
        ink.fillText('r = 1', center.x + 37, center.y + 16);
        ink.beginPath();
        ink.arc(center.x, center.y, 3, 0, fullTurn);
        ink.fill();

        ink.beginPath();
        ink.arc(end.x, end.y, 8, 0, fullTurn);
        ink.fillStyle = blue;
        ink.fill();
        ink.lineWidth = 2;
        ink.strokeStyle = '#fff';
        ink.stroke();
    }

    function formatRadians() {
        if (angle === 0) return '0 rad';
        if (angle === degreesPerRadian) return '1 rad';

        const approximation = radianFormat.format(angle / degreesPerRadian) + ' rad';
        for (let denominator = 1; denominator <= 24; denominator++) {
            const numerator = Math.round(angle * denominator / 180);
            if (numerator === 0 || Math.abs(angle - 180 * numerator / denominator) > 1e-8) continue;
            const multiple = numerator === 1 ? 'π' : numerator + 'π';
            const fraction = denominator === 1 ? multiple : multiple + '/' + denominator;
            return fraction + ' rad ≈ ' + approximation;
        }
        return '≈ ' + approximation;
    }

    function render() {
        const approximateDegrees = angle === degreesPerRadian ? '≈ ' : '';
        degrees.value = approximateDegrees + degreeFormat.format(angle) + '°';
        radians.value = formatRadians();
        slider.value = angle;
        slider.setAttribute('aria-valuetext', degrees.value + ', ' + radians.value);
        arcLength.style.width = (angle / 360 * 100) + '%';
        for (const button of presets) {
            button.setAttribute('aria-pressed', Number(button.dataset.angle) === angle ||
                (button.dataset.angle === 'rad' && angle === degreesPerRadian));
        }
        drawCircle();
    }

    function canvasPoint(event) {
        const bounds = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - bounds.left) * width / bounds.width,
            y: (event.clientY - bounds.top) * height / bounds.height
        };
    }

    canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || dragPointer !== null) return;
        const point = canvasPoint(event);
        const end = pointOnCircle(angle / degreesPerRadian);
        if (Math.hypot(point.x - end.x, point.y - end.y) > 24) return;
        dragPointer = event.pointerId;
        canvas.setPointerCapture(dragPointer);
    });

    canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== dragPointer) return;
        const point = canvasPoint(event);
        const dx = point.x - center.x;
        const dy = center.y - point.y;
        if (Math.hypot(dx, dy) < 20) return;
        const bearing = Math.atan2(dy, dx) * degreesPerRadian;
        // Keep 0° and 360° distinct when dragging across the start ray.
        const nearestAngle = bearing + 360 * Math.round((angle - bearing) / 360);
        angle = Math.min(360, Math.max(0, Math.round(nearestAngle * 10) / 10));
        render();
    });

    canvas.addEventListener('lostpointercapture', event => {
        if (event.pointerId === dragPointer) dragPointer = null;
    });

    slider.addEventListener('input', () => {
        angle = slider.valueAsNumber;
        render();
    });

    for (const button of presets) {
        button.addEventListener('click', () => {
            angle = button.dataset.angle === 'rad' ? degreesPerRadian : Number(button.dataset.angle);
            render();
        });
    }

    new ResizeObserver(drawCircle).observe(canvas);
    document.fonts.load('700 15px ' + canvasFont).then(drawCircle, () => {});
    render();
})();
