import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';
export const createInwardLotToDB = async (tenantId, locationId, unitId, lotNumber, name, weightFromGate, countAtFarmGate, traysReceivedFromFarm) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_inward(tenant_id,location_id,unit_id,lot_number,name, weight_from_gate, count_at_farm_gate, trays_received_from_farm) 
        values('${tenantId}','${locationId}', '${unitId}','${lotNumber}','${name}',${weightFromGate},${countAtFarmGate},${traysReceivedFromFarm})
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const importInwardLotToDB = async (tenantId, locationId, unitId, lotNumber, name, weightFromGate, countAtFarmGate, traysReceivedFromFarm, verifiedWeight, verifiedNetWeight, verifiedCount, verifiedNoOfTrays) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_inward(tenant_id,location_id,unit_id,status,lot_number,name, weight_from_gate, count_at_farm_gate, trays_received_from_farm,verified_weight,verified_net_weight,verified_count,verified_no_of_trays,created_at,updated_at,lot_start_time,lot_end_time,closed_at) 
        values('${tenantId}','${locationId}', '${unitId}','CLOSED','${lotNumber}','${name}',${weightFromGate},${countAtFarmGate},${traysReceivedFromFarm},${verifiedWeight},${verifiedNetWeight},${verifiedCount},${verifiedNoOfTrays},current_timestamp,current_timestamp,current_timestamp,current_timestamp,current_timestamp)
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const importInwardLotReadingsToDB = async (unitId, sessionId, time, weight, totalWeight, verifiedNoOfTrays, epoch, epochDate, sequenceNumber) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_inward_reading(unit_id,session_id,time,weight,total_weight,crates,epoch,epoch_date,sequence_number,created_at) 
        values('${unitId}',${sessionId}, '${time}',${weight},${totalWeight},${verifiedNoOfTrays},${epoch},'${epochDate}',${sequenceNumber},current_timestamp)
        RETURNING session_id AS id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updatedInwardLotStatusToDB = async (sessionId, status) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.pp_inward set status='${status}',updated_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateInwardLotStartTimeToDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.pp_inward set lot_Start_Time=current_timestamp,updated_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const closeInwardLotToDB = async (sessionId, verifiedWeight, verifiedNetWeight, verifiedCount, verifiedNoOfTrays, status) => {
    try {
        let sql = '';
        sql = `
        UPDATE iot.pp_inward set status='${status}',Verified_Weight=${verifiedWeight},Verified_Net_Weight=${verifiedNetWeight},Verified_Count=${verifiedCount},Verified_No_Of_Trays=${verifiedNoOfTrays},lot_End_Time=current_timestamp,updated_at=current_timestamp,closed_at=current_timestamp where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const resetInwardLotToDB = async (sessionId) => {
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

export const createInwardReadingToDB = async (unitId, deviceId, sessionId, locationId, locationName, epoch, time, epochDate, weight, totalWeight, sequenceNumber, crates) => {
    try {
        let sql = '';
        sql = `
        insert into iot.pp_inward_reading(unit_id,device_id, session_id, location_id, location_name,epoch, time,epoch_date, weight, total_weight, sequence_number, crates) 
        values('${unitId}','${deviceId}',${sessionId},'${locationId}','${locationName}',${epoch},'${time}','${epochDate}',${weight},${totalWeight},${sequenceNumber},${crates})
        RETURNING id;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getInwardWeighingLocationFromDB = async (id) => {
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

export const getInwardWeighingLocationsForLotFromDB = async (sessionId) => {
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

export const getInwardWeighingScaleWithWeighingLocationDetailsFromDB = async (deviceId) => {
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

export const getInwardLotsFromDB = async (unitId, status, offset, limit, startDate, endDate) => {
    try {
        let predicate = '';
        if (startDate && endDate) {
            predicate = predicate + ` closed_at::date>='${startDate}' and closed_at::date<='${endDate}' and `
        }

        if (status) {
            predicate = predicate + ` status='${status}' and `
        }

        const sql = `
        select tenant_id AS "tenantId",location_id AS "locationId",unit_id AS "unitId",session_id AS "sessionId",lot_number AS "lotNumber",name, weight_from_gate AS "weightFromGate",count_at_farm_gate AS "countAtFarmGate",trays_received_from_farm AS "traysReceivedFromFarm",status,created_at AS "createdAt",updated_at AS "updatedAt",lot_Start_Time As "lotStartTime",lot_End_Time AS "lotEndTime" ,Verified_Weight AS "verifiedWeight",Verified_Net_Weight AS "verifiedNetWeight",Verified_Count AS "verifiedCount",Verified_No_Of_Trays AS "verifiedNoOfTrays",closed_at AS "closedAt"  from iot.pp_inward
        where ${predicate}  unit_id='${unitId}' order by updated_at desc offset ${offset} limit ${limit}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getInwardLotReadingsFromDB = async (sessionId) => {
    try {
        let sql = '';
        sql = `
        select id,unit_id AS "unitId",device_id AS "deviceId", session_id AS "sessionId", location_id AS "locationId", location_name AS "locationName", time, weight, total_weight AS "totalWeight", sequence_number AS "sequenceNumber", crates, epoch, epoch_date AS "epochDate"
        from iot.pp_inward_reading where session_id=${sessionId}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const updateInwardLotReadingToDB = async (id, crates) => {
    try {
        let sql = '';
        sql = `
        update iot.pp_inward_reading set crates=${crates} where id=${id}
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getInwardSequenceNoFromDB = async (deviceId, sessionId) => {
    try {
        let sql = '';
        sql = `
        select coalesce(max(sequence_number),0) as "seqNo" from iot.pp_inward_reading where device_id='${deviceId}' and session_id=${sessionId} limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const unLinkDeviceToInwardLotToDB = async (id) => {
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

export const linkDeviceToInwardLotToDB = async (id, sessionId) => {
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


export const getInwardMetricsFromDB = async (unitId, start, end) => {
    try {
        let sql = '';
        sql = `
        select round(sum(weight)) as weight,round(sum(crates)) as crates from iot.pp_inward_reading where unit_id='${unitId}' and created_at>='${start}' and created_at<='${end}';
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const checkInwardLotExistFromDB = async (lotNumber) => {
    try {
        let sql = '';
        sql = `
        select 1 from iot.pp_inward where lot_number='${lotNumber}';
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const getInwardLotnameForSessionIdsFromDB = async (sessionIds) => {
    try {
        let sql = '';
        sql = `
        select session_id AS "sessionId",lot_number AS "lotNumber" from iot.pp_inward where session_id in (${sessionIds.join(',')});
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

