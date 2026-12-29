export function refreshFilterSelect(selectOrId) {
    const select = typeof selectOrId === 'string'
        ? document.getElementById(selectOrId)
        : selectOrId;
    if (!select) return;

    const label = document.getElementById(`${select.id}-label`);
    const options = document.getElementById(`${select.id}-options`);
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
            closeFilterSelect(select.id);
            document.getElementById(`${select.id}-trigger`)?.focus();
        });
        options.append(item);
    });
}

export function refreshAllFilterSelects() {
    document.querySelectorAll('.filter-native-select').forEach(refreshFilterSelect);
}

export function closeFilterSelect(selectId) {
    document.getElementById(`${selectId}-options`)?.classList.remove('show');
    document.getElementById(`${selectId}-trigger`)?.setAttribute('aria-expanded', 'false');
}

export function toggleFilterSelect(selectId, event) {
    event.stopPropagation();
    const options = document.getElementById(`${selectId}-options`);
    const trigger = document.getElementById(`${selectId}-trigger`);
    const shouldOpen = !options.classList.contains('show');

    document.querySelectorAll('.filter-select-options.show').forEach(menu => {
        closeFilterSelect(menu.id.replace(/-options$/, ''));
    });
    if (!shouldOpen) return;

    options.classList.add('show');
    trigger.setAttribute('aria-expanded', 'true');
    options.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

export function initializeFilterSelects() {
    document.querySelectorAll('.filter-native-select').forEach(select => {
        select.addEventListener('change', () => refreshFilterSelect(select));
        refreshFilterSelect(select);
    });

    document.addEventListener('click', event => {
        document.querySelectorAll('.filter-select-options.show').forEach(options => {
            if (!options.parentElement.contains(event.target)) {
                closeFilterSelect(options.id.replace(/-options$/, ''));
            }
        });
    });
}
