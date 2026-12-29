import { initializeFilterSelects, refreshAllFilterSelects, refreshFilterSelect, toggleFilterSelect } from './ui/filter-select.js';
import { renderDashboard as renderDashboardView } from './features/board/dashboard.js';
import { filterCards } from './features/board/board-filters.js';
import { renderBoardColumns } from './features/board/board-renderer.js';
import { renderCard } from './features/board/card-renderer.js';
import { renderBrandOptions, renderBrandTabs } from './features/board/brand-renderer.js';
import { initializeAssigneeFilter, toggleAssigneeFilter } from './features/people/assignee-filter.js';
import { setupPWA } from './ui/pwa-setup.js';
import { initializeThemeEditor } from './ui/theme-editor.js';
import { renderSyncAuditView } from './features/sync-audit/sync-audit-view.js';
import { renderWorkspaceSelectorView } from './features/workspaces/workspace-selector.js';
import { renderCreatorListView, renderTeamListView } from './features/people/people-list-renderers.js';
import { boardDataPath, createBoardSync } from './features/board/board-sync.js';
import { renderCardDetail } from './features/board/card-detail-view.js';
import { createChecklistController } from './features/board/checklist-controller.js';
import { createBoardStructureController } from './features/board/board-structure-controller.js';
import { createBoardDragController } from './features/board/board-drag-controller.js';
import { initializeMobileCardDrag } from './features/board/mobile-card-drag.js';
import { createCardComposerController } from './features/board/card-composer-controller.js';
import { createCardDetailController, linkifyText } from './features/board/card-detail-controller.js';
import { createAuthFormController } from './features/auth/auth-form-controller.js';
import { createAuthProfileController } from './features/auth/auth-profile-controller.js';
import { createWorkspaceManagementController } from './features/workspaces/workspace-management-controller.js';
import { createPeopleManagementController } from './features/people/people-management-controller.js';
import { createSyncAuditController } from './features/sync-audit/sync-audit-controller.js';
import { createCardTransferController } from './features/board/card-transfer-controller.js';
import { createProjectCollaborationController } from './features/workspaces/project-collaboration-controller.js';
import { createWorkspaceOrderController } from './features/workspaces/workspace-order-controller.js';
import { initializeSnowfall } from './ui/snowfall.js';
import { createMenuController } from './ui/menu-controller.js';

// FIREBASE CONFIGURATION
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, set, onValue, get, update, remove } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyB2-cj9k_J9FDovpLz3l-kCAIvGjckmQtM",
  authDomain: "contentboardpro.firebaseapp.com",
  databaseURL: "https://contentboardpro-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "contentboardpro",
  storageBucket: "contentboardpro.firebasestorage.app",
  messagingSenderId: "133243951273",
  appId: "1:133243951273:web:fb31eddd1bfcc40e95f1b8"
};
 
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app); 
const googleProvider = new GoogleAuthProvider();

// GLOBAL STATE
let myUser = null; 
let workspaces = []; 
let sharedWorkspaces = []; 
let activeWsId = null;
let isOwner = true; 
let wsMembers = {}; 
let currentPage = new URLSearchParams(window.location.search).get('view') === 'dashboard' ? 'dashboard' : 'board';

let unsubscribeWs = null;
let unsubscribeSharedWs = null;
let unsubscribeBoard = null;
let unsubscribeMembers = null;
let membersLoadVersion = 0;
let cleanupSnowfall = null;
const selectedAssigneeFilters = new Set();

// STATE CREATORS (PJ IDE EKSKLUSIF)
let brands=[], cards=[], columns=[], creators=[];
let aB='all', selId=null;
// HELPER: UTILS & UI
window.allowDrop = (e) => { e.preventDefault(); e.stopPropagation(); };
window.hideCtxMenu = () => { const ctx = document.getElementById('ctx-menu'); if (ctx) ctx.style.display = 'none'; };
const menuController = createMenuController({
    documentRef: document,
    hideCtxMenu: () => window.hideCtxMenu()
});
Object.assign(window, menuController);

window.toggleFilterSelect = toggleFilterSelect;
initializeFilterSelects();
window.toggleAssigneeFilter = toggleAssigneeFilter;
initializeAssigneeFilter();

