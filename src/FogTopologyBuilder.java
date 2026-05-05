package src;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.cloudbus.cloudsim.Host;
import org.cloudbus.cloudsim.Pe;
import org.cloudbus.cloudsim.Storage;
import org.cloudbus.cloudsim.power.PowerHost;
import org.cloudbus.cloudsim.provisioners.RamProvisionerSimple;
import org.cloudbus.cloudsim.sdn.overbooking.BwProvisionerOverbooking;
import org.cloudbus.cloudsim.sdn.overbooking.PeProvisionerOverbooking;
import org.fog.entities.FogDevice;
import org.fog.entities.FogDeviceCharacteristics;
import org.fog.policy.AppModuleAllocationPolicy;
import org.fog.scheduler.StreamOperatorScheduler;
import org.fog.utils.FogLinearPowerModel;

public class FogTopologyBuilder {

    private List<FogDevice> fogDevices = new ArrayList<>();
    private Map<String, FogDevice> deviceMap = new LinkedHashMap<>();

    public List<FogDevice> buildTopology() {
        FogDevice cloud = createFogDevice("cloud", 44800, 40000, 10000, 10000, 0, 0.01, 16 * 103, 16 * 83.25);
        cloud.setParentId(-1);
        fogDevices.add(cloud);
        deviceMap.put(cloud.getName(), cloud);

        FogDevice proxy = createFogDevice("proxy-server", 2800, 4000, 10000, 10000, 1, 0.0, 107.339, 83.4333);
        proxy.setParentId(cloud.getId());
        proxy.setUplinkLatency(100);
        fogDevices.add(proxy);
        deviceMap.put(proxy.getName(), proxy);

        FogDevice safdarjungGateway = createFogDevice("gateway-safdarjung", 2000, 4000, 10000, 10000, 2, 0.0, 87.53, 82.44);
        safdarjungGateway.setParentId(proxy.getId());
        safdarjungGateway.setUplinkLatency(4);
        fogDevices.add(safdarjungGateway);
        deviceMap.put(safdarjungGateway.getName(), safdarjungGateway);

        FogDevice palamGateway = createFogDevice("gateway-palam", 2000, 4000, 10000, 10000, 2, 0.0, 87.53, 82.44);
        palamGateway.setParentId(proxy.getId());
        palamGateway.setUplinkLatency(4);
        fogDevices.add(palamGateway);
        deviceMap.put(palamGateway.getName(), palamGateway);

        FogDevice upesElectricalGateway = createFogDevice("gateway-upes-electrical", 1500, 2000, 10000, 10000, 3, 0.0, 82.95, 80.22);
        upesElectricalGateway.setParentId(proxy.getId());
        upesElectricalGateway.setUplinkLatency(2);
        fogDevices.add(upesElectricalGateway);
        deviceMap.put(upesElectricalGateway.getName(), upesElectricalGateway);

        FogDevice upesMainGateGateway = createFogDevice("gateway-upes-main-gate", 1500, 2000, 10000, 10000, 3, 0.0, 82.95, 80.22);
        upesMainGateGateway.setParentId(proxy.getId());
        upesMainGateGateway.setUplinkLatency(2);
        fogDevices.add(upesMainGateGateway);
        deviceMap.put(upesMainGateGateway.getName(), upesMainGateGateway);

        return fogDevices;
    }

    public Map<String, FogDevice> getDeviceMap() {
        return deviceMap;
    }

    private FogDevice createFogDevice(
            String nodeName,
            long mips,
            int ram,
            long upBw,
            long downBw,
            int level,
            double ratePerMips,
            double busyPower,
            double idlePower
    ) {
        List<Pe> peList = new ArrayList<>();
        peList.add(new Pe(0, new PeProvisionerOverbooking(mips)));

        int hostId = FogUtilsId.nextHostId();
        long storage = 1000000;
        int bw = 10000;

        PowerHost host = new PowerHost(
                hostId,
                new RamProvisionerSimple(ram),
                new BwProvisionerOverbooking(bw),
                storage,
                peList,
                new StreamOperatorScheduler(peList),
                new FogLinearPowerModel(busyPower, idlePower)
        );

        List<Host> hostList = new ArrayList<>();
        hostList.add(host);

        String arch = "x86";
        String os = "Linux";
        String vmm = "Xen";
        double timeZone = 10.0;
        double cost = 3.0;
        double costPerMem = 0.05;
        double costPerStorage = 0.001;
        double costPerBw = 0.0;

        FogDeviceCharacteristics characteristics = new FogDeviceCharacteristics(
                arch, os, vmm, host, timeZone, cost, costPerMem, costPerStorage, costPerBw
        );

        FogDevice fogDevice = null;
        try {
            fogDevice = new FogDevice(
                    nodeName,
                    characteristics,
                    new AppModuleAllocationPolicy(hostList),
                    new LinkedListStorage(),
                    10,
                    upBw,
                    downBw,
                    0,
                    ratePerMips
            );
        } catch (Exception e) {
            e.printStackTrace();
        }

        fogDevice.setLevel(level);
        return fogDevice;
    }

    private static class FogUtilsId {
        private static int hostId = 1;

        static int nextHostId() {
            return hostId++;
        }
    }

    private static class LinkedListStorage extends ArrayList<Storage> {
        private static final long serialVersionUID = 1L;
    }
}

