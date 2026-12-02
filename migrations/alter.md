#28-03-24
alter table bo.user_activity add column screen_id_type varchar default '';

#01-04-24
alter table iot.hydrophone_intake add column machine_label jsonb,add column human_label jsonb;