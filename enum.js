export const SENSOR_TYPE = {
    STARTER: 'starter',
    FEEDER:'feeder',
    DO:'do',
    AQUA_BOT:'aquaBot',
    SHRIMP_COUNTER:'shrimpCounter',
    INWARD_WEIGHING_SCALE:'inwardWeighingScale',
    PACKING_WEIGHING_SCALE:'packingWeighingScale',
    GRADING_WEIGHING_SCALE:'gradingWeighingScale',
    SOAKING_WEIGHING_SCALE:'soakingWeighingScale',
    THERMOSENSE:'ThermoSense',
    LINE_PACKING:'LinePacking',
    LINE_THERMOSENSE:'LineThermosense',
    WATER_PUMPING:'WaterPumping'
}
export const companyNodeTypeList = ["Company","HumanResource","Farms","Farm", "Sector", "Pond", "Aerators", "Aerator", "Hydrophone","HydrophoneLocation", "Feeder", "CommonDevices", "StarterDevices", "Starter","AeratorLocation","PanelBoard","Warehouse","Devices","Equipments","StarterLocation","FeederLocation","Feeders","Routine","DoLocation","AquaBot","AquaBotLocation","Nursery","WaterPumpingStation","WaterPumpLocation","WaterPump","SamplingScale","BiomassScale","Crop","Crops","DO","Stocking","Netting","Harvest"];
export const companyNodeRelationList=[...companyNodeTypeList.map(x =>  x.toUpperCase()+"_CONTAINS"),"HAS","OPERATES","RUNS"];


export const organisationNodeTypeList=["OrgStructure","Director","GeneralManager","Manager","AssitentManager","Supervisor","Operator","Users","User","Widget","DisplayDevices","DisplayDevice","Tester"];
export const organisationRelationList=[...organisationNodeTypeList.map(x =>  x.toUpperCase()+"_HAS"),"ASSIGNED_TO","ACCESS_TO","DISPLAYDEVICES_CONTAINS","DISPLAYDEVICE_CONTAINS","USERS_CONTAINS","USER_CONTAINS"];


// export const hatcheryNodeTypeList=["ProcessingPlant","ProcessingLine","InwardArea","OutwardArea","GradingArea","PackingArea","WeighingMachine","TemperatureSensor","Hatcheries","Hatchery","Tank","WeighingLocation","WeighingScale"];
export const hatcheryNodeTypeList=["ProcessingPlant","PlantLocation","PlantUnit","InwardSection","GradingSection","PackingSection","SoakingSection","CookingSection","WeighingLocation","WeighingScale","Devices","WeighingScales","TubLocation","ThermoSenseLocation","ThermoSenseDevice","PlantLine"]
export const hatcheryRelationList=[...hatcheryNodeTypeList.map(x =>  x.toUpperCase()+"_CONTAINS")];


export const nodeTypeList = [...companyNodeTypeList,...organisationNodeTypeList,...hatcheryNodeTypeList];
export const relationList = [...companyNodeRelationList,...organisationRelationList,...hatcheryRelationList];