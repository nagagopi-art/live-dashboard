import { logger } from '../logger.js';
import { pool } from './db_context.js'
import { driver } from './neo4j_context.js';
export const createDoReadingsToDB = async (pondId, name,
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
    DO,
    saturationPCT,
    temp, localIp, rfId, routerMacId, locationId, tenantId) => {
    try {
        //update new record
        let sql = `
        insert into iot.do(pond_id, epoch, epoch_date, name, device_id, fw_Ver, is_reboot, rssi, wifi_ssid, reason_for_packet, is_rtc_synced, is_history,  lat, long, "do", saturation_pct, temp,user_name,local_ip,rf_id,router_mac_id,location_id,tenant_id)
        values('${pondId}',${epoch},'${epochDate}','${name}','${deviceId}',${fwVer},${isReboot},${rssi},'${wifiSSId}','${reasonForPacket}',${isRtcSynced},${isHistory},${lat},${long},${DO},${saturationPCT},${temp},'${userName}','${localIp}','${rfId}','${routerMacId}','${locationId}','${tenantId}');
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}
export const getDoReadingsFromDB = async (tenantId) => {
    try {
        let sql = '';
        //update new record
        sql = `
        select pond_id AS "pondId",
            epoch,
            epoch_date AS "epochDate",
            name,
            device_id AS "deviceId",
            fw_Ver AS "fwVer",
            is_reboot AS "isReboot",
            rssi,
            wifi_ssid AS "wifiSSId",
            reason_for_packet AS "reasonForPacket",
            is_rtc_synced AS "isRtcSynced",
            is_history AS "isHistory",
            local_ip AS "localIp",
            router_mac_id AS "routerMacId",
            rf_id AS "rfId",
            location_id AS locationId,
            user_name AS "userName",
            lat,
            long,
            "do",
            saturation_pct AS "saturationPCT",
            temp,
            create_at AS "createAt"
        from iot.do_lr dolr where tenant_id='${tenantId}';
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getDoConfigFromDB = async (rfId, deviceId) => {
    const session = driver.session()
    try {
        let query = ''
        if (rfId) {
            query = `
        MATCH (n:DoLocation{rfid:"${rfId}"})<-[:POND_CONTAINS]-(p:Pond)<-[*]-(c:Company)
        RETURN distinct {tz:coalesce(c.timezone,""),pondId:p.id,pondName:p.name,rfid:n.rfid,salinity:coalesce(p.salinity,0),locationId:n.id,tenantId:c.id}
        `;
        }
        if (deviceId) {
            query = `
        MATCH (d:DO{deviceId:"${deviceId}"})<-[:HAS]-(n:DoLocation)<-[:POND_CONTAINS]-(p:Pond)<-[*]-(c:Company)
        RETURN {pondId:p.id,pondName:p.name,rfid:COALESCE(n.rfid,"NO RFID"),salinity:coalesce(p.salinity,0),locationId:n.id,tenantId:c.id}
        `;
        }
        // console.log(query);
        let reslut = await session.run(query, {});
        return reslut.records;
    } catch (error) {
        throw error;
    }
    finally {
        session.close();
    }
}

export const getAllDoStatusFromDB = async (tenantId) => {
    try {
        let sql = `
        select   pond_id AS "pondId", epoch, epoch_date AS "epochDate", name, device_id AS "deviceId", fw_ver AS "fwVer", is_reboot AS "isReboot", rssi, wifi_ssid AS "wifiSSId", reason_for_packet AS "reasonForPacket", is_rtc_synced AS "isRtcSynced", is_history AS "isHistory", lat, long, "do", saturation_pct AS "saturationPCT", temp, create_at AS "createAt", local_ip AS "localIp", router_mac_id AS "routerMacId", rf_id AS "rfId", user_name AS "userName" from iot.do  where tenantId='${tenantId}' and epoch_date>current_timestamp - interval '8 hour';
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

