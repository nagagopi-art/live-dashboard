import { logger } from '../logger.js';
import { pool } from './db_context.js'
export const upsertHydrophoneConfigToDB = async (deviceid, dataObj) => {
    try {
        let sql = `
            INSERT INTO iot.hydrophone_config(
                deviceid,
                data,
                createdat
            )
            VALUES(
                '${deviceid}',
                '${JSON.stringify(dataObj || [])}',
                current_timestamp
                )
            ON CONFLICT (deviceid) DO UPDATE
            SET data=EXCLUDED.data,
            updatedat=current_timestamp;
        `;
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const insertHydrophoneIntakeToDB = async (dataObj) => {
    try {
        let sql = `
            INSERT INTO iot.hydrophone_intake(
                deviceId,
                control_decision,
                frequency,
                cycle_start,
                cycle_end,
                spinner_time,
                graph_area,
                graph_class,
                control_quantity ,
                createdAt
            )
            VALUES(
                '${dataObj.device_id}',
                '${dataObj.control_decision}',
                '${dataObj.frequency}',
                '${dataObj.cycle_start}',
                '${dataObj.cycle_end}',
                ${dataObj.spinner_time},
                ${dataObj.graph_area},
                ${dataObj.graph_class},
                ${dataObj.control_quantity},
                current_timestamp
                );
        `;
        // console.log(sql)
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}


export const updateLabelsToDB = async (id, humanCycleStart, humanGraphClass,humanControlDecision,humanControlQuantity) => {
    try {
        let sql = `
            update iot.hydrophone_intake set human_cycle_start='${JSON.stringify(humanCycleStart)}' ,human_graph_class='${JSON.stringify(humanGraphClass)}',human_control_decision='${JSON.stringify(humanControlDecision)}',human_control_quantity='${JSON.stringify(humanControlQuantity)}' where id=${id}
        `;
        // console.log(sql)
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const insertHydrophoneReadingsToDB = async (sensorReading) => {
    try {
        const timestamp = sensorReading.timestamp;
        const deviceId = sensorReading.deviceId;
        let bulkInsertValues = [];
        if (timestamp && deviceId) {
            for (const key in sensorReading.data) {
                const frequencies = sensorReading.data[key];
                for (const [index, frequency] of frequencies.entries()) {
                    const readingTs = timestamp + index;
                    const id = `${deviceId}-${key}-${readingTs}`
                    bulkInsertValues.push(`('${id}','${deviceId}',${readingTs},'${key}',to_timestamp(${readingTs}),${frequency},current_timestamp)`);
                }
            }
        }
        if (bulkInsertValues.length > 0) {
            const sqlCommand = `
            insert into iot.hydrophone_readings(id,deviceid,epoch,frequency,timestamp,reading,createdat) 
            values ${bulkInsertValues.join(',')}
            ON CONFLICT on constraint hydrophone_readings_id_timestamp_key do nothing
            `;
            await pool.query(sqlCommand, [])
        }
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    }
}




export const getHydrophoneReadingsFromDB = async (deviceId, startepoch, endepoch, frequency) => {
    try {

        const sqlCommand = `
            SELECT deviceid,epoch,frequency,timestamp,reading from  iot.hydrophone_readings
            where timestamp>=to_timestamp($2::bigint) and timestamp<=to_timestamp($3::bigint) and deviceid=$1::text and frequency=$4::text;
            `;
        return await pool.query(sqlCommand, [deviceId, startepoch, endepoch, frequency])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    }
}

export const getFixedPointsHydrophoneReadingsFromDB = async (deviceId, startepoch, endepoch, frequency,bucket) => {
    try {

        const sqlCommand = `
            select time_bucket('${bucket} seconds', timestamp) AS bucket,round(avg(reading),2) AS avg,min(reading),max(reading),ROUND(coalesce(stddev(reading),0),2) AS stddev,ROUND(coalesce(variance(reading),0),3) AS variance from iot.hydrophone_readings
                where deviceid=$1::text and frequency=$4::text and timestamp>=to_timestamp($2::bigint) and timestamp<=to_timestamp($3::bigint) 
            group by bucket;
            `;
        return await pool.query(sqlCommand, [deviceId, startepoch, endepoch, frequency])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    }
}

export const getHydrophoneIntakesFromDB = async (deviceId, startdate, enddate, frequency) => {
    try {

        const sqlCommand = `
        select id,deviceid AS "deviceId", control_decision AS "controlDecision", frequency, cycle_start AS "cycleStart", cycle_end AS "cycleEnd", spinner_time AS "spinnerTime", graph_area AS "graphArea", graph_class AS "graphClass", control_quantity AS "controlQuantity", createdat, human_cycle_start AS "humanCycleStart", human_graph_class AS "humanGraphClass",human_control_decision AS "humanControlDecision",human_control_quantity AS "humanControlQuantity" from iot.hydrophone_intake
            where deviceid=$1::text and cycle_start>=$2::timestamp and cycle_end<=$3::timestamp and frequency=$4::text;
            `;
        return await pool.query(sqlCommand, [deviceId, startdate, enddate, frequency])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    }
}

export const getRecentHydrophoneDevicesFromDB = async () => {
    try {
        // let epoch = parseInt(Date.now()/1000)-300;

        const sqlCommand = `
        select distinct  deviceid from iot.hydrophone_readings where timestamp > now() - interval '2 day';
            `;
            return await pool.query(sqlCommand, [])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    }
}


export const getHydrophoneConfigFromDB = async (deviceId) => {
    try {
        const sqlCommand = `
                select data from iot.hydrophone_config where deviceid='${deviceId}' limit 1;
            `;
        return await pool.query(sqlCommand, [])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    } 
}

export const deleteHydrophoneIntakeToDb = async (id) => {
    try {
        const sqlCommand = `
        delete from iot.hydrophone_intake where id=${id};
            `;
        return await pool.query(sqlCommand, [])
    } catch (error) {
        logger.error(JSON.stringify(error));
        throw error;
    } 
}
