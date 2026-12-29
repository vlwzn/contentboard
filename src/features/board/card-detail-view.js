export function renderCardDetail({ card, columns, members, creators, linkify, renderSteps }) {
    document.getElementById('dp-title').textContent = card.title;
    document.getElementById('dp-ftitle').value = card.title;
    document.getElementById('dp-fdate').value = card.date || '';
    document.getElementById('dp-ftime').value = card.time || '';
    document.getElementById('dp-fweek').value = card.week || '1';
    const dpType = document.getElementById('dp-ftype');
    let legacyStoryOption = dpType.querySelector('option[data-legacy-story]');
    if (card.type === 'Story' && !legacyStoryOption) {
        legacyStoryOption = document.createElement('option');
        legacyStoryOption.value = 'Story';
        legacyStoryOption.textContent = 'Story (tersimpan)';
        legacyStoryOption.disabled = true;
        legacyStoryOption.dataset.legacyStory = 'true';
        dpType.append(legacyStoryOption);
    } else if (card.type !== 'Story' && legacyStoryOption) {
        legacyStoryOption.remove();
    }
    dpType.value = card.type === 'Feed' ? 'Desain' : card.type;
    document.getElementById('dp-fbrand').value = card.bId;
    document.getElementById('dp-furgency').value = card.urgency || 'normal';
    document.getElementById('dp-fobjective').value = card.objective || 'Konten';

    const member = members[card.assignee];
    const dpAva = document.getElementById('dp-pic-avatar');
    if (member && member.photoURL) {
        dpAva.innerHTML = `<img src="${member.photoURL}" data-avatar-fallback="${member.name.charAt(0).toUpperCase()}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
        dpAva.querySelector('img').addEventListener('error', event => {
            event.currentTarget.replaceWith(document.createTextNode(member.name.charAt(0).toUpperCase()));
        }, { once: true });
    } else {
        dpAva.textContent = member ? member.name.charAt(0).toUpperCase() : '?';
    }
    document.getElementById('dp-fassignee').value = card.assignee || '';

    const creatorUser = creators.find(x => x.id === card.creator);
    const dpPjAva = document.getElementById('dp-pj-avatar');
    dpPjAva.textContent = creatorUser ? creatorUser.name.charAt(0).toUpperCase() : '?';
    document.getElementById('dp-fcreator').value = card.creator || '';

    const isNoteOrTodo = card.type === 'Catatan' || card.type === 'To-Do';
    document.getElementById('dp-datetime-container').style.display = isNoteOrTodo ? 'none' : 'block';
    document.getElementById('dp-obj-container').style.display = isNoteOrTodo ? 'none' : 'flex';
    const status = document.getElementById('dp-fstatus');
    if (status) {
        status.innerHTML = columns.map(column => `<option value="${column.id}">${column.lbl}</option>`).join('');
        status.value = card.status;
    }
    document.getElementById('dp-notes').value = card.notes || '';
    document.getElementById('dp-notes-display').innerHTML = card.notes ? linkify(card.notes) : 'Klik tambah catatan...';
    renderSteps(card);
    document.getElementById('dp').classList.add('open');
    document.getElementById('dp-ov').classList.add('show');
}
