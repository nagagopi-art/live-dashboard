import 'dotenv/config';
import { AckPolicy, connect, JSONCodec } from "nats";
import { createDoReadingsToDB } from "../interfaces/db/do.js";

const nc = await connect({ servers: "localhost" });
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

await jsm.consumers.add("DO", {
    name: "sync-do-pg",
    durable_name: "sync-do-pg",
    ack_policy: AckPolicy.Explicit,
});
const consumerA = await js.consumers.get("DO", "sync-do-pg");

const pull = async () => {
    let iter = await consumerA.fetch({ max_messages: 100, expires: 1000 });
    for await (const m of iter) {
        try {
            let item = jc.decode(m.msg.data);
            if (item.epoch && item.pondId) {
                let {
                    pondId = '',
                    name = '',
                    deviceId = '',
                    fwVer = 0,
                    isReboot = 0,
                    wifiSSId = '',
                    rssi = 0,
                    reasonForPacket = '',
                    epoch = 0,
                    userName = '',
                    isRtcSynced = 0,
                    isHistory = 0,
                    lat = 0,
                    long = 0,
                    saturationPCT = 0,
                    temp = 0,
                localIp="",
                rfId="",
                routerMacId="",
                locationId="",
                tenantId=""
                } = item;
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(epoch);
                let epochDate = dtFromEpoc.toISOString();
                await createDoReadingsToDB(pondId, name,
                    deviceId,
                    fwVer,
                    isReboot,
                    wifiSSId,
                    rssi,
                    reasonForPacket,
                    epoch,
                    epochDate,
                    userName,
                    isRtcSynced,
                    isHistory,
                    lat,
                    long,
                    item.do,
                    saturationPCT,
                    temp,localIp,rfId,routerMacId,locationId,tenantId);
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
