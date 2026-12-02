import express from 'express';
import { addRelationBetweenNodesToDB, createNodeInDB, createNodeWithRelationInDB, deletePondDailyConfigToDB, deletePondsFromScheduleRoutinePond, deleteRelationBetweenNodesToDB, deleteRoutineFromDB, getAlarmsFromDB, getDeviceIdUnderNodeHierarchyFromDB, getLeafNodesFromDB, getNodeHierarchyFromDB, getPondsRoutinesAndConfig, getPondsUnderFarmDB, getRoutinesFromDB, getScheduleRoutinePondFromDB, getScheduleRoutinesFromDB, getUserActivityFromDB, logUserActivityToDB, updateAlarmStatusToDB, updateDayFeedWeightInPondDailyConfigToDB, updateDeviationInPondDailyConfigToDB, updateEachSpinFeedInPondDailyConfigToDB, updateNodeToDB, upsertPondDailyConfigToDB, upsertRoutineToDB, upsertScheduleRoutinePondToDB, upsertScheduleRoutineToDB } from '../interfaces/db/bo.js';
import { logger } from '../interfaces/logger.js';
import { nanoid } from 'nanoid'

import { nodeTypeList, relationList } from '../enum.js';
import fetch from 'node-fetch';
const { Router } = express;

export const boApiRouter = Router();
const createNodeRelation = (async (request, response) => {
    try {
        let { parentNodeType, parentNodeId, nodeType, nodeRelation, properties } = request.body;
        if (!parentNodeId || !parentNodeType || !nodeType || !nodeRelation || !properties) {
            return response.status(400).send({ "message": "Missing required fields" });
        }
        if (nodeTypeList.indexOf(parentNodeType) < 0 || nodeTypeList.indexOf(nodeType) < 0 || relationList.indexOf(nodeRelation) < 0) {
            return response.status(400).send({ "error": `parentNodeType and nodeType should be of [${nodeTypeList.join(",")}]. childnoderelation should be one [${relationList.join(',')}]` });
        }
        //Save parent child and relation between them 

        let nodeId = nanoid();
        let reslut = await createNodeWithRelationInDB(parentNodeType, parentNodeId, nodeType, nodeId, nodeRelation, properties);
        return response.status(200).send({ "message": "Data saved successfully", data: reslut.properties || {} });

    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const createNode = (async (request, response) => {
    try {
        let { nodeType, properties } = request.body;
        if (!nodeType) {
            return response.status(400).send({ "message": "Missing required fields" });
        }
        if (nodeTypeList.indexOf(nodeType) < 0) {
            return response.status(400).send({ "error": `nodeType should be of [${nodeTypeList.join(",")}]` });
        }
        let nodeId = nanoid();
        let reslut = await createNodeInDB(nodeId, nodeType, properties);
        return response.status(200).send({ "message": "Data saved successfully", data: reslut.properties || {} });

    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const updateNode = (async (request, response) => {
    try {
        let { nodeId, properties, nodeType } = request.body;
        if (!nodeId || !properties || !nodeType) {
            return response.status(400).send({ "message": "Missing required fields" });
        }

        let result = await updateNodeToDB(nodeType, nodeId, properties);
        return response.status(200).send({ "message": "Data saved successfully", data: result.properties || {} });

    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});


const getNodeHierarchy = (async (request, response) => {
    try {
        let { nodeType, nodeId, hierarchyDepth } = request.query;
        if (nodeType === "") {
            response.status(400).send({ "message": "nodeType cant be empty" });
        }
        if (!nodeTypeList.indexOf(nodeType > -1)) {
            response.status(400).send({ "error": `nodeType should be of [${nodeTypeList.join(",")}]` });
        }
        let result = await getNodeHierarchyFromDB(nodeType, nodeId, hierarchyDepth || 10);
        response.status(200).send({ "message": "", data: result });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const addRelationBetweenNodes = (async (request, response) => {
    try {
        let { fromNodeType, fromNodeId, toNodeType, toNodeId, relation } = request.body;
        if (!fromNodeType || !fromNodeId || !toNodeType || !toNodeId || !relation) {
            return response.status(400).send({ "message": "Missing required fields" });
        }

        if (nodeTypeList.indexOf(fromNodeType) < 0 || nodeTypeList.indexOf(toNodeType) < 0 || relationList.indexOf(relation) < 0) {
            return response.status(400).send({ "error": `fromNodeType and toNodeId should be of [${nodeTypeList.join(",")}]. relation should be one [${relationList.join(',')}]` });
        }

        let result = await addRelationBetweenNodesToDB(fromNodeType, fromNodeId, toNodeType, toNodeId, relation);
        response.status(200).send({ "message": "", data: result });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const deleteRelationBetweenNodes = (async (request, response) => {
    try {
        let { fromNodeType, fromNodeId, toNodeType, toNodeId, relation } = request.body;
        if (!fromNodeType || !fromNodeId || !toNodeType || !toNodeId || !relation) {
            return response.status(400).send({ "message": "Missing required fields" });
        }

        if (nodeTypeList.indexOf(fromNodeType) < 0 || nodeTypeList.indexOf(toNodeType) < 0 || relationList.indexOf(relation) < 0) {
            return response.status(400).send({ "error": `fromNodeType and toNodeId should be of [${nodeTypeList.join(",")}]. relation should be one [${relationList.join(',')}]` });
        }

        let result = await deleteRelationBetweenNodesToDB(fromNodeType, fromNodeId, toNodeType, toNodeId, relation);
        response.status(200).send({ "message": "", data: result });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const upsertRoutine = (async (request, response) => {
    try {
        let { id, name, category = '', aeration = [], feeder = [] } = request.body;
        if (!name) {
            return response.status(400).send({ "message": "Missing required fields, name" });
        }
        let result = await upsertRoutineToDB(id, name, category, aeration, feeder);
        response.status(200).send({ "message": "success", data: { id: (result[0] || {}).id, ...request.body } });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});
const getRoutines = (async (_request, response) => {
    try {
        let result = await getRoutinesFromDB();
        response.status(200).send(result || []);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while getting data" });
    }
});
const upsertScheduleRoutine = (async (request, response) => {
    try {
        let { id, routineId, name, category = '', startDate, endDate } = request.body;
        if (!routineId || !name || !startDate || !endDate) {
            return response.status(400).send({ "message": "Missing required fields, routineId,name,category,startDate,endData" });
        }
        let result = await upsertScheduleRoutineToDB(id, routineId, name, category, startDate, endDate);
        response.status(200).send({ "message": "success", data: { id: (result[0] || {}).id, ...request.body } });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});
const getScheduleRoutines = (async (_request, response) => {
    try {
        let result = await getScheduleRoutinesFromDB();
        response.status(200).send(result || []);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while getting data" });
    }
});
const upsertScheduleRoutinePond = (async (request, response) => {
    try {
        let { scheduleRoutineId, add = [], del = [] } = request.body;
        if (scheduleRoutineId) {
            let saveCallArr = [];
            for (const item of add) {
                const { pondId, name = '' } = item;
                if (pondId) {
                    saveCallArr.push(upsertScheduleRoutinePondToDB(scheduleRoutineId, pondId, name))
                }
            }
            if (saveCallArr.length > 0) {
                await Promise.all(saveCallArr);
            }
        }
        if (del.length > 0) {
            let saveCallArr = [];
            for (const item of del) {
                if (item) {
                    saveCallArr.push(deletePondsFromScheduleRoutinePond(scheduleRoutineId, item))
                }
            }
            if (saveCallArr.length > 0) {
                await Promise.all(saveCallArr);
            }
        }

        response.status(200).send({ "message": "Saved successfully" });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const deleteRoutine = (async (request, response) => {
    try {
        let { id } = request.body;
        if (!id) {
            return response.status(400).send({ "message": "Missing required fields, id" });
        }
        let resutl = await deleteRoutineFromDB(id);

        response.status(200).send({ "message": "Saved successfully" });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const getScheduleRoutinePonds = (async (request, response) => {
    try {
        let { scheduleRoutineId } = request.query;
        if (!scheduleRoutineId) {
            return response.status(400).send({ "message": "Missing required scheduleRoutineId int the query string" });
        }
        let resutl = await getScheduleRoutinePondFromDB(scheduleRoutineId);
        response.status(200).send(resutl || []);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const upsertPondDailyConfig = (async (request, response) => {
    try {
        let { id, pondId, date, dayFeedWeight, eachSpinFeed, feedType, deviation = {} } = request.body;
        if (!pondId || !date || !dayFeedWeight || !eachSpinFeed || !feedType) {
            return response.status(400).send({ "message": "Missing required fields pondId, date, dayFeedWeight, eachSpinFeed, feedType" });
        }
        let resutl = await upsertPondDailyConfigToDB(id, pondId, date, dayFeedWeight, eachSpinFeed, feedType, deviation);
        response.status(200).send(request.body || {});
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const notifyRoutineChange = (async (request, response) => {
    try {
        let { nodeIds, nodeType } = request.body;
        if (!nodeIds || !nodeType) {
            return response.status(400).send({ "message": "Missing required fields nodeIds nodeType" });
        }
        let result = await getDeviceIdUnderNodeHierarchyFromDB(nodeType, nodeIds.split(','));
        let remoteRpcCallBody = [];
        for (const item of result) {
            let deviceId = item.get(0);
            remoteRpcCallBody.push({
                deviceId: deviceId.toUpperCase(),
                method: "updateRoutine",
                params: {
                    version: Date.now(),
                }
            })
        }
        const bulkRpcResponse = await fetch('http://localhost:5000/api/callBulkRpc', {
            method: 'post',
            body: JSON.stringify(remoteRpcCallBody),
            headers: { 'Content-Type': 'application/json' }
        });
        const bulkRpcResponseBody = await bulkRpcResponse.json();

        return response.status(bulkRpcResponse.status).send(bulkRpcResponseBody);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Internal server error" });
    }
});
const notifyConfigChange = (async (request, response) => {
    try {
        let { nodeIds, nodeType } = request.body;
        if (!nodeIds || !nodeType) {
            return response.status(400).send({ "message": "Missing required fields nodeIds nodeType" });
        }
        let result = await getDeviceIdUnderNodeHierarchyFromDB(nodeType, nodeIds.split(','));
        let remoteRpcCallBody = [];
        for (const item of result) {
            let deviceId = item.get(0);
            remoteRpcCallBody.push({
                deviceId: deviceId.toUpperCase(),
                method: "updateConfig",
                params: {
                    version: Date.now(),
                }
            })
        }
        const bulkRpcResponse = await fetch('http://localhost:5000/api/callBulkRpc', {
            method: 'post',
            body: JSON.stringify(remoteRpcCallBody),
            headers: { 'Content-Type': 'application/json' }
        });
        const bulkRpcResponseBody = await bulkRpcResponse.json();

        return response.status(bulkRpcResponse.status).send(bulkRpcResponseBody);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const getPondsRoutinesAndItsDailyConfig = (async (request, response) => {
    try {
        let { farmId, pondId = '', startDate, endDate } = request.query;
        if ((!farmId && !pondId) || !startDate || !endDate) {
            return response.status(400).send({ "message": "Missing required (farmId or pondId), startDate, endDate in query string" });
        }
        let pondIds = [];
        if (pondId) {
            pondIds = [pondId]
        }
        else {
            let resutl = await getPondsUnderFarmDB(farmId);
            pondIds = resutl.map(x => x.get(0)["id"]);
        }


        let reponseObj = { routines: [], dailyConfigs: [] }
        if (pondIds.length > 0) {
            let dailyRoutinesAndConfigData = await getPondsRoutinesAndConfig(pondIds, startDate, endDate);
            reponseObj = { routines: dailyRoutinesAndConfigData[0].rows, dailyConfigs: dailyRoutinesAndConfigData[1].rows }
        }
        response.status(200).send(reponseObj);

    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while getting data" });
    }
});
const updateDeviationInPondDailyConfig = (async (request, response) => {
    try {
        let { pondId, date, deviation } = request.body;
        if (!pondId || !date || !deviation) {
            return response.status(400).send({ "message": "Missing required pondId, date, deviation" });
        }
        let dailyPondConfigData = await updateDeviationInPondDailyConfigToDB(pondId, date, deviation)
        response.status(200).send(dailyPondConfigData);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const updateEachSpinFeedInPondDailyConfig = (async (request, response) => {
    try {
        let { pondId, date, eachSpinFeed } = request.body;
        if (!pondId || !date || !eachSpinFeed) {
            return response.status(400).send({ "message": "Missing required pondId, date, eachSpinFeed" });
        }
        let dailyPondConfigData = await updateEachSpinFeedInPondDailyConfigToDB(pondId, date, eachSpinFeed)
        response.status(200).send(dailyPondConfigData);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const updateDayFeedWeighInPondDailyConfig = (async (request, response) => {
    try {
        let { pondId, date, dayFeedWeight } = request.body;
        if (!pondId || !date || !dayFeedWeight) {
            return response.status(400).send({ "message": "Missing required pondId, date, eachSpinFeed" });
        }
        let dailyPondConfigData = await updateDayFeedWeightInPondDailyConfigToDB(pondId, date, dayFeedWeight)
        response.status(200).send(dailyPondConfigData);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const deletePondDailyConfig = (async (request, response) => {
    try {
        let { id } = request.body;
        if (!id) {
            return response.status(400).send({ "message": "Missing required id" });
        }
        await deletePondDailyConfigToDB(id);
        response.status(200).send({ "message": "data deleted" });
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const logUserActivity = (async (request, response) => {
    try {
        let { tenantId, userId, screenId, type, screenIdType = "" } = request.body;
        if (!tenantId || !userId || !screenId || !type) {
            return response.status(400).send({ "message": "Missing required fields tenantId,userId,  screenId,  type" });
        }
        let userActivitySaveResult = await logUserActivityToDB(tenantId, userId, screenId, type, screenIdType);
        response.status(200).send(userActivitySaveResult);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});


const getUserActivity = (async (request, response) => {
    try {
        let { tenantId, userId, startDate, endDate } = request.query;
        if (!tenantId || !userId || !startDate || !endDate) {
            return response.status(400).send({ "message": "Missing required fields tenantId,userId,startDate,endDate" });
        }
        startDate = new Date(startDate);
        endDate = new Date(endDate);
        let userActivityData = await getUserActivityFromDB(tenantId,userId, startDate.toISOString(), endDate.toISOString());
        response.status(200).send(userActivityData);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const getAlarms = (async (request, response) => {
    try {
        let { tenantId, deviceType, isOpen = true, startDate, endDate } = request.query;
        if (!tenantId || !startDate || !endDate) {
            return response.status(400).send({ "message": "Missing required fields tenantId,isOpen,startDate,endDate" });
        }
        startDate = new Date(startDate);
        endDate = new Date(endDate);
        let userActivityData = await getAlarmsFromDB(tenantId, deviceType, isOpen, startDate.toISOString(), endDate.toISOString());
        response.status(200).send(userActivityData);
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const updateAlarmStatus = (async (request, response) => {
    try {
        let { id, isOpen = true, category, remarks, subCategory, acknowledgeBy, priority } = request.body;
        if (!id || !category || !remarks) {
            return response.status(400).send({ "message": "Missing required fields id, isOpen, category, remarks,subCategory,acknowledgeBy,priority" });
        }
        await updateAlarmStatusToDB(id, isOpen, category, remarks, subCategory, acknowledgeBy, priority);
        response.status(200).send("Data seved succesfully");
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

const getLeafNodes = (async (request, response) => {
    try {
        let { parentNodeType = "", parentNodeFilters = {}, childNodeType = "", childNodeFilters = {} } = request.body;
        if (!parentNodeType || !childNodeType) {
            return response.status(400).send({ "message": "Missing required fields parentNodeType, childNodeType" });
        }
        let result = await getLeafNodesFromDB(parentNodeType, parentNodeFilters, childNodeType, childNodeFilters);
        response.status(200).send(result.map(x => x.get(0).properties));
    } catch (error) {
        logger.error(error);
        response.status(400).send({ "error": "Error while saving data" });
    }
});

boApiRouter.post('/createNodeRelation', createNodeRelation);
boApiRouter.post('/updateNode', updateNode);
boApiRouter.post('/addRelationBetweenNodes', addRelationBetweenNodes);
boApiRouter.post('/deleteRelationBetweenNodes', deleteRelationBetweenNodes);
boApiRouter.post('/getLeafNodes', getLeafNodes);

boApiRouter.post('/createNode', createNode);
boApiRouter.post('/upsertRoutine', upsertRoutine);
boApiRouter.post('/upsertScheduleRoutine', upsertScheduleRoutine);
boApiRouter.post('/upsertScheduleRoutinePond', upsertScheduleRoutinePond);
boApiRouter.delete('/deleteRoutine', deleteRoutine);
boApiRouter.post('/notifyRoutineChange', notifyRoutineChange);
boApiRouter.post('/notifyConfigChange', notifyConfigChange);
boApiRouter.post('/upsertPondDailyConfig', upsertPondDailyConfig);
boApiRouter.delete('/deletePondDailyConfig', deletePondDailyConfig);

boApiRouter.post('/updateDeviationInPondDailyConfig', updateDeviationInPondDailyConfig);
boApiRouter.post('/updateEachSpinFeedInPondDailyConfig', updateEachSpinFeedInPondDailyConfig);
boApiRouter.post('/updateDayFeedWeighInPondDailyConfig', updateDayFeedWeighInPondDailyConfig);
boApiRouter.post('/logUserActivity', logUserActivity);
boApiRouter.get('/getUserActivity', getUserActivity);
boApiRouter.get('/getNodesHierarchy', getNodeHierarchy);
boApiRouter.get('/getRoutines', getRoutines);
boApiRouter.get('/getScheduleRoutines', getScheduleRoutines);
boApiRouter.get('/getScheduleRoutinePonds', getScheduleRoutinePonds);
boApiRouter.get('/getPondsRoutinesAndItsDailyConfig', getPondsRoutinesAndItsDailyConfig);
boApiRouter.get('/getAlarms', getAlarms);
boApiRouter.post('/updateAlarmStatus', updateAlarmStatus);
