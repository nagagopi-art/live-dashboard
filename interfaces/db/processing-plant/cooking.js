import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';
export const createCookingSessionToDB = async (tenantId, locationId, unitId, saleOrder, sku) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_cooking(tenant_id,location_id,unit_id,sale_order,sku,status,started_at) 
        values('${tenantId}','${locationId}', '${unitId}','${saleOrder}','${sku}','OPEN',current_timestamp)
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const createCookingToSessionToDB = async (sessionId, lotNumber, count) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_cooking_lot(session_id,lot_number,count,created_at) 
        values(${sessionId},'${lotNumber}', ${count},current_timestamp)
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}




export const closeCookingToDB = async (sessionId) => {
    try {
        let sql = `
        update iot.pp_cooking set status='CLOSED',updated_at=current_timestamp,closed_at=current_timestamp
        where session_id=${sessionId}
        RETURNING session_id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}



export const linkCookingSessionToWeighingScale = async (unitId, sessionId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(pu:PlantUnit{id:"${unitId}"})-[:PLANTUNIT_CONTAINS]->(s:CookingSection)-[:COOKINGSECTION_CONTAINS]->(tl:ThermoSenseLocation)-[:HAS]->(td:ThermoSenseDevice) SET tl.sessionId=${sessionId} return td.deviceId AS deviceId
        `;
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        throw error;
    }
    finally {
        session.close();
    }
}


export const getCookingSessionsFromDB = async (unitId, status, offset, limit, startDate, endDate) => {
    try {
        let predicate = ''

        if (startDate && endDate) {
            predicate = predicate + `closed_at::date>='${startDate}' and closed_at::date<='${endDate}' and `
        }

        if (status) {
            predicate = predicate + ` status='${status}' and`
        }

        let sql = `
        select session_id AS "sessionId", tenant_id AS "tenantId", location_id AS "locationId", unit_id AS "unitId",  sale_order AS "saleOrder", sku, status,started_at AS "startedAt",closed_at AS "closedAt", created_at AS "createdAt", updated_at AS "updatedAt"
        from iot.pp_cooking
        where ${predicate}  unit_id='${unitId}' order by created_at,updated_at desc offset ${offset} limit ${limit}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getCookingSessionLotsFromDB = async (sessionId) => {
    try {

        let sql = `
        select id,session_id AS "sessionId", lot_number AS "lotNumber", count, created_at AS "createdAt", updated_at AS "updatedAt" from iot.pp_cooking_lot 
        where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getCookingSessionReadingsFromDB = async (sessionId) => {
    try {
        let sql = `
        select session_id AS sessionId, unit_id AS "unitId", device_id AS "deviceId", location_id AS "locationId", location_name AS "locationName", sequence_number AS "sequenceNumber", epoch, epoch_date AS "epochDate", temperature, temperature_type AS "temperatureType", temperature_fault AS "temperatureFault", periodic_check_fault AS "periodicCheckFault", created_at AS "createdAt" from iot.pp_cooking_readings 
        where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const createCookingSessionReadingsToDB = async (unitId, sessionId, temperature, temperatureType, temperatureFault, periodicCheckFault, epoch, epochDate, sequenceNumber, deviceId, locationId, locationName) => {
    try {
        let sql = `
        insert into iot.pp_cooking_readings(unit_id,session_id,device_id,location_id,location_name,temperature,temperature_type,temperature_fault,periodic_check_fault,sequence_number,epoch,epoch_date)
        values('${unitId}',${sessionId},'${deviceId}','${locationId}','${locationName}',${temperature},${temperatureType},${temperatureFault},${periodicCheckFault},${sequenceNumber},${epoch},'${epochDate}')
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}



export const getCookingWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(ws:ThermoSenseDevice{deviceId:"${deviceId}"})<-[:HAS]-(wl:ThermoSenseLocation)-[]-()<-[:PLANTUNIT_CONTAINS]-(pu:PlantUnit)
        return  {locationId:wl.id,locationName:wl.name,sessionId:coalesce(wl.sessionId,""),unitId: pu.id}
        `;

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


export const getCookingSequenceNoFromDB = async (deviceId, sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "seqNo" from iot.pp_cooking_readings where device_id='${deviceId}' and session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}