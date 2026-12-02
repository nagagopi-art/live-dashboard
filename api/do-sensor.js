import express from 'express';
const { Router } = express;
import { pushDOReadingToNATS } from '../interfaces/nats/publisher.js'
import { broadcastDoReadingsToSocket } from '../interfaces/socket.js'
import { getAllDoStatusFromDB, getDoConfigFromDB, getDoReadingsFromDB } from '../interfaces/db/do.js';
import { getTimeZoneInfo } from '../utils.js';
export const doApiRouter = Router();
const createDOReadings = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }
        let { epoch, pondId } = reqData;
        if (!epoch || !pondId) {
            return response.status(400).send('missing required fields epoch and pondId')
        }
        await Promise.all([broadcastDoReadingsToSocket(reqData), pushDOReadingToNATS(reqData)]);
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

const getDoStatus = (async (request, response) => {
    try {
        const { tenantId } = request.query;
        if (!tenantId) {
            return response.status(400).send('Missing required fields tenantId');
        }
        let redings = await getDoReadingsFromDB(tenantId);
        return response.status(200).send(redings);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getconfiguration = (async (request, response) => {
    try {
        let { rfId = '', deviceId = '' } = request.query;
        let paramsExist = rfId || deviceId;
        if (!paramsExist) {
            return response.status(400).send('rfId or deviceId is required')
        }
        let responses = await getDoConfigFromDB(rfId, deviceId);
        let configs = [];
        let _tenantId = "";
        let _tz = "";
        for (const item of responses) {
            let { rfid = "", pondName = "", pondId = "", salinity, locationId = "", tenantId = "", tz = "" } = item.get(0);
            _tenantId = tenantId;
            _tz = tz;
            configs.push(`${rfid}|${pondName}|${pondId}|${salinity}|${locationId}`);
        }


        let version = JSON.stringify(JSON.stringify(configs) || {}).hashCode();
        const timeZoneInfo = getTimeZoneInfo(_tz);
        return response.status(200).send({ version, tenantId: _tenantId, config: configs, ...timeZoneInfo });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const getAllDoStatus = (async (request, response) => {
    try {
        const { tenantId } = request.query;
        if (!tenantId) {
            return response.status(400).send('Missing required fields tenantId');
        }
        let responses = await getAllDoStatusFromDB(tenantId);

        return response.status(200).send(responses || []);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


doApiRouter.post('/createDoReadings', createDOReadings);
doApiRouter.get('/getDoStatus', getDoStatus);
doApiRouter.get('/getconfiguration', getconfiguration);
doApiRouter.get('/getAllDoStatus', getAllDoStatus);