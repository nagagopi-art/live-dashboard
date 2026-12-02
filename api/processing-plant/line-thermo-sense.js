import { getLineThermosenseLatestReadingsFromDB, getLineThermosensorConfigFromDB } from "../../interfaces/db/processing-plant/line-thermo-sense.js";
import { pushLineThermoSenseReadingsToNATS } from "../../interfaces/nats/publisher.js";
import { broadcastLineThermoSenseReadingsToSocket } from "../../interfaces/socket.js";
import { getTimeZoneInfo } from "../../utils.js";

export const createLineThermosenseReadings = (async (request, response) => {
    try {
        const { tenantId, deviceId, locationId, lineId, temperatureType, epoch } = request.body;
        if (!tenantId || !deviceId || !locationId || !temperatureType || !epoch || !lineId) {
            return response.status(400).send({ "error": "Missing required fields tenantId,deviceId,locationId,temperatureType ,epoch,lineId" });
        }
        await Promise.all([pushLineThermoSenseReadingsToNATS(request.body), broadcastLineThermoSenseReadingsToSocket(request.body)]);
        response.status(200).send({ "message": "success" });
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});

export const getLineThermosenseConfig = (async (request, response) => {
    try {
        const { deviceId } = request.query;
        if (!deviceId) {
            return response.status(400).send({ "error": "Missing required fields deviceId" });
        }
        let result = await getLineThermosensorConfigFromDB(deviceId.toUpperCase());
        let config = {};
        if (result.length > 0) {
            const { locationName = "", locationId = "", lineId = "", tenantId = "" } = result[0].get(0);
            config.lineId = lineId || "";
            config.locationName = locationName || '';
            config.locationId = locationId || '';
            config.tenantId = tenantId || '';
        }

        let version = JSON.stringify(config || {}).hashCode();
        return response.status(200).send({ version, config });

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});


export const getLineThermosenseLatestReadings = (async (request, response) => {
    try {
        const { tenantId } = request.query;
        if (!tenantId) {
            return response.status(400).send({ "error": "Missing required fields tenantId" });
        }
        let result = await getLineThermosenseLatestReadingsFromDB(tenantId);
        return response.status(200).send(result);

    } catch (error) {
        response.status(400).send("Internal server error");
    }
});