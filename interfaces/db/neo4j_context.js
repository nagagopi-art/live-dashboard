import neo4j from "neo4j-driver";
export const driver = neo4j.driver(process.env.NEO_HOST||"bolt://localhost:7687", neo4j.auth.basic("neo4j", "123123123"),  { disableLosslessIntegers: true });