(function () {
    'use strict';

    var LOOP = 5.2;
    var RELEASE = 1.14;
    var FLIGHT = 1.2;
    var GRAVITY = 290;
    var START = { x: 130, y: 136 };
    var RIM = { x: 260, y: 100 };
    var FLOOR = 286;
    var vx = (RIM.x - START.x) / FLIGHT;
    var vy = (RIM.y - START.y - GRAVITY * FLIGHT * FLIGHT / 2) / FLIGHT;
    var rimSpeed = vy + GRAVITY * FLIGHT;
    var dropTime = (-rimSpeed + Math.sqrt(rimSpeed * rimSpeed + 2 * GRAVITY * (FLOOR - RIM.y))) / GRAVITY;
    var impactSpeed = rimSpeed + GRAVITY * dropTime;
    var bounceSpeed = impactSpeed * .38;
    var bounceTime = 2 * bounceSpeed / GRAVITY;

    // Dense poses cover loading, right-hand release, landing and recovery.
    var poses = [
        [0, 0], [.55, 1], [.70, 2], [.80, 3], [.90, 4], [1.02, 5],
        [RELEASE, 6], [1.22, 7], [1.31, 8], [1.43, 9], [1.55, 10],
        [1.65, 11], [1.84, 12], [2.1, 13], [2.4, 14], [2.8, 15],
        [4.6, 14], [4.9, 0]
    ];
    // Measured alpha bounds keep the feet steady despite sprite-cell padding.
    var foot = [.9729, .9729, .9729, .9697, .9665, .9537, .9410, .9059,
                .9187, .9410, .9569, .9633, .9601, .9633, .9633, .9633];

    function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
    function smooth(low, high, value) {
        var t = clamp((value - low) / (high - low), 0, 1);
        return t * t * (3 - 2 * t);
    }

    function ballAt(time) {
        var t = time - RELEASE;
        if (t < 0) return null; // Loading poses already contain the held ball.
        if (t <= FLIGHT) {
            return { x: START.x + vx * t, y: START.y + vy * t + GRAVITY * t * t / 2, opacity: 1, phase: 'flight' };
        }
        t -= FLIGHT;
        // The net absorbs lateral speed; vertical motion continues without a jump.
        var drift = 22;
        if (t <= dropTime) {
            return { x: RIM.x + drift * t, y: RIM.y + rimSpeed * t + GRAVITY * t * t / 2, opacity: 1, phase: 'drop' };
        }
        t -= dropTime;
        if (t <= bounceTime) {
            return { x: RIM.x + drift * (dropTime + t), y: FLOOR - bounceSpeed * t + GRAVITY * t * t / 2,
                     opacity: 1 - smooth(bounceTime * .65, bounceTime, t), phase: 'bounce' };
        }
        return null;
    }

    document.querySelectorAll('[data-basketball-scene]').forEach(function (scene) {
        var button = scene.querySelector('[data-basketball-toggle]');
        var sprite = scene.querySelector('.basketball-player-sprite');
        var ball = scene.querySelector('.basketball-ball');
        var spin = scene.querySelector('.basketball-spin');
        var net = scene.querySelector('.basketball-net');
        var score = scene.querySelector('.basketball-score');
        var shadow = scene.querySelector('.basketball-shadow');
        var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        var paused = false;
        var ready = false;
        var visible = true;
        var elapsed = 0;
        var previous = null;
        var frame = null;
        var lastPose = -1;

        function draw(time) {
            var pose = 0;
            poses.forEach(function (entry) { if (time >= entry[0]) pose = entry[1]; });
            if (pose !== lastPose) {
                sprite.style.backgroundPosition = ((pose % 4) * 100 / 3) + '% ' + (Math.floor(pose / 4) * 100 / 3) + '%';
                scene.dataset.pose = String(pose);
                lastPose = pose;
            }
            var jumpPhase = clamp((time - .98) / .72, 0, 1);
            var jump = -12 * Math.sin(Math.PI * jumpPhase);
            var settle = 1.8 * Math.exp(-Math.pow((time - 1.76) / .08, 2));
            sprite.style.transform = 'translateY(' + (164 - foot[pose] * 170 + jump + settle).toFixed(3) + 'px)';
            shadow.style.transform = 'scaleX(' + (1 + jump / 60).toFixed(3) + ')';
            shadow.style.opacity = String(.2 + jump / 180);

            var position = ballAt(time);
            ball.style.opacity = position ? String(position.opacity) : '0';
            if (position) ball.setAttribute('transform', 'translate(' + position.x.toFixed(3) + ' ' + position.y.toFixed(3) + ')');
            spin.setAttribute('transform', 'rotate(' + ((time - RELEASE) * 540).toFixed(2) + ')');
            scene.dataset.shotPhase = position ? position.phase : (time < RELEASE ? 'prepare' : 'recover');
            scene.dataset.shotTime = time.toFixed(3);

            var afterRim = time - RELEASE - FLIGHT;
            var stretch = afterRim > 0 && afterRim < .6 ? .15 * Math.sin(afterRim * 18) * Math.exp(-afterRim * 6) : 0;
            net.style.transform = 'scaleY(' + (1 + stretch).toFixed(4) + ')';
            score.style.opacity = String(smooth(.03, .16, afterRim) * (1 - smooth(.65, .95, afterRim)));
            score.style.transform = 'translateY(' + (-4 * smooth(0, .6, afterRim)).toFixed(2) + 'px)';
        }

        function tick(now) {
            if (previous !== null) elapsed += Math.min((now - previous) / 1000, .1);
            previous = now;
            draw(elapsed % LOOP);
            frame = window.requestAnimationFrame(tick);
        }

        function sync() {
            if (frame !== null) window.cancelAnimationFrame(frame);
            frame = null;
            previous = null;
            if (reduced.matches) draw(0);
            if (ready && !paused && !reduced.matches && !document.hidden && visible) frame = window.requestAnimationFrame(tick);
        }

        button.addEventListener('click', function () {
            paused = !paused;
            scene.classList.toggle('is-paused', paused);
            button.setAttribute('aria-pressed', String(paused));
            button.setAttribute('aria-label', paused ? 'Play basketball animation' : 'Pause basketball animation');
            sync();
        });
        document.addEventListener('visibilitychange', sync);
        reduced.addEventListener('change', sync);
        if ('IntersectionObserver' in window) {
            new window.IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(scene);
        }

        // Decode first so a new visit never animates an invisible player.
        var source = window.getComputedStyle(sprite).backgroundImage.match(/url\(["']?(.*?)["']?\)/);
        var image = new Image();
        image.onload = function () { ready = true; scene.dataset.animationReady = 'true'; draw(0); sync(); };
        if (source) image.src = source[1];
        draw(0);
    });
})();
