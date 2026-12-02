import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';

export const createPackingLotToDB = async (tenantId, locationId, unitId, noOfBags, stockType, customerPO, productSKU, productCategory, traceabilityCode, packingStyle, netWeight, minWeight, maxWeight) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_packing(tenant_id,location_id,unit_id,no_of_bags,stock_type,customer_po,product_sku,product_category,traceability_Code,packing_style,net_weight,min_weight,max_weight ) 
        values('${tenantId}','${locationId}', '${unitId}','${noOfBags}','${stockType}','${customerPO}','${productSKU}','${productCategory}','${traceabilityCode}','${packingStyle}',${netWeight},'${minWeight}',${maxWeight})
        RETURNING session_id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const resetPackingLotToDB = async (sessionId) => {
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

export const createPackingLotReadingToDB = async (unitId, deviceId, lotNumbers, sessionId, locationId, locationName, epoch, time, epochDate, weight, totalWeight, sequenceNumber, fault, minWeight, maxWeight) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_packing_reading(unit_id,device_id, lot_numbers,session_id, location_id, location_name,epoch, time,epoch_date, weight, total_weight, sequence_number, fault,min_weight, max_weight) 
        values('${unitId}','${deviceId}','${lotNumbers}',${sessionId},'${locationId}','${locationName}',${epoch},'${time}','${epochDate}',${weight},${totalWeight},${sequenceNumber},${fault},${minWeight},${maxWeight})
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const createGlazingReadingToDB = async (unitId, deviceId, sessionId, locationId, locationName, epoch, epochDate, sequenceNumber, fault, frozenWeight, deglazedWeight, glazePercentage, duration, productSKU) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_packing_glazing_reading(unit_id,  device_id, session_id, location_id, location_name, frozen_weight, de_glazed_weight, glaze_percentage, fault, duration, sequence_number,product_sku, epoch, epoch_date, created_at) 
        values('${unitId}','${deviceId}',${sessionId},'${locationId}','${locationName}',${frozenWeight},${deglazedWeight},${glazePercentage},${fault},${duration},${sequenceNumber},'${productSKU}',${epoch},'${epochDate}',current_timestamp)
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingLotFromDB = async (unitId, status, offset, limit, startDate, endDate) => {
    try {

        let countSessionRedinsgCount = ''
        if (status === 'CLOSED') {
            countSessionRedinsgCount = ',(select cast(count(1) as int) from iot.pp_packing_reading where iot.pp_packing_reading.session_id= pp_packing.session_id) as "totalPackages"'
        }
        let predicate = '';
        if (startDate && endDate) {
            predicate = predicate + ` closed_at::date>='${startDate}' and closed_at::date<='${endDate}' and `
        }

        const sql = `
        select tenant_id AS "tenantId",location_id AS "locationId",unit_id AS "unitId",session_id AS "sessionId", lot_numbers AS "lotNumbers",stock_type AS "stockType", customer_po AS "customerPO", product_sku AS "productSKU", product_category AS "productCategory", traceability_Code AS "traceabilityCode", packing_style AS "packingStyle", no_of_bags AS "noOfBags", net_weight AS "netWeight", min_weight AS "minWeight", max_weight AS "maxWeight", status, created_at AS "createdAt",closed_at AS "closedAt", updated_at AS "updatedAt"
        ${countSessionRedinsgCount}
         from iot.pp_packing
        where ${predicate} status='${status}' and unit_id='${unitId}' order by updated_at desc offset ${offset} limit ${limit}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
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

export const getPackingSequenceNoFromDB = async (deviceId, sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "sequenceNumber" from iot.pp_packing_reading where device_id='${deviceId}' and session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingMinMaxWeightsFromDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select min_weight AS "minWeight",max_weight AS "maxWeight",lot_numbers AS "lotNumbers",product_sku as "productSKU" from iot.pp_packing where session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingLotReadingsFromDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select id,unit_id AS "unitId",device_id AS "deviceId", session_id AS "sessionId", location_id AS "locationId", location_name AS "locationName", time, weight, total_weight AS "totalWeight", sequence_number AS "sequenceNumber", fault,min_weight AS "minWeight",max_weight AS "maxWeight", epoch, epoch_date AS "epochDate"
        from iot.pp_packing_reading where session_id=${sessionId};
        
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingLotWeighingLocationFromDB = async (id) => {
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

export const linkDeviceToPackingLotToDB = async (id, sessionId) => {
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

export const unLinkDeviceToPackingLotToDB = async (id) => {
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

export const updatedPackingLotStatusToDB = async (sessionId, status) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.pp_packing set status='${status}',updated_at=current_timestamp,closed_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updatedPackingInfoToDB = async (sessionId, minWeight, maxWeight, lotNumbers) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.pp_packing set min_weight=${minWeight},max_weight=${maxWeight},lot_numbers='${lotNumbers}',updated_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getPackingWeighingLocationsForLotFromDB = async (sessionId) => {
    const session = driver.session()
    try {
        let query = `
                MATCH (n:WeighingLocation{sessionId:${sessionId}}) RETURN count(n) as c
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

export const getPackingSessionConnectedDevicesFromDB = async (sessionId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(n:WeighingLocation{sessionId:${sessionId}})-[:HAS]->(ws:WeighingScale) return ws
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


export const getPackingMetricsFromDB = async (unitId, start, end) => {
    try {
        let sql = '';
        sql = `
        select round(sum(weight)) as weight,round(count(1)) as "noOfbags" from iot.pp_packing_reading where unit_id='${unitId}' and created_at>='${start}' and created_at<='${end}';
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getGlazingReadingFromDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select id, unit_id AS "unitId", product_sku AS "productSKU", device_id AS "deviceId", session_id, location_id AS "locationId", location_name AS "locationName", frozen_weight AS "frozenWeight", de_glazed_weight AS "deglazedWeight", glaze_percentage AS "glazePercentage", fault, duration, sequence_number AS "sequenceNumber", epoch, epoch_date AS "epochDate", created_at AS "createdAt" 
        from  iot.pp_packing_glazing_reading where session_id=${sessionId};
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}