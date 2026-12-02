import express from 'express';
const { Router } = express;
import { pushStarterReadingsToNATS } from '../interfaces/nats/publisher.js'
import { broadcastStarterReadingsToSocket } from '../interfaces/socket.js'
import { calculateAerationPercentageToDB, getAeratorPercentageFromDB, getStarterLookupFromDB, getLatestReadingsFromDB, getStarterConfigFromDB, getStarterDeviceIdUnderNodeHierarchyFromDB, getStarterRoutineForPondsFromDB, getStarterRoutineFromDB, getstarterReadingsFromDB, getAerationUpFromDB, getAerationUpByPondFromDB, getAerationUpByAeratorFromDB } from '../interfaces/db/starter.js';
export const starterApiRouter = Router();
import fetch from 'node-fetch';
import { format, getLocalISOString, getTimeZoneInfo, safeParseArray } from '../utils.js';

const createStarterReadings = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }

        if (!reqData.epoch) {
            return response.status(400).send('epoch required')
        }
        await Promise.all([broadcastStarterReadingsToSocket(reqData), pushStarterReadingsToNATS(reqData)]);
        var serverEpoch = Math.round((new Date()).getTime() / 1000);
        const errInfo = {
            statusCode: 200,
            statusMsg: "success.",
            'serverEpoch': serverEpoch
        }

        return response.status(200).send(errInfo);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getStarterReadings = (async (request, response) => {
    try {
        const { deviceId, limit = 20 } = request.query;
        if (!limit) {
            return response.status(400).send('Missing required fields deviceId and limit ');
        }
        let responses = await getstarterReadingsFromDB(deviceId, limit);
        return response.status(200).send(responses || []);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});
const getconfiguration = (async (request, response) => {
    try {
        let { deviceId } = request.query;

        if (!deviceId) {
            return response.status(400).send('deviceId cant be empty')
        }

        let responses = await getStarterConfigFromDB(deviceId);
        let config = responses.map(x => x.get(0));
        let finalConfig = [], minVoltage = 0, maxVoltage = 0;
        let tenantId = "";
        let tz = "";
        if (config) {
            for (const item of config) {
                minVoltage = item.minVoltage;
                maxVoltage = item.maxVoltage;
                let maxCurrents = safeParseArray(item.maxCurrents);
                tenantId = item.tenantId;
                tz = item.tz;
                finalConfig.push({
                    portNo: item.portNo,
                    alId: item.alId,
                    pndId: item.pndId,
                    maxCurrent: maxCurrents[item.portNo - 1] || 0
                });
            }
        }

        let version = JSON.stringify(finalConfig || {}).hashCode();
        const timeZoneInfo = getTimeZoneInfo(tz);
        return response.status(200).send({ version, minVoltage, maxVoltage, tenantId, config: finalConfig, ...timeZoneInfo });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getroutines = (async (request, response) => {
    try {
        let { deviceId } = request.query;

        if (!deviceId) {
            return response.status(400).send('deviceId cant be empty')
        }

        let routine = {};
        let routinesDBResponse = await getStarterRoutineFromDB(deviceId);
        let pondsObjects = routinesDBResponse.map(x => x.get(0));
        if (pondsObjects.length > 0) {
            let routineConfigs = await getStarterRoutineForPondsFromDB(pondsObjects.map(x => x.pondId))

            for (const pondsObject of pondsObjects) {
                let areationConfig = routineConfigs.filter(x => x.pond_id === pondsObject.pondId)[0] || {};
                if (areationConfig.pond_id === pondsObject.pondId) {
                    for (const item of areationConfig.aeration || []) {
                        if (item.onList.indexOf(pondsObject.al) > -1) {
                            routine[pondsObject.portNo] = [...routine[pondsObject.portNo] || [], `${item.startTime}-${item.endTime}`]
                        }
                    }
                }

            }
        }

        let version = JSON.stringify(routine || {}).hashCode();
        return response.status(200).send({ version, routine });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getAeratorsStatus = (async (request, response) => {
    try {
        const { tenantId } = request.query;
        if (!tenantId) {
            return response.status(400).send('tenantId is required');
        }

        let routinesDBResponse = await getLatestReadingsFromDB(tenantId);
        return response.status(200).send(routinesDBResponse.rows);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const operateAerators = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }
        let { nodeId, nodeType, onOff } = reqData;
        if (!nodeId || !nodeType) {
            return response.status(400).send('Missing required fields nodeId, nodeType,onOff');
        }

        let rpcDeviceIds = await getStarterDeviceIdUnderNodeHierarchyFromDB(nodeType, nodeId);
        let remoteRpcCallBody = [];
        for (const x of rpcDeviceIds) {
            let deviceDetails = x.get(0);
            remoteRpcCallBody.push({
                deviceId: deviceDetails.deviceId.toUpperCase(),
                method: "operatePorts",
                params: {
                    version: Date.now(),
                    portsOn: onOff > 0 ? deviceDetails.port || [] : [],
                    portsOff: onOff === 0 ? deviceDetails.port || [] : [],
                }

            })
        }
        if (remoteRpcCallBody.length > 0) {
            const bulkRpcResponse = await fetch('http://localhost:5000/api/callBulkRpc', {
                method: 'post',
                body: JSON.stringify(remoteRpcCallBody),
                headers: { 'Content-Type': 'application/json' }
            });
            const bulkRpcResponseBody = await bulkRpcResponse.json();

            return response.status(bulkRpcResponse.status).send(bulkRpcResponseBody);
        }
        return response.status(200).send([]);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getAerationPecentage = (async (request, response) => {
    try {
        let { startDate, endDate } = request.query;
        if (!startDate || !endDate) {
            return response.status(400).send('Missing required fields,startDate and endDate');
        }

        let aeration = await getAeratorPercentageFromDB(new Date(startDate).toISOString(), new Date(endDate).toISOString());
        let aerationPecentage = 0;
        if (aeration.rowCount > 0) {
            aerationPecentage = aeration.rows[0]["aerationPecentage"];
        }

        return response.status(200).send({ aerationPecentage });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getAerationUp = (async (request, response) => {
    try {
        let { startDate, endDate } = request.query;
        if (!startDate || !endDate) {
            return response.status(400).send('Missing required fields,startDate and endDate');
        }

        startDate = new Date(startDate);
        endDate = new Date(endDate);
        let aeration = await getAerationUpFromDB(getLocalISOString(startDate), getLocalISOString(endDate));
        let aerationupPercentage = 0;
        let kvah = 0;
        if (aeration.rowCount > 0) {
            let aerationup = aeration.rows[0]["aerationUp"] || 0;
            let noOfAerator = aeration.rows[0]["noOfAerator"] || 0;
            kvah = aeration.rows[0]["KVAH"] || 0;
            var seconds = (endDate.getTime() - startDate.getTime()) / 1000;
            aerationupPercentage = Math.round(((aerationup / (seconds * noOfAerator)) * 100) || 0);
            aerationupPercentage = aerationupPercentage > 100 ? 100 : aerationupPercentage;
        }

        return response.status(200).send({ aerationUp: aerationupPercentage, kvah: kvah });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getAerationUpByPond = (async (request, response) => {
    try {
        let { startDate, endDate } = request.query;
        if (!startDate || !endDate) {
            return response.status(400).send('Missing required fields,startDate and endDate');
        }
        startDate = new Date(startDate);
        endDate = new Date(endDate);

        let aeration = await getAerationUpByPondFromDB(getLocalISOString(startDate), getLocalISOString(endDate));
        let aerationupForEachpond = [];
        var seconds = (endDate.getTime() - startDate.getTime()) / 1000;
        for (const item of aeration.rows) {
            let aerationUpPercentage = Math.round((((item.aerationSeconds || 0) / ((parseInt(item.noOfAerators) || 0) * (60 * 60))) * 100) || 0);
            // aerationUpPercentage=aerationUpPercentage>100?100:aerationUpPercentage;
            aerationupForEachpond.push({ aerationUpPercentage, ...item });
        }

        return response.status(200).send(aerationupForEachpond);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});
const getAeratorUpByAerator = (async (request, response) => {
    try {
        let { startDate, endDate, locationId } = request.query;
        if (!startDate || !endDate || !locationId) {
            return response.status(400).send('Missing required fields,localtionId,startDate and endDate');
        }
        startDate = new Date(startDate);
        endDate = new Date(endDate);

        let aeration = await getAerationUpByAeratorFromDB(getLocalISOString(startDate), getLocalISOString(endDate), locationId);
        let aerationupForEachpond = [];
        var seconds = (endDate.getTime() - startDate.getTime()) / 1000;
        for (const item of aeration.rows) {
            let aerationUpPercentage = Math.round((((item.aerationSeconds || 0) / ((60 * 60))) * 100) || 0);
            // aerationUpPercentage=aerationUpPercentage>100?100:aerationUpPercentage;
            aerationupForEachpond.push({ aerationUpPercentage, ...item });
        }

        return response.status(200).send(aerationupForEachpond);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


starterApiRouter.post('/createStarterReadings', createStarterReadings);
starterApiRouter.post('/operateAerators', operateAerators);
starterApiRouter.get('/getAeratorsStatus', getAeratorsStatus);
starterApiRouter.get('/getconfiguration', getconfiguration);
starterApiRouter.get('/getStarterReadings', getStarterReadings);
starterApiRouter.get('/getroutines', getroutines);
starterApiRouter.get('/getAerationPecentage', getAerationPecentage);
starterApiRouter.get('/getAerationUp', getAerationUp);
starterApiRouter.get('/getAerationUpByPond', getAerationUpByPond);
starterApiRouter.get('/getAeratorUpByAerator', getAeratorUpByAerator);

