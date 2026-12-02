import { getSqlTimeZoneFromTimezone } from '../../utils.js';
import { logger } from '../logger.js';
import { pool } from './db_context.js'
import { driver } from './neo4j_context.js';

export const getAquaBotConfigFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(ab:AquaBot{deviceId:"${deviceId}"})<-[:HAS]-(abl:AquaBotLocation)<-[:POND_CONTAINS]-(p:Pond)-[:SECTOR_CONTAINS]-(:Sector)-[:FARM_CONTAINS]-(f:Farm)<-[*]-(c:Company)
        RETURN {pondId:p.id,posts:abl.pathList,aquabotLocationId:abl.id,feedRate:coalesce(abl.feedRate,0),spinDuration:coalesce(abl.spinDuration,0),tenantId:c.id,tz:coalesce(c.timezone,"") }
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

export const insertAquabotBulkDataToDB = async (data) => {
    try {
        let sql = `
        insert into iot.aqua_bot(device_id, rssi, epoch, frame_type, aqua_bot_location_id, pond_id, mode, trip_id, trip_status, trip_time, reason_stop, lat, lng, weight_to_disburse, current_weight, b_volt, b_curr, b_soc, feeder_status, e_test_state, e_cur, p_cur, t_cnt, c_cnt, faults, current_post, desired_sog, cog, sog, stuck_cnt, is_reverse, distance_step, distance_between_posts, distance_frm_post, drive_decision, bearing_btn_stations, drive_motor_speed, drive_motor_direction, travelled_distance, distance_to_travel, epoch_date,spin_counter)
        VALUES`+ data.map(x => {
            return `('${x.deviceId}', ${x.rssi}, ${x.epoch}, '${x.frameType}', '${x.aquabotLocationId}', '${x.pondId}', ${x.mode}, ${x.tripId}, ${x.tripStatus}, ${x.tripTime}, ${x.reasonStop}, '${x.lat}', '${x.lng}', ${x.weightToDisburse}, ${x.currentWeight}, ${x.bVolt}, ${x.bCurr}, ${x.bSoc}, ${x.feederStatus}, ${x.etestState}, ${x.eCur}, ${x.pCur}, ${x.tCnt}, ${x.cCnt}, ${x.faults}, ${x.currentPost}, ${x.desiredSog}, ${x.cog}, ${x.sog}, ${x.stuckCnt}, ${x.isReverse}, ${x.distanceStep}, ${x.distanceBetweenPosts}, ${x.distanceFrmPost}, ${x.driveDecision}, ${x.bearingBtnStations}, ${x.driveMotorSpeed}, ${x.driveMotorDirection}, ${x.travelledDistance}, ${x.distanceToTravel}, '${x.epochDate}',${x.spinCounter})`;
        }).join(',');
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getTripsFromDB = async (tz = "", startDate,endDate, aquaBotLocationId) => {
    try {
        tz = getSqlTimeZoneFromTimezone(tz);
        let sql = `
        with trips_with_duplicate_d AS
         (
            select distinct trip_id AS "tripId",
            weight_to_disburse AS "weightToDisburse",
            current_weight AS "currentWeight",
            trip_time AS "tripTime",
            epoch_date,
            epoch, 
            distance_to_travel,
            travelled_distance,
            row_number() over (PARTITION BY trip_id ORDER BY trip_time desc) as row_number  
          
          from iot.aqua_bot where aqua_bot_location_id='${aquaBotLocationId}' AND frame_type='D' and  date(epoch_date ${tz})>='${startDate}' and  date(epoch_date ${tz})<='${endDate}' and trip_id != 0
         ) select    "tripId",distance_to_travel AS "distanceToTravel",travelled_distance AS "travelledDistance", "weightToDisburse", "currentWeight","tripTime", epoch, epoch_date ${tz} AS "epochDate" from trips_with_duplicate_d where row_number=1
        ;
        `;
        const reslut = await pool.query(sql, []);
        return reslut;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getTripsDetailsFromDB = async (tz,tripId) => {
    try {
        tz = getSqlTimeZoneFromTimezone(tz);
        let sql = `
        select device_id AS "deviceId", rssi, epoch, frame_type AS "frameType", aqua_bot_location_id AS "aquabotLocationId", pond_id AS "pondId", mode, trip_id AS "tripId", trip_status AS "tripStatus", trip_time AS "tripTime", reason_stop AS "reasonStop", lat, lng, weight_to_disburse AS "weightToDisburse", current_weight AS "currentWeight", b_volt AS "bVolt", b_curr AS "bCurr", b_soc AS "bSoc", feeder_status AS "feederStatus", e_test_state AS "etestState", e_cur AS "eCur", p_cur AS "pCur", t_cnt AS "tCnt", c_cnt AS "cCnt", faults AS "faults", current_post AS "currentPost", desired_sog AS "desiredSog", cog, sog, stuck_cnt AS "stuckCnt", is_reverse AS "isReverse", distance_step AS "distanceStep", distance_between_posts AS "distanceBetweenPosts", distance_frm_post AS "distanceFrmPost", drive_decision AS "driveDecision", bearing_btn_stations AS "bearingBtnStations", drive_motor_speed AS "driveMotorSpeed", drive_motor_direction AS "driveMotorDirection", travelled_distance AS "travelledDistance", distance_to_travel AS "distanceToTravel", epoch_date ${tz} AS "epochDate",spin_counter AS "spinCounter" from iot.aqua_bot where trip_status=3 and  trip_id=${tripId};
        `;
        const reslut = await pool.query(sql, []);
        return reslut;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const upsertmealToDB = async (id, name, seconds) => {
    try {
        let sql = ``;
        if (id > 0) {
            sql = `UPDATE bo.aqua_bot_meal set name='${name}',seconds=${seconds},updated_at=current_timestamp where id=${id} returning id;`;
        }
        else {
            sql = `INSERT INTO bo.aqua_bot_meal(name,seconds) values('${name}',${seconds}) returning id;`;
        }

        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const deleteMealFromDB = async (id) => {
    try {
        let sql = `delete from bo.aqua_bot_meal where id=${id}`;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}
export const getmealsFromDB = async (tripId) => {
    try {
        let sql = `
        select id,name,seconds,created_at As "createdAt",updated_at AS "updatedAt" from bo.aqua_bot_meal
        `;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}


export const upsertAquaBotDailyConfigToDB = async (id, mealId, date, weight, pondId,remarks) => {
    try {
        let sql = ``;
        if (id > 0) {
            sql = `UPDATE bo.aqua_bot_daily_config set meal_id=${mealId},date='${date}',weight=${weight},pond_id='${pondId}',remarks='${remarks}',updated_at=current_timestamp where id=${id} returning id;`;
        }
        else {
            sql = `INSERT INTO bo.aqua_bot_daily_config(meal_id,date,weight,pond_id,remarks) values(${mealId},'${date}',${weight},'${pondId}','${remarks}') returning id;`;
        }

        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getAquaBotDailyConfigFromDB = async (pondId, startDate, endDate) => {
    try {
        const sql = `
        select id,pond_id as "pondId",meal_id AS "mealId",cast(date as varchar) date,weight,created_at AS "createdAt",updated_at AS "updatedAt" from bo.aqua_bot_daily_config
        where pond_id='${pondId}' and date>='${startDate}' and date<='${endDate}'
        `;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getAquaBotDailyConfigForPondFromDB = async (pondId, date) => {
    try {
        const sql = `
        select abdc.id as id, abdc.weight AS weight,abm.seconds AS start from bo.aqua_bot_daily_config abdc INNER JOIN bo.aqua_bot_meal abm on abm.id = abdc.meal_id where abdc.pond_id='${pondId}' and date='${date}' 
        `;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getFeedDispensedByPondFromDB = async (pondId, date) => {
    try {
        const sql = `
            select aqua_bot_location_id,sum(weight_to_disburse) as weightToDisburse,sum(current_weight) as currentWeight from iot.aqua_bot where frame_type='D' and pond_id='${pondId}' and created_at::date='${date}'
            group by aqua_bot_location_id
        `;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}



export const deleteAquaBotDailyConfigFromDB = async (id) => {
    try {
        let sql = `
        delete from bo.aqua_bot_daily_config where id=${id}
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getTripSummaryFromDB = async (tz = "", aquaBotLocationId, startDate, endDate) => {
    try {
        tz = getSqlTimeZoneFromTimezone(tz);
        let sql = `
        select date(epoch_date ${tz}) AS date,count(*) AS "numberOfTrips",sum(current_weight) AS "feedDispensed",sum(weight_to_disburse) as "totalFeed",sum(travelled_distance) AS "travelledDistance",sum(distance_to_travel) AS "totalDistance"  from iot.aqua_bot
        where epoch_date>= date('${startDate}' ${tz}) and epoch_date <= date('${endDate}' ${tz}) and aqua_bot_location_id='${aquaBotLocationId}' and frame_type='D'
        group by date(epoch_date)
        ;
        `;
        const reslut = await pool.query(sql, []);
        return reslut;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}