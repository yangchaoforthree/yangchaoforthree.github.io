document.querySelectorAll('[data-basketball-scene]').forEach(function (scene) {
    var button = scene.querySelector('[data-basketball-toggle]');
    button.addEventListener('click', function () {
        var paused = scene.classList.toggle('is-paused');
        button.setAttribute('aria-pressed', String(paused));
        button.setAttribute('aria-label', paused ? 'Play basketball animation' : 'Pause basketball animation');
    });
});
