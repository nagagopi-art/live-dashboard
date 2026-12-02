import express from 'express';
const { Router } = express;
import { waterPumpingReadingsToNATS } from "../interfaces/nats/publisher.js";
import { broadcastWaterPumpingReadingsToSocket } from "../interfaces/socket.js";
import { getWaterPumpConfigFromDB, getWaterPumpLatestReadingsFromDB, getWaterPumpReadingsFromDB, getWaterpumpSummaryFromDB } from '../interfaces/db/water_pump_sensor.js';
import { getTimeZoneInfo } from '../utils.js';
export const waterPumpingApiRouter = Router();

export const createWaterPumpReadings = (async (request, response) => {
    try {
        const { tenantId, farmId, pumpingStationId, deviceId, locationId, epoch } = request.body;

        if (!tenantId || !farmId || !pumpingStationId || !deviceId || !locationId || !epoch) {
            return response.status(400).send({ "error": "Missing required fields tenantId, farmId, pumpingStationId, deviceId, locationId, epoch" });
        }
        await Promise.all([waterPumpingReadingsToNATS(request.body), broadcastWaterPumpingReadingsToSocket(request.body)]);
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getWaterPumpConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getWaterPumpConfigFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { tenantId = "", farmId = "", locationId = "", locationName = "", pumpingStationId="", tz = "" } = result[0].get(0);
            config.tenantId = tenantId;
            config.farmId = farmId;
            config.locationId = locationId;
            config.locationName = locationName;
            config.pumpingStationId = pumpingStationId;
            config.tz = tz;
        }

        let version = JSON.stringify(config || {}).hashCode();
        const timeZoneInfo = getTimeZoneInfo(config.tz);
        return response.status(200).send({ version, config, ...timeZoneInfo });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getWaterPumpLatestReadings = (async (request, response) => {
    try {
        const { tenantId } = request.query;
        if (!tenantId) {
            return response.status(400).send({ "error": "Missing required fields tenantId" });
        }
        let result = await getWaterPumpLatestReadingsFromDB(tenantId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getWaterPumpReadings = (async (request, response) => {
    try {
        const { tz = "" } = request.headers
        const { locationId, startDate, endDate } = request.query;
        if (!locationId || !startDate || !endDate) {
            return response.status(400).send({ "error": "Missing required fields locationId,startDate,endDate" });
        }
        let result = await getWaterPumpReadingsFromDB(tz, locationId, startDate, endDate);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getWaterpumpSummary = (async (request, response) => {
    try {
        const { tz = "" } = request.headers
        const { tenanatId, startDate, endDate } = request.query;
        if (!tenanatId || !startDate || !endDate) {
            return response.status(400).send({ "error": "Missing required fields tenanatId,startDate,endDate" });
        }
        let result = await getWaterpumpSummaryFromDB(tz, tenanatId, startDate, endDate);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

waterPumpingApiRouter.post('/createWaterPumpReadings', createWaterPumpReadings);
waterPumpingApiRouter.get('/getWaterPumpConfig', getWaterPumpConfig);
waterPumpingApiRouter.get('/getWaterPumpLatestReadings', getWaterPumpLatestReadings);
waterPumpingApiRouter.get('/getWaterPumpReadings', getWaterPumpReadings);
waterPumpingApiRouter.get('/getWaterpumpSummary', getWaterpumpSummary);
