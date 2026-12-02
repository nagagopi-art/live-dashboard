import { nc } from "./nats_context.js";
import nats from 'nats';
const { JSONCodec, StorageType } = nats;
const jc = JSONCodec();
const jsm = await nc.jetstreamManager();
const js = nc.jetstream();


const starterJetstreamConfig = {
    name: "STARTER",
    subjects: ["starter.>"],
    storage: StorageType.File
}

const hydrophoneJetStreamConfig = {
    name: "HYDROPHONE",
    subjects: ["hydrophone.>"],
    storage: StorageType.File
};

const feederJetStreamConfig = {
    name: "FEEDER",
    subjects: ["feeder.>"],
    storage: StorageType.File
};

const doJetStreamConfig = {
    name: "DO",
    subjects: ["do.>"],
    storage: StorageType.File
};

const aquaBotJetStreamConfig = {
    name: "AQUA_BOT",
    subjects: ["aqua_bot.>"],
    storage: StorageType.File
};

const lineThermosenseJetStreamConfig = {
    name: "LINE_THERMOSENSE",
    subjects: ["line_thermosense.>"],
    storage: StorageType.File
};

const waterPumpingJetStreamConfig = {
    name: "WATER_PUMP",
    subjects: ["water_pump.>"],
    storage: StorageType.File
};


// await jsm.streams.add(hydrophoneJetStreamConfig);
await Promise.all([jsm.streams.add(hydrophoneJetStreamConfig), jsm.streams.add(starterJetstreamConfig), jsm.streams.add(feederJetStreamConfig), jsm.streams.add(doJetStreamConfig),jsm.streams.add(aquaBotJetStreamConfig),jsm.streams.add(lineThermosenseJetStreamConfig),jsm.streams.add(waterPumpingJetStreamConfig)]);



export const pushStarterReadingsToNATS = (async (message) => {
    try {
        await js.publish(`starter.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});

export const pushHydrophoneReadingToNATS = (async (message) => {
    try {
        await js.publish(`hydrophone.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});


export const pushFeederReadingToNATS = (async (message) => {
    try {
        await js.publish(`feeder.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});

export const pushDOReadingToNATS = (async (message) => {
    try {
        await js.publish(`do.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});

export const pushAquaBotReadingToNATS = (async (message) => {
    try {
        await js.publish(`aqua_bot.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});


export const pushLineThermoSenseReadingsToNATS = (async (message) => {
    try {
        await js.publish(`line_thermosense.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});
export const waterPumpingReadingsToNATS = (async (message) => {
    try {
        await js.publish(`water_pump.reading`, jc.encode(message));
    } catch (error) {
        console.log(error);
        throw error;
    }
});
