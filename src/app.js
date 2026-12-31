import { initializeFilterSelects, refreshAllFilterSelects } from './ui/filter-select.js';
import { renderDashboard as renderDashboardView } from './features/board/dashboard.js';
import { filterCards } from './features/board/board-filters.js';
import { renderBoardColumns } from './features/board/board-renderer.js';
import { renderCard } from './features/board/card-renderer.js';
import { renderBrandOptions, renderBrandTabs } from './features/board/brand-renderer.js';
import { initializeAssigneeFilter } from './features/people/assignee-filter.js';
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
function bindAvatarFallbacks(container) {
    container.querySelectorAll('img[data-avatar-fallback]').forEach(image => {
        image.addEventListener('error', () => {
            const fallback = document.createElement('div');
            fallback.className = image.className;
            fallback.title = image.title;
            fallback.style.cssText = image.style.cssText;
            fallback.textContent = image.dataset.avatarFallback;
            image.replaceWith(fallback);
        }, { once: true });
    });
}
const menuController = createMenuController({
    documentRef: document,
    hideCtxMenu: () => window.hideCtxMenu(),
    menuActions: {
        toggleDarkMode: () => window.toggleDarkMode(),
        openThemeModal: () => window.openThemeModal(),
        changeUsername: () => window.changeUsername(),
        changeAvatar: () => window.changeAvatar(),
        showLogoutMenu: () => window.showLogoutMenu(),
        generateShareLink: () => window.generateShareLink(),
        openTeamModal: () => window.openTeamModal()
    }
});
Object.assign(window, menuController);

initializeFilterSelects({
    onChange: select => select.id === 'dashboard-pic-filter' ? window.renderDashboard() : window.renderBoard()
});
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
document.getElementById('reset-filters-btn').addEventListener('click', window.resetFilters);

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
    cont.querySelectorAll('.proj-item[data-workspace-owner="true"]').forEach(item => {
        const index = Number(item.dataset.workspaceIndex);
        item.addEventListener('click', () => window.switchWorkspace(item.dataset.workspaceId, true));
        item.addEventListener('dragstart', event => window.dragWs(event, index));
        item.addEventListener('dragover', event => {
            window.allowDrop(event);
            window.dragOverWs(event);
        });
        item.addEventListener('dragleave', window.dragLeaveWs);
        item.addEventListener('drop', event => window.dropWs(event, index));
    });
    sharedCont.querySelectorAll('.proj-item[data-workspace-owner="false"]').forEach(item => {
        item.addEventListener('click', () => window.switchWorkspace(item.dataset.workspaceId, false));
        item.querySelector('[data-leave-shared]').addEventListener('click', event => {
            window.leaveShared(item.querySelector('[data-leave-shared]').dataset.leaveShared, event);
        });
    });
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
    cont.querySelectorAll('[data-creator-action]').forEach(button => {
        const action = button.dataset.creatorAction === 'edit' ? window.editCreator : window.delCreator;
        button.addEventListener('click', () => action(button.dataset.creatorId));
    });
};

// ====================================================================