window.showMsg = (txt, cb) => {
    document.getElementById('msg-text').innerHTML = txt;
    const ok = document.getElementById('msg-ok'), cancel = document.getElementById('msg-cancel');
    if(cancel) cancel.style.display = cb && cb.name !== 'closeOnly' ? 'block' : 'none';
    const clean = () => { document.getElementById('msg-ov').classList.remove('show'); if(ok) ok.onclick = null; if(cancel) cancel.onclick = null; };
    ok.onclick = () => { clean(); if(cb) cb(); };
    if(cancel) cancel.onclick = clean;
    document.getElementById('msg-ov').classList.add('show');
};

window.toggleDarkMode = () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
    localStorage.setItem('cb_theme', isDark ? 'light' : 'dark');
};
if(localStorage.getItem('cb_theme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark');

window.resetFilters = () => {
    document.getElementById('filter-month').value = '';
    document.getElementById('filter-week').value = 'all';
    document.getElementById('filter-type').value = 'semua';
    document.getElementById('filter-objective').value = 'all';
    document.getElementById('filter-urgency').value = 'all';
    if(document.getElementById('filter-creator')) document.getElementById('filter-creator').value = 'all';
    selectedAssigneeFilters.clear();
    updateAssigneeDropdowns();
    document.getElementById('sort-by').value = 'manual';
    document.getElementById('search-input').value = '';
    refreshAllFilterSelects();
    renderBoard();
    document.getElementById('filter-panel').classList.remove('show');
};

// ================= FILTER LOGIC UNTUK PDF & BOARD =================
let searchDebounce;
window.handleSearch = () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(renderBoard, 300);
};

window.getFilteredCards = () => {
    const creatorFilter = document.getElementById('filter-creator');
    return filterCards(cards, {
        brand: aB,
        month: document.getElementById('filter-month').value,
        week: document.getElementById('filter-week').value,
        urgency: document.getElementById('filter-urgency').value,
        type: document.getElementById('filter-type').value,
        objective: document.getElementById('filter-objective').value,
        creator: creatorFilter ? creatorFilter.value : 'all',
        assignees: selectedAssigneeFilters,
        search: document.getElementById('search-input')?.value || ''
    });
};

// ================= AUTHENTICATION =================
window.isRegistering = false;

const authProfileController = createAuthProfileController({
    auth,
    signOut,
    updateProfile,
    getUser: () => myUser,
    setPublicUser: profile => set(ref(db, `public_users/${myUser.id}`), profile),
    documentRef: document,
    promptFn: (...args) => prompt(...args),
    showMsg: (...args) => window.showMsg(...args),
    renderBoard: () => window.renderBoard(),
    isTeamModalOpen: () => document.getElementById('team-ov').classList.contains('show'),
    renderTeamList: () => window.renderTeamList(),
    reloadPage: () => window.location.reload()
});
Object.assign(window, authProfileController);

onAuthStateChanged(auth, (user) => {
    if (window.isRegistering) return;
    const loginOv = document.getElementById('login-ov');
    const authContent = document.getElementById('auth-content');
    const authLoading = document.getElementById('auth-loading');
    
    if (user) {
        if (user.providerData[0] && user.providerData[0].providerId === 'password' && !user.emailVerified) {
            authLoading.style.display = 'none';
            authContent.style.display = 'block';
            showMsg("Email Anda belum diverifikasi. Silakan cek inbox/spam, lalu coba masuk lagi.");
            signOut(auth); return;
        }
        myUser = { id: user.uid, name: user.displayName || user.email.split('@')[0], email: user.email, photoURL: user.photoURL || null };
        set(ref(db, `public_users/${myUser.id}`), { name: myUser.name, email: myUser.email, photoURL: myUser.photoURL });
        loginOv.classList.remove('show');
        loginOv.style.opacity = '0';
        setTimeout(() => { loginOv.style.visibility = 'hidden'; }, 300); 
        initApp(); 
    } else {
        if (cleanupSnowfall) {
            cleanupSnowfall();
            cleanupSnowfall = null;
        }
        myUser = null;
        authLoading.style.display = 'none';
        authContent.style.display = 'block';
        loginOv.classList.add('show');
        loginOv.style.opacity = '1';
        loginOv.style.visibility = 'visible';
        document.getElementById('board-wrap').style.display = 'none';
    }
});

