import { SENSOR_TYPE } from "../enum.js";

export const broadcastStarterReadingsToSocket = async (starterData) => {
    try {

        await io.emit('live', { sensorType: SENSOR_TYPE.STARTER, ...starterData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastFeederReadingsToSocket = async (feederData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.FEEDER, ...feederData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastDoReadingsToSocket = async (doData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.DO, ...doData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastAquaBotReadingsToSocket = async (doData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.AQUA_BOT, ...doData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastShrimpCounterReadingsToSocket = async (smartScaleData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.SHRIMP_COUNTER, ...smartScaleData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastInwardWeighingScaleReadingsToSocket = async (weighingScaleData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.INWARD_WEIGHING_SCALE, ...weighingScaleData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastPackingWeighingScaleReadingsToSocket = async (weighingScaleData) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.PACKING_WEIGHING_SCALE, ...weighingScaleData });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastGradingAreaReadingsToSocket = async (gradingArea) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.GRADING_WEIGHING_SCALE, ...gradingArea });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastSoackingReadingsToSocket = async (soaking) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.SOAKING_WEIGHING_SCALE, ...soaking });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastCookingReadingsToSocket = async (soaking) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.THERMOSENSE, ...soaking });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastLinePackingReadingsToSocket = async (linePacking) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.LINE_PACKING, ...linePacking });
    } catch (error) {
        console.log(error);
    }
}


export const broadcastLineThermoSenseReadingsToSocket = async (lineThermosense) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.LINE_THERMOSENSE, ...lineThermosense });
    } catch (error) {
        console.log(error);
    }
}

export const broadcastWaterPumpingReadingsToSocket = async (waterPumping) => {
    try {
        await io.emit('live', { sensorType: SENSOR_TYPE.WATER_PUMPING, ...waterPumping });
    } catch (error) {
        console.log(error);
    }
}
