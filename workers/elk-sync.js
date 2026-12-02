import 'dotenv/config'
import { AckPolicy, connect, JSONCodec } from "nats";
import { indexBulkDataToELK } from "../interfaces/elk.js";
const nc = await connect({ servers: "localhost" });
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

// await jsm.consumers.delete('DO',"sync-do-elk");
await jsm.consumers.add("DO", {
    name: "sync-do-elk",
    durable_name: "sync-do-elk",
    ack_policy: AckPolicy.None,
});
const doConsumer = await js.consumers.get("DO", "sync-do-elk");

const syncDOToELK = async () => {
    const index = 'iot-do';
    let iter = await doConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced DO batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncDOToELK();
setInterval(syncDOToELK, 2000);


await jsm.consumers.add("STARTER", {
    name: "sync-starter-elk",
    durable_name: "sync-starter-elk",
    ack_policy: AckPolicy.None,
});
const starterConsumer = await js.consumers.get("STARTER", "sync-starter-elk");
const syncStarterToELK = async () => {
    const index = 'iot-starter';
    let iter = await starterConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced STARTER batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncStarterToELK();
setInterval(syncStarterToELK, 2000);




await jsm.consumers.add("FEEDER", {
    name: "sync-feeder-elk",
    durable_name: "sync-feeder-elk",
    ack_policy: AckPolicy.None,
});
const feederConsumer = await js.consumers.get("FEEDER", "sync-feeder-elk");
const syncfeederToELK = async () => {
    const index = 'iot-feeder';
    let iter = await feederConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced FEEDER batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncfeederToELK();
setInterval(syncfeederToELK, 2000);




await jsm.consumers.add("AQUA_BOT", {
    name: "sync-aqua-bot-elk",
    durable_name: "sync-aqua-bot-elk",
    ack_policy: AckPolicy.None,
});
const aquaBotConsumer = await js.consumers.get("AQUA_BOT", "sync-aqua-bot-elk");
const syncAquaBotToELK = async () => {
    const index = 'iot-aqua-bot';
    let iter = await aquaBotConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced AQUA_BOT batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncAquaBotToELK();
setInterval(syncAquaBotToELK, 2000);




await jsm.consumers.add("HYDROPHONE", {
    name: "sync-hydrophone-elk",
    durable_name: "sync-hydrophone-elk",
    ack_policy: AckPolicy.None,
});
const hydrophoneConsumer = await js.consumers.get("HYDROPHONE", "sync-hydrophone-elk");
const syncHydrophoneToELK = async () => {
    const index = 'iot-hydrophone';
    let iter = await hydrophoneConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.timestamp) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.timestamp);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced HYDROPHONE batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncHydrophoneToELK();
setInterval(syncHydrophoneToELK, 2000);


await jsm.consumers.add("WATER_PUMP", {
    name: "sync-water-pump-elk",
    durable_name: "sync-water-pump-elk",
    ack_policy: AckPolicy.None,
});
const waterPumpConsumer = await js.consumers.get("WATER_PUMP", "sync-water-pump-elk");
const syncwaterPumpToELK = async () => {
    const index = 'iot-water-pump';
    let iter = await waterPumpConsumer.fetch({ max_messages: 100, expires: 1000 });
    let batch = []
    try {
        for await (const m of iter) {
            let item = jc.decode(m.msg.data);
            if (item.epoch) {
                let dtFromEpoc = new Date(0);
                dtFromEpoc.setSeconds(item.epoch);
                let epochDate = dtFromEpoc.toISOString();
                batch.push({ index: { _index: index } });
                batch.push({ ...item, "@timestamp": epochDate });
            }
        }
        if (batch.length > 0) {
            await indexBulkDataToELK(index, batch);
            console.log('Synced WATER PUMP batch of records to ELK')
        }
    } catch (error) {
        console.log(error);
    }

};
syncwaterPumpToELK();
setInterval(syncwaterPumpToELK, 2000);