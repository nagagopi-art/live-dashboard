
import { closeCookingToDB, createCookingSessionReadingsToDB, createCookingSessionToDB, createCookingToSessionToDB, getCookingSequenceNoFromDB, getCookingSessionLotsFromDB, getCookingSessionReadingsFromDB, getCookingSessionsFromDB, getCookingWeighingScaleWithWeighingLocationDetailsFromDB, linkCookingSessionToWeighingScale } from "../../interfaces/db/processing-plant/cooking.js";
import { notifyUpdateConfig } from "../../interfaces/rpc.js";
import { broadcastCookingReadingsToSocket, broadcastSoackingReadingsToSocket } from "../../interfaces/socket.js";
import { getTimeZoneInfo } from "../../utils.js";

export const createCookingSession = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId, saleOrder, sku } = request.body;

        if (!tenantId || !locationId || !unitId || !saleOrder || !sku) {
            return response.status(400).send({ "error": "Missing required tenantId, locationId, unitId, saleOrder, sku" });
        }

        let result = await createCookingSessionToDB(tenantId, locationId, unitId, saleOrder, sku);
        const id = (result[0] || {}).id;
        if (id) {
            let linkedDevice = await linkCookingSessionToWeighingScale(unitId, id);
            if (linkedDevice.length > 0) {
                let deviceId = linkedDevice[0].get("deviceId");
                if (deviceId) {
                    await notifyUpdateConfig([deviceId], "updateConfig");
                }
            }

        }
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getCookingSessions = (async (request, response) => {
    try {
        const { unitId = "", status = "", offset = 0, limit = 50, startDate, endDate } = request.query;
        if (!unitId) {
            return response.status(400).send({ "error": "Missing required unitId" });
        }
        let result = await getCookingSessionsFromDB(unitId, status, offset, limit, startDate, endDate);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createCookingLotToSession = (async (request, response) => {
    try {
        const { sessionId, lotNumber, count } = request.body;

        if (!sessionId || !sessionId || !count) {
            return response.status(400).send({ "error": "Missing required fields sessionId, lotNumber, count" });
        }

        let result = await createCookingToSessionToDB(sessionId, lotNumber, count);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});


export const closeCooking = (async (request, response) => {
    try {
        const { sessionId } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }

        let result = await closeCookingToDB(sessionId);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});


export const getCookingSessionLots = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }
        let result = await getCookingSessionLotsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createCookingSessionReadings = (async (request, response) => {
    try {
        const { sessionId, temperature = 0, temperatureType, temperatureFault = 0, periodicCheckFault = 0, epoch, sequenceNumber, deviceId, locationId, unitId, locationName } = request.body;

        if (!sessionId || !temperatureType || !epoch || !sequenceNumber || !deviceId || !locationId || !locationName || !unitId) {
            return response.status(400).send({ "error": "Missing required fields sessionId,temperature_type, epoch, sequenceNumber, deviceId, locationId, locationName,unitId" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();

        let result = await createCookingSessionReadingsToDB(unitId, sessionId, temperature, temperatureType, temperatureFault, periodicCheckFault, epoch, epochDate, sequenceNumber, deviceId, locationId, locationName);
        const id = (result[0] || {}).id;
        await broadcastCookingReadingsToSocket({ id, ...request.body })
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getCookingSessionReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }
        let result = await getCookingSessionReadingsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});




export const getCookingConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getCookingWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0, unitId = "" } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName || '';
            config.locationId = locationId || '';
            config.unitId = unitId || '';
            if (sessionId) {
                let inwardSequenceNoResult = await getCookingSequenceNoFromDB(deviceId, sessionId);
                config.seqNo = inwardSequenceNoResult[0].seqNo || 0;
            }
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config, });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});