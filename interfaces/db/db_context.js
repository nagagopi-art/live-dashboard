import Pool from 'pg-pool';
import { config } from './db_config.js'
import pkg from 'pg';
const { types } = pkg;
types.setTypeParser(types.builtins.NUMERIC, parseFloat);

export const pool = new Pool(config)