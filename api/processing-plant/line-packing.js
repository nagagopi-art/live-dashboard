import { createLinePackingReadingToDB, createLinePackingSessionToDB, getLatestLinePackingSessionRegingsFromDB, getLinePackingLotFromDB, getLinePackingSequenceNoFromDB, getLinePackingSessionDetailsFromDB, getLinePackingSessionReadingsFromDB, getLinePackingWeighingScaleWithWeighingLocationDetailsFromDB, linkDeviceToLinePackingLotToDB, updatedLinePackingStatusStatusToDB } from "../../interfaces/db/processing-plant/line-packing.js";
import { broadcastLinePackingReadingsToSocket } from "../../interfaces/socket.js";
import { getTimeZoneInfo } from "../../utils.js";

export const createLinePackingSession = (async (request, response) => {
    try {
        const { tenantId, locationId, lineId, productionOrder = "", farmName = "", lotNumber = "", tubNumber = 0, abw = 0, color = "", quality = "", netWeight = 0, maxWeight = 0, minWeight = 0, units = "", totalBoxes = 0 } = request.body;
        if (!tenantId || !locationId || !lineId) {
            return response.status(400).send({ "error": "Missing required fields tenantId, locationId, unitId" });
        }
        let result = await createLinePackingSessionToDB(tenantId, locationId, lineId, productionOrder, farmName, lotNumber, tubNumber, abw, color, quality, netWeight, maxWeight, minWeight, units, totalBoxes);
        const sessionId = (result[0] || {}).id;
        if (sessionId) {
            await linkDeviceToLinePackingLotToDB(locationId, sessionId)
        }
        response.status(200).send({ "message": "success", data: { sessionId, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getLinePackingSessions = (async (request, response) => {
    try {
        const { tenantId, locationId, lineId, status, offset = 0, limit = 50 } = request.query;
        if (!status || !tenantId) {
            return response.status(400).send({ "error": "Missing required fields lineId status(OPEN,LIVE,CLOSED),tenantId" });
        }
        let result = await getLinePackingLotFromDB(tenantId, locationId, lineId, status, offset, limit);
        return response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createLinePackingReading = (async (request, response) => {
    try {
        const { lineId, locationId, locationName = "", deviceId, sessionId, epoch, weight = 0, sequenceNumber = 0 ,fault=0} = request.body;

        if (!lineId || !locationId || !deviceId || !sessionId) {
            return response.status(400).send({ "error": "Missing required fields unitId,locationId, deviceId, sessionId" });
        }

        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();
        let insertedRow = await createLinePackingReadingToDB(lineId, locationId, locationName, deviceId, sessionId, epoch, epochDate, weight, sequenceNumber,fault)
        if (insertedRow.length > 0) {
            await broadcastLinePackingReadingsToSocket(insertedRow[0])
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getLinePackingSessionReadings = (async (request, response) => {
    try {
        const { sessionId } = request.query;
        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }
        let result = await getLinePackingSessionReadingsFromDB(sessionId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getLinePackingConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getLinePackingWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0, lineId = "" } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName;
            config.locationId = locationId;
            config.sequenceNumber = 0;
            config.lineId = lineId || '';
            config.productionOrder = 0;
            config.farmName = "";
            config.lotNumber = "";
            config.tubNumber = 0;
            config.abw = 0;
            config.color = "";
            config.quality = "";
            config.netWeight = 0;
            config.minWeight = 0;
            config.maxWeight = 0;
            config.units = '';
            config.totalBoxes = 0;

            if (sessionId) {
                const promiseResult = await Promise.all([getLinePackingSessionDetailsFromDB(sessionId), getLinePackingSequenceNoFromDB(deviceId, sessionId)]);
                const packingLineSequenceNoResult = promiseResult[1];
                const packingLineSessionResult = promiseResult[0];
                if (packingLineSequenceNoResult.length > 0) {
                    config.sequenceNumber = packingLineSequenceNoResult[0]["sequenceNumber"];
                }
                if (packingLineSessionResult.length > 0) {
                    let { productionOrder, farmName, lotNumber, tubNumber, abw, color, quality, netWeight, maxWeight, minWeight, units, totalBoxes } = packingLineSessionResult[0]
                    config.productionOrder = productionOrder;
                    config.farmName = farmName;
                    config.lotNumber = lotNumber;
                    config.tubNumber = tubNumber;
                    config.abw = abw;
                    config.color = color;
                    config.quality = quality;
                    config.netWeight = netWeight || 0;
                    config.minWeight = minWeight || 0;
                    config.maxWeight = maxWeight || 0;
                    config.units = units || '';
                    config.totalBoxes = totalBoxes || 0;
                }
            }
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const closeLinePackingSession = (async (request, response) => {
    try {
        const { sessionId,totalWeight=0 } = request.body;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required sessionId" });
        }

        await updatedLinePackingStatusStatusToDB(sessionId,totalWeight, "CLOSED");
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getLatestLinePackingSessionRegings = (async (request, response) => {
    try {
        const { tenantId } = request.query;

        if (!tenantId) {
            return response.status(400).send({ "error": "Missing required tenantId" });
        }

        let result = await getLatestLinePackingSessionRegingsFromDB(tenantId);
        response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});