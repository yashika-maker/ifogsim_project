package src;
import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;
import java.util.List;

import org.fog.entities.Actuator;
import org.fog.entities.FogDevice;
import org.fog.entities.Sensor;

public class ResultExporter {

    public static void exportSummary(List<FogDevice> fogDevices, List<Sensor> sensors, List<Actuator> actuators) {
        String fileName = "simulation-summary.txt";

        try (PrintWriter writer = new PrintWriter(new FileWriter(fileName))) {
            writer.println("Fog-Based Real-Time IoT Monitoring System");
            writer.println("iFogSim Simulation Summary");
            writer.println("========================================");
            writer.println();

            writer.println("Fog Devices:");
            for (FogDevice device : fogDevices) {
                writer.println("- " + device.getName() + " | level=" + device.getLevel() + " | parentId=" + device.getParentId());
            }

            writer.println();
            writer.println("Sensors:");
            for (Sensor sensor : sensors) {
                writer.println("- " + sensor.getName() + " | tupleType=" + sensor.getTupleType());
            }

            writer.println();
            writer.println("Actuators:");
            for (Actuator actuator : actuators) {
                writer.println("- " + actuator.getName() + " | type=" + actuator.getActuatorType());
            }

            writer.println();
            writer.println("Total fog devices: " + fogDevices.size());
            writer.println("Total sensors: " + sensors.size());
            writer.println("Total actuators: " + actuators.size());

            System.out.println("Simulation summary exported to " + fileName);
        } catch (IOException e) {
            e.printStackTrace();
        }
    }
}
