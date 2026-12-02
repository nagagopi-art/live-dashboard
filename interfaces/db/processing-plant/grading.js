import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';

export const createGradingSessionToDB = async (tenantId, locationId, unitId,lotNumberId, lotNumber) => {
    try {
        const sql = `
        insert into iot.pp_grading(tenant_id,location_id,unit_id,lot_id,lot_name,status)
        values('${tenantId}','${locationId}', '${unitId}',${lotNumberId},'${lotNumber}','OPEN')
        RETURNING session_id AS "sessionId";
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const importGradeToDB = async (tenantId, locationId, unitId,lotNumberId, lotNumber, crateWeight) => {
    try {
        const sql = `
        insert into iot.pp_grading(tenant_id,location_id,unit_id,lot_id,lot_name,status,crate_weight,updated_at,closed_at)
        values('${tenantId}','${locationId}', '${unitId}',${lotNumberId},'${lotNumber}','CLOSED',${crateWeight},current_timestamp,current_timestamp)
        RETURNING session_id AS "sessionId";
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getGradingSessionFromDB = async (unitId,status, offset, limit,startDate, endDate ) => {
    try {
        let predicate = '';
        if (startDate && endDate) {
            predicate = predicate + ` closed_at::date>='${startDate}' and closed_at::date<='${endDate}' and `
        }

        if (status) {
            predicate = predicate + ` status='${status}' and `
        }

        const sql = `
        select tenant_id AS "tenantId",location_id AS "locationId",unit_id AS "unitId",session_id AS "sessionId",lot_id AS "lotId",lot_name as "lotName",crate_weight AS "crateWeight",status,is_committed AS "isCommitted",committed_at AS "committedAt",created_at as "createdAt",updated_at AS "updatedAt",closed_at AS "closedAt" from iot.pp_grading
        where ${predicate} unit_id='${unitId}' order by updated_at desc offset ${offset} limit ${limit}
       `;
        const reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const createGradingSessionGradesToDB = async (sessionId, count, uniformity_ratio) => {
    try {
        const sql = `
        insert into iot.pp_grading_grades(session_id,count,uniformity_ratio)
        values(${sessionId},${count},${uniformity_ratio})
        RETURNING id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getGradingSessionGradesFromDB = async (sessionId) => {
    try {
        const sql = `
        select id,session_id AS "sessionId",count,uniformity_ratio AS "uniformityRatio",created_at AS "createdAt" from iot.pp_grading_grades where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const createGradingSessionReadingsToDB = async (unitId,deviceId, sessionId, weight, crates, sequenceNumber, locationId, locationName, epoch, epochDate) => {
    try {
        const sql = `
        insert into iot.pp_grading_readings(unit_id,device_id,session_id,weight,crates,sequence_number,location_id,location_name,epoch,epoch_date)
        values('${unitId}','${deviceId}',${sessionId},${weight},${crates},${sequenceNumber},'${locationId}','${locationName}',${epoch},'${epochDate}')
        RETURNING id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const createImportGradingSessionReadingsToDB = async (deviceId, sessionId, weight, crates, sequenceNumber, locationId, locationName, epoch, epochDate, count, saleOrder, productSku) => {
    try {
        const sql = `
        insert into iot.pp_grading_readings(device_id,session_id,weight,crates,sequence_number,location_id,location_name,epoch,epoch_date,count,sale_order,product_sku)
        values('${deviceId}',${sessionId},${weight},${crates},${sequenceNumber},'${locationId}','${locationName}',${epoch},'${epochDate}',${count},'${saleOrder}','${productSku}')
        RETURNING id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getGradingSessionReadingsFromDB = async (sessionId) => {
    try {
        const sql = `
        select id,unit_id AS "unitId",session_id AS "sessionId",count,weight,crates,sale_order AS "saleOrder",product_sku AS "productSku",created_at AS "createdAt",sequence_number AS "sequenceNumber",location_id AS "locationId",location_name AS "locationName",epoch,epoch_date AS "epochDate",device_id AS "deviceId" from iot.pp_grading_readings where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getGradingWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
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

export const getGradingSequenceNoFromDB = async (deviceId, sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "sequenceNumber" from iot.pp_grading_readings where device_id='${deviceId}' and session_id='${sessionId}' limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getGradingLotNumber = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select lot_name AS "lotNumber",lot_id AS "lotId" from iot.pp_grading where session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getGradingWeighingLocationFromDB = async (id) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{id:"${id}"}) RETURN n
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

export const linkDeviceToGradingAreaToDB = async (id, sessionId) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{id:"${id}"})
                SET n.sessionId=${sessionId}
                RETURN n;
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

export const unLinkDeviceToGradingAreaToDB = async (id) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{id:"${id}"})
                SET n.sessionId=0 
                RETURN n;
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


export const getGradingWeighingLocationsForLotFromDB = async (sessionId) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{sessionId:${sessionId}}) RETURN count(n) as c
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

export const updatedGradingStatusToDB = async (sessionId, status) => {
    try {
        const sql = `
        UPDATE iot.pp_grading set status='${status}',updated_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const overrideCratesAndCountToDB = async (readingsRowId, crates, count) => {
    try {
       const sql = `
        UPDATE iot.pp_grading_readings set crates='${crates}',count=${count} where id=${readingsRowId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateProductSkuAndSaleOrderToDB = async (sessionId, count, productSku, saleOrder) => {
    try {
        const sql = `
        UPDATE iot.pp_grading_readings set product_sku='${productSku}',sale_order='${saleOrder}' where session_id=${sessionId} and count=${count}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const updateGradingSessionStatusToDB = async (sessionId, crateWeight, status) => {
    try {
        const sql = `
        UPDATE iot.pp_grading set status='${status}',crate_weight=${crateWeight},updated_at=current_timestamp,closed_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const resetGradingSessionToDB = async (sessionId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH (n:WeighingLocation{sessionId:${sessionId}}) 
        SET n.sessionId=0
        RETURN n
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


export const getGradingSessionLinkedWeigingDevicesFromDB = async (sessionId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH (n:WeighingLocation{sessionId:${sessionId}})-[:HAS]->(w:WeighingScale)
        RETURN collect(w.deviceId) AS devices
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
