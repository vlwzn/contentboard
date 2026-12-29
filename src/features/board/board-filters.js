export const contentTypeLabel = type => type === 'Feed' ? 'Desain' : type;

export function filterCards(cards, filters) {
    const {
        brand,
        month,
        week,
        urgency,
        type,
        objective,
        creator,
        assignees,
        search
    } = filters;
    const normalizedSearch = search.toLowerCase().trim();

    return cards.filter(card => {
        if (card.syncAuditArchived) return false;

        const matchesBrand = brand === 'all' || card.bId === brand;
        const matchesType = type === 'semua' || contentTypeLabel(card.type) === type;
        let matchesMonth = true;
        let matchesWeek = true;
        const matchesUrgency = urgency === 'all' || (card.urgency || 'normal') === urgency;
        let matchesObjective = objective === 'all' || (card.objective || 'Konten') === objective;
        const matchesAssignee = assignees.size === 0 || assignees.has(card.assignee || '__unassigned__');
        const matchesCreator = creator === 'all'
            || (creator === 'unassigned' ? !card.creator : card.creator === creator);
        const matchesSearch = normalizedSearch
            ? card.title.toLowerCase().includes(normalizedSearch)
                || (card.notes && card.notes.toLowerCase().includes(normalizedSearch))
            : true;

        if (card.type === 'Catatan' || card.type === 'To-Do') {
            matchesObjective = true;
        } else {
            if (month && card.date) matchesMonth = card.date.startsWith(month);
            else if (month && !card.date) matchesMonth = false;
            matchesWeek = week === 'all' || card.week === week;
        }

        return matchesBrand
            && matchesType
            && matchesMonth
            && matchesWeek
            && matchesUrgency
            && matchesObjective
            && matchesAssignee
            && matchesCreator
            && matchesSearch;
    });
}
