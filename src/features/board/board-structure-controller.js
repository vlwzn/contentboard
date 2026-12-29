export function createBoardStructureController({
    getBrands,
    setBrands,
    getColumns,
    setColumns,
    getCards,
    documentRef,
    syncToFirebase,
    renderAll,
    showMsg,
    now = Date.now
}) {
    let editingBrandId = null;
    let editingColumnId = null;
    let columnColor = '#534AB7';

    function openBrand() {
        editingBrandId = null;
        documentRef.getElementById('bm-name').value = '';
        documentRef.getElementById('bm-title').textContent = 'Klien / Brand Baru';
        documentRef.getElementById('bm-save-btn').textContent = 'Simpan Brand';
        documentRef.getElementById('brand-ov').classList.add('show');
    }

    function openEditBrand(id) {
        const brand = getBrands().find(item => item.id === id);
        if (!brand) return;
        editingBrandId = id;
        documentRef.getElementById('bm-name').value = brand.n;
        documentRef.getElementById('bm-title').textContent = 'Ubah Nama Brand';
        documentRef.getElementById('bm-save-btn').textContent = 'Simpan Perubahan';
        documentRef.getElementById('brand-ov').classList.add('show');
    }

    function saveBrand() {
        const name = documentRef.getElementById('bm-name').value.trim();
        if (!name) return;
        const brands = getBrands();
        if (editingBrandId) {
            const brand = brands.find(item => item.id === editingBrandId);
            if (!brand) return;
            brand.n = name;
        } else {
            brands.push({ id: 'b' + now(), n: name });
        }
        documentRef.getElementById('brand-ov').classList.remove('show');
        syncToFirebase();
        renderAll();
    }

    function confirmDelBrand(id) {
        showMsg('Hapus brand ini?', () => {
            setBrands(getBrands().filter(brand => brand.id !== id));
            syncToFirebase();
            renderAll();
        });
    }

    function closeBrand() {
        documentRef.getElementById('brand-ov').classList.remove('show');
    }

    function openCol(id) {
        editingColumnId = id;
        if (id) {
            const column = getColumns().find(item => item.id === id);
            documentRef.getElementById('cm-name').value = column.lbl;
            columnColor = column.c || '#534AB7';
        } else {
            documentRef.getElementById('cm-name').value = '';
            columnColor = '#534AB7';
        }
        documentRef.getElementById('cm-color-wheel').value = columnColor;
        documentRef.getElementById('cm-color-hex').value = columnColor;
        documentRef.getElementById('col-ov').classList.add('show');
    }

    function closeCol() {
        documentRef.getElementById('col-ov').classList.remove('show');
    }

    function saveCol() {
        const name = documentRef.getElementById('cm-name').value.trim();
        if (!name) return;
        const columns = getColumns();
        if (editingColumnId) {
            const column = columns.find(item => item.id === editingColumnId);
            column.lbl = name;
            column.c = columnColor;
        } else {
            columns.push({ id: 'col' + now(), lbl: name, c: columnColor, collapsed: false });
        }
        documentRef.getElementById('col-ov').classList.remove('show');
        renderAll();
        syncToFirebase();
    }

    function confirmDelCol(id) {
        const columns = getColumns();
        if (columns.length <= 1) return showMsg('Harus ada minimal 1 status.');
        showMsg('Hapus kolom status ini?', () => {
            const fallbackId = getColumns().find(column => column.id !== id).id;
            getCards().forEach(card => {
                if (card.status === id) card.status = fallbackId;
            });
            setColumns(getColumns().filter(column => column.id !== id));
            renderAll();
            syncToFirebase();
        });
    }

    function syncColor(value, id) {
        columnColor = value;
        const element = documentRef.getElementById('cm-color-' + id);
        if (element) element.value = value;
    }

    return {
        closeBrand,
        closeCol,
        confirmDelBrand,
        confirmDelCol,
        openBrand,
        openCol,
        openEditBrand,
        saveBrand,
        saveCol,
        syncColor
    };
}
