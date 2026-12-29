export function refreshFilterSelect(selectOrId, documentRef = document) {
    const select = typeof selectOrId === 'string'
        ? documentRef.getElementById(selectOrId)
        : selectOrId;
    if (!select) return;

    const label = documentRef.getElementById(`${select.id}-label`);
    const options = documentRef.getElementById(`${select.id}-options`);
    if (!label || !options) return;

    const selectedOption = select.options[select.selectedIndex];
    label.textContent = selectedOption?.textContent || '';
    options.replaceChildren();

    [...select.options].filter(option => !option.disabled).forEach(option => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'filter-select-option';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(option.value === select.value));
        item.textContent = option.textContent;
        item.addEventListener('click', event => {
            event.stopPropagation();
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            closeFilterSelect(select.id, documentRef);
            documentRef.getElementById(`${select.id}-trigger`)?.focus();
        });
        options.append(item);
    });
}

export function refreshAllFilterSelects(documentRef = document) {
    documentRef.querySelectorAll('.filter-native-select').forEach(select => refreshFilterSelect(select, documentRef));
}

export function closeFilterSelect(selectId, documentRef = document) {
    documentRef.getElementById(`${selectId}-options`)?.classList.remove('show');
    documentRef.getElementById(`${selectId}-trigger`)?.setAttribute('aria-expanded', 'false');
}

export function toggleFilterSelect(selectId, event, documentRef = document) {
    event.stopPropagation();
    const options = documentRef.getElementById(`${selectId}-options`);
    const trigger = documentRef.getElementById(`${selectId}-trigger`);
    const shouldOpen = !options.classList.contains('show');

    documentRef.querySelectorAll('.filter-select-options.show').forEach(menu => {
        closeFilterSelect(menu.id.replace(/-options$/, ''), documentRef);
    });
    if (!shouldOpen) return;

    options.classList.add('show');
    trigger.setAttribute('aria-expanded', 'true');
    options.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

export function initializeFilterSelects({ documentRef = document, onChange = () => {} } = {}) {
    documentRef.querySelectorAll('.filter-native-select').forEach(select => {
        select.addEventListener('change', () => {
            refreshFilterSelect(select, documentRef);
            onChange(select);
        });
        refreshFilterSelect(select, documentRef);
    });
    documentRef.querySelectorAll('[data-filter-select]').forEach(trigger => {
        trigger.addEventListener('click', event => toggleFilterSelect(trigger.dataset.filterSelect, event, documentRef));
    });
    documentRef.getElementById('filter-month')?.addEventListener('change', () => {
        onChange(documentRef.getElementById('filter-month'));
    });
    documentRef.addEventListener('click', event => {
        documentRef.querySelectorAll('.filter-select-options.show').forEach(options => {
            if (!options.parentElement.contains(event.target)) {
                closeFilterSelect(options.id.replace(/-options$/, ''), documentRef);
            }
        });
    });
}
