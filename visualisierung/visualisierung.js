(() => {
    const catalog = document.querySelector('#catalog');
    const workspace = document.querySelector('#workspace');
    const viewer = document.querySelector('#viewer');
    const picker = workspace.querySelector('select');
    const separate = workspace.querySelector('#open');
    const fullscreen = workspace.querySelector('button');
    const tools = new Map();
    const title = document.title;

    for (const section of catalog.querySelectorAll('.groups section')) {
        const group = document.createElement('optgroup');
        group.label = section.querySelector('h2, summary').textContent;
        for (const link of section.querySelectorAll('a')) {
            const name = link.querySelector('b').textContent;
            const src = 'tools/' + link.dataset.file;
            tools.set(link.hash, { name, src, link });
            group.append(new Option(name, link.hash));
        }
        picker.append(group);
    }

    function showTool() {
        const tool = tools.get(location.hash === '#baumdiagramm-zeichner' ? '#baumdiagramm' : location.hash);
        catalog.hidden = !!tool;
        workspace.hidden = !tool;
        document.title = tool ? tool.name + ' - Visualisierung' : title;
        window.scrollTo(0, 0);
        if (!tool) {
            if (document.fullscreenElement === workspace) document.exitFullscreen();
            const last = tools.get(viewer.dataset.active);
            if (last) {
                last.link.focus();
            }
            return;
        }
        const toolHash = tool.link.hash;
        picker.value = toolHash;
        separate.href = tool.src;
        // Keep the current exercise when briefly visiting the overview.
        if (viewer.dataset.active !== toolHash) {
            const frame = document.createElement('iframe');
            frame.title = tool.name;
            frame.allowFullscreen = true;
            frame.src = tool.src;
            viewer.replaceChildren(frame);
            viewer.dataset.active = toolHash;
        }
        picker.focus({ preventScroll: true });
    }

    picker.addEventListener('change', () => { location.hash = picker.value; });
    window.addEventListener('hashchange', showTool);
    fullscreen.hidden = !document.fullscreenEnabled;
    fullscreen.addEventListener('click', async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await workspace.requestFullscreen();
        } catch {
            fullscreen.title = 'Vollbild nicht verfügbar';
        }
    });
    document.addEventListener('fullscreenchange', () => {
        fullscreen.title = document.fullscreenElement ? 'Vollbild verlassen' : 'Vollbild';
        fullscreen.setAttribute('aria-label', fullscreen.title);
    });
    showTool();
})();
