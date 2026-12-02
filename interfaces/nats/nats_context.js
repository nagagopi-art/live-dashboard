import nats from 'nats';

const { connect } = nats
export const nc = await connect({ servers: "localhost" });