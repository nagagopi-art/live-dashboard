import 'dotenv/config'
import { AckPolicy, connect, JSONCodec } from "nats";
import { insertStartDataToDB } from '../interfaces/db/starter.js';
import { insertFaultsToDB } from '../interfaces/db/bo.js';
import { getCurrentFaultNameFromFaultNo, getVoltageFaultNameFromFaultNo } from '../utils.js';
const nc = await connect({ servers: "localhost" });
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

await jsm.consumers.add("STARTER", {
    name: "sync-starter-pg",
    durable_name: "sync-starter-pg",
    ack_policy: AckPolicy.Explicit,
});

const consumerA = await js.consumers.get("STARTER", "sync-starter-pg");

const pull = async () => {
    let iter = await consumerA.fetch({ max_messages: 100, expires: 1000 });
    for await (const m of iter) {
        try {
            let item = jc.decode(m.msg.data);

            let dataToInsert = [];
            const CurrentFaults = [];
            const VolateFaults = [];
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                if (!isNaN(item.vtgFault) && item.vtgFault != 0) {
                    VolateFaults.push({
                        deviceType: "Starter",
                        deviceId: item.deviceId,
                        locationId: "",
                        pondId: "",
                        type: getVoltageFaultNameFromFaultNo(item.vtgFault),
                        epoch: item.epoch,
                        epochDate: epochDate
                    });
                }

                for (let index = 0; index < 8; index++) {
                    let aeratorLocationId = (item.aeratorLocationIds || [])[index] || '';
                    let pondId = (item.pondIds || [])[index] || '';
                    let currentFault = (item.currentFaults || [])[index] || 0;
                    let onOffState = (item.onOffStates || [])[index] || 0;
                    let current = (item.currents || [])[index] || 0;
                    let tenantId = item.tenantId || '';
                    if (aeratorLocationId && pondId) {
                        dataToInsert.push({
                            vtgFault: item.vtgFault || 0,
                            voltage: item.voltage || 0,
                            epoch: item.epoch,
                            epochDate: epochDate,
                            aeratorLocationId: aeratorLocationId,
                            pondId: pondId,
                            currentFault: currentFault,
                            onOffState: onOffState,
                            rssi: item.rssi || 0,
                            deviceId: item.deviceId || '',
                            current: current,
                            tenantId: tenantId,
                            noDIO: (item.noDIO || false) === true
                        });

                        if (!VolateFaults.length > 0 && (item.frameType || '').toUpperCase() === 'F' && currentFault !== 0) {
                            CurrentFaults.push({
                                tenantId: tenantId,
                                deviceType: "Aerator",
                                deviceId: item.deviceId,
                                locationId: aeratorLocationId,
                                pondId: pondId,
                                type: getCurrentFaultNameFromFaultNo(currentFault),
                                epoch: item.epoch,
                                epochDate: epochDate
                            });
                        }
                    }
                }
            }
            if (dataToInsert) {
                await insertStartDataToDB(dataToInsert);
            }
            if (CurrentFaults.length > 0 || VolateFaults.length > 0) {
                await insertFaultsToDB([...CurrentFaults, ...VolateFaults]);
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

