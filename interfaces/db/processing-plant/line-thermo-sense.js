import { logger } from '../../logger.js';
import { pool } from '../db_context.js'
import { driver } from '../neo4j_context.js';

export const insertBulkLineThermoSenseReadingsToDB = async (data) => {
    try {
        let sql = `
        insert into iot.line_thermosense_readings(tenant_id,line_id,device_id,location_id,location_name,temperature,temperature_type,temperature_fault,periodic_check_fault,epoch,epoch_date,created_at)
        VALUES`+ data.map(x => {
            return `('${x.tenantId}','${x.lineId}','${x.deviceId}','${x.locationId}','${x.locationName}',${x.temperature},${x.temperatureType},${x.temperatureFault},${x.periodicCheckFault},${x.epoch},'${x.epochDate}',current_timestamp)`;
        }).join(',');
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}


export const getLineThermosensorConfigFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
         MATCH(ws:ThermoSenseDevice{deviceId:"${deviceId}"})<-[:HAS]-(tl:ThermoSenseLocation)<-[:PLANTLINE_CONTAINS]-(pl:PlantLine)-[*]-(t:Company)
         return  {locationId:tl.id,locationName:tl.name,lineId: pl.id,tenantId: t.id}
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

export const getLineThermosenseLatestReadingsFromDB = async (tenantId) => {
    try {
        let sql = `
            SELECT DISTINCT ON (device_id)
            id, tenant_id AS "tenantId", line_id AS "lineId", device_id AS "deviceId", location_id AS "locationId", location_name AS "locationName", epoch, epoch_date AS "epochDate", temperature, temperature_type AS "temperatureType", temperature_fault AS "temperatureFault", periodic_check_fault AS "periodicCheckFault", created_at AS "createdAt"
            FROM
                iot.line_thermosense_readings
            WHERE tenant_id='${tenantId}' and epoch_date >= now() - INTERVAL '1 DAYS'
            ORDER BY
                device_id,
                epoch_date DESC;
        `;
        let result = await pool.query(sql, []);
        return result.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}
