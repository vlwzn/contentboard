export function initializeThemeEditor(getActiveWorkspaceId) {
    let themeSettings = { color: '#534AB7', bg: '', bgPos: '50% 50%' };
    let tempImgObj = new Image();
    let imgRotation = 0;
    let isRepoMode = false;
    let startY;
    let startPos;

    function applyTheme() {
        const root = document.documentElement;
        root.style.setProperty('--primary', themeSettings.color || '#534AB7');
        let lightColor = themeSettings.color || '#534AB7';
        if (lightColor.length === 7) lightColor += '20';
        root.style.setProperty('--primary-light', lightColor);

        const appEl = document.getElementById('main-app');
        const bgPreview = document.getElementById('bg-preview');
        if (themeSettings.bg) {
            appEl.style.backgroundImage = `url('${themeSettings.bg}')`;
            appEl.style.backgroundPosition = themeSettings.bgPos || '50% 50%';
            if (bgPreview) {
                bgPreview.style.backgroundImage = `url('${themeSettings.bg}')`;
                bgPreview.style.backgroundPosition = themeSettings.bgPos || '50% 50%';
            }
            const repositionButton = document.getElementById('btn-repo');
            if (repositionButton) repositionButton.style.display = 'block';
        } else {
            appEl.style.backgroundImage = 'none';
            if (bgPreview) bgPreview.style.backgroundImage = 'none';
            const repositionButton = document.getElementById('btn-repo');
            if (repositionButton) repositionButton.style.display = 'none';
        }
    }

    window.saveLocalTheme = () => {
        localStorage.setItem(`cb_theme_${getActiveWorkspaceId()}`, JSON.stringify(themeSettings));
    };
    window.loadLocalTheme = () => {
        const saved = localStorage.getItem(`cb_theme_${getActiveWorkspaceId()}`);
        themeSettings = saved ? JSON.parse(saved) : { color: '#534AB7', bg: '', bgPos: '50% 50%' };
        applyTheme();
    };

    window.openThemeModal = () => document.getElementById('theme-ov').classList.add('show');
    window.closeThemeModal = () => document.getElementById('theme-ov').classList.remove('show');
    window.setThemeColor = (color, element) => {
        themeSettings.color = color;
        document.querySelectorAll('.theme-option').forEach(option => option.classList.remove('active'));
        if (element) element.classList.add('active');
        applyTheme();
        window.saveLocalTheme();
    };
    window.removeBg = () => {
        themeSettings.bg = '';
        applyTheme();
        window.saveLocalTheme();
        document.getElementById('file-bg-input').value = '';
    };

    window.startReposition = () => {
        if (!themeSettings.bg) return;
        isRepoMode = true;
        document.getElementById('repo-overlay').style.display = 'flex';
        document.getElementById('theme-ov').classList.remove('show');
    };
    window.stopReposition = () => {
        isRepoMode = false;
        document.getElementById('repo-overlay').style.display = 'none';
        window.saveLocalTheme();
        document.getElementById('theme-ov').classList.add('show');
    };

    const repositionOverlay = document.getElementById('repo-overlay');
    const appElement = document.getElementById('main-app');

    function startRepositionDrag(clientY) {
        startY = clientY;
        const currentPosition = themeSettings.bgPos ? themeSettings.bgPos.split(' ')[1] : '50%';
        startPos = parseFloat(currentPosition) || 50;
    }

    function moveReposition(clientY) {
        if (!isRepoMode || startY === undefined) return;
        const difference = (clientY - startY) * 1.5;
        const newPosition = Math.max(0, Math.min(100, startPos - difference));
        themeSettings.bgPos = `50% ${newPosition}%`;
        appElement.style.backgroundPosition = themeSettings.bgPos;
    }

    repositionOverlay.addEventListener('mousedown', event => {
        if (!isRepoMode) return;
        startRepositionDrag(event.clientY);
    });
    window.addEventListener('mousemove', event => moveReposition(event.clientY));
    window.addEventListener('mouseup', () => { startY = undefined; });

    repositionOverlay.addEventListener('touchstart', event => {
        if (!isRepoMode) return;
        startRepositionDrag(event.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchmove', event => moveReposition(event.touches[0].clientY), { passive: true });
    window.addEventListener('touchend', () => { startY = undefined; });

    window.handleBgUpload = input => {
        if (input.files && input.files[0]) {
            const file = input.files[0];
            if (file.size > 5 * 1024 * 1024) {
                window.showMsg('Ukuran melebihi 5MB. Silakan pilih gambar yang lebih kecil.');
                input.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = event => {
                if (file.type === 'image/gif') {
                    themeSettings.bg = event.target.result;
                    themeSettings.bgPos = '50% 50%';
                    applyTheme();
                    window.saveLocalTheme();
                    window.showMsg("GIF berhasil dipasang. Gunakan tombol 'Atur Posisi' untuk menggeser.");
                    input.value = '';
                } else {
                    tempImgObj.onload = () => {
                        imgRotation = 0;
                        updateImgPreview();
                        document.getElementById('img-edit-ov').classList.add('show');
                        document.getElementById('theme-ov').classList.remove('show');
                    };
                    tempImgObj.src = event.target.result;
                    input.value = '';
                }
            };
            reader.readAsDataURL(file);
        }
    };

    window.rotateImg = () => {
        imgRotation = (imgRotation + 90) % 360;
        updateImgPreview();
    };

    function getImageCrop() {
        let width = tempImgObj.width;
        let height = tempImgObj.height;
        if (imgRotation === 90 || imgRotation === 270) {
            width = tempImgObj.height;
            height = tempImgObj.width;
        }

        const rotatedCanvas = document.createElement('canvas');
        rotatedCanvas.width = width;
        rotatedCanvas.height = height;
        const rotatedContext = rotatedCanvas.getContext('2d');
        rotatedContext.translate(width / 2, height / 2);
        rotatedContext.rotate(imgRotation * Math.PI / 180);
        rotatedContext.drawImage(tempImgObj, -tempImgObj.width / 2, -tempImgObj.height / 2);

        const targetRatio = 16 / 9;
        let cropWidth = width;
        let cropHeight = height;
        let cropX = 0;
        let cropY = 0;

        if (width / height > targetRatio) {
            cropWidth = height * targetRatio;
            cropX = (width - cropWidth) / 2;
        } else {
            cropHeight = width / targetRatio;
            cropY = (height - cropHeight) / 2;
        }

        return { rotatedCanvas, cropX, cropY, cropWidth, cropHeight };
    }

    function updateImgPreview() {
        const canvas = document.getElementById('img-edit-preview-canvas');
        if (!canvas) return;
        const context = canvas.getContext('2d');
        const { rotatedCanvas, cropX, cropY, cropWidth, cropHeight } = getImageCrop();
        const targetRatio = 16 / 9;
        canvas.width = 800;
        canvas.height = 800 / targetRatio;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(rotatedCanvas, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    }
    window.updateImgPreview = updateImgPreview;

    window.cancelImgEdit = () => {
        document.getElementById('img-edit-ov').classList.remove('show');
        document.getElementById('theme-ov').classList.add('show');
    };

    window.applyEditedImg = () => {
        const finalCanvas = document.createElement('canvas');
        const context = finalCanvas.getContext('2d');
        const { rotatedCanvas, cropX, cropY, cropWidth, cropHeight } = getImageCrop();
        const targetRatio = 16 / 9;
        const finalWidth = Math.min(cropWidth, 1920);
        const finalHeight = finalWidth / targetRatio;
        finalCanvas.width = finalWidth;
        finalCanvas.height = finalHeight;
        context.drawImage(rotatedCanvas, cropX, cropY, cropWidth, cropHeight, 0, 0, finalWidth, finalHeight);

        themeSettings.bg = finalCanvas.toDataURL('image/jpeg', 0.8);
        themeSettings.bgPos = '50% 50%';
        applyTheme();
        window.saveLocalTheme();
        document.getElementById('img-edit-ov').classList.remove('show');
        document.getElementById('theme-ov').classList.add('show');
    };
}
