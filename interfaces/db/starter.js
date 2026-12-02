import { logger } from '../logger.js';
import { pool } from './db_context.js'
import { driver } from './neo4j_context.js';
export const insertStartDataToDB = async (data) => {
    try {
        let sql = `
        insert into iot.aerator(tenant_id,device_id,location_id, pond_id, vtg_fault, voltage, current_fault, current, state,no_dio, epoch, epoch_date, create_at)
        VALUES`+ data.map(x => {
            return `('${x.tenantId}','${x.deviceId}','${x.aeratorLocationId}','${x.pondId}',${x.vtgFault},${x.voltage},${x.currentFault},${x.current},${x.onOffState > 0},${x.no_dio},${x.epoch},'${x.epochDate}',current_timestamp)`;
        }).join(',');
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw (error);
    }
}

export const getStarterConfigFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(s:Starter{deviceId:"${deviceId}"})<-[:HAS]-(sl:StarterLocation)-[:OPERATES]->(al:AeratorLocation)<-[:AERATORS_CONTAINS]-(a:Aerators)<-[:POND_CONTAINS]-(p:Pond)<-[*]-(c:Company)
        RETURN distinct {portNo:al.port,alId:al.id,pndId:p.id,maxCurrents:coalesce(sl.maxCurrents,"[]"),maxVoltage:coalesce(sl.maxVoltage,0),minVoltage:coalesce(sl.minVoltage,0), tenantId:c.id,tz:coalesce(c.timezone,"") }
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



export const getstarterReadingsFromDB = async (deviceId, limit) => {
    try {
        let sql = `
        select device_id AS "deviceId",location_id as "locationId",pond_id as "pondId",vtg_fault as "vtgFault",current_fault as "currentFault",current,state,no_dio AS "noDIO",epoch,epoch_date as "epochDate",create_at as "createdAt" from iot.aerator where device_id='${deviceId}' order by epoch_date desc limit  ${limit};
        `;
        let result = await pool.query(sql, [])
        return result.rows || [];
    } catch (error) {
        throw error;
    }
    finally {
    }
}