const authFormController = createAuthFormController({
    auth,
    googleProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updateProfile,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut,
    documentRef: document,
    showMsg: (...args) => window.showMsg(...args),
    setIsRegistering: value => { window.isRegistering = value; }
});
Object.assign(window, authFormController);

// ================= SISTEM PROJECT & COLLABORATION =================

const projectCollaboration = createProjectCollaborationController({
    db,
    ref,
    get,
    set,
    remove,
    update,
    getUser: () => myUser,
    getWorkspaces: () => workspaces,
    getSharedWorkspaces: () => sharedWorkspaces,
    setSharedWorkspaces: value => { sharedWorkspaces = value; },
    getActiveWsId: () => activeWsId,
    setActiveWsId: value => { activeWsId = value; },
    getIsOwner: () => isOwner,
    windowRef: window,
    navigatorRef: navigator,
    documentRef: document,
    showMsg: (...args) => window.showMsg(...args),
    switchWorkspace: (...args) => window.switchWorkspace(...args),
    checkAndRenderWs: () => checkAndRenderWs()
});
Object.assign(window, projectCollaboration);

function initApp() {
    cleanupSnowfall ||= initializeSnowfall({ documentRef: document, windowRef: window });
    window.updateMyAvatarUI();
    document.getElementById('user-menu-name').textContent = myUser.name;
    document.getElementById('user-menu-email').textContent = myUser.email;
    
    const urlParams = new URLSearchParams(window.location.search);
    const joinId = urlParams.get('join');
    if (joinId) { window.joinProject(joinId); }

    unsubscribeWs = onValue(ref(db, `users/${myUser.id}/workspaces`), (snap) => { workspaces = snap.val() ? Object.values(snap.val()) : []; checkAndRenderWs(); });
    unsubscribeSharedWs = onValue(ref(db, `users/${myUser.id}/shared`), (snap) => { sharedWorkspaces = snap.val() ? Object.values(snap.val()) : []; checkAndRenderWs(); });
}

function checkAndRenderWs() {
    renderWsSelector();
    const e = document.getElementById('empty-state'), b = document.getElementById('board-wrap'), t = document.getElementById('brand-tabs'), f = document.getElementById('fab-add');
    if (workspaces.length === 0 && sharedWorkspaces.length === 0) {
        if (currentPage === 'dashboard') {
            currentPage = 'board';
            const url = new URL(window.location.href);
            url.searchParams.delete('view');
            window.history.replaceState({ view: 'board' }, '', url);
            renderPageView();
        }
        membersLoadVersion++;
        if (unsubscribeBoard) {
            unsubscribeBoard();
            unsubscribeBoard = null;
        }
        if (unsubscribeMembers) {
            unsubscribeMembers();
            unsubscribeMembers = null;
        }
        activeWsId = null;
        wsMembers = {};
        e.style.display = 'flex'; b.style.display = 'none'; t.style.display = 'none'; if(f) f.style.display = 'none';
    } else {
        e.style.display = 'none'; b.style.display = 'flex'; t.style.display = 'flex'; if(f) f.style.display = currentPage === 'dashboard' ? 'none' : 'flex';
        const savedWs = localStorage.getItem('cb_active_ws');
        let targetWsId, targetIsOwner;
        if (workspaces.some(w => w.id === savedWs)) {
            targetWsId = savedWs;
            targetIsOwner = true;
        } else if (sharedWorkspaces.some(w => w.id === savedWs)) {
            targetWsId = savedWs;
            targetIsOwner = false;
        } else if (workspaces.length > 0) {
            targetWsId = workspaces[0].id;
            targetIsOwner = true;
        } else {
            targetWsId = sharedWorkspaces[0].id;
            targetIsOwner = false;
        }
        if (targetWsId !== activeWsId || targetIsOwner !== isOwner || !unsubscribeBoard) {
            switchWorkspace(targetWsId, targetIsOwner);
        }
    }
}

