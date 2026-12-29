export function renderAssigneeFilterOptions(wsMembers, selectedFilters, onSelectionChange) {
    const options = document.getElementById('filter-assignee-options');
    const label = document.getElementById('filter-assignee-label');
    if (!options || !label) return;

    const validValues = new Set([...Object.keys(wsMembers), '__unassigned__']);
    selectedFilters.forEach(value => {
        if (!validValues.has(value)) selectedFilters.delete(value);
    });

    const entries = [
        ...Object.entries(wsMembers).map(([id, member]) => [id, member.name]),
        ['__unassigned__', 'Belum Ada PIC']
    ];
    options.replaceChildren();
    entries.forEach(([id, name]) => {
        const option = document.createElement('label');
        option.className = 'filter-multi-option';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = id;
        checkbox.checked = selectedFilters.has(id);
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) selectedFilters.add(id);
            else selectedFilters.delete(id);
            updateAssigneeFilterLabel(wsMembers, selectedFilters);
            onSelectionChange();
        });

        const text = document.createElement('span');
        text.textContent = name;
        option.append(checkbox, text);
        options.append(option);
    });
    updateAssigneeFilterLabel(wsMembers, selectedFilters);
}

function updateAssigneeFilterLabel(wsMembers, selectedFilters) {
    const label = document.getElementById('filter-assignee-label');
    if (!label) return;

    const selectedNames = [...selectedFilters].map(id =>
        id === '__unassigned__' ? 'Belum Ada PIC' : wsMembers[id]?.name
    ).filter(Boolean);

    if (!selectedNames.length) label.textContent = 'Semua PIC Eksekusi';
    else if (selectedNames.length <= 2) label.textContent = selectedNames.join(', ');
    else label.textContent = `${selectedNames.length} PIC dipilih`;
}

export function toggleAssigneeFilter(event, documentRef = document) {
    event.stopPropagation();
    const options = documentRef.getElementById('filter-assignee-options');
    const trigger = documentRef.getElementById('filter-assignee-trigger');
    const isOpen = options.classList.toggle('show');
    trigger.setAttribute('aria-expanded', String(isOpen));
}

export function initializeAssigneeFilter(documentRef = document) {
    documentRef.getElementById('filter-assignee-trigger')?.addEventListener('click', event => toggleAssigneeFilter(event, documentRef));
    documentRef.addEventListener('click', event => {
        const options = documentRef.getElementById('filter-assignee-options');
        if (options && !options.parentElement.contains(event.target)) {
            options.classList.remove('show');
            documentRef.getElementById('filter-assignee-trigger')?.setAttribute('aria-expanded', 'false');
        }
    });
}
