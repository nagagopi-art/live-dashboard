import express from 'express';
const { Router } = express;
import { upsertHydrophoneConfigToDB, insertHydrophoneIntakeToDB, getHydrophoneReadingsFromDB, getRecentHydrophoneDevicesFromDB, getHydrophoneIntakesFromDB, getHydrophoneConfigFromDB, getFixedPointsHydrophoneReadingsFromDB, updateLabelsToDB, deleteHydrophoneIntakeToDb } from '../interfaces/db/hydrophone.js';
import { pushHydrophoneReadingToNATS } from '../interfaces/nats/publisher.js'

export const hydrophoneApiRouter = Router();
const upsertHydrophoneConfig = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send();
        }
        if (!reqData.device_id) {
            return response.status(400).send({ "error": "device id cant be empty" });
        }

        await upsertHydrophoneConfigToDB(reqData.device_id, reqData);
        response.status(200).send({ "message": "Data stored successfully" });
    } catch (error) {
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const createHydrophoneReadings = (async (request, response) => {
    try {
        const reqData = request.body;
        if (Array.isArray(reqData)) {
            for (const item of reqData) {
                if (item.deviceId && item.timestamp) {
                    await pushHydrophoneReadingToNATS(item);
                }
            }
        } else {
            if (!reqData.deviceId || !reqData.timestamp) {
                return response.status(400).send({ "error": "device id and timestamp cant be empty" });
            }
            await pushHydrophoneReadingToNATS(reqData);
        }
        response.status(200).send({ "message": "Data stored successfully" });
    } catch (error) {
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const createHydrophoneIntake = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send();
        }
        // yyyy-MM-dd'T'HH:mm:ss.SSSZ
        if (!reqData.device_id || !reqData.frequency) {
            return response.status(400).send({ "error": "Missing required fields or cycle_start and cycle_end date format should be 'yyyy-MM-dd'T'HH:mm:ss.SSSZ'" });
        }

        await insertHydrophoneIntakeToDB(reqData);
        response.status(200).send({ "message": "Data stored successfully" });
    } catch (error) {
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const updateLabels = (async (request, response) => {
    try {
        const reqData = request.body;
        if (typeof reqData !== 'object') {
            return response.status(400).send();
        }
        // yyyy-MM-dd'T'HH:mm:ss.SSSZ
        let { id, humanCycleStart={}, humanGraphClass={},humanControlDecision={},humanControlQuantity={} } = reqData;
        if (!reqData.id) {
            return response.status(400).send({ "error": "Missing required fields or id" });
        }

        await updateLabelsToDB(id, humanCycleStart, humanGraphClass,humanControlDecision,humanControlQuantity );
        response.status(200).send({ "message": "Data stored successfully" });
    } catch (error) {
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const getHydrophoneReadings = (async (request, response) => {
    try {
        const deviceId = request.query.deviceid;
        const startepoch = request.query.startepoch;
        const endepoch = request.query.endepoch;
        const frequency = request.query.frequency;

        if (!deviceId || !startepoch || !endepoch || !frequency) {
            return response.status(400).send({ "error": "Missing required fields" });
        }

        let result = await getHydrophoneReadingsFromDB(deviceId, startepoch, endepoch, frequency);
        response.status(200).send(JSON.stringify(result.rows || []));
    } catch (error) {
        response.status(400).send({ "error": "Error while getting data" });
    }
});

const getFixedPointsHydrophoneReadings = (async (request, response) => {
    try {
        const deviceId = request.query.deviceid;
        const startepoch = request.query.startepoch;
        const endepoch = request.query.endepoch;
        const frequency = request.query.frequency;
        const points = request.query.points || 100;

        if (!deviceId || !startepoch || !endepoch || !frequency) {
            return response.status(400).send({ "error": "Missing required fields" });
        }
        var seconds = endepoch - startepoch;
        let bucket = Math.round(seconds / points);
        bucket = bucket > 0 ? bucket : 1;
        let result = await getFixedPointsHydrophoneReadingsFromDB(deviceId, startepoch, endepoch, frequency, bucket);
        response.status(200).send(JSON.stringify(result.rows || []));
    } catch (error) {
        response.status(400).send({ "error": "Error while getting data" });
    }
});

const getRecentHydrophoneDevices = (async (request, response) => {
    try {

        let result = await getRecentHydrophoneDevicesFromDB();
        response.status(200).send(JSON.stringify(result.rows || []));
    } catch (error) {
        response.status(400).send({ "error": "Error while getting data" });
    }
});

const getHydrophoneIntakes = (async (request, response) => {
    try {
        const deviceId = request.query.deviceid;
        const startdate = request.query.startdate;
        const enddate = request.query.enddate;
        const frequency = request.query.frequency;

        if (!deviceId || !startdate || !enddate || !frequency) {
            return response.status(400).send({ "error": "Missing required fields" });
        }

        let result = await getHydrophoneIntakesFromDB(deviceId, startdate, enddate, frequency);
        response.status(200).send(JSON.stringify(result.rows || []));
    } catch (error) {
        response.status(400).send({ "error": "Error while getting data" });
    }
});

const getconfiguration = (async (request, response) => {
    try {
        let { deviceId } = request.query;

        if (!deviceId) {
            return response.status(400).send('deviceId cant be empty')
        }
        let responses = await getHydrophoneConfigFromDB(deviceId);
        let config = {};
        if (responses.rows.length > 0) {
            config = responses.rows[0]["data"];
        }

        response.setHeader('version', JSON.stringify(config || {}).hashCode());
        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

const deleteHydrophoneIntake = (async (request, response) => {
    try {
        let { id } = request.body;

        if (!id) {
            return response.status(400).send('Missing required field id ')
        }
        let responses = await deleteHydrophoneIntakeToDb(id);
                
        return response.status(200).send("deleted successfully");
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

hydrophoneApiRouter.post('/upsertHydrophoneConfig', upsertHydrophoneConfig);
hydrophoneApiRouter.post('/createHydrophoneReadings', createHydrophoneReadings);
hydrophoneApiRouter.post('/createHydrophoneIntake', createHydrophoneIntake);
hydrophoneApiRouter.post('/deleteHydrophoneIntake', deleteHydrophoneIntake);
hydrophoneApiRouter.post('/updateLabels', updateLabels);
hydrophoneApiRouter.get('/getHydrophoneReadings', getHydrophoneReadings);
hydrophoneApiRouter.get('/getFixedPointsHydrophoneReadings', getFixedPointsHydrophoneReadings);
hydrophoneApiRouter.get('/getHydrophoneIntakes', getHydrophoneIntakes);
hydrophoneApiRouter.get('/getRecentHydrophoneDevices', getRecentHydrophoneDevices);
hydrophoneApiRouter.get('/getconfiguration', getconfiguration);
