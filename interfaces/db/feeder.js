import { logger } from '../logger.js';
import { pool } from './db_context.js'
import { driver } from './neo4j_context.js';
export const createFeederReadingsToDB = async (deviceId, epoch, epochDate, frametype, mode, state, slotid, eachSpinFeed, gapBetweenFeed, dayFeedWeight, slotFeedWeight, feedDispensedToday, feedDispensedInCurrentSlot, feedType, spinnerMotorCurrent, feedDispensed, fault, feederLocationId, pondid,tenantId) => {
    try {
        let sql = '';
        //update new record
        sql = `
        insert into iot.feeder(device_id, epoch, epoch_date, frametype, mode, state, slotid, each_spin_feed, gap_between_feed, day_feed_weight, slot_feed_weight, feed_dispensed_today, feed_dispensed_in_current_slot, feed_type, spinner_motor_current, feed_dispensed, fault, feeder_location_id, pond_id,tenant_id)
        values('${deviceId}',${epoch},'${epochDate}','${frametype}',${mode},${state},${slotid},${eachSpinFeed},${gapBetweenFeed},${dayFeedWeight},${slotFeedWeight},${feedDispensedToday},${feedDispensedInCurrentSlot},'${feedType}',${spinnerMotorCurrent},${feedDispensed},${fault},'${feederLocationId}','${pondid}','${tenantId}');
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}



export const getFeederConfigFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(f:Feeder{deviceId:"${deviceId}"})<-[:HAS]-(fl:FeederLocation)<-[:POND_CONTAINS]-(p:Pond)<-[*]-(c:Company)
        return {pondId:p.id,feederLocationId:fl.id,feederId:f.id,tenantId:c.id,tz:coalesce(c.timezone,"")}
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
export const getFeederCountFromDB = async (pondId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(p:Pond{id:"${pondId}"})-[:POND_CONTAINS]->(:FeederLocation)-[:HAS]-(f:Feeder)
        return count(f)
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

export const createFeederRoutineFromDB = async (pondId) => {
    try {

        let sql = `
        select sr.id as "scheduleRoutineId",r.id AS "routineId",r.feeder from bo.schedule_routine sr
        INNER JOIN bo.schedule_routine_pond srp on sr.id=srp.schedule_routine_id
        INNER JOIN bo.routine r on r.id = sr.routine_id
        where sr.start_date <= date(current_timestamp) and sr.end_data>=date(current_timestamp) and srp.pond_id='${pondId}' limit 1;
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getFeederDailyConfigToDayOrPrevFromDB = async (pondId) => {
    try {

        let sql = `
        select day_feed_weight AS "dayFeedWeight", each_spin_feed AS "eachSpinFeed", feed_type AS "feedType", deviation from bo.pond_daily_config where pond_id='${pondId}' and date=date(current_timestamp);
       `;
        let reslut = await pool.query(sql, []);
        if (reslut.rows.length > 0) {
            return reslut.rows;
        }
        //Get prev config
        let createAndSelectQuery = `
            insert into bo.pond_daily_config(pond_id, date, day_feed_weight, each_spin_feed, feed_type, deviation) 
            select pond_id,CURRENT_DATE,day_feed_weight AS "dayFeedWeight", each_spin_feed AS "eachSpinFeed", feed_type AS "feedType", deviation from bo.pond_daily_config where pond_id='${pondId}' order by date desc limit 1
            ON CONFLICT on CONSTRAINT pond_daily_config_pond_id_date do nothing;

            ${sql}
            `;

        reslut = await pool.query(createAndSelectQuery, []);
        return (reslut[0] || {}).rows || [];
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getFeederDeviceIdUnderNodeHierarchyFromDB = async (nodeType, nodeId) => {
    const session = driver.session()
    try {
        let query = '';
        if (nodeType === 'Feeder') {
            query = `
                        MATCH(f:Feeder{id:"${nodeId}"}) return {deviceId:f.id}
                    `;
        }
        else {
            query = `
                    MATCH(p:${nodeType}{id:"${nodeId}"})-[*]->(f:Feeder) return {deviceId:f.id}
                    `;
        }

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

export const getFeedDispensedByPondFromDB = async (pondId, startDate,endDate) => {
    try {
        const sql = `
        with feed as (
            select day_feed_weight,
                   feed_dispensed_today,
                   feeder_location_id,
                   row_number() over (PARTITION BY pond_id,feeder_location_id,slotid ORDER BY epoch desc) as row_number
            from iot.feeder where pond_id='${pondId}' and epoch_date::date>='${startDate}' and epoch_date::date<='${endDate}'
        ) select  day_feed_weight AS "dayFeedWeight",
                   feed_dispensed_today AS "feedDispensedToday",
                   feeder_location_id AS "feederLocationId" from feed where row_number=1;
        `;
        const reslut = await pool.query(sql, []);
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}