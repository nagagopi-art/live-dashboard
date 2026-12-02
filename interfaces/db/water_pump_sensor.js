import { getSqlTimeZoneFromTimezone } from "../../utils.js";
import { logger } from "../logger.js";
import { pool } from "./db_context.js";
import { driver } from "./neo4j_context.js";

export const insertBulkWaterPumpingReadingsToDB = async (data) => {
    try {
        let sql = `
        insert into iot.water_pump_readings(tenant_id, farm_id, pumping_station_id, device_id, location_id, location_name, epoch, epoch_date, in_litres, out_litres, use_litres, in_flow, out_flow, use_flow, in_time, out_time, use_time,oil_pressure, engine_temp, engine_rpm, run_hrs,engine_state,is_history,rssi)
        VALUES`+ data.map(x => {
            return `('${x.tenantId}','${x.farmId}','${x.pumpingStationId}','${x.deviceId}','${x.locationId}','${x.locationName}',${x.epoch},'${x.epochDate}',${x.inLitres},${x.outLitres},${x.useLitres},${x.inFlow},${x.outFlow},${x.useFlow},${x.inTime},${x.outTime},${x.useTime},${x.oilPressure}, ${x.engineTemp}, ${x.engineRpm}, ${x.runHrs},${x.engineState},${x.isHistory},${x.rssi})`;
        }).join(',');
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}


export const getWaterPumpConfigFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
         MATCH (wp:WaterPump{deviceId:"${deviceId}"})<-[:HAS]-(wpl:WaterPumpLocation)<-[:WATERPUMPINGSTATION_CONTAINS]-(wps:WaterPumpingStation)<-[:FARM_CONTAINS]-(f:Farm)<-[:FARMS_CONTAINS]-(:Farms)<-[:COMPANY_CONTAINS]-(t:Company)
          return {tenantId:t.id,tz:coalesce(t.timezone,""),farmId:f.id,locationId:wpl.id,locationName:wpl.name,pumpingStationId:wps.id}
         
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



export const getWaterPumpLatestReadingsFromDB = async (tenantId) => {
    try {
        let sql = `
            SELECT 
            tenant_id AS "tenantId", farm_id AS "farmId", pumping_station_id AS "pumpingStationId", device_id AS "deviceId", location_id AS "locationId", location_name AS "locationName", epoch, epoch_date AS "epochDate", in_litres AS "inLitres", out_litres AS "outLitres", use_litres AS "useLitres", in_flow AS "inFlow", out_flow AS "outFlow", use_flow AS "useFlow", in_time AS "inTime", out_time AS "outTime", use_time AS "useTime",oil_pressure AS "oilPressure", engine_temp AS "engineTemp", engine_rpm AS "engineRpm", run_hrs AS "runHrs",engine_state AS "engineState", created_at AS "createdAt",is_history AS "isHistory",rssi
            FROM 
                iot.water_pump_readings_lr
            WHERE tenant_id='${tenantId}' 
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

export const getWaterPumpReadingsFromDB = async (tz, locationId, startDate, endDate) => {
    try {
        tz = getSqlTimeZoneFromTimezone(tz);
        let sql = `
            SELECT id,
            tenant_id AS "tenantId", farm_id AS "farmId", pumping_station_id AS "pumpingStationId", device_id AS "deviceId", location_id AS "locationId", location_name AS "locationName", epoch, epoch_date AS "epochDate", in_litres AS "inLitres", out_litres AS "outLitres", use_litres AS "useLitres", in_flow AS "inFlow", out_flow AS "outFlow", use_flow AS "useFlow", in_time AS "inTime", out_time AS "outTime", use_time AS "useTime", oil_pressure AS "oilPressure", engine_temp AS "engineTemp", engine_rpm AS "engineRpm", run_hrs AS "runHrs",engine_state AS "engineState",created_at AS "createdAt",is_history AS "isHistory",rssi
            FROM
                iot.water_pump_readings
            WHERE location_id='${locationId}' and date(created_at ${tz}) >='${startDate}' and date(created_at ${tz}) <='${endDate}'
            ORDER BY created_at desc
        `;
        let result = await pool.query(sql, []);
        return result.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getWaterpumpSummaryFromDB = async (tz, tenanatId, startDate, endDate) => {
    try {
        tz = getSqlTimeZoneFromTimezone(tz);
        let sql = `
            select id,tenant_id AS "tenantId", device_id AS "deviceId", start_epoch AS "startEpoch", end_epoch AS "endEpoch", event_date AS "eventDate", duration, total_diesel_consumed AS "totalDieselConsumed", diesel_consumption_per_hour AS "dieselConsumptionPerHour", max_rpm AS "maxRpm", max_engine_temp AS "maxEngineTemp",location_id AS "locationId",location_name AS "locationName"  from iot.water_pump_readings_agg 
            where tenant_id='${tenanatId}' and date(event_date ${tz})>='${startDate}' and date(event_date ${tz}) <='${endDate}';
        `;
        let result = await pool.query(sql, []);
        return result.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }

}
export const runAggerateWaterpumpReadingsJob = async () => {
    try {
        let sql = `
                
    WITH pump_status AS (
        SELECT
            *,
           LAG(engine_rpm) OVER (PARTITION BY device_id ORDER BY epoch) AS prev_rpm,
            LEAD(engine_rpm) OVER (PARTITION BY device_id ORDER BY epoch) AS next_rpm
        FROM
            iot.water_pump_readings where  epoch_date>=now() - interval '2 day'
    ),
    pump_intervals AS (
       SELECT
            tenant_id,
            device_id,
            epoch AS start_epoch,
            location_id,
            location_name,
            LEAD(epoch, 1) OVER (PARTITION BY device_id ORDER BY epoch) AS end_epoch,
            epoch_date,
            engine_rpm
        FROM
            pump_status
        WHERE
            (engine_rpm > 0 AND  prev_rpm = 0) -- Engine start
            OR (engine_rpm = 0 AND prev_rpm > 0) -- Engine stop
    ),


    pump_durations AS (
        SELECT
            tenant_id,
            device_id,
            epoch_date,
            start_epoch,
            engine_rpm,
            LEAD(start_epoch) OVER (PARTITION BY device_id ORDER BY start_epoch) AS end_epoch
        FROM
            pump_intervals
        
    ),
    pump_sessions AS (
        SELECT
            ROW_NUMBER() OVER (PARTITION BY d.device_id,d.start_epoch ORDER BY start_epoch desc) AS row_num,
            d.tenant_id,
            d.device_id,
            d.start_epoch,
            d.end_epoch,
            d.epoch_date,
            location_id,
            location_name,
            EXTRACT(EPOCH FROM (TO_TIMESTAMP(coalesce(d.end_epoch,0)) - TO_TIMESTAMP(coalesce(d.start_epoch,0)))) AS duration_seconds,
            COALESCE(max(wp.use_litres), 0) - COALESCE(min(wp.use_litres), 0) AS total_diesel_consumed,
            MAX(wp.engine_rpm) AS max_rpm,
            MAX(wp.engine_temp) AS max_engine_temp
        FROM
            pump_durations d
        JOIN
            iot.water_pump_readings wp
        ON
            wp.device_id = d.device_id
            AND wp.epoch BETWEEN d.start_epoch AND d.end_epoch and wp.epoch_date>= now() - interval '2 day'
        where d.end_epoch is not null and d.start_epoch is not null and d.engine_rpm > 0 and  d.end_epoch is not null
        GROUP BY
            d.tenant_id ,d.device_id, d.start_epoch, d.end_epoch,d.epoch_date,location_id,location_name
    )
    insert into iot.water_pump_readings_agg(tenant_id, device_id,location_id, location_name,start_epoch, end_epoch, event_date, duration, total_diesel_consumed, diesel_consumption_per_hour, max_rpm, max_engine_temp)
        (
            SELECT
                   tenant_id,
                   device_id,
                   location_id,
                    location_name,
                   start_epoch,
                   end_epoch,
                   epoch_date,
                   duration_seconds,
                   total_diesel_consumed,

                   CASE
                        WHEN total_diesel_consumed>0 and  duration_seconds>0 THEN (total_diesel_consumed / (duration_seconds / 3600.0))
                        ELSE 0
                    END
                    AS diesel_consumption_per_hour,
                   max_rpm,
                   max_engine_temp
            FROM pump_sessions where  row_num=1
    )
    on conflict (device_id,event_date)
    DO UPDATE SET location_id=excluded.location_id, location_name=excluded.location_name,end_epoch=excluded.end_epoch,event_date=excluded.event_date,duration=excluded.duration,total_diesel_consumed=excluded.total_diesel_consumed,diesel_consumption_per_hour=excluded.diesel_consumption_per_hour,max_rpm=excluded.max_rpm,max_engine_temp=excluded.max_engine_temp;
        `;
        await pool.query(sql, []);
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}