import express from 'express';
import { createNetworkLogToDB, getLatestNetworlogsFromDB } from '../interfaces/db/device.js';
import { format } from '../utils.js';
const { Router } = express;
export const deviceApiRouter = Router();
const createNetworkLog = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send('Post body should be of type object');
        }
        let { epoch, deviceId, serverIp = "", rssi = 0, resetReason = "",serverPort=0,routerMac="",localIp="",reasonForLog=0,ssid=""} = reqData;
        if (!epoch || !deviceId) {
            return response.status(400).send('missing required fields epoch and deviceId')
        }
        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        let epochDate = dtFromEpoc.toISOString();
        await createNetworkLogToDB(epoch, deviceId, serverIp, rssi, resetReason, epochDate,serverPort,routerMac,localIp,reasonForLog,ssid);

        return response.status(200).send("data logged successfully");
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


const getLatestNetworlogs = (async (request, response) => {
    try {
        let { deviceId,startDate,endDate  } = request.query;
        if (!deviceId) {
            return response.status(400).send('Missing required fields deviceId  ');
        }
        startDate=startDate?new Date(startDate):new Date();
        endDate=endDate?new Date(endDate):new Date();

        let responses = await getLatestNetworlogsFromDB(deviceId,format(startDate),format(endDate.addDays(1)));
        return response.status(200).send(responses.rows || []);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

deviceApiRouter.post('/createNetworkLog', createNetworkLog);
deviceApiRouter.get('/getNetworlogs', getLatestNetworlogs);