window.renderTeamList = () => {
    const container = document.getElementById('team-list'); if(!container) return;
    container.innerHTML = renderTeamListView({ members: wsMembers, userId: myUser.id, isOwner });
    container.querySelectorAll('[data-member-action="remove"]').forEach(button => {
        button.addEventListener('click', () => window.removeMember(button.dataset.memberId));
    });
    bindAvatarFallbacks(container);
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
    if (type === 'col') ctx.innerHTML = `<button class="ctx-item" data-context-action="edit-column" data-context-id="${id}">Edit Status</button><div class="ctx-hr"></div><button class="ctx-item danger" data-context-action="delete-column" data-context-id="${id}">Hapus Status</button>`;
    else if (type === 'brand') ctx.innerHTML = `<button class="ctx-item" data-context-action="edit-brand" data-context-id="${id}">Edit Brand</button><div class="ctx-hr"></div><button class="ctx-item danger" data-context-action="delete-brand" data-context-id="${id}">Hapus Brand</button>`;
    else if (type === 'card') {
        selId = id; 
        ctx.innerHTML = `<button class="ctx-item" data-context-action="edit-card" data-context-id="${id}">Edit Konten</button><button class="ctx-item" data-context-action="move-card" data-context-id="${id}">Pindah Project</button><div class="ctx-hr"></div><button class="ctx-item danger" data-context-action="delete-card">Hapus Konten</button>`;
    }
    let x = e.clientX, y = e.clientY; 
    if (x + ctx.offsetWidth > window.innerWidth) x = window.innerWidth - ctx.offsetWidth - 10; 
    if (y + ctx.offsetHeight > window.innerHeight) y = window.innerHeight - ctx.offsetHeight - 10; 
    ctx.style.left = x + 'px'; ctx.style.top = y + 'px'; 
};
document.getElementById('ctx-menu').addEventListener('click', event => {
    const button = event.target.closest('[data-context-action]');
    if (!button) return;
    const { contextAction, contextId } = button.dataset;
    if (contextAction === 'edit-column') window.openCol(contextId);
    else if (contextAction === 'delete-column') window.confirmDelCol(contextId);
    else if (contextAction === 'edit-brand') window.openEditBrand(contextId);
    else if (contextAction === 'delete-brand') window.confirmDelBrand(contextId);
    else if (contextAction === 'edit-card') window.selCard(contextId);
    else if (contextAction === 'move-card') window.openMoveWsModal(contextId);
    else if (contextAction === 'delete-card') window.delCurCard();
    window.hideCtxMenu();
});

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
    const brandTabs = document.getElementById('brand-tabs');
    brandTabs.innerHTML = renderBrandTabs(brands, aB);
    brandTabs.querySelectorAll('.btab').forEach(tab => {
        const brandId = tab.dataset.brandId || 'all';
        tab.addEventListener('click', () => window.setB(brandId));
        if (!tab.dataset.brandId) return;
        const index = Number(tab.dataset.brandIndex);
        tab.addEventListener('dragstart', event => window.dragB(event, index));
        tab.addEventListener('dragover', window.allowDrop);
        tab.addEventListener('drop', event => window.dropB(event, index));
        tab.addEventListener('contextmenu', event => window.showCtxMenu(event, 'brand', brandId));
    });
    brandTabs.querySelector('[data-add-brand]').addEventListener('click', window.openBrand);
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
    board.querySelectorAll('.card').forEach(card => {
        const id = card.dataset.id;
        card.addEventListener('dragstart', event => window.dragCard(event, id));
        card.addEventListener('dragend', window.dragEndCard);
        card.addEventListener('dragover', event => {
            window.allowDrop(event);
            window.dragOverCard(event, id);
        });
        card.addEventListener('dragleave', window.dragLeaveCard);
        card.addEventListener('drop', event => window.dropOnCard(event, id));
        card.addEventListener('click', event => {
            if (!event.target.closest('[data-stop-card-open]')) window.selCard(id);
        });
        card.addEventListener('contextmenu', event => window.showCtxMenu(event, 'card', id));
        card.querySelectorAll('[data-stop-card-open]').forEach(link => {
            link.addEventListener('click', event => event.stopPropagation());
            link.addEventListener('mousedown', event => event.stopPropagation());
        });
    });
    board.querySelectorAll('[data-drop-card]').forEach(column => {
        column.addEventListener('dragover', window.allowDrop);
        column.addEventListener('drop', event => window.dropCard(event, column.dataset.dropCard));
    });
    board.querySelectorAll('[data-column-header]').forEach(header => {
        const id = header.dataset.columnId;
        header.addEventListener('dragstart', event => window.dragCol(event, id));
        header.addEventListener('dragend', window.dragEndCol);
        header.addEventListener('dragover', event => {
            window.allowDrop(event);
            window.dragOverCol(event, id);
        });
        header.addEventListener('dragleave', window.dragLeaveCol);
        header.addEventListener('drop', event => window.dropCol(event, id));
        header.addEventListener('contextmenu', event => window.showCtxMenu(event, 'col', id));
        if (header.classList.contains('collapsed-head')) {
            header.addEventListener('click', () => window.toggleCol(id));
        }
        header.querySelector('.col-toggle').addEventListener('click', event => {
            event.stopPropagation();
            window.toggleCol(id);
        });
    });
    board.querySelector('.add-col-btn').addEventListener('click', () => window.openCol());
    bindAvatarFallbacks(board);
    board.querySelectorAll('.col-body').forEach(body => {
        const scrollTop = columnScrollTops.get(body.dataset.colId);
        if (scrollTop !== undefined) body.scrollTop = scrollTop;
    });
    boardWrap.scrollLeft = boardScrollLeft;
    if (currentPage === 'dashboard') window.renderDashboard();
};

window.cardH = card => renderCard(card, { brands, columns, wsMembers });

window.setB = (id) => {
    aB = id;
    renderAll();

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const board = document.getElementById('board');
    const activeTab = document.querySelector('#brand-tabs .btab.active');
    board.classList.remove('brand-switch-enter');
    void board.offsetWidth;
    board.classList.add('brand-switch-enter');
    activeTab?.classList.add('brand-switch-enter');
};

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

