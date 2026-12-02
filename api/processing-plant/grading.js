import express from 'express';
import { createGradingSessionGradesToDB, createGradingSessionReadingsToDB, createGradingSessionToDB, createImportGradingSessionReadingsToDB, getGradingLotNumber, getGradingSequenceNoFromDB, getGradingSessionFromDB, getGradingSessionGradesFromDB, getGradingSessionLinkedWeigingDevicesFromDB, getGradingSessionReadingsFromDB, getGradingWeighingLocationFromDB, getGradingWeighingLocationsForLotFromDB, getGradingWeighingScaleWithWeighingLocationDetailsFromDB, importGradeToDB, linkDeviceToGradingAreaToDB, overrideCratesAndCountToDB, resetGradingSessionToDB, unLinkDeviceToGradingAreaToDB, updateGradingSessionStatusToDB, updateProductSkuAndSaleOrderToDB, updatedGradingStatusToDB } from '../../interfaces/db/processing-plant/grading.js';
import { notifyUpdateConfig } from '../../interfaces/rpc.js';
import { broadcastGradingAreaReadingsToSocket } from '../../interfaces/socket.js';
import { updatedPackingLotStatusToDB } from '../../interfaces/db/processing-plant/packing.js';
import { getTimeZoneInfo } from '../../utils.js';
const { Router } = express;
export const shrimpCounter = Router();


const syncGradingStatus = (async (sessionId) => {
    try {
        const connectedWeigingCount = await getGradingWeighingLocationsForLotFromDB(sessionId);
        if (connectedWeigingCount[0].get('c') > 0) {
            await updatedGradingStatusToDB(sessionId, "LIVE");
        }
        else {
            await updatedGradingStatusToDB(sessionId, "OPEN");
        }
    } catch (error) {
        throw (error);
    }
});

