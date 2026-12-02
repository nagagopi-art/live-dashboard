import { StringifyNeo4jJson, generateNeo4jProps } from '../../utils.js';
import { logger } from '../logger.js';
import { driver } from './neo4j_context.js';
import { pool } from './db_context.js'

export const createNodeWithRelationInDB = async (parentnodetype, parentnodeId, nodeType, nodeid, nodeRelation, properties) => {
    const session = driver.session()
    try {
        let setProps = generateNeo4jProps(properties);
        let query = `
                MATCH(p:${parentnodetype}{id:"${parentnodeId}"}) 
                MERGE(c:${nodeType}{id:"${nodeid}"})
                ON CREATE SET ${setProps},c.createdAt=datetime()
                MERGE (p)-[rel:${nodeRelation}]->(c)
                RETURN c
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records.length > 0 ? reslut.records[0].get(0) : [];
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const createNodeInDB = async (nodeId, nodeType, properties) => {
    const session = driver.session()
    try {
        let setProps = generateNeo4jProps(properties);
        let query = `
                MERGE(c:${nodeType}{id:"${nodeId}"})
                ON CREATE SET ${setProps},c.createdAt=datetime()
                RETURN c
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records.length > 0 ? reslut.records[0].get(0) : [];
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const updateNodeToDB = async (childnodetype, childnodeid, properties) => {
    const session = driver.session()
    try {
        let setProps = generateNeo4jProps(properties);
        let query = `
                MATCH(c:${childnodetype}{id:"${childnodeid}"})
                SET ${setProps},c.updatedAt=datetime()
                RETURN c
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records.length > 0 ? reslut.records[0].get(0) : [];
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const getNodeHierarchyFromDB = async (nodetype, nodeid, hierarchyDepth) => {
    const session = driver.session()
    try {
        let query = `
            MATCH path=(p:${nodetype}{${nodeid ? "id:" + "\"" + nodeid + "\"" : ""}})-[*0..${hierarchyDepth}]->(n) 
            return  n,relationships(path) AS rel
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const addRelationBetweenNodesToDB = async (fromNodeType, fromNodeId, toNodeType, toNodeId, relation) => {
    const session = driver.session()
    try {
        let query = `
            MATCH(p:${fromNodeType}{id:"${fromNodeId}"})
            MATCH(c:${toNodeType}{id:"${toNodeId}"})
            MERGE (p)-[:${relation}]->(c)
            RETURN p,c
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const deleteRelationBetweenNodesToDB = async (fromNodeType, fromNodeId, toNodeType, toNodeId, relation) => {
    const session = driver.session()
    try {
        let query = `
            MATCH(p:${fromNodeType}{id:"${fromNodeId}"})-[rel:${relation}]-(c:${toNodeType}{id:"${toNodeId}"})
            DELETE rel
            RETURN 1
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const getPondsUnderFarmDB = async (farmId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(f:Farm{id:"${farmId}"})-[*]->(p:Pond) return distinct {id:p.id}
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}

export const upsertRoutineToDB = async (id, name, category, aeration, feeder) => {
    try {
        let sql = '';
        if (!id) {
            //Create new record
            sql = `
                insert into bo.routine(name, category, aeration, feeder, is_active)
                values('${name}','${category}','${JSON.stringify(aeration)}','${JSON.stringify(feeder)}',true)
                RETURNING id;
                `;
        }
        else {
            //update new record
            sql = `
                update bo.routine set name='${name}',category='${category}',aeration='${JSON.stringify(aeration)}',feeder='${JSON.stringify(feeder)}',updated_at=current_timestamp
                where id=${id};     
                `;
        }
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }

}

export const getRoutinesFromDB = async () => {
    try {
        let sql = '';

        //update new record
        sql = `
        select id,name,category,aeration,feeder,is_active as "isActive",created_at as "createdAt",updated_at as "updatedAt" from bo.routine where is_active=true;
                `;

        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }

}

export const upsertScheduleRoutineToDB = async (id, routineId, name, category, startDate, endDate) => {
    try {
        let sql = '';
        if (!id) {
            //Create new record
            sql = `
                insert into bo.schedule_routine(routine_id,name, category, start_date, end_data ,is_active)
                values(${routineId},'${name}','${category}','${startDate}','${endDate}',true)
                RETURNING id;
                `;
        }
        else {
            //update new record
            sql = `
                update bo.schedule_routine set routine_id=${routineId},name='${name}',category='${category}',start_date='${startDate}',end_data='${endDate}',updated_at=current_timestamp
                where id=${id}
                `;
        }
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const upsertScheduleRoutinePondToDB = async (scheduleRoutineId, pondId, name) => {
    try {
        let sql = `
                insert into bo.schedule_routine_pond(schedule_routine_id,pond_id,name)
                values(${scheduleRoutineId},'${pondId}','${name}')
                ON CONFLICT on constraint  schedule_routine_pond_schedule_routine_id_pond_id
                DO nothing  RETURNING id;
                `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;

    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const deletePondsFromScheduleRoutinePond = async (scheduleRoutineId, pondId) => {
    try {

        let sql = `
            DELETE from bo.schedule_routine_pond where  schedule_routine_id=${scheduleRoutineId} and pond_id='${pondId}';
                `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const getScheduleRoutinesFromDB = async () => {
    try {
        let sql = `
                select id,name,category,routine_id AS "routineId",start_date as "startDate",end_data as "endData",is_active as "isActive",created_at as "createdAt",updated_at as "updatedAt"  from bo.schedule_routine;
                `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getScheduleRoutinePondFromDB = async (scheduleRoutineId) => {
    try {
        let sql = `
        select id,schedule_routine_id as "scheduleRoutineId",pond_id as "pondId",name,created_at AS "createdAt" FROM bo.schedule_routine_pond where schedule_routine_id=${scheduleRoutineId};
                `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const deleteRoutineFromDB = async (routineId) => {
    try {
        let sql = `
        UPDATE bo.routine set is_active=false where id=${routineId}
                `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const upsertPondDailyConfigToDB = async (id, pondId, date, dayFeedWeight, eachSpinFeed, feedType, deviation) => {
    try {
        let sql = ''
        if (!id) {
            sql = `
                insert into bo.pond_daily_config(pond_id, date, day_feed_weight, each_spin_feed, feed_type,deviation)
                values('${pondId}','${date}',${dayFeedWeight},${eachSpinFeed},'${feedType}','${JSON.stringify(deviation)}')
                ON CONFLICT on constraint  pond_daily_config_pond_id_date
                DO update set day_feed_weight = EXCLUDED.day_feed_weight, each_spin_feed=EXCLUDED.each_spin_feed,feed_type=EXCLUDED.feed_type
                RETURNING id;
        `;
        }
        else {
            sql = `
            UPDATE bo.pond_daily_config set pond_id='${pondId}',date='${date}',day_feed_weight=${dayFeedWeight},each_spin_feed=${eachSpinFeed},feed_type='${feedType}',deviation='${JSON.stringify(deviation)}',updated_at=current_timestamp;
            `
        }
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getDeviceIdUnderNodeHierarchyFromDB = async (nodeType, nodeIds) => {
    const session = driver.session()
    try {
        let query = '';
        if (nodeType === 'AeratorLocation') {
            query = `
                    MATCH (al:AeratorLocation)<-[:OPERATES]-(s:StarterLocation)-[rel:HAS]->(str:Starter)
                    where al.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
                    WITH distinct str.deviceId as deviceId, COLLECT(al.port) as port
                    RETURN  deviceId  AS deviceId
                    `;
        }
        else if (nodeType === 'Feeder') {
            query = `
            MATCH (f:Feeder)
            where f.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
            RETURN f.deviceId AS deviceId
                    `;
        }
        else {
            query = `
            MATCH(p:${nodeType})-[*]->(:AeratorLocation)<-[:OPERATES]-(:StarterLocation)-[:HAS]->(s:Starter)
            where p.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
            RETURN distinct  s.deviceId as deviceId
            UNION ALL
            MATCH (p:${nodeType})-[*]->(f:Feeder)
            where p.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
            RETURN distinct f.deviceId AS deviceId
            UNION ALL
            MATCH (p:${nodeType})-[*]->(ab:AquaBot)
            where p.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
            RETURN distinct ab.deviceId AS deviceId
            UNION ALL
            MATCH (p:${nodeType})-[*]->(do:DO)
            where p.id in [${nodeIds.map(x => `\"${x}\"`).join(',')}]
            RETURN distinct do.deviceId AS deviceId
                    `;
        }

        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        throw error;
    }
    finally {
        session.close();
    }
}

export const getPondsRoutinesAndConfig = async (pondIds, startDate, endDate) => {
    try {
        let poindStr = pondIds.map(x => `'${x}'`).join(',');

        let sql = `
            ------------------routines query -----------------------------------------------
            with filtered_routines as (
                select id,name,category,routine_id,start_date,end_data from bo.schedule_routine where (start_date <= '${endDate}' or end_data<='${endDate}') and end_data>'${startDate}'
                ),
                     filterd_data as (
                                  select r.id as "routineId", r.name as "routineName",r.category as "routineCategory",
                    fr.id as "scheduleRoutineId",fr.name as "scheduleRoutineName",fr.category as "scheduleRoutineCategory",fr.start_date AS "scheduleRoutineStartDate",fr.end_data as "scheduleRoutineEndDate",
                    srp.id as "scheduleRoutineId",srp.pond_id AS "pondId"
                    from filtered_routines fr
                    INNER JOIN bo.routine r on fr.routine_id=r.id
                    INNER JOIN bo.schedule_routine_pond srp on fr.id=srp.schedule_routine_id
                ) select *from filterd_data where "pondId" in (${poindStr});
            ------------------Daily config query -----------------------------------------------
            select pond_id as "pondId",date,day_feed_weight as "dayFeedWeight",each_spin_feed as "eachSpinFeed",coalesce(aeration_percentage,0) as "aerationPercentage",coalesce(feed_dispensed,0) as "feedDispensed",coalesce(min_do,0) as minDo,created_at as "createdAt",deviation  
            from bo.pond_daily_config where date>='${startDate}' and date<='${endDate}' and pond_id in (${poindStr})

        `;
        let reslut = await pool.query(sql, [])
        return reslut;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateDeviationInPondDailyConfigToDB = async (pondId, date, deviation) => {
    try {
        let sql = `
        update bo.pond_daily_config set deviation='${JSON.stringify(deviation)}' where pond_id='${pondId}' and date='${date}'
        RETURNING id;
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const updateEachSpinFeedInPondDailyConfigToDB = async (pondId, date, eachSpinFeed) => {
    try {
        let sql = `
        update bo.pond_daily_config set each_spin_feed=${eachSpinFeed} where pond_id='${pondId}' and date='${date}'
        RETURNING id;
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const updateDayFeedWeightInPondDailyConfigToDB = async (pondId, date, dayFeedWeight) => {
    try {
        let sql = `
        update bo.pond_daily_config set day_feed_weight=${dayFeedWeight} where pond_id='${pondId}' and date='${date}'
        RETURNING id;
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const deletePondDailyConfigToDB = async (id) => {
    try {
        let sql = `
        delete from bo.pond_daily_config where id=${id}
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const logUserActivityToDB = async (tenantId,userId, screenId, type, screenIdType) => {
    try {
        let sql = `
        insert into bo.user_activity(tenant_id,user_id, screen_id, type,screen_id_type) values('${tenantId}','${userId}', '${screenId}', '${type}','${screenIdType}')
        RETURNING id;
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getUserActivityFromDB = async (tenantId,userId, startDate, endDate) => {
    try {
        let sql = `
        select id,user_id AS "userId",screen_id AS "screenId",screen_id_type AS "screenIdType",type, create_at AS "createAt" from bo.user_activity where tenant_id='${tenantId}' and user_id='${userId}' and create_at>='${startDate}' and create_at<='${endDate}'
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const insertFaultsToDB = async (faults) => {
    try {
        let sql = `
        insert into bo.alarm(tenant_id,device_type,device_id,location_id, pond_id, type, epoch, epoch_date)
        VALUES`+ faults.map(x => {
            return `('${x.tenantId}','${x.deviceType || ''}','${x.deviceId || ''}','${x.locationId || ''}','${x.pondId || ''}','${x.type}',${x.epoch},'${x.epochDate}')`;
        }).join(',');
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
    }
}

export const getAlarmsFromDB = async (tenantId,deviceType, isOpen, startDate, endDate) => {
    try {
        const deviceFilter = deviceType ? `device_type='${deviceType}' and ` : ""
        let sql = `
        select id,device_type AS "deviceType", device_id AS "deviceId", location_id AS "locationId", pond_id AS "pondId", type, epoch, epoch_date AS "epochDate",category,remarks,sub_category AS "subCategory",acknowledge_by AS "acknowledgeBy",priority,created_at AS "createdAt", updated_at AS "updatedAt",is_open AS "isOpen" from bo.alarm
         where tenant_id='${tenantId}' and ${deviceFilter} is_open=${isOpen} and created_at::date>='${startDate}'::date and created_at::date<='${endDate}'::date
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateAlarmStatusToDB = async (id, isOpen, category, remarks, subCategory, acknowledgeBy, priority) => {
    try {
        let sql = `
        update bo.alarm set category='${category}',remarks='${remarks}',is_open=${isOpen},updated_at=current_timestamp,sub_category='${subCategory}',acknowledge_by='${acknowledgeBy}',priority='${priority}' where id=${id}
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

// let query = `
//             MATCH path=(p:${nodetype}{${nodeid ? "id:" + "\"" + nodeid + "\"" : ""}})-[*0..${hierarchyDepth}]->(n) 
//             return  n,relationships(path) AS rel
//         `;
export const getLeafNodesFromDB = async (parentNodeType,parentNodeFilters,childNodeType,childNodeFilters) => {
    const session = driver.session()
    try {
        let pnodeFilter=StringifyNeo4jJson(parentNodeFilters);
        let childNodeFilter=StringifyNeo4jJson(childNodeFilters);
        
        let query = `
        MATCH path=(p:${parentNodeType}${pnodeFilter})-[*]->(c:${childNodeType}${childNodeFilter})  return c
        `;
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
    finally {
        session.close();
    }
}
