import express from 'express';
import { checkInwardLotExist, closeInwardLot, createInwardLot, createInwardReading, getInwardConfig, getInwardLotReadings, getInwardLots, getInwardMetrics, importInwardLot, linkDeviceToInwardLot, unLinkDeviceToInwardLot, updateInwardLotReading } from './inward.js';
import { closePackingLot, createGlazingReading, createPackingLot, createPackingReading, getGlazingReadings, getPackingConfig, getPackingLotReadings, getPackingLots, getPackingMetrics, linkDeviceToPackingLot, unLinkDeviceToPackingLot, updatePackingLotInfo } from './packing.js';
import { closeGradingSession, createGradingSession, createGradingSessionGrades, createGradingSessionReadings, getGradingConfig, getGradingSession, getGradingSessionGrades, getGradingSessionReadings, importGrade, linkDeviceToGradingArea, overrideCratesAndCount, unLinkDeviceToGradingArea, updateProductSkuAndSaleOrder } from './grading.js';
import { closeSoacking, createSoakingLotToSession, createSoakingSession, createSoakingSessionReadings, getSoakingConfig, getSoakingSessionLots, getSoakingSessionReadings, getSoakingSessions, isSoackingTubAlloted, startSoacking, updateSessionReadingLotDetails } from './soaking.js';
import { closeCooking, createCookingLotToSession, createCookingSession, createCookingSessionReadings, getCookingConfig, getCookingSessionLots, getCookingSessionReadings, getCookingSessions } from './cooking.js';
import { closeLinePackingSession, createLinePackingReading, createLinePackingSession, getLatestLinePackingSessionRegings, getLinePackingConfig, getLinePackingSessionReadings, getLinePackingSessions } from './line-packing.js';
import { createLineThermosenseReadings, getLineThermosenseConfig, getLineThermosenseLatestReadings } from './line-thermo-sense.js';
const { Router } = express;
export const processingPlantApiRouter = Router();
// ############# In ward #####################################
processingPlantApiRouter.get('/getInwardLots', getInwardLots);
processingPlantApiRouter.get('/getInwardConfig', getInwardConfig);
processingPlantApiRouter.get('/getInwardLotReadings', getInwardLotReadings);
processingPlantApiRouter.get('/getInwardMetrics', getInwardMetrics);
processingPlantApiRouter.get('/checkInwardLotExist', checkInwardLotExist);
processingPlantApiRouter.post('/createInwardLot', createInwardLot);
processingPlantApiRouter.post('/createInwardReading', createInwardReading);
processingPlantApiRouter.post('/linkDeviceToInwardLot', linkDeviceToInwardLot);
processingPlantApiRouter.post('/unlinkDeviceToInwardLot', unLinkDeviceToInwardLot);
processingPlantApiRouter.post('/closeInwardLot', closeInwardLot);
processingPlantApiRouter.post('/importInwardLot', importInwardLot);
processingPlantApiRouter.post('/updateInwardLotReading', updateInwardLotReading);


// ############# Packing #####################################

processingPlantApiRouter.get('/getPackingLots', getPackingLots);
processingPlantApiRouter.get('/getPackingConfig', getPackingConfig);
processingPlantApiRouter.get('/getPackingLotReadings', getPackingLotReadings);
processingPlantApiRouter.get('/getPackingMetrics', getPackingMetrics);
processingPlantApiRouter.post('/createPackingLot', createPackingLot);
processingPlantApiRouter.post('/createPackingReading', createPackingReading);
processingPlantApiRouter.post('/linkDeviceToPackingLot', linkDeviceToPackingLot);
processingPlantApiRouter.post('/unLinkDeviceToPackingLot', unLinkDeviceToPackingLot);
processingPlantApiRouter.post('/closePackingLot', closePackingLot);
processingPlantApiRouter.post('/updatePackingLotInfo', updatePackingLotInfo);
processingPlantApiRouter.post('/createGlazingReading', createGlazingReading);
processingPlantApiRouter.get('/getGlazingReadings', getGlazingReadings);

