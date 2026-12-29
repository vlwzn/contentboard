export function renderBrandTabs(brands, activeBrandId) {
    return `<div class="btab${activeBrandId === 'all' ? ' active' : ''}" data-brand-filter="all">Semua Brand</div>`
        + brands.map((brand, index) => `<div class="btab${activeBrandId === brand.id ? ' active' : ''}" data-brand-id="${brand.id}" data-brand-index="${index}" draggable="true">${brand.n}</div>`).join('')
        + '<div class="add-btab" data-add-brand title="Tambah Klien/Brand Baru">+</div>';
}

export function renderBrandOptions(brands) {
    return '<option value="">Umum (Tanpa Brand)</option>'
        + brands.map(brand => `<option value="${brand.id}">${brand.n}</option>`).join('');
}