function renderWsSelector() {
    const btn = document.getElementById('project-btn'), cont = document.getElementById('proj-list-container'), sharedCont = document.getElementById('shared-proj-list'), sharedHead = document.getElementById('shared-proj-header');
    const auditBtn = document.getElementById('sync-audit-btn');
    if (auditBtn) auditBtn.style.display = activeWsId && isOwner ? 'inline-flex' : 'none';
    const view = renderWorkspaceSelectorView({ workspaces, sharedWorkspaces, activeWsId });
    if (!view.hasWorkspaces) {
        btn.innerHTML = view.projectButtonHtml;
        cont.innerHTML = '';
        sharedHead.style.display = view.sharedHeaderDisplay;
        sharedCont.innerHTML = '';
        return;
    }
    if (view.projectButtonHtml !== null) btn.innerHTML = view.projectButtonHtml;
    cont.innerHTML = view.ownedProjectsHtml;
    sharedHead.style.display = view.sharedHeaderDisplay;
    sharedCont.innerHTML = view.sharedProjectsHtml;
}

const workspaceOrderController = createWorkspaceOrderController({
    db,
    ref,
    set,
    getUser: () => myUser,
    getWorkspaces: () => workspaces
});
Object.assign(window, workspaceOrderController);

const workspaceManagement = createWorkspaceManagementController({
    db,
    ref,
    set,
    remove,
    getUser: () => myUser,
    getWorkspaces: () => workspaces,
    setWorkspaces: value => { workspaces = value; },
    getActiveWsId: () => activeWsId,
    getIsOwner: () => isOwner,
    documentRef: document,
    localStorageRef: localStorage,
    showMsg: (...args) => window.showMsg(...args),
    switchWorkspace: (...args) => window.switchWorkspace(...args)
});
Object.assign(window, workspaceManagement);

window.switchWorkspace = (wsId, ownerFlag) => {
    if (document.getElementById('sync-audit-ov')?.classList.contains('show')) window.closeSyncAudit();
    if(unsubscribeBoard) {
        unsubscribeBoard();
        unsubscribeBoard = null;
    }
    if(unsubscribeMembers) {
        unsubscribeMembers();
        unsubscribeMembers = null;
    }
    membersLoadVersion++;
    activeWsId = wsId; isOwner = ownerFlag;
    wsMembers = {};
    localStorage.setItem('cb_active_ws', wsId); 
    aB = 'all';
    selectedAssigneeFilters.clear();
    document.getElementById('btn-edit-ws').style.display = isOwner ? 'flex' : 'none';
    
    if (isOwner && myUser) {
        update(ref(db, `board_members/${wsId}/${myUser.id}`), { role: 'owner' }).catch(()=>{});
    }

    const handleKick = (err) => {
        if(err.message && err.message.toLowerCase().includes('permission_denied')) {
            showMsg("Akses ditutup. Anda telah dikeluarkan dari project ini.", () => {
                sharedWorkspaces = sharedWorkspaces.filter(w => w.id !== wsId);
                set(ref(db, `users/${myUser.id}/shared`), sharedWorkspaces);
                if(workspaces.length > 0) switchWorkspace(workspaces[0].id, true);
                else { activeWsId = null; checkAndRenderWs(); }
            });
        }
    };

    unsubscribeMembers = onValue(ref(db, `board_members/${wsId}`), async (snap) => {
        const loadVersion = ++membersLoadVersion;
        const nextMembers = {};
        const memberData = snap.val();
        if(memberData) {
            const memIds = Object.keys(memberData);
            for(let id of memIds) {
                const uSnap = await get(ref(db, `public_users/${id}`));
                if(uSnap.exists()) nextMembers[id] = { id: id, name: uSnap.val().name, photoURL: uSnap.val().photoURL };
            }
        }
        if(activeWsId !== wsId || loadVersion !== membersLoadVersion) return;
        wsMembers = nextMembers;
        updateAssigneeDropdowns(); renderBoard();
        if(document.getElementById('team-ov').classList.contains('show')) window.renderTeamList();
    }, handleKick);
    
    const dbPath = boardDataPath(wsId);
    unsubscribeBoard = onValue(ref(db, dbPath), (snapshot) => {
        const data = snapshot.val() || {};
        brands = data.brands || []; cards = data.cards || [];
        columns = (data.columns && data.columns.length > 0) ? data.columns : [{id:'review',lbl:'Review',c:'#534AB7', collapsed: false}];
        creators = data.creators || []; 
        
        if(window.loadLocalTheme) window.loadLocalTheme();
        
        renderAll(); renderWsSelector(); updateCreatorDropdowns();
    }, handleKick);
};

