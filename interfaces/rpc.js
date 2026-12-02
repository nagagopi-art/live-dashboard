import fetch from 'node-fetch';
export const notifyShrimpCounterSessionConfig = async (deviceId, sessionId, fromId, fromName) => {
    try {
        let remoteRpcCallBody = [];
        remoteRpcCallBody.push({
            deviceId: deviceId.toUpperCase(),
            method: "startSession",
            params: {
                version: Date.now(),
                sessionId: sessionId,
                fromId: fromId,
                fromName: fromName
            }
        })

        if (remoteRpcCallBody.length > 0) {
            const bulkRpcResponse = await fetch('http://localhost:5000/api/callBulkRpc', {
                method: 'post',
                body: JSON.stringify(remoteRpcCallBody),
                headers: { 'Content-Type': 'application/json' }
            });
            const bulkRpcResponseBody = await bulkRpcResponse.json();
            return bulkRpcResponseBody;
        }
    } catch (error) {

    }
}

export const notifyUpdateConfig = async (deviceIds, method) => {
    try {
        let remoteRpcCallBody = [];
        for (const deviceId of deviceIds) {
            remoteRpcCallBody.push({
                deviceId: deviceId.toUpperCase(),
                method: method,
                params: {
                    version: Date.now()
                }
            });
        }

        if (remoteRpcCallBody.length > 0) {
            const bulkRpcResponse = await fetch('http://localhost:5000/api/callBulkRpc', {
                method: 'post',
                body: JSON.stringify(remoteRpcCallBody),
                headers: { 'Content-Type': 'application/json' }
            });
            const bulkRpcResponseBody = await bulkRpcResponse.json();
            return bulkRpcResponseBody;
        }
    } catch (error) {
        console.log(error)
    }
}