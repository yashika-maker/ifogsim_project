package src;
import java.util.Calendar;
import java.util.List;
import java.util.Map;

import org.cloudbus.cloudsim.core.CloudSim;
import org.fog.application.Application;
import org.fog.entities.Actuator;
import org.fog.entities.FogBroker;
import org.fog.entities.FogDevice;
import org.fog.entities.Sensor;
import org.fog.placement.Controller;
import org.fog.placement.ModuleMapping;

public class SimulationRunner {

    public void run() throws Exception {
        int numUsers = 1;
        Calendar calendar = Calendar.getInstance();
        boolean traceFlag = false;

        CloudSim.init(numUsers, calendar, traceFlag);

        FogBroker broker = new FogBroker("broker");
        String appId = "fog-iot-monitoring";

        FogTopologyBuilder topologyBuilder = new FogTopologyBuilder();
        List<FogDevice> fogDevices = topologyBuilder.buildTopology();
        Map<String, FogDevice> deviceMap = topologyBuilder.getDeviceMap();

        ApplicationBuilder applicationBuilder = new ApplicationBuilder();
        Application application = applicationBuilder.buildApplication(appId, broker.getId());

        SensorActuatorFactory sensorFactory = new SensorActuatorFactory();
        sensorFactory.createForLocations(appId, broker.getId(), deviceMap);
        List<Sensor> sensors = sensorFactory.getSensors();
        List<Actuator> actuators = sensorFactory.getActuators();

        ModuleMapping moduleMapping = ModuleMapping.createModuleMapping();

        moduleMapping.addModuleToDevice("cloud-analytics", "cloud");
        moduleMapping.addModuleToDevice("fog-processor", "proxy-server");
        moduleMapping.addModuleToDevice("client-module", "gateway-safdarjung");
        moduleMapping.addModuleToDevice("client-module", "gateway-palam");
        moduleMapping.addModuleToDevice("client-module", "gateway-upes-electrical");
        moduleMapping.addModuleToDevice("client-module", "gateway-upes-main-gate");

        Controller controller = new Controller("master-controller", fogDevices, sensors, actuators);
        controller.submitApplication(application, 0, moduleMapping);

        System.out.println("Starting iFogSim simulation...");
        CloudSim.startSimulation();
        CloudSim.stopSimulation();
        System.out.println("Simulation finished.");

        ResultExporter.exportSummary(fogDevices, sensors, actuators);
    }
}
