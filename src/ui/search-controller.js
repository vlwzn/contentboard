function isEditableTarget(target) {
    return target?.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)
        || !!target?.closest?.('[contenteditable="true"]');
}

export function createSearchController({ documentRef, onSearch }) {
    const control = documentRef.getElementById('search-control');
    const button = documentRef.getElementById('search-toggle');
    const input = documentRef.getElementById('search-input');
    let isExpanded = false;

    function setExpanded(expanded, focusInput = false) {
        isExpanded = expanded;
        control.classList.toggle('is-expanded', expanded);
        button.setAttribute('aria-expanded', String(expanded));
        input.setAttribute('aria-hidden', String(!expanded));
        input.tabIndex = expanded ? 0 : -1;
        if (focusInput) input.focus();
    }

    function openSearch() {
        setExpanded(true, true);
    }

    function closeSearch({ clear = false, focusButton = false } = {}) {
        if (clear && input.value) {
            input.value = '';
            onSearch();
        }
        setExpanded(false);
        if (focusButton) button.focus();
    }

    setExpanded(false);
    button.addEventListener('click', () => {
        if (!isExpanded) {
            openSearch();
        } else if (input.value) {
            input.focus();
        } else {
            closeSearch();
        }
    });
    input.addEventListener('input', onSearch);
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeSearch({ clear: true, focusButton: true });
        }
    });
    documentRef.addEventListener('keydown', event => {
        const isSearchShortcut = (event.ctrlKey || event.metaKey)
            && !event.altKey
            && event.key.toLowerCase() === 'k';
        const isSlashShortcut = event.key === '/'
            && !event.ctrlKey
            && !event.metaKey
            && !event.altKey;
        if ((!isSearchShortcut && !isSlashShortcut) || isEditableTarget(event.target)) return;
        event.preventDefault();
        openSearch();
    });
    documentRef.addEventListener('click', event => {
        if (isExpanded && !control.contains(event.target) && !input.value.trim()) closeSearch();
    });

    return { closeSearch, openSearch };
}