// ================= MANAJEMEN PJ IDE (CREATOR EKSTERNAL) =================
window.renderCreatorList = () => {
    const cont = document.getElementById('creator-list-container');
    cont.innerHTML = renderCreatorListView(creators);
};

// ====================================================================

window.renderTeamList = () => {
    const container = document.getElementById('team-list'); if(!container) return;
    container.innerHTML = renderTeamListView({ members: wsMembers, userId: myUser.id, isOwner });
};

const {
    updateCreatorDropdowns,
    updateAssigneeDropdowns,
    ...peopleHandlers
} = createPeopleManagementController({
    db,
    ref,
    update,
    remove,
    getCreators: () => creators,
    setCreators: value => { creators = value; },
    getCards: () => cards,
    getSelectedCardId: () => selId,
    getMembers: () => wsMembers,
    getUser: () => myUser,
    getIsOwner: () => isOwner,
    getActiveWsId: () => activeWsId,
    selectedAssigneeFilters,
    documentRef: document,
    promptFn: (...args) => prompt(...args),
    showMsg: (...args) => window.showMsg(...args),
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard(),
    renderSelectedCard: id => window.selCard(id),
    renderCreatorList: () => window.renderCreatorList(),
    renderTeamList: () => window.renderTeamList()
});
Object.assign(window, peopleHandlers);

const boardSync = createBoardSync({
    db,
    ref,
    update,
    getActiveWsId: () => activeWsId,
    getBoardData: () => ({ brands, cards, columns, creators }),
    onSyncError: error => {
        console.error('Board sync failed:', error);
        showMsg('Gagal menyinkronkan board: ' + error.message);
    }
});

window.syncToFirebase = boardSync.syncToFirebase;

let isRefreshingBoard = false;
window.refreshBoard = async () => {
    if(isRefreshingBoard) return;
    const wsId = activeWsId;
    if(!wsId) return showMsg('Pilih project sebelum menyinkronkan board.');

    const button = document.getElementById('refresh-board-btn');
    isRefreshingBoard = true;
    button.disabled = true;
    button.classList.add('is-syncing');

    try {
        await boardSync.flushPendingWrites();

        if(activeWsId !== wsId) return;
        const dbPath = wsId === 'default' ? 'content_board_data' : `content_board_data_${wsId}`;
        const snapshot = await get(ref(db, dbPath));
        if(activeWsId !== wsId) return;

        const data = snapshot.val() || {};
        brands = data.brands || [];
        cards = data.cards || [];
        columns = data.columns && data.columns.length > 0 ? data.columns : [{id:'review',lbl:'Review',c:'#534AB7',collapsed:false}];
        creators = data.creators || [];

        if(window.loadLocalTheme) window.loadLocalTheme();
        renderAll();
        renderWsSelector();
        updateCreatorDropdowns();
    } catch(error) {
        console.error('Manual board sync failed:', error);
        showMsg('Gagal menyinkronkan board: ' + error.message);
    } finally {
        isRefreshingBoard = false;
        button.disabled = false;
        button.classList.remove('is-syncing');
    }
};

const syncAuditController = createSyncAuditController({
    db,
    ref,
    get,
    update,
    boardDataPath,
    getIsOwner: () => isOwner,
    getActiveWsId: () => activeWsId,
    getUser: () => myUser,
    getCards: () => cards,
    setCards: value => { cards = value; },
    getMembers: () => wsMembers,
    boardSync,
    documentRef: document,
    showMsg: (...args) => window.showMsg(...args),
    renderAll: () => window.renderAll(),
    renderView: renderSyncAuditView
});
Object.assign(window, syncAuditController);

initializeThemeEditor(() => activeWsId);

// ================= FUNGSI PAPAN & KARTU =================
const cardTransfer = createCardTransferController({
    db,
    ref,
    get,
    set,
    boardDataPath,
    getWorkspaces: () => workspaces,
    getActiveWsId: () => activeWsId,
    getCards: () => cards,
    documentRef: document,
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard(),
    showMsg: (...args) => window.showMsg(...args)
});
Object.assign(window, cardTransfer);

