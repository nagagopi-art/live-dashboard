import { getInwardLotnameForSessionIdsFromDB } from "../../interfaces/db/processing-plant/inward.js";
import { createGlazingReadingToDB, createPackingLotReadingToDB, createPackingLotToDB, getGlazingReadingFromDB, getPackingLotFromDB, getPackingLotReadingsFromDB, getPackingLotWeighingLocationFromDB, getPackingMetricsFromDB, getPackingMinMaxWeightsFromDB, getPackingSequenceNoFromDB, getPackingSessionConnectedDevicesFromDB, getPackingWeighingLocationsForLotFromDB, getPackingWeighingScaleWithWeighingLocationDetailsFromDB, linkDeviceToPackingLotToDB, resetPackingLotToDB, unLinkDeviceToPackingLotToDB, updatedPackingInfoToDB, updatedPackingLotStatusToDB } from "../../interfaces/db/processing-plant/packing.js";
import { notifyUpdateConfig } from "../../interfaces/rpc.js";
import { broadcastPackingWeighingScaleReadingsToSocket } from "../../interfaces/socket.js";
import { getLocalISOString, getTimeZoneInfo } from "../../utils.js";


export const createPackingLot = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId, noOfBags = 0, stockType = "", customerPO = "", productSKU = "", productCategory = "", traceabilityCode = "", packingStyle = "", netWeight = 0, minWeight = 0, maxWeight = 0 } = request.body;
        let result = await createPackingLotToDB(tenantId, locationId, unitId, noOfBags, stockType, customerPO, productSKU, productCategory, traceabilityCode, packingStyle, netWeight, minWeight, maxWeight);
        const sessionId = (result[0] || {}).session_id;
        response.status(200).send({ "message": "success", data: { sessionId, ...request.body } });
    } catch (error) {
        if (error.message.indexOf('duplicate') > -1) {
            response.status(400).send("Duplicate lot number");
        }
        else {
            response.status(400).send("Internal server error");
        }
    }
});

