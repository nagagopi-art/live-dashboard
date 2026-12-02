import 'dotenv/config'
import { AckPolicy, connect, JSONCodec } from "nats";
import { insertBulkWaterPumpingReadingsToDB } from '../interfaces/db/water_pump_sensor.js';
const nc = await connect({ servers: "localhost" });
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

await jsm.consumers.add("WATER_PUMP", {
    name: "sync-water-pump-pg",
    durable_name: "sync-water-pump-pg",
    ack_policy: AckPolicy.Explicit,
});

const consumerA = await js.consumers.get("WATER_PUMP", "sync-water-pump-pg");

const pull = async () => {
    let iter = await consumerA.fetch({ max_messages: 100, expires: 1000 });
    let dataToInsert = [];
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                const { tenantId = "", farmId = "", pumpingStationId = "", deviceId = "", locationId = "", epoch, inLitres = 0, outLitres = 0, useLitres = 0, inFlow = 0, outFlow = 0, useFlow = 0, inTime = 0, outTime = 0, useTime = 0, locationName = "", oilPressure = 0, engineTemp = 0, engineRpm = 0, runHrs = 0,engineState=0,isHistory,rssi=0 } = item;
                dataToInsert.push(
                    {
                        tenantId, farmId, pumpingStationId, deviceId, locationId, epoch, epochDate, inLitres, outLitres, useLitres, inFlow, outFlow, useFlow, inTime, outTime, useTime, locationName, oilPressure, engineTemp, engineRpm, runHrs,engineState,isHistory,rssi
                    }
                );
            }
            m.ack();
        }
        if (dataToInsert.length > 0) {
            await insertBulkWaterPumpingReadingsToDB(dataToInsert);
        }
    } catch (error) {
        console.log(error);
    }
    finally {

    }


};
pull();
setInterval(pull, 2000);

