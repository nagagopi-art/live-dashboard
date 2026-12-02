import { getGradingWeighingLocationsForLotFromDB } from '../../interfaces/db/processing-plant/grading.js';
import { updatedInwardLotStatusToDB, createInwardLotToDB, createInwardReadingToDB, getInwardLotReadingsFromDB, getInwardLotsFromDB, getInwardSequenceNoFromDB, getInwardWeighingLocationFromDB, getInwardWeighingLocationsForLotFromDB, getInwardWeighingScaleWithWeighingLocationDetailsFromDB, linkDeviceToInwardLotToDB, resetInwardLotToDB, unLinkDeviceToInwardLotToDB, closeInwardLotToDB, updateInwardLotStartTimeToDB, getInwardMetricsFromDB, importInwardLotToDB, importInwardLotReadingsToDB, updateInwardLotReadingToDB, checkInwardLotExistFromDB } from '../../interfaces/db/processing-plant/inward.js';
import { notifyUpdateConfig } from '../../interfaces/rpc.js';
import { broadcastInwardWeighingScaleReadingsToSocket } from '../../interfaces/socket.js';
import { getLocalISOString, getTimeZoneInfo } from '../../utils.js';

export const syncInwardLotStatus = (async (sessionId) => {
    try {
        const connectedWeigingCount = await getGradingWeighingLocationsForLotFromDB(sessionId);
        if (connectedWeigingCount[0].get('c') > 0) {
            await updatedInwardLotStatusToDB(sessionId, "LIVE");
        }
        else {
            await updatedInwardLotStatusToDB(sessionId, "OPEN");
        }
    } catch (error) {
        throw (error);
    }
});

export const createInwardLot = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId, lotNumber = "", name, weightFromGate, countAtFarmGate, traysRecvdFromFarm } = request.body;

        if (!tenantId || !locationId || !unitId || !name || !weightFromGate || !countAtFarmGate || !traysRecvdFromFarm) {
            return response.status(400).send({ "error": "Missing required tenantId locationId unitId  name weightFromGate countAtFarmGate traysRecvdFromFarm" });
        }

        let result = await createInwardLotToDB(tenantId, locationId, unitId, lotNumber, name, weightFromGate, countAtFarmGate, traysRecvdFromFarm);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        if (error.message.indexOf('duplicate') > -1) {
            response.status(400).send("Duplicate lot number");
        }
        else {
            response.status(400).send("Internal server error");
        }
    }
});

