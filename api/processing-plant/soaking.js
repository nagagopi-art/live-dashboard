import { closeSoackingToDB, createSoakingLotsToSessionToDB, createSoakingSessionReadingsToDB, createSoakingSessionToDB, getSoakingSequenceNoFromDB, getSoakingSessionFromDB, getSoakingSessionLotsFromDB, getSoakingSessionReadingsFromDB, getSoakingWeighingScaleWithWeighingLocationDetailsFromDB, isTubAllotedFromDb, linkSessionToWeighingScale, startSoackingToDB, updateSessionReadingLotDetailsToDB } from "../../interfaces/db/processing-plant/soaking.js";
import { notifyUpdateConfig } from "../../interfaces/rpc.js";
import { broadcastSoackingReadingsToSocket } from "../../interfaces/socket.js";
import { getTimeZoneInfo } from "../../utils.js";

export const createSoakingSession = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId, tubNumber, saleOrder, sku, additives, soakTime } = request.body;

        if (!tenantId || !locationId || !unitId || !tubNumber || !saleOrder || !sku || !additives || !soakTime) {
            return response.status(400).send({ "error": "Missing required tenantId, locationId, unitId, tubNumber, saleOrder, sku, additives, soakTime" });
        }

        let result = await createSoakingSessionToDB(tenantId, locationId, unitId, tubNumber, saleOrder, sku, additives, soakTime);
        const id = (result[0] || {}).id;
        if (id) {
            let linkedDevice = await linkSessionToWeighingScale(unitId, id);
            if(linkedDevice.length>0){
                let deviceId = linkedDevice[0].get("deviceId");
                if(deviceId){
                    await notifyUpdateConfig([deviceId], "updateConfig");
                }
            }
            
        }
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getSoakingSessions = (async (request, response) => {
    try {
        const { unitId = "", status = "", offset = 0, limit = 50,startDate, endDate } = request.query;
        if (!unitId) {
            return response.status(400).send({ "error": "Missing required unitId" });
        }
        let result = await getSoakingSessionFromDB(unitId, status, offset, limit,startDate, endDate);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createSoakingLotToSession = (async (request, response) => {
    try {
        const { sessionId, lotNumber, count } = request.body;

        if (!sessionId || !sessionId || !count) {
            return response.status(400).send({ "error": "Missing required fields sessionId, lotNumber, count" });
        }

        let result = await createSoakingLotsToSessionToDB(sessionId, lotNumber, count);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});

export const startSoacking = (async (request, response) => {
    try {
        const { sessionId } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }

        let result = await startSoackingToDB(sessionId);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});

export const closeSoacking = (async (request, response) => {
    try {
        const { sessionId } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }

        let result = await closeSoackingToDB(sessionId);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});

export const isSoackingTubAlloted = (async (request, response) => {
    try {
        const { unitId, tubNumber } = request.body;

        if (!unitId || !tubNumber) {
            return response.status(400).send({ "error": "Missing required fields unitId, tubNumber" });
        }
        let result = await isTubAllotedFromDb(unitId, tubNumber);
        response.status(200).send(result.length > 0);
    } catch (error) {

        response.status(400).send("Internal server error");
    }
});

export const getSoakingSessionLots = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }
        let result = await getSoakingSessionLotsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createSoakingSessionReadings = (async (request, response) => {
    try {
        const { sessionId, weight, epoch, sequenceNumber, deviceId, locationId, unitId, locationName } = request.body;

        if (!sessionId || !weight || !epoch || !sequenceNumber || !deviceId || !locationId || !locationName || !unitId) {
            return response.status(400).send({ "error": "Missing required fields sessionId, weight, epoch, sequenceNumber, deviceId, locationId, locationName,unitId" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();

        let result = await createSoakingSessionReadingsToDB(unitId, sessionId, weight, epoch, epochDate, sequenceNumber, deviceId, locationId, locationName);
        const id = (result[0] || {}).id;
        await broadcastSoackingReadingsToSocket({ id, ...request.body })
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getSoakingSessionReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }
        let result = await getSoakingSessionReadingsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const updateSessionReadingLotDetails = (async (request, response) => {
    try {
        const { id, lotNumber, count } = request.body;
        if (!id || !lotNumber || !count) {
            return response.status(400).send({ "error": "Missing required fields id, lotNumber, count" });
        }
        let result = await updateSessionReadingLotDetailsToDB(id, lotNumber, count);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});



export const getSoakingConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getSoakingWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0, unitId = "" } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName || '';
            config.locationId = locationId || '';
            config.unitId = unitId || '';
            if (sessionId) {
                let inwardSequenceNoResult = await getSoakingSequenceNoFromDB(deviceId, sessionId);
                config.seqNo = inwardSequenceNoResult[0].seqNo || 0;
            }
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});