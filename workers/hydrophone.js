import 'dotenv/config'
import { nc } from '../interfaces/nats/nats_context.js'
import { AckPolicy, JSONCodec } from "nats";
import { insertHydrophoneReadingsToDB } from '../interfaces/db/hydrophone.js';
const js = nc.jetstream();
const jsm = await nc.jetstreamManager();
const jc = new JSONCodec();

await jsm.consumers.add("HYDROPHONE", {
    name: "sync-hydrophone-pg",
    durable_name: "sync-hydrophone-pg",
    ack_policy: AckPolicy.Explicit,
});

const consumerA = await js.consumers.get("HYDROPHONE", "sync-hydrophone-pg");

const pull = async () => {
    let iter = await consumerA.fetch({ max_messages: 100, expires: 1000 });
    for await (const m of iter) {
        let item = jc.decode(m.msg.data);
        try {
            await insertHydrophoneReadingsToDB(item);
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

