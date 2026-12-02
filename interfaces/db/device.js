import { logger } from '../logger.js';
import { pool } from './db_context.js'

export const createNetworkLogToDB = async (epoch, deviceId, serverIp, rssi, resetReason, epochDate,serverPort,routerMac,localIp,reasonForLog,ssid) => {
    try {
        let sql = `
        insert into iot.network_log(device_id, server_ip, epoch, rssi, reset_reason, epoch_date,server_port,router_mac,local_ip,reason_forlog,ssid)
        values('${deviceId}','${serverIp}',${epoch},${rssi},'${resetReason}','${epochDate}',${serverPort},'${routerMac}','${localIp}',${reasonForLog},'${ssid}');
       `;
        let reslut = await pool.query(sql, [])
        return reslut.rows;
    } catch (error) {
        logger.error(error.message);
        throw error;
    }
}

export const getLatestNetworlogsFromDB = async (deviceId,startDate,endDate) => {
    try {
        let sql = `
        select device_id AS "deviceId",server_ip as "serverIp",epoch,rssi,reset_reason  "resetReason",epoch_date as "epochDate",server_port AS "serverPort",router_mac AS "routerMac",local_ip AS "localIp",reason_forlog AS "reasonForLog",ssid from iot.network_log where device_id='${deviceId}' and epoch_date>='${startDate}' and epoch_date<'${endDate}' order by epoch_date desc;
        `;
        return await pool.query(sql, [])
    } catch (error) {
        throw error;
    }
    finally {
    }
}