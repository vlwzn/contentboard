export function renderBrandTabs(brands, activeBrandId) {
    return `<div class="btab${activeBrandId === 'all' ? ' active' : ''}" onclick="setB('all')">Semua Brand</div>`
        + brands.map((brand, index) => `<div class="btab${activeBrandId === brand.id ? ' active' : ''}" draggable="true" ondragstart="dragB(event, ${index})" ondragover="allowDrop(event)" ondrop="dropB(event, ${index})" onclick="setB('${brand.id}')" oncontextmenu="showCtxMenu(event, 'brand', '${brand.id}')">${brand.n}</div>`).join('')
        + '<div class="add-btab" onclick="openBrand()" title="Tambah Klien/Brand Baru">+</div>';
}

export function renderBrandOptions(brands) {
    return '<option value="">Umum (Tanpa Brand)</option>'
        + brands.map(brand => `<option value="${brand.id}">${brand.n}</option>`).join('');
}
