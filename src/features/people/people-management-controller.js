import { renderAssigneeFilterOptions } from './assignee-filter.js';
import { refreshFilterSelect } from '../../ui/filter-select.js';
import {
    renderAssigneeDropdownOptions,
    renderCreatorDropdownOptions
} from './people-list-renderers.js';

export function createPeopleManagementController({
    db,
    ref,
    update,
    remove,
    getCreators,
    setCreators,
    getCards,
    getSelectedCardId,
    getMembers,
    getUser,
    getIsOwner,
    getActiveWsId,
    selectedAssigneeFilters,
    documentRef,
    promptFn,
    showMsg,
    syncToFirebase,
    renderBoard,
    renderSelectedCard,
    renderCreatorList,
    renderTeamList,
    now = Date.now
}) {
    function updateCreatorDropdowns() {
        const { selectOptions, filterOptions } = renderCreatorDropdownOptions(getCreators());
        const modalCreator = documentRef.getElementById('m-creator');
        if (modalCreator) modalCreator.innerHTML = selectOptions;
        const detailCreator = documentRef.getElementById('dp-fcreator');
        if (detailCreator) detailCreator.innerHTML = selectOptions;
        const filterCreator = documentRef.getElementById('filter-creator');
        if (filterCreator) {
            const currentValue = filterCreator.value;
            filterCreator.innerHTML = filterOptions;
            if (filterOptions.includes(currentValue)) filterCreator.value = currentValue;
        }
        refreshFilterSelect(filterCreator);

        const selectedCardId = getSelectedCardId();
        if (selectedCardId) {
            const card = getCards().find(item => item.id === selectedCardId);
            if (card && detailCreator) detailCreator.value = card.creator || '';
        }
    }

    function updateAssigneeDropdowns() {
        const members = getMembers();
        const options = renderAssigneeDropdownOptions(members);
        const modalAssignee = documentRef.getElementById('m-assignee');
        if (modalAssignee) modalAssignee.innerHTML = options;
        const detailAssignee = documentRef.getElementById('dp-fassignee');
        if (detailAssignee) detailAssignee.innerHTML = options;
        renderAssigneeFilterOptions(members, selectedAssigneeFilters, renderBoard);

        const selectedCardId = getSelectedCardId();
        if (selectedCardId) {
            const card = getCards().find(item => item.id === selectedCardId);
            if (card && detailAssignee) detailAssignee.value = card.assignee || '';
        }
    }

    function openCreatorList() {
        renderCreatorList();
        documentRef.getElementById('creator-list-ov').classList.add('show');
    }

    function closeCreatorList() {
        documentRef.getElementById('creator-list-ov').classList.remove('show');
    }

    function addCreator() {
        const input = documentRef.getElementById('new-creator-name');
        const name = input.value.trim();
        if (!name) return;
        getCreators().push({ id: 'cr' + now(), name });
        input.value = '';
        syncToFirebase();
        renderCreatorList();
        updateCreatorDropdowns();
        renderBoard();
    }

    function editCreator(id) {
        const creator = getCreators().find(item => item.id === id);
        const newName = promptFn('Edit Nama PJ Ide:', creator.name);
        if (newName && newName.trim()) {
            creator.name = newName.trim();
            syncToFirebase();
            renderCreatorList();
            updateCreatorDropdowns();
            renderBoard();
            const selectedCardId = getSelectedCardId();
            if (selectedCardId) renderSelectedCard(selectedCardId);
        }
    }

    function delCreator(id) {
        showMsg('Hapus PJ Ide ini? (Namanya akan dikosongkan dari konten yang sedang ditanganinya)', () => {
            setCreators(getCreators().filter(creator => creator.id !== id));
            getCards().forEach(card => {
                if (card.creator === id) card.creator = '';
            });
            syncToFirebase();
            renderCreatorList();
            updateCreatorDropdowns();
            renderBoard();
            const selectedCardId = getSelectedCardId();
            if (selectedCardId) renderSelectedCard(selectedCardId);
        });
    }

    function openTeamModal() {
        renderTeamList();
        documentRef.getElementById('team-ov').classList.add('show');
    }

    function closeTeamModal() {
        documentRef.getElementById('team-ov').classList.remove('show');
    }

    function removeMember(id) {
        showMsg('Keluarkan anggota ini dari project? (Nama mereka akan dihapus dari semua tugas)', async () => {
            try {
                const user = getUser();
                const workspaceId = getActiveWsId();
                if (getIsOwner()) {
                    await update(ref(db, `board_members/${workspaceId}/${user.id}`), { role: 'owner' });
                }
                await remove(ref(db, `board_members/${workspaceId}/${id}`));
                getCards().forEach(card => {
                    if (card.assignee === id) card.assignee = '';
                });
                syncToFirebase();
                showMsg('Anggota berhasil dikeluarkan.');
            } catch (error) {
                showMsg('Gagal mengeluarkan: ' + error.message);
            }
        });
    }

    return {
        addCreator,
        closeCreatorList,
        closeTeamModal,
        delCreator,
        editCreator,
        openCreatorList,
        openTeamModal,
        removeMember,
        updateAssigneeDropdowns,
        updateCreatorDropdowns
    };
}
