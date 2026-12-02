create schema dc;
create table dc.deviceStatus(
    deviceId varchar primary key,
    fwVersion decimal,
    type varchar,
    isOnline boolean,
    connectedAt timestamp,
    disconnectedAt timestamp
);
create table dc.deviceEvent(
    id serial PRIMARY KEY,
    deviceId varchar,
    event varchar,
    message json,
    response json,
    createdAt timestamp,
    updatedAt timestamp
);
########################################################################
create schema iot;

create table iot.trigger_log
(
    log_id            serial not null
        constraint trigger_log_pkey
            primary key,
    trigger_name      varchar(255),
    exception_message text,
    timestamp         timestamp default CURRENT_TIMESTAMP
);
  

create table iot.aerator
(
location_id varchar,
pond_id varchar,
vtg_fault int,
voltage numeric,
current_fault numeric,
current numeric,
state bool,
epoch bigint,
epoch_date timestamp,
create_at timestamp
);


SELECT create_hypertable('iot.aerator', by_range('epoch_date'),migrate_data := true);

CREATE TABLE iot.aerator_lr
(
location_id varchar primary key,
pond_id varchar,
vtg_fault int,
voltage numeric,
current_fault numeric,
current numeric,
state bool,
epoch bigint,
epoch_date timestamp,
create_at timestamp
);
ALTER TABLE iot.aerator_lr SET (fillfactor=90);

CREATE OR REPLACE FUNCTION iot_aerator_after_insert_trigger_fn()
    RETURNS TRIGGER
    LANGUAGE PLPGSQL AS
$BODY$
BEGIN
    BEGIN
        INSERT INTO iot.aerator_lr(location_id, pond_id, vtg_fault, voltage, current_fault, current, state, epoch, epoch_date, create_at)
        values (NEW.location_id, NEW.pond_id, NEW.vtg_fault, NEW.voltage, NEW.current_fault, NEW.current, NEW.state, NEW.epoch, NEW.epoch_date, NEW.create_at)
        ON CONFLICT (location_id)
            DO UPDATE SET location_id=NEW.location_id, pond_id=NEW.pond_id, vtg_fault=NEW.vtg_fault, voltage=NEW.voltage, current_fault=NEW.current_fault, current=NEW.current, state=NEW.state, epoch=NEW.epoch, epoch_date=NEW.epoch_date, create_at=NEW.create_at
        where NEW.epoch > iot.aerator_lr.epoch;
    EXCEPTION
        WHEN OTHERS THEN
            INSERT INTO iot.trigger_log (trigger_name, exception_message)
            VALUES ('iot.aerator_lr_lr', SQLERRM);
    END;
    RETURN NULL;
END
$BODY$;

CREATE TRIGGER iot_aerator_after_insert_trigger
  AFTER INSERT  ON iot.aerator
  FOR EACH ROW EXECUTE PROCEDURE iot_aerator_after_insert_trigger_fn();



CREATE TRIGGER iot_starter_after_insert_trigger
  AFTER INSERT  ON iot.starter
  FOR EACH ROW EXECUTE PROCEDURE iot_starter_after_insert_trigger_fn();





##############################################HYDROPHONE########################################################################
create table iot.hydrophone_config
(
    deviceId varchar primary key ,
    data jsonb,
    createdat timestamptz,
    updatedat timestamptz
);

create table iot.hydrophone_readings(
    id varchar,
    deviceId varchar not null ,
    epoch bigint not null ,
    frequency varchar not null ,
    timestamp timestamptz not null ,
    reading decimal not null ,
    createdAt timestamptz ,
    constraint hydrophone_readings_id_timestamp_key
        unique (id, timestamp)
);
SELECT create_hypertable('iot.hydrophone_readings', by_range('timestamp'),migrate_data := true);

create table iot.hydrophone_intake(
    id serial,
    deviceId varchar not null ,
    control_decision varchar ,
    frequency varchar not null ,
    cycle_start timestamptz not null,
    cycle_end timestamptz not null,
    spinner_time int not null ,
    graph_area decimal not null ,
    graph_class bool not null ,
    control_quantity int,
    createdAt timestamptz
);

##############################################HYDROPHONE########################################################################