function bindStaticUiEvents() {
    const bind = (id, type, handler) => document.getElementById(id).addEventListener(type, handler);
    const bindBackdrop = (id, close) => {
        const overlay = document.getElementById(id);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) close();
        });
    };

    bind('search-input', 'input', window.handleSearch);
    bind('refresh-board-btn', 'click', window.refreshBoard);
    bind('sync-audit-btn', 'click', window.openSyncAudit);
    bind('dashboard-nav-btn', 'click', () => window.showPage('dashboard'));
    bind('board-nav-btn', 'click', () => window.showPage('board'));
    bind('fab-add', 'click', () => window.openAdd());
    bindBackdrop('dp-ov', window.closeDP);
    bind('dp-delete-btn', 'click', window.delCurCard);
    bind('dp-close-btn', 'click', window.closeDP);

    bind('dp-fcreator', 'change', event => {
        const select = event.currentTarget;
        if (select.value === 'manage_creator') {
            window.openCreatorList();
            const card = cards.find(item => item.id === selId);
            select.value = card ? card.creator || '' : '';
        } else {
            window.dps('creator', select.value);
        }
    });
    bind('dp-fassignee', 'change', event => window.dps('assignee', event.currentTarget.value));
    bind('dp-ftitle', 'blur', event => window.dps('title', event.currentTarget.value));
    [
        ['dp-furgency', 'urgency'],
        ['dp-fdate', 'date'],
        ['dp-ftime', 'time'],
        ['dp-fweek', 'week'],
        ['dp-fobjective', 'objective'],
        ['dp-fbrand', 'bId'],
        ['dp-fstatus', 'status']
    ].forEach(([id, field]) => bind(id, 'change', event => window.dps(field, event.currentTarget.value)));
    bind('dp-ftype', 'change', event => window.dpChType(event.currentTarget.value));
    bind('dp-add-step-btn', 'click', window.addStep);
    bind('new-step-input', 'keypress', event => {
        if (event.key === 'Enter') window.addStep();
    });
    bind('dp-notes-display', 'click', window.editNotes);
    bind('dp-notes', 'blur', event => window.saveNotes(event.currentTarget.value));

    bindBackdrop('add-ov', window.closeAdd);
    bind('m-creator', 'change', event => {
        if (event.currentTarget.value === 'manage_creator') {
            window.openCreatorList();
            event.currentTarget.value = '';
        }
    });
    document.querySelectorAll('[data-card-type]').forEach(button => {
        button.addEventListener('click', () => window.selType(button.dataset.cardType));
    });
    bind('close-add-btn', 'click', window.closeAdd);
    bind('save-card-btn', 'click', window.saveCard);

    bindBackdrop('brand-ov', window.closeBrand);
    bind('close-brand-btn', 'click', window.closeBrand);
    bind('bm-save-btn', 'click', window.saveBrand);
    bindBackdrop('col-ov', window.closeCol);
    bind('cm-color-wheel', 'input', event => window.syncColor(event.currentTarget.value, 'hex'));
    bind('cm-color-hex', 'input', event => window.syncColor(event.currentTarget.value, 'wheel'));
    bind('close-col-btn', 'click', window.closeCol);
    bind('save-col-btn', 'click', window.saveCol);
    bindBackdrop('creator-list-ov', window.closeCreatorList);
    bind('new-creator-name', 'keypress', event => {
        if (event.key === 'Enter') window.addCreator();
    });
    bind('add-creator-btn', 'click', window.addCreator);
    bind('close-creator-list-btn', 'click', window.closeCreatorList);

    bindBackdrop('theme-ov', window.closeThemeModal);
    document.querySelectorAll('.theme-option[data-theme-color]').forEach(option => {
        option.addEventListener('click', () => window.setThemeColor(option.dataset.themeColor, option));
    });
    bind('custom-theme-color', 'change', event => window.setThemeColor(event.currentTarget.value, null));
    bind('file-bg-input', 'change', event => window.handleBgUpload(event.currentTarget));
    bind('btn-repo', 'click', window.startReposition);
    bind('remove-bg-btn', 'click', window.removeBg);
    bind('close-theme-btn', 'click', window.closeThemeModal);
    bind('stop-reposition-btn', 'click', window.stopReposition);
    bind('rotate-img-btn', 'click', window.rotateImg);
    bind('cancel-img-edit-btn', 'click', window.cancelImgEdit);
    bind('apply-img-edit-btn', 'click', window.applyEditedImg);

    bindBackdrop('move-ws-ov', window.closeMoveWsModal);
    bind('close-move-ws-btn', 'click', window.closeMoveWsModal);
    bind('move-ws-btn', 'click', window.moveCardToWs);
    bindBackdrop('team-ov', window.closeTeamModal);
    bind('close-team-btn', 'click', window.closeTeamModal);
    bindBackdrop('sync-audit-ov', window.closeSyncAudit);
    bind('close-sync-audit-btn', 'click', window.closeSyncAudit);
    bind('sync-audit-refresh-btn', 'click', window.refreshSyncAudit);
    bind('msg-ov', 'click', event => {
        const overlay = event.currentTarget;
        if (event.target === overlay && document.getElementById('msg-cancel').style.display === 'none') {
            document.getElementById('msg-ok').click();
        }
    });
}

bindStaticUiEvents();
setupPWA();

