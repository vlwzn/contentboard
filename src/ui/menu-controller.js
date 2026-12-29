export function createMenuController({ documentRef, hideCtxMenu, menuActions }) {
    function closeMenus() {
        hideCtxMenu();
        documentRef.querySelectorAll('.custom-dropdown').forEach(menu => menu.classList.remove('show'));
        const filterPanel = documentRef.getElementById('filter-panel');
        if (filterPanel) filterPanel.classList.remove('show');
    }

    function toggleMenu(id, event) {
        event.stopPropagation();
        documentRef.querySelectorAll('.custom-dropdown').forEach(menu => {
            if (menu.id !== id) menu.classList.remove('show');
        });
        const filterPanel = documentRef.getElementById('filter-panel');
        if (filterPanel && id !== 'filter-panel') filterPanel.classList.remove('show');
        documentRef.getElementById(id).classList.toggle('show');
    }

    documentRef.getElementById('filter-panel')?.addEventListener('click', event => event.stopPropagation());
    documentRef.addEventListener('click', closeMenus);
    documentRef.querySelectorAll('[data-menu-toggle]').forEach(toggle => {
        toggle.addEventListener('click', event => toggleMenu(toggle.dataset.menuToggle, event));
    });
    documentRef.querySelectorAll('[data-menu-action]').forEach(button => {
        const action = menuActions[button.dataset.menuAction];
        if (typeof action !== 'function') throw new Error(`Unknown menu action: ${button.dataset.menuAction}`);
        button.addEventListener('click', action);
    });

    return { toggleMenu };
}
