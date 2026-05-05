package src;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.fog.entities.Actuator;
import org.fog.entities.FogDevice;
import org.fog.entities.Sensor;
import org.fog.utils.distribution.DeterministicDistribution;

public class SensorActuatorFactory {

    private List<Sensor> sensors = new ArrayList<>();
    private List<Actuator> actuators = new ArrayList<>();

    public void createForLocations(String appId, int userId, Map<String, FogDevice> deviceMap) {
        createLocationDevices(appId, userId, "New Delhi Safdarjung", "gateway-safdarjung");
        createLocationDevices(appId, userId, "New Delhi Palam", "gateway-palam");
        createLocationDevices(appId, userId, "UPES Bidholi Campus - Electrical Room", "gateway-upes-electrical");
        createLocationDevices(appId, userId, "UPES Bidholi Campus - Main Gate", "gateway-upes-main-gate");

        bindGateway(deviceMap.get("gateway-safdarjung"), "New Delhi Safdarjung");
        bindGateway(deviceMap.get("gateway-palam"), "New Delhi Palam");
        bindGateway(deviceMap.get("gateway-upes-electrical"), "UPES Bidholi Campus - Electrical Room");
        bindGateway(deviceMap.get("gateway-upes-main-gate"), "UPES Bidholi Campus - Main Gate");
    }

    private void createLocationDevices(String appId, int userId, String location, String gatewayName) {
        sensors.add(new Sensor("temp-" + shortName(location), "TEMP", userId, appId, new DeterministicDistribution(5)));
        sensors.add(new Sensor("humidity-" + shortName(location), "HUMIDITY", userId, appId, new DeterministicDistribution(5)));
        sensors.add(new Sensor("smoke-" + shortName(location), "SMOKE", userId, appId, new DeterministicDistribution(5)));
        sensors.add(new Sensor("motion-" + shortName(location), "MOTION", userId, appId, new DeterministicDistribution(5)));

        actuators.add(new Actuator("alarm-" + shortName(location), userId, appId, "ALARM"));
    }

    private void bindGateway(FogDevice gateway, String location) {
        String suffix = shortName(location);

        for (Sensor sensor : sensors) {
            if (sensor.getName().endsWith(suffix)) {
                sensor.setGatewayDeviceId(gateway.getId());
                sensor.setLatency(1.0);
            }
        }

        for (Actuator actuator : actuators) {
            if (actuator.getName().endsWith(suffix)) {
                actuator.setGatewayDeviceId(gateway.getId());
                actuator.setLatency(1.0);
            }
        }
    }

    private String shortName(String location) {
        return location.toLowerCase()
                .replace(" - ", "-")
                .replace(" ", "-")
                .replace(".", "");
    }

    public List<Sensor> getSensors() {
        return sensors;
    }

    public List<Actuator> getActuators() {
        return actuators;
    }
}
