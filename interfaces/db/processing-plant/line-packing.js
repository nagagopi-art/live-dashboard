import { logger } from "../../logger.js";
import { pool } from "../db_context.js";
import { driver } from "../neo4j_context.js";

export const createLinePackingSessionToDB = async (tenantId, locationId, lineId, productionOrder, farmName, lotNumber, tubNumber, abw, color, quality, netWeight,maxWeight,minWeight,units,totalBoxes) => {
    try {
        let sql = '';
        sql = `
        insert into iot.line_packing(tenant_id,location_id,line_id,production_order, farm_name, lot_number, tub_number, abw, color, quality,status,net_weight,max_weight,min_weight,units,total_boxes) 
        values('${tenantId}','${locationId}', '${lineId}',${productionOrder},'${farmName}','${lotNumber}',${tubNumber},${abw},'${color}','${quality}','OPEN',${netWeight},${maxWeight},${minWeight},'${units}',${totalBoxes})
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const getLinePackingLotFromDB = async (tenantId,locationId,lineId, status, offset, limit) => {
    try {
        let filter='';
        if(lineId){
            filter=` line_id='${lineId}' and `;
        }

        if(locationId){
            filter= filter + ` location_id='${locationId}' and `;
        }

        let countSessionRedinsgCount = ''
        if (status === 'CLOSED') {
            countSessionRedinsgCount = ',(select cast(count(1) as int) from iot.line_packing_readings where iot.line_packing_readings.session_id= line_packing.session_id) as "totalPackages"'
        }
        const sql = `
        select tenant_id AS "tenantId",location_id AS "locationId",line_id AS "lineId",session_id AS "sessionId",production_order AS "productionOrder", farm_name AS "farmName", lot_number AS "lotNumber", tub_number AS "tubNumber", abw, color, quality,status, net_weight AS netWeight,total_weight AS totalWeight,max_weight AS "maxWeight",min_weight AS "minWeight",units,total_boxes AS "totalBoxes",created_at AS "createdAt", updated_at AS "updatedAt",closed_at AS "closedAt"
        ${countSessionRedinsgCount}
         from iot.line_packing
        where ${filter} tenant_id='${tenantId}' and status='${status}'  order by updated_at,created_at desc offset ${offset} limit ${limit}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const createLinePackingReadingToDB = async (lineId, locationId, locationName, deviceId, sessionId, epoch, epochDate, weight, sequenceNumber,fault) => {
    try {
        let sql = '';
        sql = `
        insert into iot.line_packing_readings(session_id, line_id, location_id, location_name, device_id, weight, sequence_number, epoch, epoch_date,fault) 
        values(${sessionId},'${lineId}', '${locationId}','${locationName}','${deviceId}','${weight}',${sequenceNumber},${epoch},'${epochDate}',${fault})
        RETURNING id, session_id AS "sessionId", line_id AS "lineId", location_id AS "locationId", location_name AS "locationName", device_id AS "deviceId", weight, sequence_number AS "sequenceNumber",fault, epoch, epoch_date AS "epochDate", created_at AS "createdAt";
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getLinePackingSessionReadingsFromDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select id, session_id AS "sessionId", line_id AS "lineId", location_id AS "locationId", location_name AS "locationName", device_id AS "deviceId", weight, sequence_number AS "sequenceNumber",fault, epoch, epoch_date AS "epochDate", created_at AS "createdAt"
        from iot.line_packing_readings where session_id=${sessionId};
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const linkDeviceToLinePackingLotToDB = async (locationId,sessionId) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{id:"${locationId}"})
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

export const getLinePackingWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(ws:WeighingScale{deviceId:"${deviceId}"})<-[:HAS]-(wl:WeighingLocation)<-[:PLANTLINE_CONTAINS]-(pl:PlantLine)
        return  {locationId:wl.id,locationName:wl.name,sessionId:coalesce(wl.sessionId,0),lineId: pl.id}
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

export const getLinePackingSequenceNoFromDB = async (deviceId,sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "sequenceNumber" from iot.line_packing_readings where device_id='${deviceId}' and session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getLinePackingSessionDetailsFromDB = async (sessionId) => {
    try {
        const sql = `
        select tenant_id AS "tenantId",location_id AS "locationId",line_id AS "lineId",session_id AS "sessionId",production_order AS "productionOrder", farm_name AS "farmName", lot_number AS "lotNumber", tub_number AS "tubNumber", abw, color, quality,status, net_weight AS "netWeight",total_weight AS totalWeight,max_weight AS "maxWeight",min_weight AS "minWeight",units,total_boxes AS "totalBoxes",created_at AS "createdAt", updated_at AS "updatedAt",closed_at AS "closedAt"
        from iot.line_packing where session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const updatedLinePackingStatusStatusToDB = async (sessionId,totalWeight,status) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.line_packing set status='${status}',total_weight=${totalWeight}, updated_at=current_timestamp,closed_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getLatestLinePackingSessionRegingsFromDB = async (tenantId) => {
    try {
        
        const sql = `
        with rank_latest_record AS (
        select  session_id,weight ,sequence_number,row_number() over (PARTITION BY session_id ORDER BY sequence_number desc) as row_number   from iot.line_packing_readings where session_id in (
            select session_id from iot.line_packing where tenant_id='${tenantId}' and status='OPEN'
          )
        )
        select session_id AS "sessionId",sequence_number AS "sequenceNumber",weight from rank_latest_record where row_number=1
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

 