import express from 'express';
import { logger } from '../interfaces/logger.js';
import { broadcastFeederReadingsToSocket, broadcastStarterReadingsToSocket } from '../interfaces/socket.js';
import { pushFeederReadingToNATS } from '../interfaces/nats/publisher.js';
import { createFeederRoutineFromDB, getFeedDispensedByPondFromDB, getFeederConfigFromDB, getFeederCountFromDB, getFeederDailyConfigToDayOrPrevFromDB, getFeederDeviceIdUnderNodeHierarchyFromDB } from '../interfaces/db/feeder.js';
import fetch from 'node-fetch';
import { getTimeZoneInfo } from '../utils.js';
const { Router } = express;
export const feederApiRouter = Router();
const createFeederReadings = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }
        let { deviceId, epoch, feederLocationId, pondId } = reqData;
        if (!deviceId || !epoch || !feederLocationId || !pondId) {
            return response.status(400).send('Missing required fields,deviceId,epoch,feederLocationId,pondId')
        }
        await Promise.all([broadcastFeederReadingsToSocket(reqData), pushFeederReadingToNATS(reqData)]);
        var serverEpoch = Math.round((new Date()).getTime() / 1000);
        const reponseObject = {
            statusCode: 200,
            statusMsg: "success.",
            'serverEpoch': serverEpoch
        }

        return response.status(200).send(reponseObject);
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
        let responses = await getFeederConfigFromDB(deviceId);
        let config = {};
        if (responses.length > 0) {
            config = responses[0].get(0);
        }

        let version = JSON.stringify(config || {}).hashCode();
        const timeZoneInfo = getTimeZoneInfo(config.tz);
        return response.status(200).send({ version, config,...timeZoneInfo });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


const getroutines = (async (request, response) => {
    try {
        let { pondId } = request.query;

        if (!pondId) {
            return response.status(400).send('pondId cant be empty')
        }
        let routine = {};

        let promises = await Promise.all([getFeederCountFromDB(pondId), createFeederRoutineFromDB(pondId), getFeederDailyConfigToDayOrPrevFromDB(pondId)]);
        let [feedsCountInPond, feederRoutine, feederDailyConfig] = promises;
        let { dayFeedWeight = 0, eachSpinFeed = 0, feedType = '', deviation = {} } = (feederDailyConfig.length > 0 ? feederDailyConfig[0] : {})
        let feederRoutineFormatArr=(feederRoutine.length > 0 ? feederRoutine[0]["feeder"] : []).map(x=>`${x.startTime}-${x.endTime}-${x.feedPercent}`)
        routine = {
            noOfFeeders: feedsCountInPond[0].get(0),
            slots: feederRoutineFormatArr,
            dayFeedWeight,
            eachSpinFeed,
            feedType,
            deviation
        }
        let version = JSON.stringify(routine || {}).hashCode();
        let slotVersion = JSON.stringify(routine.slots || {}).hashCode();
        return response.status(200).send({ version,slotVersion, routine });
    } catch (error) {
        console.log(error);
        response.status(400).send("Internal server error");
    }
});

const operateFeeders = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }
        let { nodeId, nodeType, onOff } = reqData;
        if (!nodeId || !nodeType) {
            return response.status(400).send('Missing required fields nodeId, nodeType,onOff');
        }

        let rpcDeviceIds = await getFeederDeviceIdUnderNodeHierarchyFromDB(nodeType, nodeId);
        let remoteRpcCallBody = [];
        for (const x of rpcDeviceIds) {
            let deviceDetails = x.get(0);
            remoteRpcCallBody.push({
                deviceId: deviceDetails.deviceId.toUppercase(),
                method: "operateFeeder",
                params: {
                    version: Date.now(),
                    state: onOff 
                }

            })
        }
        if(remoteRpcCallBody.length>0){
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

const getFeedDispensedByPond = (async (request, response) => {
    try {
        let { pondId, startDate,endDate } = request.query;
        if (!pondId || !startDate || !endDate) {
            return response.status(400).send({ "message": "Missing required pondId,startDate,endDate" });
        }
        let result = await getFeedDispensedByPondFromDB(pondId,startDate,endDate);
        response.status(200).send(result);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

feederApiRouter.get('/getFeedDispensedByPond', getFeedDispensedByPond);
feederApiRouter.post('/createFeederReadings', createFeederReadings);
feederApiRouter.get('/getconfiguration', getconfiguration);
feederApiRouter.get('/getroutines', getroutines);
feederApiRouter.post('/operateFeeders', operateFeeders);
