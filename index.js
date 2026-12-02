import 'dotenv/config';
import { sludgeChecktrayRouter } from './api/sludge-checktray.js';
import ean from 'elastic-apm-node';
// Add this to the VERY top of the first file loaded in your app
// const apm = ean.start({
//   // Override service name from package.json
//   // Allowed characters: a-z, A-Z, 0-9, -, _, and space
//   serviceName: 'SS-API',

//   // Use if APM Server requires a token
//   secretToken: 's4TZBENse8flFjiu0Q',

//   // Use if APM Server uses API keys for authentication
//   //apiKey: '',

//   // Set custom APM Server URL (default: http://127.0.0.1:8200)
//   serverUrl: 'https://1effb51678084e7d86b7a770c85180de.apm.asia-south1.gcp.elastic-cloud.com:443',
//   // active: process.env.NODE_ENV === 'production'

// });

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { instrument } from '@socket.io/admin-ui';
import { starterApiRouter } from './api/starter-sensor.js';
import { doApiRouter } from './api/do-sensor.js';
import { boApiRouter } from './api/bo.js'
import { hydrophoneApiRouter } from './api/hydrophone-sensor.js';
import { getDateInTimeZone, getTimezoneOffset, range } from './utils.js';
import { logger } from './interfaces/logger.js';
import cors from 'cors'
import { feederApiRouter } from './api/feeder-sensor.js';
import { deviceApiRouter } from './api/device.js';
import { aquaBotApiRouter } from './api/aqua_bot.js';
import { historicApiRouter } from './api/historic.js';
import { shrimpCounter } from './api/shrimp-counter.js';
import { processingPlantApiRouter } from './api/processing-plant/index.js';
import { waterPumpingApiRouter } from './api/water_pump_sensor.js';
const __dirname = path.resolve();

const app = express();
app.use(cors());
const server = createServer(app);
global.io = new Server(server, {
  cors: {
    origin: ["https://admin.socket.io"],
    credentials: true
  }
});

instrument(io, {
  auth: false
});
app.use(express.json())
app.get('/ping', (request, response) => {
  // var span = apm.startSpan('Ping');
  const { tz = "Asia/Kolkata" } = request.headers;
  let offSet=Math.ceil(getTimezoneOffset(tz));
  response.send({ "serverEpoch": Date.now(), offset:  offSet})
});
app.use('/api/starter', starterApiRouter);
app.use('/api/hydrophone', hydrophoneApiRouter);
app.use('/api/bo', boApiRouter);
// Sludge check-tray APIs
app.use('/api/bo/sludge-checktray', sludgeChecktrayRouter);

// Serve uploaded sludge check-tray images
app.use('/uploads', express.static('uploads'));
app.use('/api/feeder', feederApiRouter);
app.use('/api/do', doApiRouter);
app.use('/api/device', deviceApiRouter);
app.use('/api/aquabot', aquaBotApiRouter);
app.use('/api/historic', historicApiRouter);
app.use('/api/shrimpCounter', shrimpCounter);
app.use('/api/processingplant', processingPlantApiRouter);
app.use('/api/waterpumping', waterPumpingApiRouter);

app.use('/static', express.static('static'));
app.get('/', (_, res) => res.sendFile('static/index.html', { root: __dirname }))
app.get('/sim', (_, res) => res.sendFile('static/simulate.html', { root: __dirname }))
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname + '/public'));

// In-memory object to store subscriptions
const subscriptions = {
  "dashboard1": range(0, 100, 1),
  "dashboard2": range(90, 200, 1),
};

let subscriptionsObj = {}
for (const key in subscriptions) {
  let items = subscriptions[key];
  for (const item of items) {
    subscriptionsObj[item] = Array.from(new Set(subscriptionsObj[item] || []).add(key));
  }
}

io.on('connection', socket => {
  // Handle dynamic subscriptions when a dashboard connects
  socket.on('subscribe', DASHBOARD => {
    socket.join(DASHBOARD);
  });

  // Handle IoT device messages
  socket.on('iot-message', data => {
    const { deviceId, message } = data;
    let roooms = subscriptionsObj[deviceId];
    // Publish messages to the subscribed devices
    io.to(roooms).emit("live", { deviceId, ...message }); // Use io.to() to emit to a specific room (channel)
  });
});
// Set the HTTP Keep-Alive timeout to 60 seconds (adjust as needed)
server.keepAliveTimeout = 10000;
server.listen({ port: PORT, host: '0.0.0.0' }, () => {
  logger.info(`Server is running on http://localhost:${PORT}`);
});