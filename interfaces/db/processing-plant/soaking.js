import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';
export const createSoakingSessionToDB = async (tenantId, locationId, unitId, tubNumber, saleOrder, sku, additives, soakTime) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_soaking(tenant_id,location_id,unit_id,tub_number,sale_order,sku,additives,soak_time,status) 
        values('${tenantId}','${locationId}', '${unitId}',${tubNumber},'${saleOrder}','${sku}','${additives}',${soakTime},'OPEN')
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const createSoakingLotsToSessionToDB = async (sessionId, lotNumber, count) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_soaking_lot(session_id,lot_number,count,created_at) 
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


export const startSoackingToDB = async (sessionId) => {
    try {
        let sql = `
        update iot.pp_soaking set soak_started_at=current_timestamp,status='LIVE',updated_at=current_timestamp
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


export const closeSoackingToDB = async (sessionId) => {
    try {
        let sql = `
        update iot.pp_soaking set status='CLOSED',updated_at=current_timestamp,closed_at=current_timestamp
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

export const isTubAllotedFromDb = async (unitId,tubNumber) => {
    try {
        let sql = `
        select 1 from iot.pp_soaking where  unit_id='${unitId}' and tub_number=${tubNumber} and status!='CLOSED'
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const linkSessionToWeighingScale = async (unitId, sessionId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(pu:PlantUnit{id:"${unitId}"})-[:PLANTUNIT_CONTAINS]->(s:SoakingSection)-[:SOAKINGSECTION_CONTAINS]->(wl:WeighingLocation)-[:HAS]->(ws:WeighingScale) SET wl.sessionId=${sessionId} return ws.deviceId AS deviceId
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


export const getSoakingSessionFromDB = async (unitId, status, offset, limit,startDate, endDate) => {
    try {
        let predicate = '';
        if (startDate && endDate) {
            predicate = predicate + ` closed_at::date>='${startDate}' and closed_at::date<='${endDate}' and `
        }

        if (status) {
            predicate = predicate + ` status='${status}' and `
        }
        const sql = `
        select session_id AS "sessionId", tenant_id AS "tenantId", location_id AS "locationId", unit_id AS "unitId", tub_number AS "tubNumber", sale_order AS "saleOrder", sku, additives, soak_started_at AS "soakStartedAt", soak_time AS "soakTime", status, created_at AS "createdAt", updated_at AS "updatedAt",closed_at AS "closedAt",
        coalesce((select sum(weight) from iot.pp_soaking_readings where pp_soaking_readings.session_id=pp_soaking.session_id),0) as "totalWeight"
        from iot.pp_soaking
        where ${predicate}  unit_id='${unitId}' order by created_at,updated_at desc offset ${offset} limit ${limit}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getSoakingSessionLotsFromDB = async (sessionId) => {
    try {

        let sql = `
        select id,session_id AS "sessionId", lot_number AS "lotNumber", count, created_at AS "createdAt", updated_at AS "updatedAt" from iot.pp_soaking_lot 
        where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getSoakingSessionReadingsFromDB = async (sessionId) => {
    try {
        let sql = `
        select id, session_id AS "sessionId", unit_id AS "unitId",weight, lot_number AS "lotNumber",device_id as "deviceId",location_id AS "locationId",location_name AS "locationName", count, epoch,epoch_date AS "epochDate", created_at AS "createdAt",updated_at AS "updatedAt",sequence_number AS "sequenceNumber" from iot.pp_soaking_readings 
        where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const createSoakingSessionReadingsToDB = async (unitId,sessionId, weight, epoch, epochDate, sequenceNumber, deviceId, locationId, locationName) => {
    try {
        let sql = `
        insert into iot.pp_soaking_readings(unit_id,session_id,device_id,location_id,location_name,weight,sequence_number,epoch,epoch_date)
        values('${unitId}',${sessionId},'${deviceId}','${locationId}','${locationName}',${weight},${sequenceNumber},${epoch},'${epochDate}')
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateSessionReadingLotDetailsToDB = async (id, lotNumber, count) => {
    try {
        let sql = `
        update iot.pp_soaking_readings set lot_number='${lotNumber}',count=${count},updated_at=current_timestamp
        where id=${id}
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getSoakingWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(ws:WeighingScale{deviceId:"${deviceId}"})<-[:HAS]-(wl:WeighingLocation)-[]-()<-[:PLANTUNIT_CONTAINS]-(pu:PlantUnit)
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


export const getSoakingSequenceNoFromDB = async (deviceId, sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "seqNo" from iot.pp_soaking_readings where device_id='${deviceId}' and session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}