export const getStarterRoutineFromDB = async (deviceId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(s:Starter{deviceId:"${deviceId}"})<-[:HAS]-(sl:StarterLocation)-[:OPERATES]->(al:AeratorLocation)<-[:AERATORS_CONTAINS]-(a:Aerators)<-[:POND_CONTAINS]-(p:Pond)
        RETURN  {al:al.name,portNo:al.port,pondId:p.id}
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

export const getStarterRoutineForPondsFromDB = async (pondIds) => {
    try {
        pondIds = [...new Set(pondIds)];
        let sql = `
        select sr.id as "scheduleRoutineId",r.id AS "routineId",r.aeration,srp.pond_id from bo.schedule_routine sr
        INNER JOIN bo.schedule_routine_pond srp on sr.id=srp.schedule_routine_id
        INNER JOIN bo.routine r on r.id = sr.routine_id
        where sr.start_date <= date(current_timestamp) and sr.end_data>=date(current_timestamp)
        and srp.pond_id in (${pondIds.map(x => `'${x}'`)})
        `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getStarterDeviceIdUnderNodeHierarchyFromDB = async (nodeType, nodeId) => {
    const session = driver.session()
    try {
        let query = '';
        if (nodeType === 'AeratorLocation') {
            query = `
                    MATCH (al:AeratorLocation{id:"${nodeId}"})<-[:OPERATES]-(s:StarterLocation)-[rel:HAS]->(str:Starter)
                    WITH distinct str.deviceId as deviceId, COLLECT(al.port) as port
                    RETURN  { deviceId: deviceId,port: port}
                    `;
        }
        else {
            query = `
                    MATCH (p:${nodeType}{id:"${nodeId}"})-[*]->(al:AeratorLocation)<-[:OPERATES]-(s:StarterLocation)-[rel:HAS]->(str:Starter)
                    WITH distinct str.deviceId as deviceId, COLLECT(al.port) as port
                    RETURN  { deviceId: deviceId,port: port}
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

export const getLatestReadingsFromDB = async (tenantId) => {
    try {
        let sql = `
        select device_id AS "deviceId",location_id AS locationId, pond_id AS pondId, vtg_fault as vtgFault, voltage, current_fault AS currentFault, current, state,no_dio AS "noDIO", epoch, epoch_date AS epochDate, create_at AS createdAt 
        from iot.aerator_lr where tenant_id='${tenantId}';
        `;
        return await pool.query(sql, [])
    } catch (error) {
        throw error;
    }
    finally {
    }
}


export const getStarterLookupFromDB = async (nodeType, nodeId) => {
    const session = driver.session()
    try {
        let query = `
        MATCH(s:Starter)<-[:HAS]-(sl:StarterLocation)-[:OPERATES]->(al:AeratorLocation)<-[:AERATORS_CONTAINS]-(a:Aerators)<-[:POND_CONTAINS]-(p:Pond)
        RETURN  collect({starterId:s.id,starterDeviceId:s.deviceId,starterName:s.name,portl:al.name,portn:al.port,locationId:al.id,pondId:p.id,pondName:p.name}) 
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

export const getAeratorPercentageFromDB = async (strtDate, endDate) => {
    try {
        let sql = `
        select cast((sum(aeration_up)+0.0)/(sum(aeration_scheduled)+0.0)*100 as int) as "aerationPecentage" from iot.aeration_uptime where aeration_date>='${strtDate}' and aeration_date<='${endDate}';
        `;
        return await pool.query(sql, [])
    } catch (error) {
        throw error;
    }
    finally {
    }
}
export const getAerationUpFromDB = async (strtDateTime, endDateTime) => {
    try {
        let sql = `
        
with aration_status_and_time_buffer as (
    select
           epoch_date,
           state,
            voltage,
        current,
           vtg_fault > 0 or current_fault > 0 as has_fault,
           ABS(EXTRACT(epoch from (epoch_date - LAG(epoch_date)
                                                OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc)))) AS time_difference
    from iot.aerator
    where epoch_date >= cast('${strtDateTime}' as timestamp)- interval '10 minutes'
      and epoch_date <= cast('${endDateTime}' as timestamp) + interval '10 minutes'
),
aration_status_and_time AS (
    select *,CASE WHEN time_difference>0 THEN ((1.73*voltage*current)/1000)*(time_difference/(60*60)) ELSE 0 END as KVAH from aration_status_and_time_buffer where epoch_date>='${strtDateTime}' AND epoch_date<='${endDateTime}'
)
select sum(time_difference) as "aerationUp",(select count(*) as aerator from iot.aerator_lr) as "noOfAerator",ROUND(sum(KVAH)) AS "KVAH",SUM(voltage) AS voltage,SUM(current) AS current from  aration_status_and_time where has_fault = false and state = true ;
        `;
        return await pool.query(sql, [])
    } catch (error) {
        throw error;
    }
    finally {
    }
}

export const getAerationUpByPondFromDB = async (strtDateTime, endDateTime) => {
    try {
        let sql = `
        
        with aration_status_and_time_buffer as (
            select pond_id,
                epoch_date,
                state,
                vtg_fault > 0 or current_fault > 0                                                                       as has_fault,
                   LAG(epoch_date) OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc) as nxt_epoch_date,
                ABS(EXTRACT(epoch from (epoch_date - LAG(epoch_date)
                                                        OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc)))) AS time_difference,
                voltage,
                current
            from iot.aerator
            where epoch_date >= cast('${strtDateTime}' as timestamp)- interval '10 minutes'
            and epoch_date <= cast('${endDateTime}' as timestamp) + interval '10 minutes'
        ),
        aration_status_and_time_bucket_over_flow AS (
      select pond_id,epoch_date,state,has_fault,nxt_epoch_date,time_difference,voltage,current,
      CASE WHEN EXTRACT(HOUR FROM epoch_date) != EXTRACT(HOUR FROM nxt_epoch_date) AND state THEN
       time_difference- EXTRACT(EPOCH FROM (DATE_TRUNC('hour',epoch_date) + INTERVAL '1 hour' ) - epoch_date)
      ELSE
        0
    END AS time_diff_seconds_over
      from   aration_status_and_time_buffer
),
        aration_status_and_time as (
        select pond_id,epoch_date,state,has_fault,nxt_epoch_date,time_difference,voltage,current,
        CASE WHEN EXTRACT(HOUR FROM epoch_date) != EXTRACT(HOUR FROM nxt_epoch_date) AND state THEN
               time_difference- EXTRACT(EPOCH FROM (DATE_TRUNC('hour',epoch_date) + INTERVAL '1 hour' ) - epoch_date)
              ELSE
        0
        END AS time_diff_seconds_over,
    CASE WHEN time_difference>0 THEN ((1.73*voltage*current)/1000)*(time_difference/(60*60)) ELSE 0 END as KVAH  from aration_status_and_time_bucket_over_flow

        ),
        aeration_up_by_pond AS (
        select pond_id AS "pondId",time_bucket('1 hours', epoch_date,current_setting('TIMEZONE')) AS date_time,AVG(voltage) voltage,AVG(current) current,sum(time_difference) aeration_seconds,sum(KVAH) KVAH,SUM(time_diff_seconds_over) AS time_diff_seconds_over
        from aration_status_and_time
        where has_fault = false
        and state = true
        group by date_time,pond_id),
        aeration_prev_over AS (
SELECT "pondId",aubp.date_time,TO_CHAR(aubp.date_time, 'YYYY-MM-DD') as date,extract(hour from aubp.date_time) as hr,voltage,current,aeration_seconds ,KVAH,time_diff_seconds_over ,coalesce(LAG(aubp.time_diff_seconds_over) OVER (partition by "pondId" ORDER BY aubp.date_time asc),0) as prev_diff_seconds_over from aeration_up_by_pond aubp

)
        SELECT apo."pondId", apo.hr as hr,apo.date,"noOfAerators",pond_name as "pondName",aeration_seconds+prev_diff_seconds_over as "aerationSeconds",apo.KVAH,apo.voltage,apo.current from aeration_prev_over apo LEFT JOIN (
            select pond_id,pond_name,count(*) as "noOfAerators" from iot.starter_lookup group by pond_id,pond_name
            ) as str_lookup
        on apo."pondId"=str_lookup.pond_id
where apo.date_time>='${strtDateTime}' AND apo.date_time<='${endDateTime}';
        `;
        return await pool.query(sql, [])
        
    } catch (error) {
        throw error;
    }
    finally {
    }
}

export const getAerationUpByAeratorFromDB = async (strtDateTime, endDateTime,locationId) => {
    try {
        let sql = `
        with aration_status_and_time_buffer as (
            select location_id,
            epoch_date,
            state,
            vtg_fault > 0 or current_fault > 0   as has_fault,
            LAG(epoch_date) OVER (PARTITION BY location_id ORDER BY epoch_date desc) as nxt_epoch_date,
            ABS(EXTRACT(epoch from (epoch_date - LAG(epoch_date)
                                                    OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc)))) AS time_difference,
            voltage,
            current
            from iot.aerator
            where location_id='${locationId}' AND epoch_date >= cast('${strtDateTime}' as timestamp)- interval '10 minutes'
            and epoch_date <= cast('${endDateTime}' as timestamp) + interval '10 minutes'
),
aration_status_and_time_bucket_over_flow AS (
          select location_id,epoch_date,state,has_fault,nxt_epoch_date,time_difference,voltage,current,
          CASE WHEN EXTRACT(HOUR FROM epoch_date) != EXTRACT(HOUR FROM nxt_epoch_date) AND state THEN
           time_difference- EXTRACT(EPOCH FROM (DATE_TRUNC('hour',epoch_date) + INTERVAL '1 hour' ) - epoch_date)
          ELSE
            0
        END AS time_diff_seconds_over
          from   aration_status_and_time_buffer
),
aration_status_and_time_with_kvah as (
    select location_id,epoch_date,state,has_fault,nxt_epoch_date,time_diff_seconds_over,voltage,current,time_difference-coalesce(time_diff_seconds_over,0) AS time_difference,CASE WHEN time_difference>0 THEN ((1.73*voltage*current)/1000)*(time_difference/(60*60)) ELSE 0 END as KVAH from aration_status_and_time_bucket_over_flow
),
aeration_up_by_pond AS (
        select location_id AS "location_id",time_bucket('1 hours', epoch_date,current_setting('TIMEZONE')) AS hr,sum(time_difference) aeration_seconds ,SUM(KVAH) AS KVAH,AVG(voltage) voltage,AVG(current) current,SUM(time_diff_seconds_over) AS time_diff_seconds_over
        from aration_status_and_time_with_kvah
        where has_fault = false
        and state = true
        group by hr,location_id
    ),
aeration_prev_over AS (
SELECT aubp.hr as date_time,TO_CHAR(aubp.hr, 'YYYY-MM-DD') as date,extract(hour from aubp.hr) as hr,aeration_seconds AS "aerationSeconds",KVAH,voltage,current,time_diff_seconds_over ,coalesce(LAG(aubp.time_diff_seconds_over) OVER (ORDER BY aubp.hr asc),0) as prev_diff_seconds_over from aeration_up_by_pond aubp
)
select date,hr,"aerationSeconds"+prev_diff_seconds_over as "aerationSeconds",KVAH,voltage,current from aeration_prev_over where date_time>='${strtDateTime}' AND date_time<='${endDateTime}'


        `;
        return await pool.query(sql, [])
    } catch (error) {
        throw error;
    }
    finally {
    }
}


export const calculateAerationPercentageToDB = async (date) => {
    try {
        let sql = `
        with ponds_routines as (
            select sr.id as schedule_routine_id,
                   r.id  AS routine_id,
                   r.aeration,
                   srp.pond_id,
                   CASE
                       WHEN current_date = '${date}' THEN
                               DATE_PART('Hour', current_timestamp - current_date::TIMESTAMP) * 60 +
                               DATE_PART('Minute', current_timestamp - current_date::TIMESTAMP)
                       ELSE 1440 -- Entire day minutes
                       END
                         as current_munites
            from bo.schedule_routine sr
                     INNER JOIN bo.schedule_routine_pond srp on sr.id = srp.schedule_routine_id
                     INNER JOIN bo.routine r on r.id = sr.routine_id and r.is_active=true
            where sr.start_date <= '${date}'
              and sr.end_data >= '${date}'
        ),
             aeration_routines AS (
        -- Routines with ponds information
                 select p.schedule_routine_id
                      , p.routine_id
                      , p.pond_id
                      , "startTime"
                      , "endTime"
                      , CASE
                            WHEN cast("endTime" as int) > p.current_munites THEN p.current_munites
                            ELSE cast("endTime" as int) END - cast("startTime" as int)                as minutes_on
                      , date_trunc('day', '${date}'::date) + ("startTime" || ' minutes')::interval as start_date_time
                      , date_trunc('day', '${date}'::date) + ("endTime" || ' minutes')::interval   as end_date_time
                      , concat(cast("startTime" as varchar), '-', cast("endTime" as varchar))         as star_end
                      , cast(y as varchar)                                                            AS aln
                 from ponds_routines p
                    , jsonb_to_recordset(aeration) AS x("startTime" INT, "endTime" INT, "onList" json)
                    , json_array_elements_text("onList") as y
             )
        
                ,
             pond_routines as (
                 select ar.pond_id,
                        schedule_routine_id,
                        max(ar.minutes_on) * 60 aeration_seconds,
                        ar.start_date_time,
                        ar.end_date_time,
                        star_end,
                        ar.aln AS           aeration_location,
                        pa.aeration_location_id as aeration_location_id
                 from aeration_routines ar
                          INNER JOIN iot.starter_lookup pa ON ar.pond_id = pa.pond_id and ar.aln = pa.aeration_port_name
                 where ar.minutes_on > 0
                 group by ar.pond_id, schedule_routine_id, ar.start_date_time, ar.end_date_time, star_end,ar.aln,pa.aeration_location_id
             )
        ,aration_up as (
            select pr.pond_id,
                   pr.aeration_location_id,
                   pr.schedule_routine_id,
                   max(pr.aeration_location)                                     as aeration_location,
                   pr.star_end,
                   pr.start_date_time,
                   pr.end_date_time,
                   max(pr.aeration_seconds)                                         aeration_scheduled,
                  coalesce(sum(a.time_difference),0)                                       as aeration_up
            from pond_routines pr
                     LEFT JOIN (
                with aration_status_and_time as (
                select pond_id,
                       location_id,
                       epoch_date,
                       epoch,
                       date(epoch_date),
                       LAG(epoch_date) OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc)                         as lagdate,
                       state,
                       vtg_fault > 0 or current_fault > 0                                                                       as has_fault,
                       ABS(EXTRACT(epoch from (epoch_date - LAG(epoch_date)
                                                            OVER (PARTITION BY pond_id,location_id ORDER BY epoch_date desc)))) AS time_difference
                from iot.aerator
                where date(epoch_date) = '${date}')
                 select *from aration_status_and_time where has_fault = false and state = true
            ) a
                                on pr.pond_id = a.pond_id and a.epoch_date>=pr.start_date_time   and
                                   pr.end_date_time<=a.epoch_date  and pr.aeration_location_id=a.location_id
        
            group by pr.pond_id, pr.schedule_routine_id, pr.aeration_location_id, pr.star_end, pr.start_date_time,
                     pr.end_date_time
        )
        INSERT INTO iot.aeration_uptime(pond_id, location_id, schedule_routine_id, aeration_location, star_end, start_date_time, end_date_time, aeration_scheduled,aeration_up, aeration_date)
                select pond_id, aeration_location_id, schedule_routine_id, aeration_location, star_end, start_date_time, end_date_time, aeration_scheduled,aeration_up,'${date}' from aration_up
               ON CONFLICT ON CONSTRAINT pond_id_location_id_schedule_routine_id_star_end_aeration_date
               DO NOTHING
        ;
        `;
        return await pool.query(sql, [])
    } catch (error) {
        console.log(error);
    }
    finally {
    }
}

export const upsertStarterLookup = async (jsonObj) => {
    try {
        let sql = `
             
            BEGIN;
                update iot.starter_lookup set is_active=false;

                INSERT INTO iot.starter_lookup(starter_id, starter_name, starter_deviceid, aeration_location_id, aeration_port_name, aeration_port_no, pond_id, pond_name, is_active)
                select x."starterId", x."starterName",x."starterDeviceId",x."locationId",x.portl,x.portn,x."pondId",x."pondName",true as is_active
                    from jsonb_to_recordset('${JSON.stringify(jsonObj)}')
                AS x("starterName" varchar,"starterDeviceId" varchar, "starterId" varchar,"locationId" varchar,"pondName" varchar,"portl" varchar,"portn" varchar,"pondId" varchar)
                ON CONFLICT on constraint  starter_lookup_pond_id_starter_id_aeration_location_id
                DO UPDATE set starter_name = EXCLUDED.starter_name,aeration_port_name=excluded.aeration_port_name,aeration_port_no=excluded.aeration_port_no,pond_name=excluded.pond_name,is_active=true;

            COMMIT ;
 

        `;
        return await pool.query(sql, [])
    } catch (error) {
        console.log(error);
    }
    finally {
    }
}