// ############# Grading #####################################

processingPlantApiRouter.post('/createGradingSession', createGradingSession);
processingPlantApiRouter.get('/getGradingSession', getGradingSession);

processingPlantApiRouter.post('/createGradingSessionGrades', createGradingSessionGrades);
processingPlantApiRouter.get('/getGradingSessionGrades', getGradingSessionGrades);

processingPlantApiRouter.post('/createGradingSessionReadings', createGradingSessionReadings);
processingPlantApiRouter.get('/getGradingSessionReadings', getGradingSessionReadings);

processingPlantApiRouter.get('/getGradingConfig', getGradingConfig);

processingPlantApiRouter.post('/linkDeviceToGradingArea', linkDeviceToGradingArea);
processingPlantApiRouter.post('/unLinkDeviceToGradingArea', unLinkDeviceToGradingArea);
processingPlantApiRouter.post('/overrideCratesAndCount', overrideCratesAndCount);
processingPlantApiRouter.post('/updateProductSkuAndSaleOrder', updateProductSkuAndSaleOrder);
processingPlantApiRouter.post('/closeGradingSession', closeGradingSession);
processingPlantApiRouter.post('/importGrade', importGrade);

// ############# Soaking #####################################
processingPlantApiRouter.post('/createSoakingSession', createSoakingSession);
processingPlantApiRouter.get('/getSoakingSessions', getSoakingSessions);
processingPlantApiRouter.get('/getSoakingConfig', getSoakingConfig);
processingPlantApiRouter.post('/createSoakingLotToSession', createSoakingLotToSession);
processingPlantApiRouter.get('/getSoakingSessionLots', getSoakingSessionLots);
processingPlantApiRouter.post('/createSoakingSessionReadings', createSoakingSessionReadings);
processingPlantApiRouter.get('/getSoakingSessionReadings', getSoakingSessionReadings);
processingPlantApiRouter.post('/updateSessionReadingLotDetails', updateSessionReadingLotDetails);
processingPlantApiRouter.post('/startSoacking', startSoacking);
processingPlantApiRouter.post('/closeSoacking', closeSoacking);
processingPlantApiRouter.post('/isSoackingTubAlloted', isSoackingTubAlloted);




// ############# Cooking #####################################
processingPlantApiRouter.post('/createCookingSession', createCookingSession);
processingPlantApiRouter.get('/getCookingSessions', getCookingSessions);
processingPlantApiRouter.get('/getCookingConfig', getCookingConfig);
processingPlantApiRouter.post('/createCookingLotToSession', createCookingLotToSession);
processingPlantApiRouter.get('/getCookingSessionLots', getCookingSessionLots);
processingPlantApiRouter.post('/createCookingSessionReadings', createCookingSessionReadings);
processingPlantApiRouter.get('/getCookingSessionReadings', getCookingSessionReadings);
processingPlantApiRouter.post('/closeCooking', closeCooking);



// ############# Line Packing #####################################
processingPlantApiRouter.post('/createLinePackingSession', createLinePackingSession);
processingPlantApiRouter.get('/getLinePackingSessions', getLinePackingSessions);
processingPlantApiRouter.post('/createLinePackingReading', createLinePackingReading);
processingPlantApiRouter.get('/getLinePackingSessionReadings', getLinePackingSessionReadings);
processingPlantApiRouter.get('/getLinePackingConfig', getLinePackingConfig);
processingPlantApiRouter.post('/closeLinePackingSession', closeLinePackingSession);
processingPlantApiRouter.get('/getLatestLinePackingSessionRegings', getLatestLinePackingSessionRegings);

// ############# Line Thermosense #####################################

processingPlantApiRouter.post('/createLineThermosenseReadings', createLineThermosenseReadings);
processingPlantApiRouter.get('/getLineThermosenseConfig', getLineThermosenseConfig);
processingPlantApiRouter.get('/getLineThermosenseLatestReadings', getLineThermosenseLatestReadings);