export const getPackingLots = (async (request, response) => {
    try {
        const { unitId, status, offset = 0, limit = 50, startDate, endDate } = request.query;
        if (!status) {
            return response.status(400).send({ "error": "Missing required fields unitId status(OPEN,LIVE,CLOSED)" });
        }
        let result = await getPackingLotFromDB(unitId, status, offset, limit, startDate, endDate);
        let sessionIds = [...new Set((result || []).map(x => x.lotNumbers.split(',')).flat(1))].filter(x => x != '').map(x => parseInt(x))
        let resultWithSessionLookupLotNumber = [];

        let lotNumberNameSessionIds = []
        if (sessionIds.length > 0) {
            lotNumberNameSessionIds = await getInwardLotnameForSessionIdsFromDB(sessionIds);
        }
        let lotNumberNameSessionIdsKeyMap = {}
        for (const iterator of lotNumberNameSessionIds) {
            lotNumberNameSessionIdsKeyMap[iterator.sessionId] = iterator["lotNumber"] || ''
        }
        for (const item of result) {
            let lotNames = item.lotNumbers.split(',').map(x => lotNumberNameSessionIdsKeyMap[x]).join(',')
            resultWithSessionLookupLotNumber.push({
                ...item,
                lotNames: lotNames
            })
        }
        return response.status(200).send(resultWithSessionLookupLotNumber);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createPackingReading = (async (request, response) => {
    try {
        const { unitId, deviceId, lotNumbers, sessionId, locationId, locationName, epoch, weight, totalWeight, sequenceNumber, fault = 0, minWeight = 0, maxWeight = 0 } = request.body;

        if (!unitId || !deviceId || !lotNumbers || !sessionId || !locationId || !locationName || !totalWeight || !sequenceNumber || !epoch || !weight) {
            return response.status(400).send({ "error": "Missing required fields unitId,deviceId, sessionId, locationId, locationName, epoch, weight, totalWeight, sequenceNumber, fault" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();
        const time = new Date().toLocaleTimeString()
        await Promise.all([broadcastPackingWeighingScaleReadingsToSocket(request.body), createPackingLotReadingToDB(unitId, deviceId, lotNumbers, sessionId, locationId, locationName, epoch, time, epochDate, weight, totalWeight, sequenceNumber, fault, minWeight, maxWeight)]);
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});



export const getPackingConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getPackingWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0, unitId = "" } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName;
            config.locationId = locationId;
            config.sequenceNumber = 0;
            config.minWeight = 0;
            config.maxWeight = 0;
            config.lotNumbers = '';
            config.productSKU = '';
            config.unitId = unitId || '';

            const promiseResult = await Promise.all([getPackingMinMaxWeightsFromDB(sessionId), getPackingSequenceNoFromDB(deviceId, sessionId)]);
            const packingMinMax = promiseResult[0], SequenceNoResult = promiseResult[1];
            if (packingMinMax.length > 0) {
                config.minWeight = packingMinMax[0]["minWeight"];
                config.maxWeight = packingMinMax[0]["maxWeight"];
                config.lotNumbers = packingMinMax[0]["lotNumbers"];
                config.productSKU = packingMinMax[0]["productSKU"];
            }
            if (SequenceNoResult.length > 0) {
                config.sequenceNumber = SequenceNoResult[0]["sequenceNumber"];
            }
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getPackingLotReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }
        let result = await getPackingLotReadingsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const linkDeviceToPackingLot = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId,deviceId" });
        }

        let result = await getPackingLotWeighingLocationFromDB(locationId);
        if (!result.length > 0) {
            return response.status(403).send(`No device found with device ${locationId}`);
        }

        const existingLot = result[0].get('n').properties;
        if ((existingLot.sessionId || "") != "") {
            return response.status(403).send(`Device all ready linked to another lot`);
        }
        const linkedLocation = await linkDeviceToPackingLotToDB(locationId, sessionId);
        await syncPackingLotStatus(sessionId);
        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig")
        }
        response.status(200).send({ "message": "success", data: { ...linkedLocation[0].get('n').properties || {} } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const unLinkDeviceToPackingLot = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId,deviceId" });
        }

        await unLinkDeviceToPackingLotToDB(locationId);
        await syncPackingLotStatus(sessionId);

        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig")
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const syncPackingLotStatus = (async (sessionId) => {
    try {
        const connectedWeigingCount = await getPackingWeighingLocationsForLotFromDB(sessionId);
        if (connectedWeigingCount[0].get('c') > 0) {
            await updatedPackingLotStatusToDB(sessionId, "LIVE");
        }
        else {
            await updatedPackingLotStatusToDB(sessionId, "OPEN");
        }
    } catch (error) {
        throw (error);
    }
});

export const closePackingLot = (async (request, response) => {
    try {
        const { sessionId } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }

        await updatedPackingLotStatusToDB(sessionId, "CLOSED");
        await resetPackingLotToDB(sessionId)
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const updatePackingLotInfo = (async (request, response) => {
    try {
        const { sessionId, minWeight = 0, maxWeight = 0, lotNumbers = '' } = request.body;

        if (!sessionId || !minWeight || !maxWeight || !lotNumbers) {
            return response.status(400).send({ "error": "Missing required sessionId minWeight, maxWeight,lotNumbers" });
        }

        await updatedPackingInfoToDB(sessionId, minWeight, maxWeight, lotNumbers);
        const connectedWeigingMachines = await getPackingSessionConnectedDevicesFromDB(sessionId);

        if (connectedWeigingMachines) {
            let deviceIds = connectedWeigingMachines.map(x => x.get('ws').properties.deviceId);
            await notifyUpdateConfig([...deviceIds], "updateConfig")
        }

        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getPackingMetrics = (async (request, response) => {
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
        let result = await getPackingMetricsFromDB(unitId, getLocalISOString(start), getLocalISOString(end))
        response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const createGlazingReading = (async (request, response) => {
    try {
        const { unitId, deviceId, sessionId, locationId, locationName, epoch, sequenceNumber, fault = 0, frozenWeight = 0, deglazedWeight = 0, glazePercentage = 0, duration = 0, productSKU = "" } = request.body;

        if (!unitId || !deviceId || !sessionId || !locationId || !locationName || !sequenceNumber || !epoch) {
            return response.status(400).send({ "error": "Missing required fields unitId,deviceId,sessionId,locationId,locationName,sequenceNumber,epoch" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();
        await Promise.all([broadcastPackingWeighingScaleReadingsToSocket(request.body), createGlazingReadingToDB(unitId, deviceId, sessionId, locationId, locationName, epoch, epochDate, sequenceNumber, fault, frozenWeight, deglazedWeight, glazePercentage, duration, productSKU)]);
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getGlazingReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }
        let result = await getGlazingReadingFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});