window.showCtxMenu = (e, type, id) => { 
    e.preventDefault(); e.stopPropagation(); 
    const ctx = document.getElementById('ctx-menu'); 
    ctx.style.display = 'flex'; 
    if (type === 'col') ctx.innerHTML = `<button class="ctx-item" onclick="openCol('${id}'); hideCtxMenu()">Edit Status</button><div class="ctx-hr"></div><button class="ctx-item danger" onclick="confirmDelCol('${id}'); hideCtxMenu()">Hapus Status</button>`; 
    else if (type === 'brand') ctx.innerHTML = `<button class="ctx-item" onclick="openEditBrand('${id}'); hideCtxMenu()">Edit Brand</button><div class="ctx-hr"></div><button class="ctx-item danger" onclick="confirmDelBrand('${id}'); hideCtxMenu()">Hapus Brand</button>`; 
    else if (type === 'card') {
        selId = id; 
        ctx.innerHTML = `<button class="ctx-item" onclick="selCard('${id}'); hideCtxMenu()">Edit Konten</button><button class="ctx-item" onclick="openMoveWsModal('${id}'); hideCtxMenu()">Pindah Project</button><div class="ctx-hr"></div><button class="ctx-item danger" onclick="delCurCard();hideCtxMenu()">Hapus Konten</button>`; 
    }
    let x = e.clientX, y = e.clientY; 
    if (x + ctx.offsetWidth > window.innerWidth) x = window.innerWidth - ctx.offsetWidth - 10; 
    if (y + ctx.offsetHeight > window.innerHeight) y = window.innerHeight - ctx.offsetHeight - 10; 
    ctx.style.left = x + 'px'; ctx.style.top = y + 'px'; 
};

window.cols = (t) => columns; 
function renderPageView() {
    const appShell = document.getElementById('main-app');
    if (!appShell) return;
    appShell.dataset.page = currentPage;
    const addButton = document.getElementById('fab-add');
    if (addButton) addButton.style.display = currentPage === 'dashboard' || (!workspaces.length && !sharedWorkspaces.length) ? 'none' : 'flex';
    if (currentPage === 'dashboard' && window.closeDP) window.closeDP();
    if (currentPage === 'dashboard' && window.renderDashboard) window.renderDashboard();
}

window.showPage = (page) => {
    if (page !== 'board' && page !== 'dashboard') return;
    currentPage = page;
    const url = new URL(window.location.href);
    if (page === 'dashboard') url.searchParams.set('view', 'dashboard');
    else url.searchParams.delete('view');
    window.history.pushState({ view: page }, '', url);
    renderPageView();
};

window.addEventListener('popstate', () => {
    currentPage = new URLSearchParams(window.location.search).get('view') === 'dashboard' ? 'dashboard' : 'board';
    renderPageView();
});

renderPageView();

window.renderDashboard = () => renderDashboardView({
    cards,
    brands,
    columns,
    wsMembers,
    workspaces,
    sharedWorkspaces,
    activeWsId,
    refreshFilterSelect
});

window.renderAll = () => { renderTabs(); renderBoard(); };

let draggedBrandIdx = null;
window.dragB = (e, idx) => { e.stopPropagation(); draggedBrandIdx = idx; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(idx)); };
window.dropB = (e, targetIdx) => { 
    e.preventDefault(); e.stopPropagation(); 
    if(draggedBrandIdx === null || draggedBrandIdx === targetIdx) return; 
    const draggedBrand = brands.splice(draggedBrandIdx, 1)[0];
    brands.splice(targetIdx, 0, draggedBrand); 
    syncToFirebase(); 
    renderTabs(); 
    renderBoard();
    draggedBrandIdx = null; 
};

window.renderTabs = () => {
    document.getElementById('brand-tabs').innerHTML = renderBrandTabs(brands, aB);
    const options = renderBrandOptions(brands);
    const modalBrand = document.getElementById('m-brand');
    if (modalBrand) modalBrand.innerHTML = options;
    const detailBrand = document.getElementById('dp-fbrand');
    if (detailBrand) detailBrand.innerHTML = options;
};

