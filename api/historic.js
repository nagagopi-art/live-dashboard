import express from 'express';
import { getDataFromELK } from '../interfaces/elk.js';
import { getLocalISOString } from '../utils.js';
const { Router } = express;
export const historicApiRouter = Router();
const getPackets = (async (request, response) => {
    try {
        let { index,startDate, endDate,filters='[]' } = request.query;
        filters=JSON.parse(filters);
        if (!index || !startDate || !endDate) {
            return response.status(400).send('Missing required fields,index,startDate and endDate');
        }
        startDate=startDate.replace(" ","+");
        endDate=endDate.replace(" ","+");
        const body={
          "size": 9999,
            "query": { 
              "bool": { 
                "filter": [ 
                  { "range": { "@timestamp": { "gte": `${startDate}`,"lte": `${endDate}` }}},
                  ...filters
                ]
              }
            }
          }
        let getPacketsResult = await getDataFromELK(index,JSON.stringify(body) );
        
        return response.status(200).send(getPacketsResult?.hits?.hits.map(x=>x._source)||[]);
    } catch (error) {
        response.status(400).send("Internal server error");
    }
});
historicApiRouter.get('/getPackets', getPackets);