export const createGradingSession = (async (request, response) => {
    try {
        const {tenantId, locationId, unitId, lotNumberId, lotNumber = "" } = request.body;

        if (!unitId ||!lotNumberId || isNaN(lotNumberId) || !lotNumber) {
            return response.status(400).send({ "error": "Missing required unitId fields lotNumberId,lotNumberId" });
        }
        let result = await createGradingSessionToDB(tenantId, locationId, unitId,lotNumberId, lotNumber);
        const sessionId = (result[0] || {}).sessionId;
        response.status(200).send({ "message": "success", data: { sessionId, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getGradingSession = (async (request, response) => {
    try {
        const { unitId,status = "", offset = 0, limit = 50,startDate, endDate  } = request.query;
        if (!unitId) {
            return response.status(400).send({ "error": "Missing required unitId" });
        }
        let result = await getGradingSessionFromDB(unitId,status, offset, limit,startDate, endDate );
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const createGradingSessionGrades = (async (request, response) => {
    try {
        const { sessionId, count, uniformity_ratio } = request.body;

        if (!sessionId || !count || !uniformity_ratio) {
            return response.status(400).send({ "error": "Missing required SessionId, count,uniformity_ratio" });
        }
        let result = await createGradingSessionGradesToDB(sessionId, count, uniformity_ratio);
        const id = (result[0] || {}).id;
        response.status(200).send({ "message": "success", data: { id, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getGradingSessionGrades = (async (request, response) => {
    try {
        const { sessionId } = request.query;

        if (!sessionId) {
            return response.status(400).send({ "error": "Missing required fields sessionId" });
        }
        let result = await getGradingSessionGradesFromDB(sessionId);
        response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const createGradingSessionReadings = (async (request, response) => {
    try {
        const { unitId,sessionId, weight, deviceId = '', crates, sequenceNumber = 0, locationId = "", locationName = "", epoch = 0 } = request.body;

        if (!unitId || !sessionId || !weight || !crates || !sequenceNumber > 0 || !locationId || !locationName || !epoch || !deviceId) {
            return response.status(400).send({ "error": "Missing required fields sessionId,weight,crates,sequenceNumber,locationId,locationName,epoch,deviceId" });
        }
        let dtFromEpoc = new Date(0);
        dtFromEpoc.setSeconds(epoch);
        const epochDate = dtFromEpoc.toISOString();

        let result = await createGradingSessionReadingsToDB(unitId,deviceId, sessionId, weight, crates, sequenceNumber, locationId, locationName, epoch, epochDate);
        const id = (result[0] || {}).id;
        const reponseObj = { id, ...request.body }
        await broadcastGradingAreaReadingsToSocket(reponseObj)
        response.status(200).send({ "message": "success", data: { ...reponseObj } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getGradingSessionReadings = (async (request, response) => {
    try {
        const { SessionId } = request.query;

        if (!SessionId) {
            return response.status(400).send({ "error": "Missing required fields SessionId" });
        }
        let result = await getGradingSessionReadingsFromDB(SessionId);
        response.status(200).send(result);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getGradingConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getGradingWeighingScaleWithWeighingLocationDetailsFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", sessionId = 0,unitId = ""  } = result[0].get(0);
            config.sessionId = sessionId || 0;
            config.locationName = locationName;
            config.locationId = locationId;
            config.lotNumber = "";
            config.lotId = 0;
            config.sequenceNumber = 0;
            config.unitId = unitId || '';
            if(sessionId){
                let promiseResult = await Promise.all([getGradingLotNumber(sessionId), getGradingSequenceNoFromDB(deviceId, sessionId)])
                let gradeLotDetails = promiseResult[0];
                let sequenceNoResult = promiseResult[1];
                if (gradeLotDetails.length > 0) {
                    config.lotNumber = gradeLotDetails[0]["lotNumber"];
                    config.lotId = gradeLotDetails[0]["lotId"];
                }
                if (sequenceNoResult.length > 0) {
                    config.sequenceNumber = sequenceNoResult[0]["sequenceNumber"];
                }
            }
            
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const linkDeviceToGradingArea = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId,deviceId" });
        }

        let result = await getGradingWeighingLocationFromDB(locationId);
        if (!result.length > 0) {
            return response.status(403).send(`No device found with device ${locationId}`);
        }

        const existingLot = result[0].get('n').properties;
        if ((existingLot.sessionId || "") != "") {
            return response.status(403).send(`Device all ready linked to another lot`);
        }
        const linkedLocation = await linkDeviceToGradingAreaToDB(locationId, sessionId);
        await syncGradingStatus(sessionId);
        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig");
        }
        response.status(200).send({ "message": "success", data: { ...linkedLocation[0].get('n').properties || {} } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const unLinkDeviceToGradingArea = (async (request, response) => {
    try {
        const { sessionId, locationId, deviceId } = request.body;

        if (!sessionId || isNaN(sessionId) || !locationId || !deviceId) {
            return response.status(400).send({ "error": "Missing required sessionId, locationId,deviceId" });
        }

        await unLinkDeviceToGradingAreaToDB(locationId);
        await syncGradingStatus(sessionId);

        if (deviceId) {
            await notifyUpdateConfig([deviceId], "updateConfig")
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const overrideCratesAndCount = (async (request, response) => {
    try {
        const { id, crates, count } = request.body;

        if (!id || isNaN(id) || !crates || !count) {
            return response.status(400).send({ "error": "Missing required fields id,crates,count" });
        }

        await overrideCratesAndCountToDB(id, crates, count);

        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const updateProductSkuAndSaleOrder = (async (request, response) => {
    try {
        const { sessionId, count, productSku, saleOrder } = request.body;

        if (!sessionId || isNaN(sessionId) || isNaN(count) || !count || !productSku || !saleOrder) {
            return response.status(400).send({ "error": "Missing required fields sessionId,count,productSku,saleOrder " });
        }

        await updateProductSkuAndSaleOrderToDB(sessionId, count, productSku, saleOrder);

        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const closeGradingSession = (async (request, response) => {
    try {
        const { sessionId, crateWeight } = request.body;

        if (!sessionId || !crateWeight) {
            return response.status(400).send({ "error": "Missing required sessionId ,crateWeight" });
        }
        //Notify close session
        let devicesToClose = await getGradingSessionLinkedWeigingDevicesFromDB(sessionId);

        await updateGradingSessionStatusToDB(sessionId, crateWeight, "CLOSED");
        await resetGradingSessionToDB(sessionId)
        if (devicesToClose.length > 0 && devicesToClose[0].get('devices').length > 0) {
            await notifyUpdateConfig(devicesToClose[0].get('devices').map(x => x.toUpperCase()), "updateConfig")
        }
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const importGrade = (async (request, response) => {
    try {
        const { tenantId, locationId, unitId,lotNumberId, lotNumber = "", crateWeight, grades = [], gradeReadings = [] } = request.body;

        if (!tenantId || !locationId || !unitId ||!lotNumberId || isNaN(lotNumberId) || !lotNumber || !crateWeight) {
            return response.status(400).send({ "error": "Missing required fields lotNumberId,lotNumberId,crateWeight" });
        }
        let result = await importGradeToDB(tenantId, locationId, unitId,lotNumberId, lotNumber, crateWeight);
        const sessionId = (result[0] || {}).sessionId;
        for (const grade of grades) {
            const { count, uniformityRatio } = grade;
            if (sessionId && count && uniformityRatio) {
                await createGradingSessionGradesToDB(sessionId, count, uniformityRatio);
            }
        }
        const seconds = new Date() / 1000;
        const date = new Date().toISOString()
        for (const [index, gradeReading] of gradeReadings.entries()) {
            const { count, weight, crates, saleOrder,  productSku } = gradeReading;
            await createImportGradingSessionReadingsToDB("", sessionId, weight, crates, index + 1, "", "", seconds, date, count, saleOrder, productSku)
        }
        response.status(200).send({ "message": "success", data: { sessionId, ...request.body } });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});