// ================= RENDER BOARD & KARTU =================
window.renderBoard = () => { 
    if (workspaces.length === 0 && sharedWorkspaces.length === 0) return; 
    const sortBy = document.getElementById('sort-by').value; 
    const vis = window.getFilteredCards(); 
    const boardWrap = document.getElementById('board-wrap');
    const board = document.getElementById('board');
    const boardScrollLeft = boardWrap.scrollLeft;
    const columnScrollTops = new Map(
        [...board.querySelectorAll('.col-body')].map(body => [body.dataset.colId, body.scrollTop])
    );
    
    // UPDATE ANGKA TOTAL KONTEN
    const totalCapsule = document.getElementById('total-card-display');
    if (totalCapsule) totalCapsule.innerText = 'Total: ' + vis.length;

    const collapsedState = JSON.parse(localStorage.getItem(`cb_collapsed_cols_${activeWsId}`)) || {};

    board.innerHTML = renderBoardColumns(columns, vis, sortBy, collapsedState, window.cardH);
    board.querySelectorAll('.col-body').forEach(body => {
        const scrollTop = columnScrollTops.get(body.dataset.colId);
        if (scrollTop !== undefined) body.scrollTop = scrollTop;
    });
    boardWrap.scrollLeft = boardScrollLeft;
    if (currentPage === 'dashboard') window.renderDashboard();
};

window.cardH = card => renderCard(card, { brands, columns, wsMembers });

window.setB = (id) => { aB=id; renderAll(); };

window.toggleCol = (id) => { 
    if(!activeWsId) return;
    let state = JSON.parse(localStorage.getItem(`cb_collapsed_cols_${activeWsId}`)) || {};
    state[id] = !state[id]; 
    localStorage.setItem(`cb_collapsed_cols_${activeWsId}`, JSON.stringify(state)); 
    renderBoard(); 
};

const cardComposer = createCardComposerController({
    getColumns: () => columns,
    getActiveWsId: () => activeWsId,
    getCards: () => cards,
    documentRef: document,
    showMsg: (...args) => window.showMsg(...args),
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard()
});
Object.assign(window, cardComposer);

window.selCard = (id) => { 
    selId=id; 
    const c=cards.find(x=>x.id===id); 
    if(!c)return; 
    renderCardDetail({
        card: c,
        columns,
        members: wsMembers,
        creators,
        linkify: window.linkify,
        renderSteps: window.renderSteps
    });
};

window.linkify = linkifyText;
const cardDetailController = createCardDetailController({
    getCards: () => cards,
    setCards: value => { cards = value; },
    getSelectedCardId: () => selId,
    setSelectedCardId: value => { selId = value; },
    documentRef: document,
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard(),
    renderSelectedCard: id => window.selCard(id),
    showMsg: (...args) => window.showMsg(...args)
});
Object.assign(window, cardDetailController);

const checklist = createChecklistController({
    getCards: () => cards,
    getSelectedCardId: () => selId,
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard(),
    documentRef: document
});
Object.assign(window, checklist);

const boardStructure = createBoardStructureController({
    getBrands: () => brands,
    setBrands: value => { brands = value; },
    getColumns: () => columns,
    setColumns: value => { columns = value; },
    getCards: () => cards,
    documentRef: document,
    syncToFirebase: () => window.syncToFirebase(),
    renderAll: () => window.renderAll(),
    showMsg: (...args) => window.showMsg(...args)
});
Object.assign(window, boardStructure);

const {
    getDraggedCardId,
    setDraggedCardId,
    ...boardDragHandlers
} = createBoardDragController({
    getCards: () => cards,
    getColumns: () => columns,
    documentRef: document,
    syncToFirebase: () => window.syncToFirebase(),
    renderBoard: () => window.renderBoard()
});
Object.assign(window, boardDragHandlers);

initializeMobileCardDrag({
    documentRef: document,
    navigatorRef: navigator,
    getCards: () => cards,
    getDraggedCardId,
    setDraggedCardId,
    renderBoard: () => window.renderBoard(),
    syncToFirebase: () => window.syncToFirebase()
});

let dpTx = 0, dpTy = 0; const dpEl = document.getElementById('dp'), dpBody = document.querySelector('.dp-body');
dpEl.addEventListener('touchstart', e => { dpTx = e.changedTouches[0].screenX; dpTy = e.changedTouches[0].screenY; }, {passive: true});
dpEl.addEventListener('touchend', e => { let dx = e.changedTouches[0].screenX - dpTx, dy = e.changedTouches[0].screenY - dpTy; if (dx > 80 && Math.abs(dy) < 100) closeDP(); if (dy > 80 && Math.abs(dx) < 100 && dpBody.scrollTop <= 10) closeDP(); });

setupPWA();

