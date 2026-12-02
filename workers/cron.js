import 'dotenv/config';
import schedule from "node-schedule";
import { pool } from "../interfaces/db/db_context.js";
import { logger } from "../interfaces/logger.js";
import { calculateAerationPercentageToDB, getStarterLookupFromDB, upsertStarterLookup } from "../interfaces/db/starter.js";
import { format } from "../utils.js";
import { runAggerateWaterpumpReadingsJob } from '../interfaces/db/water_pump_sensor.js';

// dailyfeed
const job = schedule.scheduleJob('30 0 * * *', async () => {
    try {
        let sql = '';
        //update new record
        sql = `
        WITH feed_dispensed_by_device as (
            select pond_id, device_id,max(feeder.feed_dispensed_today) as feed_dispensed_today, date(current_timestamp) as date
            from iot.feeder
            where date(epoch_date) = CURRENT_DATE - 1
            group by pond_id,device_id
        ),
         total_feed_dispensed_to_pond as (
             select pond_id as pond_id,sum(feed_dispensed_today) as feed_dispensed_today,max(date) as date
             from feed_dispensed_by_device group by pond_id
         )
        update bo.pond_daily_config pdc  SET feed_dispensed=tfdtp.feed_dispensed_today
        FROM total_feed_dispensed_to_pond tfdtp
        where pdc.pond_id=tfdtp.pond_id and pdc.date=tfdtp.date;
       `;
        await pool.query(sql, [])
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
});



//Up time
const aerationUptimeCalculations = async () => {
    try {
        let currentDate = new Date();
        let date = format(currentDate.addDays(-1));
        let aeratorsObj = aerators[0].get(0);
        await calculateAerationPercentageToDB(date);
        console.log(`completed aeration up time josb for ${date}`)


    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
schedule.scheduleJob('10 0 * * *', aerationUptimeCalculations);


const syncStarterLookupData = async () => {
    try {
        let aerators = await getStarterLookupFromDB();
        if (aerators.length > 0) {
            let aeratorsObj = aerators[0].get(0);
            await upsertStarterLookup(aeratorsObj);
            console.log(`Starter lookup synced successfully...`)
        }
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
schedule.scheduleJob('15 * * * *', syncStarterLookupData);



const aggregateWaterpumpReadingsJob = async () => {

    try {
        await runAggerateWaterpumpReadingsJob();
    } catch (error) {
        console.log(error);
    }
}

schedule.scheduleJob('0 * * * *', aggregateWaterpumpReadingsJob);