export const closeInwardLot = (async (request, response) => {
    try {
        const { sessionId, verifiedWeight = 0, verifiedNetWeight = 0, verifiedCount = 0, verifiedNoOfTrays = 0 } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }

        await closeInwardLotToDB(sessionId, verifiedWeight, verifiedNetWeight, verifiedCount, verifiedNoOfTrays, "CLOSED");
        await resetInwardLotToDB(sessionId);
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const linkDeviceToInwardLot = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId, deviceId" });
        }

        let result = await getInwardWeighingLocationFromDB(locationId);
        if (!result.length > 0) {
            return response.status(403).send(`No device found with device ${locationId}`);
        }

        const existingLot = result[0].get('n').properties;
        if ((existingLot.sessionId || "") != "") {
            return response.status(403).send(`Device all ready linked to another lot`);
        }
        const linkedLocation = await linkDeviceToInwardLotToDB(locationId, sessionId);
        await syncInwardLotStatus(sessionId);
        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig")
        }
        response.status(200).send({ "message": "success", data: { ...linkedLocation[0].get('n').properties || {} } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const unLinkDeviceToInwardLot = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId" });
        }
        await unLinkDeviceToInwardLotToDB(locationId);
        await syncInwardLotStatus(sessionId);
        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig")
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getInwardConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getInwardWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0, unitId = "" } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName || '';
            config.locationId = locationId || '';
            config.unitId = unitId || '';
            if (sessionId) {
                let inwardSequenceNoResult = await getInwardSequenceNoFromDB(deviceId, sessionId);
                config.seqNo = inwardSequenceNoResult[0].seqNo || 0;
            }
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getInwardLots = (async (request, response) => {
    try {
        const { unitId = "", status = "", offset = 0, limit = 50, startDate, endDate } = request.query;
        if (!unitId) {
            return response.status(400).send({ "error": "Missing required unitId" });
        }
        let result = await getInwardLotsFromDB(unitId, status, offset, limit, startDate, endDate);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getInwardLotReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }
        let result = await getInwardLotReadingsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const updateInwardLotReading = (async (request, response) => {
    try {
        const { id, crates } = request.body;
        if (!id || !crates) {
            return response.status(400).send({ "error": "Missing required fields id,crates" });
        }
        let result = await updateInwardLotReadingToDB(id, crates);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createInwardReading = (async (request, response) => {
    try {
        const { unitId, deviceId, sessionId, locationId, locationName, epoch, weight, totalWeight, sequenceNumber, crates } = request.body;

        if (!unitId || !deviceId || !sessionId || !locationId || !locationName || !totalWeight || !sequenceNumber || !epoch || !weight || !crates) {
            return response.status(400).send({ "error": "Missing required fields unitId,deviceId, sessionId, locationId, locationName, epoch, weight, totalWeight, sequenceNumber, crates" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();
        const time = new Date().toLocaleTimeString()

        await Promise.all([broadcastInwardWeighingScaleReadingsToSocket(request.body), createInwardReadingToDB(unitId, deviceId, sessionId, locationId, locationName, epoch, time, epochDate, weight, totalWeight, sequenceNumber, crates)]);

        //Update start time when we get first reading from sensor
        if (sequenceNumber === 1) {
            await updateInwardLotStartTimeToDB(sessionId);
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getInwardMetrics = (async (request, response) => {
    try {
        const { unitId } = request.query;
        if (!unitId) {
            return response.status(400).send({ "error": "Missing required fields unitId" });
        }

        let start = new Date();
        if (start.getHours() < 6) {
            start = start.addDays(-1)
        }
        start.setHours(6, 0, 0, 0);
        let end = new Date();
        if (end.getHours() > 6) {
            end = end.addDays(1)
        }
        end.setHours(6, 0, 0, 0);
        let result = await getInwardMetricsFromDB(unitId, getLocalISOString(start), getLocalISOString(end))
        response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const checkInwardLotExist = (async (request, response) => {
    try {
        const { lotNumber } = request.query;
        if (!lotNumber) {
            return response.status(400).send({ "error": "Missing required fields lotNumber" });
        }
        let result = await checkInwardLotExistFromDB(lotNumber)
        response.status(200).send(result.length > 0);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const importInwardLot = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId, lotNumber = "", name, weightFromGate, countAtFarmGate, traysReceivedFromFarm, verifiedWeight, verifiedNetWeight, verifiedCount, verifiedNoOfTrays } = request.body;

        if (!name || !weightFromGate || !countAtFarmGate || !traysReceivedFromFarm || !verifiedWeight || !verifiedNetWeight || !verifiedCount || !verifiedNoOfTrays) {
            return response.status(400).send({ "error": "Missing required tenantId locationId unitId name weightFromGate countAtFarmGate traysReceivedFromFarm,verifiedWeight,verifiedNetWeight,verifiedCount,verifiedNoOfTrays" });
        }

        let dtFromEpoc = new Date(0), epoch = Date.now() / 1000;
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();
        const time = new Date().toLocaleTimeString()

        let result = await importInwardLotToDB(tenantId, locationId, unitId, lotNumber, name, weightFromGate, countAtFarmGate, traysReceivedFromFarm, verifiedWeight, verifiedNetWeight, verifiedCount, verifiedNoOfTrays);
        const id = (result[0] || {}).id;
        if (id) {
            await importInwardLotReadingsToDB(unitId, id, time, verifiedNetWeight, verifiedNetWeight, verifiedNoOfTrays, epoch, epochDate, 1);
        }

        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

