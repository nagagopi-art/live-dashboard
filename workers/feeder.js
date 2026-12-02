import 'dotenv/config'
import { AckPolicy, connect, JSONCodec } from "nats";
import { createFeederReadingsToDB } from "../interfaces/db/feeder.js";
const nc = await connect({ servers: "localhost" });
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

await jsm.consumers.add("FEEDER", {
    name: "sync-feeder-pg",
    durable_name: "sync-feeder-pg",
    ack_policy: AckPolicy.Explicit,
});
const consumerA = await js.consumers.get("FEEDER", "sync-feeder-pg");

const pull = async () => {
    let iter = await consumerA.fetch({ max_messages: 100, expires: 1000 });
    for await (const m of iter) {
        try {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let { deviceId, epoch, frameType='', mode=0, state=0, slotid=0, eachSpinFeed=0, gapBetweenFeed=0, dayFeedWeight=0, slotFeedWeight=0, feedDispensedToday=0, feedDispensedInCurrentSlot=0, feedType='', spinnerMotorCurrent=0, feedDispensed=0, fault=0, feederLocationId=0,  pondId="",tenantId="" } = item;
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                await createFeederReadingsToDB(deviceId,epoch,epochDate,frameType,mode,state,slotid,eachSpinFeed,gapBetweenFeed,dayFeedWeight,slotFeedWeight,feedDispensedToday,feedDispensedInCurrentSlot,feedType,spinnerMotorCurrent,feedDispensed,fault,feederLocationId,pondId,tenantId);
            }
        } catch (error) {
            console.log(error);
        }
        finally {
           m.ack()
        }
    }
};
pull();
setInterval(pull, 2000);
