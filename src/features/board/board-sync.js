export function boardDataPath(wsId) {
    return wsId === 'default' ? 'content_board_data' : `content_board_data_${wsId}`;
}

export function createBoardSync({
    db,
    ref,
    update,
    getActiveWsId,
    getBoardData,
    onSyncError,
    setTimer = setTimeout,
    clearTimer = clearTimeout
}) {
    let syncDebounce;
    let scheduledBoardWrite = null;
    let pendingBoardWrite = Promise.resolve();
    let boardWritesInFlight = 0;

    function getBoardDataSnapshot() {
        return JSON.parse(JSON.stringify(getBoardData()));
    }

    function queueBoardWrite(wsId, boardData = getBoardDataSnapshot()) {
        boardWritesInFlight++;
        const write = pendingBoardWrite.catch(() => {}).then(() => update(ref(db, boardDataPath(wsId)), boardData));
        pendingBoardWrite = write.finally(() => { boardWritesInFlight--; });
        return pendingBoardWrite;
    }

    function syncToFirebase() {
        clearTimer(syncDebounce);
        const activeWsId = getActiveWsId();
        if (!activeWsId) {
            scheduledBoardWrite = null;
            return;
        }
        scheduledBoardWrite = { wsId: activeWsId, data: getBoardDataSnapshot() };
        syncDebounce = setTimer(() => {
            syncDebounce = null;
            const pending = scheduledBoardWrite;
            scheduledBoardWrite = null;
            if (!pending) return;
            queueBoardWrite(pending.wsId, pending.data).catch(onSyncError);
        }, 500);
    }

    function cancelDebounce() {
        if (!syncDebounce) return;
        clearTimer(syncDebounce);
        syncDebounce = null;
    }

    async function flushPendingWrites() {
        if (syncDebounce) {
            clearTimer(syncDebounce);
            syncDebounce = null;
            const pending = scheduledBoardWrite;
            scheduledBoardWrite = null;
            if (pending) await queueBoardWrite(pending.wsId, pending.data);
        } else if (boardWritesInFlight > 0) {
            await pendingBoardWrite;
        }
    }

    return {
        cancelDebounce,
        flushPendingWrites,
        hasWritesInFlight: () => boardWritesInFlight > 0,
        queueBoardWrite,
        syncToFirebase,
        waitForPendingWrites: () => pendingBoardWrite
    };
}
