export function createMenuController({ documentRef, hideCtxMenu }) {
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

    documentRef.addEventListener('click', closeMenus);
    documentRef.querySelectorAll('[data-menu-toggle]').forEach(toggle => {
        toggle.addEventListener('click', event => toggleMenu(toggle.dataset.menuToggle, event));
    });

    return { toggleMenu };
}
